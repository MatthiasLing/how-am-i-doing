---
schemaVersion: 1
date: "2026-12-17"
scores:
  overall: 6.5
  health: 7
  relationship: 8
  social: 4.5
  work: 5
  unknown_category: 9
tags: [testing]
---

# Test Case: Schema Validation - Unknown Keys

**Purpose:** Tests schema enforcement for unknown category keys.
**Scenario:** Entry contains a score key "unknown_category" that is not defined in the schema configuration.
**Expected:** Should fail validation with error indicating unknown_category is not a valid score category.

Entry with an unknown score key that should be flagged during validation.