#!/usr/bin/env bash
# Validates the BF01 context receipt. Run from the repo root.
# Usage: check.sh [receipt-path|integration]
# The literal word "integration" (suite name used by the integration runner) validates the default receipt.
set -u
file="${1:-docs/features/BF01/receipt.json}"
if [ "$file" = "integration" ] && [ ! -e integration ]; then file=docs/features/BF01/receipt.json; fi
node -e '
const fs = require("fs");
try {
  const d = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
  const ok = d !== null && typeof d === "object" && !Array.isArray(d)
    && Object.keys(d).sort().join(",") === "project,repository"
    && d.project === "ai-pm" && d.repository === "bmamba-01/AI-PM";
  if (!ok) { console.error("FAIL: receipt is not the exact valid object"); process.exit(1); }
  console.log("OK: receipt valid");
} catch (e) { console.error("FAIL: " + e.message); process.exit(1); }
' "$file"
