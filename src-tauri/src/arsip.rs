//! Arsip dokumen: berkas disimpan ke `<root>/NIDATA/<tahun pelajaran>/<kelompok>/<nama>` di laptop dan
//! ke susunan yang sama di Google Drive (`Arsip Sekolah/NIDATA/...`, folder induk yang sama dengan SiLajur).
//! Nama folder & berkas dari frontend dibersihkan di sini; jalur akhir dipastikan tetap di dalam root.

use std::path::{Path, PathBuf};

use serde::Serialize;

use crate::safety::{nama_berkas_drive, nama_folder_drive};

/// Folder aplikasi di dalam root arsip (laptop & Drive); SiLajur memakai "SiLajur".
pub const FOLDER_APLIKASI: &str = "NIDATA";

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HasilArsip {
    pub nama: String,
    /// Jalur berkas di laptop, bila folder arsip laptop diisi.
    pub lokal: Option<String>,
    /// Tautan berkas di Google Drive, bila berhasil diunggah.
    pub tautan: Option<String>,
    /// Unggah ke Drive gagal; berkas di laptop tetap tersimpan.
    pub galat_drive: Option<String>,
}

/// Segmen folder (tahun pelajaran, kelompok) yang sudah dibersihkan, diawali folder aplikasi.
pub fn segmen_arsip(segmen: &[String]) -> Result<Vec<String>, String> {
    if segmen.is_empty() || segmen.len() > 4 {
        return Err("Susunan folder arsip tidak valid.".to_string());
    }
    let mut out = vec![FOLDER_APLIKASI.to_string()];
    for s in segmen {
        let bersih = nama_folder_drive(s);
        if bersih.is_empty() {
            return Err("Nama folder arsip kosong.".to_string());
        }
        out.push(bersih);
    }
    Ok(out)
}

/// Tulis berkas ke `<root>/<segmen...>/<nama>`; folder dibuat bila belum ada, berkas bernama sama ditimpa.
pub fn simpan_lokal(root: &Path, segmen: &[String], nama: &str, isi: &[u8]) -> Result<PathBuf, String> {
    if !root.is_absolute() || !root.is_dir() {
        return Err("Folder arsip di laptop tidak ditemukan. Pilih ulang di Profil > Database & Drive.".to_string());
    }
    let mut p = root.to_path_buf();
    p.extend(segmen);
    p.push(nama);
    if !p.starts_with(root) {
        return Err("Jalur arsip keluar dari folder root.".to_string());
    }
    if let Some(induk) = p.parent() {
        std::fs::create_dir_all(induk).map_err(|e| format!("Gagal membuat folder arsip: {e}"))?;
    }
    std::fs::write(&p, isi).map_err(|e| format!("Gagal menyimpan berkas arsip (sedang dibuka?): {e}"))?;
    Ok(p)
}

/// Simpan berkas ke arsip laptop (bila `root_lokal` diisi) dan/atau Google Drive (bila `unggah_drive`).
pub async fn simpan(
    root_lokal: Option<String>,
    unggah_drive: bool,
    segmen: &[String],
    nama: &str,
    ekstensi: &str,
    isi: Vec<u8>,
) -> Result<HasilArsip, String> {
    let root = root_lokal.filter(|r| !r.trim().is_empty()).map(PathBuf::from);
    if root.is_none() && !unggah_drive {
        return Err("Folder arsip belum diatur. Buka Profil > Database & Drive > Arsip dokumen.".to_string());
    }
    if isi.is_empty() {
        return Err("Isi berkas kosong.".to_string());
    }
    let segmen = segmen_arsip(segmen)?;
    let (nama, mime) = nama_berkas_drive(nama, ekstensi)?;
    let lokal = match &root {
        Some(r) => Some(simpan_lokal(r, &segmen, &nama, &isi)?.display().to_string()),
        None => None,
    };
    let (tautan, galat_drive) = if unggah_drive {
        match crate::gdrive::simpan_arsip(&segmen, &nama, mime, isi).await {
            Ok(t) => (Some(t), None),
            Err(e) if lokal.is_some() => (None, Some(e)),
            Err(e) => return Err(e),
        }
    } else {
        (None, None)
    };
    Ok(HasilArsip { nama, lokal, tautan, galat_drive })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn berkas_arsip_tersusun_di_dalam_root() {
        let dir = tempfile::tempdir().unwrap();
        let seg = segmen_arsip(&["2026-2027".into(), "Guru dan Tendik".into()]).unwrap();
        assert_eq!(seg, ["NIDATA", "2026-2027", "Guru dan Tendik"]);
        let p = simpan_lokal(dir.path(), &seg, "SKBM.pdf", b"%PDF").unwrap();
        assert!(p.ends_with("NIDATA/2026-2027/Guru dan Tendik/SKBM.pdf"));
        assert_eq!(segmen_arsip(&["../..".into()]).unwrap()[1], "_");
        assert!(segmen_arsip(&[]).is_err());
        assert!(simpan_lokal(Path::new("relatif"), &seg, "a.pdf", b"x").is_err());
    }
}
