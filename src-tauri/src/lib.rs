// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
use std::fs;
use std::path::{Path, PathBuf};
use tauri::Manager;
#[cfg(any(target_os = "windows", target_os = "macos"))]
use tauri_plugin_decorum::WebviewWindowExt; // adds helper methods to WebviewWindow

fn sanitize_file_name(file_name: &str) -> String {
    let base = Path::new(file_name)
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or("download.txt");
    let cleaned: String = base
        .chars()
        .map(|ch| {
            if ch.is_control() || matches!(ch, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*') {
                '_'
            } else {
                ch
            }
        })
        .collect();
    let trimmed = cleaned.trim().trim_end_matches('.').trim_end();
    if trimmed.is_empty() {
        "download.txt".to_string()
    } else {
        trimmed.to_string()
    }
}

fn unique_download_path(dir: &Path, file_name: &str) -> PathBuf {
    let candidate = dir.join(file_name);
    if !candidate.exists() {
        return candidate;
    }

    let path = Path::new(file_name);
    let stem = path.file_stem().and_then(|s| s.to_str()).unwrap_or(file_name);
    let extension = path.extension().and_then(|s| s.to_str());

    for index in 1u32.. {
        let name = match extension {
            Some(ext) if !ext.is_empty() => format!("{stem} ({index}).{ext}"),
            _ => format!("{stem} ({index})"),
        };
        let candidate = dir.join(name);
        if !candidate.exists() {
            return candidate;
        }
    }

    unreachable!()
}

#[tauri::command]
fn save_text_download(
    app: tauri::AppHandle,
    file_name: String,
    content: String,
) -> Result<String, String> {
    let dir = app
        .path()
        .download_dir()
        .map_err(|err| format!("Couldn't find the Downloads folder: {err}"))?;
    fs::create_dir_all(&dir)
        .map_err(|err| format!("Couldn't open the Downloads folder: {err}"))?;

    let safe_name = sanitize_file_name(&file_name);
    let path = unique_download_path(&dir, &safe_name);
    fs::write(&path, content.as_bytes())
        .map_err(|err| format!("Couldn't save {safe_name}: {err}"))?;
    Ok(path.to_string_lossy().into_owned())
}

#[tauri::command]
fn save_bytes_download(
    app: tauri::AppHandle,
    file_name: String,
    content: Vec<u8>,
) -> Result<String, String> {
    let dir = app
        .path()
        .download_dir()
        .map_err(|err| format!("Couldn't find the Downloads folder: {err}"))?;
    fs::create_dir_all(&dir)
        .map_err(|err| format!("Couldn't open the Downloads folder: {err}"))?;

    let safe_name = sanitize_file_name(&file_name);
    let path = unique_download_path(&dir, &safe_name);
    fs::write(&path, content).map_err(|err| format!("Couldn't save {safe_name}: {err}"))?;
    Ok(path.to_string_lossy().into_owned())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut builder = tauri::Builder::default()
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_http::init())
        .invoke_handler(tauri::generate_handler![save_text_download, save_bytes_download]);

    #[cfg(desktop)]
    {
        builder = builder.plugin(tauri_plugin_single_instance::init(|_app, _argv, _cwd| {}));
    }

    builder
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_decorum::init()) // initialize the decorum plugin
        .setup(|app| {
            // Create a custom titlebar for main window
            // On Windows this hides decoration and creates custom window controls
            // On macOS it needs hiddenTitle: true and titleBarStyle: overlay
            let main_window = app.get_webview_window("main").unwrap();

            #[cfg(target_os = "linux")]
            main_window.set_decorations(false)?;

            // Windows gets decorum's custom overlay controls. Linux uses our own
            // React controls (decorum's Linux script depends on system icon themes
            // and dconf, which breaks across desktop environments).
            #[cfg(target_os = "windows")]
            main_window.create_overlay_titlebar().unwrap();

            // Some macOS-specific helpers
            #[cfg(target_os = "macos")]
            {
                // Set a custom inset to the traffic lights
                main_window.set_traffic_lights_inset(14.0, 39.75).unwrap();

                // Make window transparent without privateApi
                main_window.make_transparent().unwrap();
            }

            Ok(())
        })
        .plugin(
            tauri_plugin_better_auth::Builder::new()
                .base_url("https://api.tinkermc.com/api/auth")
                .sign_in_url("https://api.tinkermc.com/api/auth/tauri/handoff")
                .scheme("com.tinkermc.dash")
                .client_id("com.tinkermc.dash")
                .api_routes("https://api.tinkermc.com", ["/api/"])
                .build(),
        )
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
