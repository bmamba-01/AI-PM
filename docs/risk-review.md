# Risk review queue

Use the offline CLI from the repository root to see which risks need review at a specific date. It reads a JSON array in the [risk register format](../schemas/artifacts/risk-register.schema.json) and does not modify it.

~~~sh
node scripts/risk-review.mjs schemas/fixtures/artifacts/valid-risk-register.json --as-of 2026-07-01
node scripts/risk-review.mjs schemas/fixtures/artifacts/valid-risk-register.json --as-of 2026-07-01 --days 14 --json
~~~

The sample register returns RISK-003, last reviewed on June 15, 16 calendar days before July 1.

- Only `open` and `monitoring` risks appear.
- Age is the difference between `--as-of` and `last_reviewed` in UTC calendar days. If no review date is recorded, the CLI uses `date_identified`.
- Risks with neither date come first with `ageDays` set to `null`. Dated entries follow from oldest to newest. Ties sort by `risk_id`.
- `--days` defaults to 14 and must be a positive integer. A risk exactly at the threshold is included.
- `--json` returns an array with `risk_id`, `owner`, `ageDays` and `risk_statement`. No matches produce an empty array.

Use a nonempty register and provide real dates in YYYY-MM-DD format. Each entry needs a unique, nonempty risk ID, an owner, a risk statement and a recognized status. Invalid arguments or invalid registers produce a nonzero exit code and a diagnostic on stderr.

Run the focused tests with `node --test scripts/risk-review.test.mjs`.
