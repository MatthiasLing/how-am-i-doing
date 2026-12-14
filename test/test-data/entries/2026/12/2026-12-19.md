---
date: "2026-12-19"
scores:
  overall: 5.5
  health: 6
  relationship: 7
  social: 4
  work: 3.5
tags: [old-format]
---

# Test Case: Migration Framework - Missing Schema Version

**Purpose:** Tests backward compatibility and migration for missing schemaVersion.
**Scenario:** Entry is missing the required "schemaVersion" field in frontmatter.
**Expected:** Should trigger migration framework or validation warning, and either auto-migrate to schemaVersion 1 or reject the entry.

Entry missing schemaVersion - should trigger migration or validation warning.