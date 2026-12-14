---
schemaVersion: 1
date: "2026-12-18"
scores:
  overall: 7.5
  health: "not_a_number"
  relationship: 8
---

# Test Case: Data Type Validation - Malformed Scores

**Purpose:** Tests that non-numeric score values fail parsing.
**Scenario:** Entry contains a score value "not_a_number" which is a string instead of a number.
**Expected:** Should fail validation with error indicating health score must be numeric (0-10).

This entry has a malformed score value that should fail validation.