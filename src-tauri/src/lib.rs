use std::{fs, path::PathBuf};
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            get_vault_path,
            set_vault_path,
            clear_vault_path,
            load_config,
            save_config,
            load_day,
            load_range,
            save_day
        ])
        .run(tauri::generate_context!())
        .expect("error while running How Am I Doing");
}

#[derive(serde::Deserialize, serde::Serialize)]
struct AppSettings {
    vault_path: Option<String>,
}

fn settings_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_config_dir()
        .map(|directory| directory.join("settings.json"))
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn get_vault_path(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let path = settings_path(&app)?;
    if !path.exists() {
        return Ok(None);
    }

    let source = fs::read_to_string(&path).map_err(|error| error.to_string())?;
    let settings: AppSettings = serde_json::from_str(&source).map_err(|error| error.to_string())?;
    Ok(settings
        .vault_path
        .filter(|vault_path| PathBuf::from(vault_path).is_dir()))
}

#[tauri::command]
fn set_vault_path(app: tauri::AppHandle, vault_path: String) -> Result<String, String> {
    let trimmed_path = vault_path.trim();
    if trimmed_path.is_empty() {
        return Err("Choose a folder for your vault.".into());
    }

    let vault_path = PathBuf::from(trimmed_path);
    if !vault_path.is_dir() {
        return Err("Choose an existing folder for your vault.".into());
    }

    let path = settings_path(&app)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }
    let settings = AppSettings {
        vault_path: Some(vault_path.to_string_lossy().into_owned()),
    };
    let source = serde_json::to_string_pretty(&settings).map_err(|error| error.to_string())?;
    fs::write(&path, source).map_err(|error| error.to_string())?;

    Ok(vault_path.to_string_lossy().into_owned())
}

#[tauri::command]
fn clear_vault_path(app: tauri::AppHandle) -> Result<(), String> {
    let path = settings_path(&app)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }
    let settings = AppSettings { vault_path: None };
    let source = serde_json::to_string_pretty(&settings).map_err(|error| error.to_string())?;
    fs::write(&path, source).map_err(|error| error.to_string())
}

#[derive(serde::Serialize)]
struct LoadedDay {
    data: haid_core::EntryData,
    body: String,
    overall: Option<f64>,
}

#[derive(serde::Serialize)]
struct RangeDay {
    date: String,
    #[serde(rename = "hasEntry")]
    has_entry: bool,
    overall: Option<f64>,
    error: Option<String>,
}

#[tauri::command]
fn load_config(vault_path: String) -> Result<haid_core::Config, String> {
    haid_vault::Vault::new(vault_path)
        .load_config()
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn save_config(vault_path: String, config: haid_core::Config) -> Result<(), String> {
    haid_vault::Vault::new(vault_path)
        .save_config(&config)
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn load_day(vault_path: String, date: String) -> Result<Option<LoadedDay>, String> {
    let date = parse_date(&date)?;
    let vault = haid_vault::Vault::new(vault_path);
    vault
        .load_day(date)
        .map_err(|error| error.to_string())
        .map(|entry| {
            entry.map(|(entry, overall)| LoadedDay {
                data: entry.data,
                body: entry.body,
                overall,
            })
        })
}

#[tauri::command]
fn load_range(vault_path: String, start: String, end: String) -> Result<Vec<RangeDay>, String> {
    let start = parse_date(&start)?;
    let end = parse_date(&end)?;
    let vault = haid_vault::Vault::new(vault_path);
    vault
        .load_range(start, end)
        .map_err(|error| error.to_string())
        .map(|days| {
            days.into_iter()
                .map(|day| RangeDay {
                    date: day.date.to_string(),
                    has_entry: day.has_entry,
                    overall: day.overall,
                    error: day.error,
                })
                .collect()
        })
}

#[tauri::command]
fn save_day(vault_path: String, date: String, source: String) -> Result<(), String> {
    let date = parse_date(&date)?;
    haid_vault::Vault::new(vault_path)
        .save_day(date, &source)
        .map_err(|error| error.to_string())
}

fn parse_date(value: &str) -> Result<chrono::NaiveDate, String> {
    chrono::NaiveDate::parse_from_str(value, "%Y-%m-%d")
        .map_err(|_| format!("invalid date {value:?}; expected YYYY-MM-DD"))
}
