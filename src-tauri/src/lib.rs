#[cfg(not(windows))]
compile_error!("nidata hanya ditujukan untuk Windows.");

use tauri::Manager;

mod arsip;
mod bmd;
mod commands;
mod dapodik;
mod gdrive;
mod pdf;
mod safety;
mod sandi;
mod storage;

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(bmd::Jembatan::default())
        .setup(|app| {
            if let Some(w) = app.get_webview_window("main") {
                // Paksa tampilkan dan maksimalkan agar startup tersembunyi dari launcher tetap terlihat.
                let _ = w.show();
                let _ = w.maximize();
                let _ = w.set_focus();
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_storage_status,
            commands::load_database,
            commands::save_database,
            commands::create_backup,
            commands::auto_backup_if_due,
            commands::list_backups,
            commands::restore_backup,
            commands::delete_backup,
            commands::export_database_file,
            commands::import_database_file,
            commands::prepare_sync_envelope,
            commands::apply_sync_envelope,
            commands::open_data_folder,
            commands::open_sp_datadik,
            commands::simpan_pdf,
            commands::google_status,
            commands::google_masuk,
            commands::google_batal_masuk,
            commands::google_putus,
            commands::drive_atur_sandi,
            commands::drive_lupakan_sandi,
            commands::drive_info_database,
            commands::drive_kirim_database,
            commands::drive_ambil_database,
            commands::arsip_simpan_berkas,
            commands::arsip_simpan_pdf,
            commands::arsip_pilih_folder,
            commands::arsip_buka_lokal,
            commands::arsip_buka_drive,
            commands::drive_buka_folder,
            commands::drive_siapkan_pkks,
            dapodik::dapodik_tarik,
            dapodik::dapodik_ada_token,
            dapodik::dapodik_lupakan_token,
            bmd::bmd_sajikan,
            bmd::unduh_ekstensi,
        ])
        .run(tauri::generate_context!())
        .expect("gagal menjalankan NIDATA");
}
