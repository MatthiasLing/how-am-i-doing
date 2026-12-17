//! Filesystem operations for a How Am I Doing vault.

use chrono::NaiveDate;
use haid_core::{parse_entry, Config, Entry, EntryParseError, ValidationError};
use std::{
    fs, io,
    path::{Path, PathBuf},
};
use thiserror::Error;

const CONFIG_PATH: [&str; 2] = [".haid", "config.json"];

#[derive(Debug, Error)]
pub enum VaultError {
    #[error("could not access {path}: {source}")]
    Io { path: PathBuf, source: io::Error },
    #[error("invalid config: {0}")]
    Config(#[from] serde_json::Error),
    #[error("invalid config values: {0}")]
    Validation(#[from] ValidationError),
    #[error("could not parse entry {path}: {source}")]
    Entry {
        path: PathBuf,
        source: EntryParseError,
    },
    #[error("entry date {expected} does not match its path")]
    DateMismatch { expected: NaiveDate, path: PathBuf },
}

#[derive(Debug, Clone)]
pub struct Vault {
    root: PathBuf,
}

#[derive(Debug, Clone, PartialEq)]
pub struct RangeDay {
    pub date: NaiveDate,
    pub has_entry: bool,
    pub overall: Option<f64>,
    pub error: Option<String>,
}

impl Vault {
    pub fn new(root: impl Into<PathBuf>) -> Self {
        Self { root: root.into() }
    }

    pub fn root(&self) -> &Path {
        &self.root
    }

    pub fn config_path(&self) -> PathBuf {
        self.root.join(CONFIG_PATH[0]).join(CONFIG_PATH[1])
    }

    pub fn entry_path(&self, date: NaiveDate) -> PathBuf {
        self.root
            .join("entries")
            .join(date.format("%Y").to_string())
            .join(date.format("%m").to_string())
            .join(format!("{date}.md"))
    }

    pub fn load_config(&self) -> Result<Config, VaultError> {
        let path = self.config_path();
        let source = read_file(&path)?;
        let config: Config = serde_json::from_str(&source)?;
        config.validate()?;
        Ok(config)
    }

    pub fn save_config(&self, config: &Config) -> Result<(), VaultError> {
        config.validate()?;
        let path = self.config_path();
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).map_err(|source| VaultError::Io {
                path: parent.to_owned(),
                source,
            })?;
        }
        let source = serde_json::to_vec_pretty(config)?;
        atomic_replace::write(&path, &source).map_err(|source| VaultError::Io { path, source })
    }

    pub fn load_day(&self, date: NaiveDate) -> Result<Option<(Entry, Option<f64>)>, VaultError> {
        let path = self.entry_path(date);
        if !path.exists() {
            return Ok(None);
        }

        let config = self.load_config()?;
        self.load_day_with_config(date, &config, None)
    }

    pub fn load_range(
        &self,
        start: NaiveDate,
        end: NaiveDate,
    ) -> Result<Vec<RangeDay>, VaultError> {
        self.load_range_filtered(start, end, None)
    }

    pub fn load_range_filtered(
        &self,
        start: NaiveDate,
        end: NaiveDate,
        category_keys: Option<&[String]>,
    ) -> Result<Vec<RangeDay>, VaultError> {
        if start > end {
            return Ok(Vec::new());
        }

        let config = self.load_config()?;
        if let Some(keys) = category_keys.filter(|keys| !keys.is_empty()) {
            config.validate_score_categories(keys)?;
        }
        let mut days = Vec::new();
        let mut date = start;
        loop {
            let day = match self.load_day_with_config(date, &config, category_keys) {
                Ok(Some((_, overall))) => RangeDay {
                    date,
                    has_entry: true,
                    overall,
                    error: None,
                },
                Ok(None) => RangeDay {
                    date,
                    has_entry: false,
                    overall: None,
                    error: None,
                },
                Err(error) => RangeDay {
                    date,
                    has_entry: true,
                    overall: None,
                    error: Some(error.to_string()),
                },
            };
            days.push(day);

            if date >= end {
                break;
            }
            date = date.succ_opt().ok_or_else(|| VaultError::DateMismatch {
                expected: end,
                path: self.entry_path(date),
            })?;
        }

        Ok(days)
    }

    fn load_day_with_config(
        &self,
        date: NaiveDate,
        config: &Config,
        category_keys: Option<&[String]>,
    ) -> Result<Option<(Entry, Option<f64>)>, VaultError> {
        let path = self.entry_path(date);
        if !path.exists() {
            return Ok(None);
        }

        let source = read_file(&path)?;
        let entry = parse_entry(&source, config).map_err(|source| VaultError::Entry {
            path: path.clone(),
            source,
        })?;
        let actual_date =
            NaiveDate::parse_from_str(&entry.data.date, "%Y-%m-%d").map_err(|_| {
                VaultError::DateMismatch {
                    expected: date,
                    path: path.clone(),
                }
            })?;
        if actual_date != date {
            return Err(VaultError::DateMismatch {
                expected: date,
                path,
            });
        }

        let overall = entry
            .data
            .overall_score_for_categories(config, category_keys)?;
        Ok(Some((entry, overall)))
    }

    pub fn save_day(&self, date: NaiveDate, source: &str) -> Result<(), VaultError> {
        let path = self.entry_path(date);
        let config = self.load_config()?;
        let entry = parse_entry(source, &config).map_err(|source| VaultError::Entry {
            path: path.clone(),
            source,
        })?;
        if entry.data.date != date.to_string() {
            return Err(VaultError::DateMismatch {
                expected: date,
                path,
            });
        }

        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).map_err(|source| VaultError::Io {
                path: parent.to_owned(),
                source,
            })?;
        }
        atomic_replace::write(&path, source.as_bytes())
            .map_err(|source| VaultError::Io { path, source })
    }

    pub fn cleanup_stale_temps(&self) -> Result<(), VaultError> {
        let entries = self.root.join("entries");
        if !entries.exists() {
            return Ok(());
        }
        cleanup_dir(&entries)
    }
}

fn read_file(path: &Path) -> Result<String, VaultError> {
    fs::read_to_string(path).map_err(|source| VaultError::Io {
        path: path.to_owned(),
        source,
    })
}

fn cleanup_dir(path: &Path) -> Result<(), VaultError> {
    for item in fs::read_dir(path).map_err(|source| VaultError::Io {
        path: path.to_owned(),
        source,
    })? {
        let item = item.map_err(|source| VaultError::Io {
            path: path.to_owned(),
            source,
        })?;
        let item_path = item.path();
        if item_path.is_dir() {
            cleanup_dir(&item_path)?;
        } else if is_stale_temp(&item_path) {
            fs::remove_file(&item_path).map_err(|source| VaultError::Io {
                path: item_path,
                source,
            })?;
        }
    }
    Ok(())
}

fn is_stale_temp(path: &Path) -> bool {
    let Some(name) = path.file_name().and_then(|name| name.to_str()) else {
        return false;
    };

    path.extension()
        .is_some_and(|extension| extension == "mdtemp")
        || (name.starts_with('.') && name.contains(".md.tmp-"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn config() -> &'static str {
        r#"{"schemaVersion":0,"categories":[{"key":"health","displayName":"Health","type":"numeric","range":[0,10],"step":0.5}],"tags":[]}"#
    }

    fn entry(date: &str, score: &str) -> String {
        format!("---\nschemaVersion: 0\ndate: \"{date}\"\nscores:\n  health: {score}\n---\nBody\n")
    }

    #[test]
    fn keys_entries_by_year_and_month() {
        let vault = Vault::new("/tmp/haid");
        assert_eq!(
            vault.entry_path(NaiveDate::from_ymd_opt(2026, 12, 13).unwrap()),
            PathBuf::from("/tmp/haid/entries/2026/12/2026-12-13.md")
        );
    }

    #[test]
    fn saves_and_loads_entries() {
        let directory = tempfile::tempdir().unwrap();
        let vault = Vault::new(directory.path());
        fs::create_dir_all(vault.config_path().parent().unwrap()).unwrap();
        fs::write(vault.config_path(), config()).unwrap();
        let first = NaiveDate::from_ymd_opt(2026, 12, 13).unwrap();
        vault.save_day(first, &entry("2026-12-13", "8")).unwrap();
        vault.save_day(first, &entry("2026-12-13", "9")).unwrap();
        vault
            .save_day(first.succ_opt().unwrap(), &entry("2026-12-14", "6"))
            .unwrap();

        assert_eq!(vault.load_day(first).unwrap().unwrap().1, Some(9.0));
        let missing_date = first.succ_opt().unwrap().succ_opt().unwrap();
        assert!(vault.load_day(missing_date).unwrap().is_none());

        assert_eq!(
            vault.load_range(first, missing_date).unwrap(),
            vec![
                RangeDay {
                    date: first,
                    has_entry: true,
                    overall: Some(9.0),
                    error: None,
                },
                RangeDay {
                    date: first.succ_opt().unwrap(),
                    has_entry: true,
                    overall: Some(6.0),
                    error: None,
                },
                RangeDay {
                    date: missing_date,
                    has_entry: false,
                    overall: None,
                    error: None,
                },
            ]
        );
        assert!(vault.load_range(missing_date, first).unwrap().is_empty());
    }

    #[test]
    fn keeps_valid_days_when_a_range_contains_an_invalid_entry() {
        let directory = tempfile::tempdir().unwrap();
        let vault = Vault::new(directory.path());
        fs::create_dir_all(vault.config_path().parent().unwrap()).unwrap();
        fs::write(vault.config_path(), config()).unwrap();

        let valid_date = NaiveDate::from_ymd_opt(2026, 12, 13).unwrap();
        let invalid_date = valid_date.succ_opt().unwrap();
        vault
            .save_day(valid_date, &entry("2026-12-13", "8"))
            .unwrap();
        fs::create_dir_all(vault.entry_path(invalid_date).parent().unwrap()).unwrap();
        fs::write(
            vault.entry_path(invalid_date),
            entry("2026-12-14", "not-a-number"),
        )
        .unwrap();

        let days = vault.load_range(valid_date, invalid_date).unwrap();
        assert_eq!(days[0].overall, Some(8.0));
        assert_eq!(days[0].error, None);
        assert!(days[1].has_entry);
        assert_eq!(days[1].overall, None);
        assert!(days[1].error.is_some());
    }

    #[test]
    fn saves_and_loads_config() {
        let directory = tempfile::tempdir().unwrap();
        let vault = Vault::new(directory.path());
        let config = Config {
            schema_version: 0,
            categories: vec![haid_core::CategoryDefinition {
                key: "sleep".into(),
                display_name: "Sleep".into(),
                description: "How rested I feel".into(),
                category_type: haid_core::CategoryType::Numeric {
                    range: [0.0, 10.0],
                    step: 0.5,
                },
            }],
            tags: vec!["health".into()],
        };

        vault.save_config(&config).unwrap();

        assert_eq!(vault.load_config().unwrap(), config);
    }

    #[test]
    fn concurrent_saves_leave_a_complete_entry() {
        use std::sync::{Arc, Barrier};
        use std::thread;

        let directory = tempfile::tempdir().unwrap();
        let vault = Vault::new(directory.path());
        fs::create_dir_all(vault.config_path().parent().unwrap()).unwrap();
        fs::write(vault.config_path(), config()).unwrap();
        let date = NaiveDate::from_ymd_opt(2026, 12, 13).unwrap();
        let barrier = Arc::new(Barrier::new(2));

        let first_vault = vault.clone();
        let first_barrier = Arc::clone(&barrier);
        let first = thread::spawn(move || {
            first_barrier.wait();
            first_vault.save_day(date, &entry("2026-12-13", "8"))
        });

        let second_vault = vault.clone();
        let second_barrier = Arc::clone(&barrier);
        let second = thread::spawn(move || {
            second_barrier.wait();
            second_vault.save_day(date, &entry("2026-12-13", "9"))
        });

        first.join().unwrap().unwrap();
        second.join().unwrap().unwrap();

        let overall = vault.load_day(date).unwrap().unwrap().1;
        assert!(matches!(overall, Some(8.0) | Some(9.0)));
    }

    #[test]
    fn removes_stale_temp_files() {
        let directory = tempfile::tempdir().unwrap();
        let temp = directory
            .path()
            .join("entries/2026/12/.2026-12-13.md.tmp-123-456-0");
        fs::create_dir_all(temp.parent().unwrap()).unwrap();
        fs::write(&temp, "stale").unwrap();
        Vault::new(directory.path()).cleanup_stale_temps().unwrap();
        assert!(!temp.exists());
    }
}
