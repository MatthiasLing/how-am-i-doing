use haid_core::{CategoryDefinition, CategoryType, Config, Day, FieldValue, ValidationError};

fn config() -> Config {
    Config {
        schema_version: 0,
        categories: ["overall", "health", "relationship", "social", "work"]
            .into_iter()
            .map(|key| CategoryDefinition {
                key: key.into(),
                display_name: key.into(),
                category_type: CategoryType::Numeric {
                    range: [0.0, 10.0],
                    step: 0.5,
                },
            })
            .collect(),
        tags: Vec::new(),
    }
}

fn parse_frontmatter(source: &str) -> Result<Day, serde_yaml::Error> {
    let mut sections = source.split("---");
    sections.next();
    serde_yaml::from_str(sections.next().unwrap_or_default())
}

#[test]
fn valid_entry_fixtures_parse_and_validate() {
    let config = config();
    let fixtures = [
        include_str!("fixtures/entries/2026/11/2026-11-29.md"),
        include_str!("fixtures/entries/2026/12/2026-12-13.md"),
        include_str!("fixtures/entries/2026/12/2026-12-16.md"),
    ];

    for fixture in fixtures {
        let day =
            parse_frontmatter(fixture).expect("fixture should contain valid YAML front matter");
        assert_eq!(day.validate(&config), Ok(()));
    }
}

#[test]
fn zero_and_null_are_preserved_in_entry_fixture() {
    let day = parse_frontmatter(include_str!("fixtures/entries/2026/12/2026-12-16.md"))
        .expect("fixture should contain valid YAML front matter");

    assert_eq!(
        day.scores.get("overall"),
        Some(&Some(FieldValue::Numeric(0.0)))
    );
    assert_eq!(day.scores.get("health"), Some(&None));
}

#[test]
fn unknown_category_fixture_fails_validation() {
    let day = parse_frontmatter(include_str!("fixtures/entries/2026/12/2026-12-17.md"))
        .expect("fixture should contain valid YAML front matter");

    assert_eq!(
        day.validate(&config()),
        Err(ValidationError::UnknownCategory("unknown_category".into()))
    );
}

#[test]
fn malformed_score_fixture_fails_to_parse() {
    let result = parse_frontmatter(include_str!("fixtures/entries/2026/12/2026-12-18.md"));

    assert!(result.is_err());
}

#[test]
fn missing_schema_version_fixture_fails_to_parse() {
    let result = parse_frontmatter(include_str!("fixtures/entries/2026/12/2026-12-19.md"));

    assert!(result.is_err());
}
