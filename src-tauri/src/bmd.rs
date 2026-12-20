//! Jembatan lokal ke ekstensi browser bmdinput (KIB-E di asetdisdik.id) dan simakinput (SIMAK SD).
//!
//! - Hanya mendengarkan di 127.0.0.1, jadi tidak bisa dijangkau dari jaringan.
//! - Hanya menerima permintaan dari ekstensi browser. Browser sendiri yang mengisi header Origin,
//!   sehingga situs web tidak bisa menyamar.
//! - `/data` berisi daftar barang (judul, jumlah, harga), tanpa data siswa atau guru.
//! - `/simak` memuat biodata guru dan rekap siswa, jadi hanya untuk ekstensi simakinput.

use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use serde_json::{Value, json};
use tauri::Emitter;
use tauri_plugin_opener::OpenerExt;

/// Sama dengan NIDATA_URL di panel ekstensi.
const PORT: u16 = 47615;
const BATAS_ISI: usize = 2 * 1024 * 1024;
const URL_EKSTENSI: &str = "https://github.com/narr07/extension/releases/latest/download/";
/// ID simakinput, tetap karena `key` di manifest.json ekstensinya.
const ASAL_SIMAK: &str = "chrome-extension://mpjfngglpneljjhimmgcflhfecechkfc";

#[derive(Default)]
pub struct Jembatan {
    /// `{ "data": barang BMD, "simak": isian SIMAK }`
    data: Arc<Mutex<Value>>,
    menyala: Mutex<bool>,
}

struct Permintaan {
    tujuan: String,
    origin: String,
    isi: Value,
}

fn baca(stream: &mut TcpStream) -> Option<Permintaan> {
    let mut buf = Vec::with_capacity(4096);
    let mut potong = [0u8; 4096];
    let mut akhir = None;
    let mut panjang = 0;
    loop {
        if akhir.is_none() {
            akhir = buf.windows(4).position(|w| w == b"\r\n\r\n").map(|p| p + 4);
            if let Some(a) = akhir {
                panjang = header(&String::from_utf8_lossy(&buf[..a]), "content-length")
                    .parse()
                    .unwrap_or(0);
            }
        }
        if akhir.is_some_and(|a| buf.len() >= a + panjang) {
            break;
        }
        if buf.len() > BATAS_ISI || panjang > BATAS_ISI {
            return None;
        }
        match stream.read(&mut potong) {
            Ok(0) | Err(_) => return None,
            Ok(n) => buf.extend_from_slice(&potong[..n]),
        }
    }
    let akhir = akhir?;
    let kepala = String::from_utf8_lossy(&buf[..akhir]).into_owned();
    let mut awal = kepala.lines().next()?.split(' ');
    Some(Permintaan {
        tujuan: format!("{} {}", awal.next()?, awal.next()?),
        origin: header(&kepala, "origin"),
        isi: serde_json::from_slice(&buf[akhir..akhir + panjang]).unwrap_or(Value::Null),
    })
}

fn header(kepala: &str, nama: &str) -> String {
    kepala
        .lines()
        .filter_map(|b| b.split_once(':'))
        .find(|(k, _)| k.eq_ignore_ascii_case(nama))
        .map_or(String::new(), |(_, v)| v.trim().to_string())
}

/// Layani satu koneksi. `saat` dipanggil dengan nama event dan isinya.
fn layani(mut stream: TcpStream, data: &Mutex<Value>, saat: &dyn Fn(&str, Value)) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(3)));
    let _ = stream.set_write_timeout(Some(Duration::from_secs(3)));
    let Some(p) = baca(&mut stream) else { return };
    let dari_ekstensi = p.origin.starts_with("chrome-extension://");
    let ambil = |kunci: &str| {
        let isi = data.lock().map(|d| d[kunci].clone()).unwrap_or(Value::Null);
        ("200 OK", json!({ "aplikasi": "nidata", "data": isi }))
    };
    let simak = p.tujuan.ends_with(" /simak");
    let (status, isi) = match p.tujuan.as_str() {
        _ if !dari_ekstensi || (simak && p.origin != ASAL_SIMAK) => (
            "403 Forbidden",
            json!({ "galat": "Hanya untuk ekstensi NIDATA." }),
        ),
        "OPTIONS /data" | "OPTIONS /hasil" | "OPTIONS /simak" => ("204 No Content", Value::Null),
        "POST /simak" => {
            saat("simak-terhubung", p.isi);
            ambil("simak")
        }
        "POST /data" => {
            saat("bmd-terhubung", p.isi);
            ambil("data")
        }
        "POST /hasil" => {
            saat("bmd-hasil", p.isi);
            ("200 OK", json!({ "ok": true }))
        }
        _ => ("404 Not Found", json!({ "galat": "Tidak ditemukan." })),
    };
    let isi = if isi.is_null() {
        String::new()
    } else {
        isi.to_string()
    };
    let cors = if dari_ekstensi {
        format!(
            "Access-Control-Allow-Origin: {}\r\nAccess-Control-Allow-Headers: content-type\r\nAccess-Control-Allow-Private-Network: true\r\n",
            p.origin
        )
    } else {
        String::new()
    };
    let _ = write!(
        stream,
        "HTTP/1.1 {status}\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\n{cors}Cache-Control: no-store\r\nConnection: close\r\n\r\n{isi}",
        isi.len()
    );
    let _ = stream.flush();
}

/// Perbarui data untuk kedua ekstensi. Panggilan pertama sekaligus menyalakan jembatan.
#[tauri::command(async)]
pub fn bmd_sajikan(
    app: tauri::AppHandle,
    jembatan: tauri::State<Jembatan>,
    data: Value,
    simak: Value,
) -> Result<(), String> {
    *jembatan.data.lock().map_err(|e| e.to_string())? = json!({ "data": data, "simak": simak });
    let mut menyala = jembatan.menyala.lock().map_err(|e| e.to_string())?;
    if *menyala {
        return Ok(());
    }
    let pendengar = TcpListener::bind(("127.0.0.1", PORT)).map_err(|_| {
        format!("Jembatan ke ekstensi tidak bisa dinyalakan karena port {PORT} sedang dipakai. Tutup jendela NIDATA lain, lalu buka lagi aplikasinya.")
    })?;
    let data = jembatan.data.clone();
    // ponytail: satu koneksi bergantian; cukup untuk satu panel ekstensi di komputer yang sama.
    std::thread::spawn(move || {
        for stream in pendengar.incoming().flatten() {
            layani(stream, &data, &|nama, isi| {
                let _ = app.emit(nama, isi);
            });
        }
    });
    *menyala = true;
    Ok(())
}

/// Unduh ekstensi lewat browser bawaan, karena di situlah ekstensinya dipasang.
#[tauri::command]
pub async fn unduh_ekstensi(app: tauri::AppHandle, nama: String) -> Result<(), String> {
    if !["bmdinput", "simakinput"].contains(&nama.as_str()) {
        return Err("Ekstensi tidak dikenal.".into());
    }
    app.opener()
        .open_url(format!("{URL_EKSTENSI}{nama}.zip"), None::<&str>)
        .map_err(|e| format!("Gagal membuka tautan unduhan di browser: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn kirim(tujuan: &str, origin: &str, isi: &str) -> (String, Vec<(String, Value)>) {
        let pendengar = TcpListener::bind("127.0.0.1:0").unwrap();
        let alamat = pendengar.local_addr().unwrap();
        let teks = format!(
            "{tujuan} HTTP/1.1\r\nHost: x\r\nOrigin: {origin}\r\nContent-Length: {}\r\n\r\n{isi}",
            isi.len()
        );
        let klien = std::thread::spawn(move || {
            let mut s = TcpStream::connect(alamat).unwrap();
            s.write_all(teks.as_bytes()).unwrap();
            let mut balasan = String::new();
            s.read_to_string(&mut balasan).unwrap();
            balasan
        });
        let event = Mutex::new(Vec::new());
        let data = Mutex::new(json!({ "data": { "ids": ["a"] }, "simak": { "guru": "rahasia" } }));
        layani(pendengar.accept().unwrap().0, &data, &|n, v| {
            event.lock().unwrap().push((n.to_string(), v));
        });
        (klien.join().unwrap(), event.into_inner().unwrap())
    }

    #[test]
    fn ekstensi_mengambil_data_dan_mengirim_hasil() {
        let (b, e) = kirim(
            "POST /data",
            "chrome-extension://abc",
            r#"{"versi":"1.1.0"}"#,
        );
        assert!(b.starts_with("HTTP/1.1 200") && b.contains(r#""ids":["a"]"#));
        assert_eq!(e, [("bmd-terhubung".into(), json!({ "versi": "1.1.0" }))]);
        let (b, e) = kirim("POST /hasil", "chrome-extension://abc", r#"{"hasil":[]}"#);
        assert!(b.starts_with("HTTP/1.1 200"));
        assert_eq!(e, [("bmd-hasil".into(), json!({ "hasil": [] }))]);
    }

    #[test]
    fn data_guru_hanya_untuk_simakinput() {
        let (b, e) = kirim("POST /simak", ASAL_SIMAK, r#"{"versi":"1.0.0"}"#);
        assert!(b.starts_with("HTTP/1.1 200") && b.contains("rahasia") && !b.contains("ids"));
        assert_eq!(e[0].0, "simak-terhubung");
        for tujuan in ["POST /simak", "OPTIONS /simak"] {
            let (b, e) = kirim(tujuan, "chrome-extension://abc", "{}");
            assert!(b.starts_with("HTTP/1.1 403") && e.is_empty() && !b.contains("rahasia"));
        }
        let (b, _) = kirim("POST /data", "chrome-extension://abc", "{}");
        assert!(!b.contains("rahasia"));
    }

    #[test]
    fn situs_web_dan_permintaan_asing_ditolak() {
        for origin in ["https://jahat.test", "", "null", "http://chrome-extension"] {
            let (b, e) = kirim("POST /data", origin, "{}");
            assert!(b.starts_with("HTTP/1.1 403"), "{origin}");
            assert!(e.is_empty() && !b.contains("ids") && !b.contains("Allow-Origin"));
        }
        let (b, _) = kirim("GET /data", "chrome-extension://abc", "");
        assert!(b.starts_with("HTTP/1.1 404"));
    }
}
