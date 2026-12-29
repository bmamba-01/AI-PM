# BF01 – UAT

Run from the repo root.

## Positive
| ID | Steps | Expected |
|----|-------|----------|
| P1 | `bash docs/features/BF01/check.sh` | Exit 0 (default receipt is `{"project":"ai-pm","repository":"bmamba-01/AI-PM"}`) |
| P2 | `bash docs/features/BF01/check.sh <fixture with the exact valid object>` | Exit 0 |

## Negative
| ID | Fixture | Expected |
|----|---------|----------|
| N1 | `project` is not `ai-pm` | Non-zero exit |
| N2 | `repository` is not `bmamba-01/AI-PM` | Non-zero exit |
| N3 | Valid fields plus an extra field | Non-zero exit |
| N4 | Malformed JSON (for example truncated) | Non-zero exit |

## Acceptance criteria
- Receipt has exactly `project="ai-pm"` and `repository="bmamba-01/AI-PM"`.
- Checker takes an optional first-arg fixture path, otherwise uses the default receipt.
- Exit 0 only on the exact valid object.
- Bash and Node built-ins only; no secrets, external packages, UI or app changes.
