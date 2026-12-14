---
schemaVersion: 1
date: "2026-11-29"
scores:
  overall: 7
  health: 8
  relationship: 6.5
  social: 5
  work: 7.5
tags: [week-start]
---

# Test Case: Week Boundary - Sunday Start Across Month

**Purpose:** Tests week calculation for Sunday-start weeks crossing month boundaries.
**Scenario:** Entry dated November 29, 2026 (Sunday) - the start of a week that crosses into December.
**Expected:** Should correctly identify this as part of the Nov 29 - Dec 5 week, enabling proper weekly aggregation across folder boundaries.

Sunday entry - this week crosses the month boundary (Nov 29 to Dec 5).