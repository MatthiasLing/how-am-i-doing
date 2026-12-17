use haid_core::{
    parse_entry, CategoryDefinition, CategoryType, Config, FieldValue, ValidationError,
};

fn config() -> Config {
    Config {
        schema_version: 0,
        categories: ["health", "relationship", "social", "work"]
            .into_iter()
            .map(|key| CategoryDefinition {
                key: key.into(),
                display_name: key.into(),
                description: "".into(),
                category_type: CategoryType::Numeric {
                    range: [0.0, 10.0],
                    step: 0.5,
                },
            })
            .collect(),
        tags: Vec::new(),
    }
}

#[test]
fn valid_entry_fixtures_parse_and_validate() {
    let config = config();
    let fixtures = [
        include_str!("../../../test/test-data/entries/2026/11/2026-11-29.md"),
        include_str!("../../../test/test-data/entries/2026/12/2026-12-13.md"),
        include_str!("../../../test/test-data/entries/2026/12/2026-12-16.md"),
    ];

    for fixture in fixtures {
        parse_entry(fixture, &config).expect("fixture should contain valid YAML front matter");
    }
}

#[test]
fn zero_and_null_are_preserved_in_entry_fixture() {
    let entry = parse_entry(
        include_str!("../../../test/test-data/entries/2026/12/2026-12-16.md"),
        &config(),
    )
    .expect("fixture should contain valid YAML front matter");

    assert_eq!(
        entry.data.scores.get("health"),
        Some(&Some(FieldValue::Numeric(0.0)))
    );
    assert_eq!(entry.data.scores.get("relationship"), Some(&None));
}

#[test]
fn unknown_category_fixture_fails_validation() {
    let result = parse_entry(
        include_str!("../../../test/test-data/entries/2026/12/2026-12-17.md"),
        &config(),
    );

    assert!(matches!(
        result,
        Err(haid_core::EntryParseError::Validation(
            ValidationError::UnknownCategory(ref key)
        )) if key == "unknown_category"
    ));
}

#[test]
fn malformed_score_fixture_fails_to_parse() {
    let result = parse_entry(
        include_str!("../../../test/test-data/entries/2026/12/2026-12-18.md"),
        &config(),
    );

    assert!(result.is_err());
}

#[test]
fn missing_schema_version_fixture_fails_to_parse() {
    let result = parse_entry(
        include_str!("../../../test/test-data/entries/2026/12/2026-12-19.md"),
        &config(),
    );

    assert!(result.is_err());
}

#[test]
fn markdown_body_is_preserved() {
    let entry = parse_entry(
        include_str!("../../../test/test-data/entries/2026/12/2026-12-13.md"),
        &config(),
    )
    .expect("fixture should contain valid YAML front matter");

    assert!(entry.body.contains("**editor schema**"));
    assert!(entry.body.contains("[Sam](https://example.com)"));
}

#[test]
fn crlf_markdown_body_is_preserved() {
    let source =
        include_str!("../../../test/test-data/entries/2026/12/2026-12-13.md").replace('\n', "\r\n");
    let entry = parse_entry(&source, &config()).expect("CRLF entry should parse");

    assert!(entry.body.contains("**editor schema**"));
}

#[test]
fn near_match_frontmatter_delimiter_is_rejected() {
    let source = "---\nschemaVersion: 0\ndate: '2026-12-13'\nscores: {}\n---extra\nbody";

    assert!(matches!(
        parse_entry(source, &config()),
        Err(haid_core::EntryParseError::MissingFrontmatter)
    ));
}

#[test]
fn missing_frontmatter_fails_to_deserialize() {
    assert!(matches!(
        parse_entry("# Entry\n\nBody", &config()),
        Err(haid_core::EntryParseError::Yaml(_))
    ));
}
