# BF01 – Verify project context receipt

## Scope
Docs-only example. No application changes, no secrets, no external packages, no UI.

## Receipt
`docs/features/BF01/receipt.json` contains exactly two fields:

```json
{"project": "ai-pm", "repository": "bmamba-01/AI-PM"}
```

## Checker
`docs/features/BF01/check.sh` is a deterministic CLI check run from the repo root, written in bash with Node built-ins only.

- No args: validates the default receipt `docs/features/BF01/receipt.json`.
- First arg is a path: validates that fixture instead.
- Exit 0 only for the exact valid object.
- Exit non-zero for wrong `project`, wrong `repository`, extra fields, missing fields or malformed data.

## Tests
Positive:
- P1: default receipt (no args) exits 0.
- P2: a fixture equal to the exact valid object exits 0.

Negative:
- N1: wrong `project` exits non-zero.
- N2: wrong `repository` exits non-zero.
- N3: extra field exits non-zero.
- N4: malformed JSON exits non-zero.

## Acceptance criteria
- The receipt has exactly `project="ai-pm"` and `repository="bmamba-01/AI-PM"`.
- All positive and negative tests above behave as stated.
- No files outside `docs/features/` change.

## Status
Planned only. The receipt and checker are not implemented by this work order's planning step.
