//! Core types and validation rules for How Am I Doing.
//!
//! This crate deliberately has no filesystem, Markdown, or Tauri dependencies.

use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};
use thiserror::Error;

pub const CURRENT_SCHEMA_VERSION: u32 = 0;

#[derive(Debug, Clone, PartialEq)]
pub struct Entry {
    pub data: EntryData,
    pub body: String,
}

#[derive(Debug, Error)]
pub enum EntryParseError {
    #[error("entry is missing YAML front matter")]
    MissingFrontmatter,

    #[error("invalid YAML front matter: {0}")]
    Yaml(#[from] serde_yaml::Error),

    #[error("invalid entry: {0}")]
    Validation(#[from] ValidationError),
}

pub fn parse_entry(source: &str, config: &Config) -> Result<Entry, EntryParseError> {
    let (day, body) =
        markdown_frontmatter::parse::<EntryData>(source).map_err(|error| match error {
            markdown_frontmatter::Error::AbsentClosingDelimiter(_) => {
                EntryParseError::MissingFrontmatter
            }
            markdown_frontmatter::Error::InvalidYaml(error)
            | markdown_frontmatter::Error::DeserializeYaml(error) => EntryParseError::Yaml(error),
            markdown_frontmatter::Error::DisabledFormat(_) => EntryParseError::MissingFrontmatter,
        })?;
    day.validate(config)?;

    Ok(Entry {
        data: day,
        body: body.to_owned(),
    })
}

/// The configured kind of a category.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum CategoryType {
    Numeric { range: [f64; 2], step: f64 },
    Boolean,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct CategoryDefinition {
    pub key: String,
    #[serde(rename = "displayName")]
    pub display_name: String,
    #[serde(default)]
    pub description: String,
    #[serde(flatten)]
    pub category_type: CategoryType,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Config {
    #[serde(rename = "schemaVersion")]
    pub schema_version: u32,
    pub categories: Vec<CategoryDefinition>,
    #[serde(default)]
    pub tags: Vec<String>,
}

impl Config {
    pub fn validate(&self) -> Result<(), ValidationError> {
        let mut keys = BTreeSet::new();
        for category in &self.categories {
            if category.key.trim().is_empty() {
                return Err(ValidationError::EmptyCategoryKey);
            }
            if !keys.insert(category.key.clone()) {
                return Err(ValidationError::DuplicateCategory(category.key.clone()));
            }
            category.category_type.validate(&category.key)?;
        }

        Ok(())
    }

    pub fn category(&self, key: &str) -> Option<&CategoryDefinition> {
        self.categories.iter().find(|category| category.key == key)
    }

    pub fn validate_score_categories(&self, keys: &[String]) -> Result<(), ValidationError> {
        self.validate()?;
        for key in keys {
            let category = self
                .category(key)
                .ok_or_else(|| ValidationError::UnknownCategory(key.clone()))?;
            if !matches!(category.category_type, CategoryType::Numeric { .. }) {
                return Err(ValidationError::NonNumericCategory(key.clone()));
            }
        }
        Ok(())
    }
}

impl CategoryType {
    fn validate(&self, key: &str) -> Result<(), ValidationError> {
        match self {
            Self::Boolean => Ok(()),
            Self::Numeric { range, step } => {
                let [min, max] = *range;
                if !min.is_finite() || !max.is_finite() || min > max {
                    return Err(ValidationError::InvalidNumericDefinition {
                        key: key.to_owned(),
                        reason: "range must contain finite values in ascending order".into(),
                    });
                }
                if !step.is_finite() || *step <= 0.0 {
                    return Err(ValidationError::InvalidNumericDefinition {
                        key: key.to_owned(),
                        reason: "step must be a positive finite value".into(),
                    });
                }
                Ok(())
            }
        }
    }
}

/// A naturally serialized value. `Numeric(0.0)` and `Boolean(false)` are
/// recorded values; absence is represented by `None` at the field level.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(untagged)]
pub enum FieldValue {
    Boolean(bool),
    Numeric(f64),
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct EntryData {
    #[serde(rename = "schemaVersion")]
    pub schema_version: u32,
    pub date: String,
    pub scores: BTreeMap<String, Option<FieldValue>>,
    #[serde(default)]
    pub tags: Vec<String>,
}

impl EntryData {
    pub fn validate(&self, config: &Config) -> Result<(), ValidationError> {
        config.validate()?;

        for (key, value) in &self.scores {
            let category = config
                .category(key)
                .ok_or_else(|| ValidationError::UnknownCategory(key.clone()))?;

            if let Some(value) = value {
                validate_value(&category.category_type, key, value)?;
            }
        }

        Ok(())
    }

    /// Computes the mean of recorded numeric category values. Boolean values
    /// and missing values do not contribute to the result.
    pub fn overall_score(&self, config: &Config) -> Result<Option<f64>, ValidationError> {
        self.overall_score_for_categories(config, None)
    }

    pub fn overall_score_for_categories(
        &self,
        config: &Config,
        category_keys: Option<&[String]>,
    ) -> Result<Option<f64>, ValidationError> {
        self.validate(config)?;
        let selected_keys = category_keys.filter(|keys| !keys.is_empty());
        if let Some(keys) = selected_keys {
            config.validate_score_categories(keys)?;
        }

        let numeric_values = config.categories.iter().filter_map(|category| {
            if !matches!(&category.category_type, CategoryType::Numeric { .. }) {
                return None;
            }
            if selected_keys.is_some_and(|keys| !keys.iter().any(|key| key == &category.key)) {
                return None;
            }
            match self.scores.get(&category.key).and_then(Option::as_ref) {
                Some(FieldValue::Numeric(value)) => Some(*value),
                _ => None,
            }
        });

        let (sum, count) = numeric_values.fold((0.0, 0usize), |(sum, count), value| {
            (sum + value, count + 1)
        });

        (count > 0).then_some(sum / count as f64).pipe(Ok)
    }
}

fn validate_value(
    category_type: &CategoryType,
    key: &str,
    value: &FieldValue,
) -> Result<(), ValidationError> {
    match (category_type, value) {
        (CategoryType::Boolean, FieldValue::Boolean(_)) => Ok(()),
        (CategoryType::Numeric { range, step }, FieldValue::Numeric(value)) => {
            let [min, max] = *range;
            let steps = (*value - min) / *step;
            let on_step = (steps - steps.round()).abs() < 1e-9;
            if value.is_finite() && *value >= min && *value <= max && on_step {
                Ok(())
            } else {
                Err(ValidationError::InvalidNumericValue {
                    key: key.to_owned(),
                    value: *value,
                    range: *range,
                    step: *step,
                })
            }
        }
        (CategoryType::Boolean, FieldValue::Numeric(_))
        | (CategoryType::Numeric { .. }, FieldValue::Boolean(_)) => {
            Err(ValidationError::WrongValueType {
                key: key.to_owned(),
            })
        }
    }
}

#[derive(Debug, Error, Clone, PartialEq)]
pub enum ValidationError {
    #[error("category key must not be empty")]
    EmptyCategoryKey,

    #[error("duplicate category: {0}")]
    DuplicateCategory(String),

    #[error("invalid numeric category {key}: {reason}")]
    InvalidNumericDefinition { key: String, reason: String },

    #[error("unknown category: {0}")]
    UnknownCategory(String),

    #[error("value has the wrong type for category: {key}")]
    WrongValueType { key: String },

    #[error("category does not have a numeric score: {0}")]
    NonNumericCategory(String),

    #[error("invalid value {value} for {key}; expected {step:?} in {range:?} increments")]
    InvalidNumericValue {
        key: String,
        value: f64,
        range: [f64; 2],
        step: f64,
    },
}

trait Pipe: Sized {
    fn pipe<T>(self, f: impl FnOnce(Self) -> T) -> T {
        f(self)
    }
}

impl<T> Pipe for T {}

#[cfg(test)]
mod tests {
    use super::*;

    fn config() -> Config {
        Config {
            schema_version: CURRENT_SCHEMA_VERSION,
            categories: vec![
                CategoryDefinition {
                    key: "health".into(),
                    display_name: "Health".into(),
                    description: "".into(),
                    category_type: CategoryType::Numeric {
                        range: [0.0, 10.0],
                        step: 0.5,
                    },
                },
                CategoryDefinition {
                    key: "exercised".into(),
                    display_name: "Exercised".into(),
                    description: "".into(),
                    category_type: CategoryType::Boolean,
                },
                CategoryDefinition {
                    key: "sleep".into(),
                    display_name: "Sleep".into(),
                    description: "".into(),
                    category_type: CategoryType::Numeric {
                        range: [0.0, 10.0],
                        step: 0.5,
                    },
                },
            ],
            tags: vec!["practice".into()],
        }
    }

    #[test]
    fn natural_serialization_preserves_types_and_null() {
        let mut scores = BTreeMap::new();
        scores.insert("health".into(), Some(FieldValue::Numeric(0.0)));
        scores.insert("exercised".into(), Some(FieldValue::Boolean(false)));
        scores.insert("missing".into(), None);
        let day = EntryData {
            schema_version: 0,
            date: "2026-12-13".into(),
            scores,
            tags: vec![],
        };

        let yaml = serde_yaml::to_string(&day).unwrap();
        assert!(yaml.contains("health: 0.0"));
        assert!(yaml.contains("exercised: false"));
        assert!(yaml.contains("missing: null"));
    }

    #[test]
    fn validates_numeric_and_boolean_values() {
        let mut scores = BTreeMap::new();
        scores.insert("health".into(), Some(FieldValue::Numeric(7.5)));
        scores.insert("exercised".into(), Some(FieldValue::Boolean(true)));
        let day = EntryData {
            schema_version: 0,
            date: "2026-12-13".into(),
            scores,
            tags: vec![],
        };

        assert_eq!(day.validate(&config()), Ok(()));
    }

    #[test]
    fn zero_false_and_none_are_distinct() {
        let zero = FieldValue::Numeric(0.0);
        let false_value = FieldValue::Boolean(false);
        assert_ne!(Some(zero), None);
        assert_ne!(Some(false_value), None);
    }

    #[test]
    fn computes_overall_from_recorded_numeric_values_only() {
        let mut scores = BTreeMap::new();
        scores.insert("health".into(), Some(FieldValue::Numeric(8.0)));
        scores.insert("exercised".into(), Some(FieldValue::Boolean(false)));
        let day = EntryData {
            schema_version: 0,
            date: "2026-12-13".into(),
            scores,
            tags: vec![],
        };

        assert_eq!(day.overall_score(&config()).unwrap(), Some(8.0));
    }

    #[test]
    fn computes_score_from_selected_numeric_categories() {
        let mut scores = BTreeMap::new();
        scores.insert("health".into(), Some(FieldValue::Numeric(8.0)));
        scores.insert("sleep".into(), Some(FieldValue::Numeric(4.0)));
        let day = EntryData {
            schema_version: 0,
            date: "2026-12-13".into(),
            scores,
            tags: vec![],
        };

        assert_eq!(
            day.overall_score_for_categories(&config(), Some(&["health".into(), "sleep".into()]),)
                .unwrap(),
            Some(6.0)
        );
        assert_eq!(
            day.overall_score_for_categories(&config(), Some(&["health".into()]))
                .unwrap(),
            Some(8.0)
        );
    }

    #[test]
    fn rejects_non_numeric_score_category() {
        let day = EntryData {
            schema_version: 0,
            date: "2026-12-13".into(),
            scores: BTreeMap::new(),
            tags: vec![],
        };

        assert_eq!(
            day.overall_score_for_categories(&config(), Some(&["exercised".into()]))
                .unwrap_err(),
            ValidationError::NonNumericCategory("exercised".into())
        );
    }

    #[test]
    fn rejects_unknown_and_wrong_type_values() {
        let mut scores = BTreeMap::new();
        scores.insert("unknown".into(), Some(FieldValue::Numeric(1.0)));
        let day = EntryData {
            schema_version: 0,
            date: "2026-12-13".into(),
            scores,
            tags: vec![],
        };
        assert_eq!(
            day.validate(&config()),
            Err(ValidationError::UnknownCategory("unknown".into()))
        );

        let mut scores = BTreeMap::new();
        scores.insert("health".into(), Some(FieldValue::Boolean(true)));
        let day = EntryData {
            schema_version: 0,
            date: "2026-12-13".into(),
            scores,
            tags: vec![],
        };
        assert_eq!(
            day.validate(&config()),
            Err(ValidationError::WrongValueType {
                key: "health".into()
            })
        );
    }

    #[test]
    fn rejects_invalid_numeric_values() {
        let mut scores = BTreeMap::new();
        scores.insert("health".into(), Some(FieldValue::Numeric(7.25)));
        let day = EntryData {
            schema_version: 0,
            date: "2026-12-13".into(),
            scores,
            tags: vec![],
        };

        assert!(matches!(
            day.validate(&config()),
            Err(ValidationError::InvalidNumericValue { .. })
        ));
    }
}
