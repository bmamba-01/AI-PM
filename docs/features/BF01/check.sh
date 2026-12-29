#!/usr/bin/env bash
# Validates the BF01 context receipt. Run from the repo root.
# Usage: check.sh [unit|integration|receipt-path]
# No argument, "unit" and "integration" are aliases for the default receipt; any other argument is a fixture path.
set -u
case "${1:-}" in
  ""|unit|integration) file=docs/features/BF01/receipt.json ;;
  *) file="$1" ;;
esac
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
