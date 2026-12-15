#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![load_day, load_range])
        .run(tauri::generate_context!())
        .expect("error while running How Am I Doing");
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
                })
                .collect()
        })
}

fn parse_date(value: &str) -> Result<chrono::NaiveDate, String> {
    chrono::NaiveDate::parse_from_str(value, "%Y-%m-%d")
        .map_err(|_| format!("invalid date {value:?}; expected YYYY-MM-DD"))
}
