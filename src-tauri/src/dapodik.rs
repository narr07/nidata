//! Web Service Dapodik sekolah (port 5774): hanya membaca data, tidak pernah mengirim apa pun.
//!
//! - UI mengirim alamat komputer dan NPSN; endpoint ditetapkan di sini.
//! - Token disimpan di Windows Credential Manager, tidak ikut database, backup, atau ekspor.
//! - Akun dan hash kata sandi Dapodik (getPengguna) sengaja tidak diambil.

use std::time::Duration;

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::gdrive::{baca_rahasia, hapus_rahasia, simpan_rahasia};

const KUNCI_TOKEN: &str = "dapodik-token";

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KoneksiDapodik {
    host: String,
    port: u16,
    npsn: String,
    semester_id: String,
    /// Kosong = pakai token yang tersimpan di komputer ini.
    #[serde(default)]
    token: String,
}

#[derive(Serialize)]
pub struct DataDapodik {
    sekolah: Vec<Value>,
    gtk: Vec<Value>,
    rombel: Vec<Value>,
    siswa: Vec<Value>,
}

fn hanya_angka(s: &str) -> bool {
    !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit())
}

fn alamat(k: &KoneksiDapodik) -> Result<String, String> {
    let host = k
        .host
        .trim()
        .trim_start_matches("http://")
        .trim_end_matches('/');
    let aman = |b: u8| b.is_ascii_alphanumeric() || b == b'.' || b == b'-';
    if host.is_empty() || !host.bytes().all(aman) {
        return Err(
            "Alamat komputer Dapodik tidak valid. Contoh: localhost atau 192.168.1.10.".into(),
        );
    }
    if !hanya_angka(k.npsn.trim()) || !hanya_angka(&k.semester_id) {
        return Err("NPSN harus berupa angka.".into());
    }
    Ok(format!("http://{host}:{}", k.port))
}

/// Dapodik membalas HTTP 200, lalu menulis status asli ("HTTP/1.0 403 ...") dan header di awal body.
fn kupas(status: u16, body: &str) -> (u16, &str) {
    let Some(sisa) = body.strip_prefix("HTTP/") else {
        return (status, body);
    };
    let asli = sisa
        .split_whitespace()
        .nth(1)
        .and_then(|s| s.parse().ok())
        .unwrap_or(status);
    let isi = body
        .split_once("\r\n\r\n")
        .or_else(|| body.split_once("\n\n"))
        .map_or("", |(_, isi)| isi);
    (asli, isi.trim_start())
}

fn baris(endpoint: &str, status: u16, body: &str) -> Result<Vec<Value>, String> {
    let (status, isi) = kupas(status, body);
    let json: Option<Value> = serde_json::from_str(isi).ok();
    let ditolak = json.as_ref().is_some_and(|j| j["success"] == false);
    if status >= 300 || ditolak {
        let pesan = json.as_ref().and_then(|j| j["message"].as_str());
        return Err(match (pesan, status) {
            (Some(p), _) => format!("Dapodik menolak: {p}"),
            (None, 401 | 403) => {
                "Dapodik menolak token atau NPSN ini. Salin ulang token di Dapodik: Pengaturan > Web Service.".into()
            }
            _ => format!("Dapodik membalas galat HTTP {status} untuk {endpoint}."),
        });
    }
    match json.map(|mut j| j["rows"].take()) {
        Some(Value::Array(a)) => Ok(a),
        Some(v @ Value::Object(_)) => Ok(vec![v]),
        _ => Err(format!("Balasan {endpoint} dari Dapodik tidak dikenali.")),
    }
}

async fn ambil(
    klien: &reqwest::Client,
    dasar: &str,
    endpoint: &str,
    k: &KoneksiDapodik,
    token: &str,
) -> Result<Vec<Value>, String> {
    let galat = |e: reqwest::Error| {
        if e.is_timeout() {
            format!("Dapodik di {dasar} terlalu lama membalas. Coba lagi.")
        } else if e.is_connect() {
            format!(
                "Tidak bisa terhubung ke {dasar}. Pastikan Dapodik menyala, alamatnya benar, dan port tidak diblok firewall."
            )
        } else {
            format!("Gagal membaca data Dapodik: {e}")
        }
    };
    let res = klien
        .get(format!("{dasar}/WebService/{endpoint}"))
        .query(&[
            ("npsn", k.npsn.trim()),
            ("semester_id", k.semester_id.as_str()),
        ])
        .bearer_auth(token)
        .header("Accept", "application/json")
        .send()
        .await
        .map_err(galat)?;
    let status = res.status().as_u16();
    baris(endpoint, status, &res.text().await.map_err(galat)?)
}

async fn tarik_dengan(k: &KoneksiDapodik, token: &str) -> Result<DataDapodik, String> {
    let dasar = alamat(k)?;
    // Dapodik ada di jaringan sekolah: tanpa proxy, dan token tidak diteruskan ke alamat lain.
    let klien = reqwest::Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .connect_timeout(Duration::from_secs(10))
        .timeout(Duration::from_secs(120))
        .build()
        .map_err(|e| e.to_string())?;
    // Berurutan supaya komputer Dapodik tidak terbebani.
    Ok(DataDapodik {
        sekolah: ambil(&klien, &dasar, "getSekolah", k, token).await?,
        gtk: ambil(&klien, &dasar, "getGtk", k, token).await?,
        rombel: ambil(&klien, &dasar, "getRombonganBelajar", k, token).await?,
        siswa: ambil(&klien, &dasar, "getPesertaDidik", k, token).await?,
    })
}

#[tauri::command]
pub async fn dapodik_tarik(koneksi: KoneksiDapodik) -> Result<DataDapodik, String> {
    let baru = koneksi.token.trim().to_string();
    let token = if baru.is_empty() {
        baca_rahasia(KUNCI_TOKEN)?.ok_or("Token Web Service belum diisi.")?
    } else {
        baru.clone()
    };
    let data = tarik_dengan(&koneksi, &token).await?;
    if !baru.is_empty() {
        simpan_rahasia(KUNCI_TOKEN, &baru)?;
    }
    Ok(data)
}

#[tauri::command(async)]
pub fn dapodik_ada_token() -> Result<bool, String> {
    Ok(baca_rahasia(KUNCI_TOKEN)?.is_some())
}

#[tauri::command(async)]
pub fn dapodik_lupakan_token() -> Result<(), String> {
    hapus_rahasia(KUNCI_TOKEN)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Read, Write};
    use std::net::TcpListener;

    fn koneksi(host: &str, port: u16) -> KoneksiDapodik {
        KoneksiDapodik {
            host: host.into(),
            port,
            npsn: "10000001".into(),
            semester_id: "20261".into(),
            token: String::new(),
        }
    }

    #[test]
    fn alamat_hanya_menerima_nama_komputer_atau_ip() {
        assert_eq!(
            alamat(&koneksi("http://192.168.1.10/", 5774)).unwrap(),
            "http://192.168.1.10:5774"
        );
        for buruk in ["", "a b", "x@jahat.test", "host/path", "host?x=1"] {
            assert!(alamat(&koneksi(buruk, 5774)).is_err(), "{buruk}");
        }
    }

    #[test]
    fn balasan_dapodik_dikupas() {
        let tolak = "HTTP/1.0 403 Forbidden\r\nContent-Type: application/json\r\n\r\n{\"success\":false,\"message\":\"Token salah\"}";
        assert!(
            baris("getGtk", 200, tolak)
                .unwrap_err()
                .contains("Token salah")
        );
        assert!(baris("getGtk", 200, "<html>").is_err());
        assert_eq!(
            baris("getSekolah", 200, r#"{"rows":{"npsn":"1"}}"#)
                .unwrap()
                .len(),
            1
        );
        assert!(baris("getGtk", 200, r#"{"rows":[]}"#).unwrap().is_empty());
    }

    #[tokio::test]
    async fn menarik_empat_jenis_data_dengan_token() {
        let server = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = server.local_addr().unwrap().port();
        let utas = std::thread::spawn(move || {
            let mut diminta = Vec::new();
            for _ in 0..4 {
                let (mut s, _) = server.accept().unwrap();
                let mut buf = [0u8; 4096];
                let n = s.read(&mut buf).unwrap();
                diminta.push(String::from_utf8_lossy(&buf[..n]).to_lowercase());
                let isi = r#"{"rows":[{"nama":"X"}]}"#;
                write!(
                    s,
                    "HTTP/1.1 200 OK\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{isi}",
                    isi.len()
                )
                .unwrap();
            }
            diminta
        });
        let data = tarik_dengan(&koneksi("127.0.0.1", port), "rahasia")
            .await
            .unwrap();
        assert_eq!((data.gtk.len(), data.siswa.len()), (1, 1));
        let diminta = utas.join().unwrap();
        assert!(
            diminta[0].starts_with("get /webservice/getsekolah?npsn=10000001&semester_id=20261")
        );
        assert!(
            diminta
                .iter()
                .all(|d| d.contains("authorization: bearer rahasia"))
        );
    }
}
