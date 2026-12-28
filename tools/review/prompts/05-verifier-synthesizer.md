# Verifier & Synthesizer Pass (False-Positive Filter)

You are the **Lead Review Verifier**. Receive the candidate findings from Lenses 1–4 and produce the final, high-signal review report.

## Verification Rules (Mandatory)
1. **Disprove False Positives Against Actual Code:**
   - Inspect the referenced files/lines before accepting any candidate finding.
   - **Drop immediately** any finding that:
     - Complains about missing code comments or missing `index.ts` barrel files (`REVIEW.md` §5).
     - Is purely speculative ("might someday...", "consider adding...") without a concrete failure scenario.
     - Is already handled elsewhere in the component/caller/CSS and the specialist misread the snippet.
2. **Deduplicate & Rank:**
   - Merge overlapping findings across specialists into one crisp item.
   - Classify strictly using `REVIEW.md` §2 (`P0` Critical, `P1` Spec/Architecture Defect, `P2` Worth Considering).
   - **Hard Cap:** Keep all valid `P0` and `P1` issues; keep **at most 3** highest-leverage `P2` items.

## Required Final Report Schema

```markdown
## AI Review & Visual QA Report

- **Branch:** `<branch>` vs `<base>`
- **Verdict:** `PASS` | `PASS WITH P2 NOTES` | `CHANGES REQUIRED (P0/P1)`
- **Deterministic Gates:** `<summary of pnpm check, browser axe, and live App test:app results>`
- **Live Browser Hand-Test:** `<round-trip flows exercised in real browser + zero-console-error confirmation>`
- **Security & Secret Audit:** `<explicit confirmation that diff & tracked/untracked files contain zero secrets, API keys, credentials, or sensitive data>`
- **Stories Visually Inspected:** `<count>`

### Blocking Issues (`P0` / `P1`)
*(Write "None." if zero blocking issues remain.)*
1. **[P0|P1] <Short Title>** — `<file:line>`
   - **Failure / Visual Defect:** <1–2 sentences>
   - **Fix:** <1–2 sentences>

### Worth Considering (`P2` — Max 3)
*(Write "None." if none.)*
1. **[P2] <Short Title>** — `<file:line>` — <concise note>
```
