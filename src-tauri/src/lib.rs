use std::{collections::BTreeMap, fs, path::PathBuf};
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            get_vault_path,
            set_vault_path,
            create_vault,
            clear_vault_path,
            get_score_category_keys,
            set_score_category_keys,
            load_config,
            save_config,
            load_day,
            load_range,
            save_day,
            save_asset,
            load_asset
        ])
        .run(tauri::generate_context!())
        .expect("error while running How Am I Doing");
}

#[derive(serde::Deserialize, serde::Serialize)]
struct AppSettings {
    vault_path: Option<String>,
    #[serde(default)]
    score_category_keys_by_vault: BTreeMap<String, Vec<String>>,
}

fn settings_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_config_dir()
        .map(|directory| directory.join("settings.json"))
        .map_err(|error| error.to_string())
}

fn load_app_settings(app: &tauri::AppHandle) -> Result<AppSettings, String> {
    let path = settings_path(app)?;
    if !path.exists() {
        return Ok(AppSettings {
            vault_path: None,
            score_category_keys_by_vault: BTreeMap::new(),
        });
    }

    let source = fs::read_to_string(&path).map_err(|error| error.to_string())?;
    serde_json::from_str(&source).map_err(|error| error.to_string())
}

fn save_app_settings(app: &tauri::AppHandle, settings: &AppSettings) -> Result<(), String> {
    let path = settings_path(app)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }
    let source = serde_json::to_string_pretty(settings).map_err(|error| error.to_string())?;
    fs::write(path, source).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_vault_path(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let settings = load_app_settings(&app)?;
    Ok(settings
        .vault_path
        .filter(|vault_path| PathBuf::from(vault_path).is_dir()))
}

#[tauri::command]
fn get_score_category_keys(
    app: tauri::AppHandle,
    vault_path: String,
) -> Result<Vec<String>, String> {
    Ok(load_app_settings(&app)?
        .score_category_keys_by_vault
        .get(&vault_path)
        .cloned()
        .unwrap_or_default())
}

#[tauri::command]
fn set_score_category_keys(
    app: tauri::AppHandle,
    vault_path: String,
    category_keys: Vec<String>,
) -> Result<(), String> {
    let mut settings = load_app_settings(&app)?;
    settings
        .score_category_keys_by_vault
        .insert(vault_path, category_keys);
    save_app_settings(&app, &settings)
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

    let mut settings = load_app_settings(&app)?;
    let saved_path = vault_path.to_string_lossy().into_owned();
    settings.vault_path = Some(saved_path.clone());
    save_app_settings(&app, &settings)?;

    Ok(saved_path)
}

#[tauri::command]
fn create_vault(
    app: tauri::AppHandle,
    vault_path: String,
    config: haid_core::Config,
) -> Result<String, String> {
    let trimmed_path = vault_path.trim();
    if trimmed_path.is_empty() {
        return Err("Choose a folder for your vault.".into());
    }

    let parent_path = PathBuf::from(trimmed_path);
    if !parent_path.is_dir() {
        return Err("Choose an existing parent folder for your new vault.".into());
    }

    let vault_path = parent_path.join("how-am-i-doing");
    let vault = haid_vault::Vault::new(&vault_path);
    if vault.config_path().exists() {
        return Err("A vault already exists in this folder. Open it instead.".into());
    }
    fs::create_dir_all(vault_path.join("entries")).map_err(|error| error.to_string())?;
    fs::create_dir_all(vault_path.join("assets")).map_err(|error| error.to_string())?;
    vault.save_config(&config).map_err(|error| error.to_string())?;

    let mut settings = load_app_settings(&app)?;
    let saved_path = vault_path.to_string_lossy().into_owned();
    settings.vault_path = Some(saved_path.clone());
    save_app_settings(&app, &settings)?;

    Ok(saved_path)
}

#[tauri::command]
fn clear_vault_path(app: tauri::AppHandle) -> Result<(), String> {
    let mut settings = load_app_settings(&app)?;
    settings.vault_path = None;
    save_app_settings(&app, &settings)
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
fn load_range(
    vault_path: String,
    start: String,
    end: String,
    category_keys: Option<Vec<String>>,
) -> Result<Vec<RangeDay>, String> {
    let start = parse_date(&start)?;
    let end = parse_date(&end)?;
    let vault = haid_vault::Vault::new(vault_path);
    vault
        .load_range_filtered(start, end, category_keys.as_deref())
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

#[tauri::command]
fn save_asset(
    vault_path: String,
    date: String,
    name: String,
    contents: Vec<u8>,
) -> Result<String, String> {
    let date = parse_date(&date)?;
    haid_vault::Vault::new(vault_path)
        .save_asset(date, &name, &contents)
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn load_asset(vault_path: String, name: String) -> Result<Vec<u8>, String> {
    haid_vault::Vault::new(vault_path)
        .load_asset(&name)
        .map_err(|error| error.to_string())
}

fn parse_date(value: &str) -> Result<chrono::NaiveDate, String> {
    chrono::NaiveDate::parse_from_str(value, "%Y-%m-%d")
        .map_err(|_| format!("invalid date {value:?}; expected YYYY-MM-DD"))
}
