---
schemaVersion: 1
date: "2026-12-16"
scores:
  overall: 0
  health: null
  relationship: 5
  social: 3.5
  work: 7
tags: [low-mood]
---

# Test Case: Critical Null vs Zero Distinction

**Purpose:** Tests the critical distinction between null (no entry) and 0 (lowest value).
**Scenario:** Overall score is explicitly set to 0 (lowest valid value), while health has no score at all (null). This tests that the system correctly distinguishes between "user chose lowest value" vs "no data recorded".
**Expected:** Should parse successfully with overall=0 and health=null preserved correctly.

Testing the distinction between null (no entry) and 0 (lowest value). Overall is explicitly 0, health has no score.