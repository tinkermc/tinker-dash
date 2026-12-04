// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut builder = tauri::Builder::default();

    #[cfg(desktop)]
    {
        builder = builder.plugin(
            tauri_plugin_single_instance::init(|_app, _argv, _cwd| {})
        );
    }

    builder
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_deep_link::init())
        .plugin(
            tauri_plugin_better_auth::Builder::new()
                .base_url("https://api.tinkermc.com/api/auth")
                .sign_in_url("https://api.tinkermc.com/api/auth/tauri/handoff")
                .scheme("com.tinkermc.dash")
                .client_id("com.tinkermc.dash")
                .api_routes("https://api.tinkermc.com", ["/api/"])
                .build(),
        )
        .invoke_handler(tauri::generate_handler![greet])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
