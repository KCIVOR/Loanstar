# Five client fixes — independent verification handover (2026-12-26)

**December 27 release update:** approved changes are now on main and deployed to Vercel Production. Both required migrations are applied; final computation Word v2 and Disclosure Word v13 are published. Production checks were read-only apart from the authorized new template versions. The following December 26 notes are historical. [Production release record](client-five-fixes-production-release-2026-12-27.md).

Status: **READY FOR RELEASE REVIEW — not pushed or production-verified.**
Branch `codex/client-five-fixes-release` (local only), base main `91cd440bc1788dd6ac77314a075621a09db59e08`.
Nothing was pushed, merged, deployed or applied to production. All verification used the staging Supabase project (`ddsvqjaknuniekygpbdr`) and the staging app only.

## Follow-up verification — remaining gaps completed

Claude's application changes (`d07ddf8`, manifest/handover `f6b2a82`) were independently reviewed and retained. No further application defect or code fix was found. [Fresh review evidence](release-evidence/client-five-fixes-2026-12-26/claude-review/results.md) records:

- Both SF and SME Disclosure PDFs inspected across all four pages; the SME file was also viewed on both pages in egolite's native PDF viewer. The reported amount-column shift was not reproduced; numeric row/border measurements agree with visual review.
- Fresh QA7 disclosed-state and borrower-online counteroffers completed through CSA resubmission, old-vote clearing, fresh Committee approval, redisclosure, borrower confirmation and correct LRA handoff.
- Current release gates rerun: **2,543 passed / 0 failed / 0 skipped**, full default types/build and strict changed-file lint all passed.

This follow-up supersedes the original run's two untested entry points and uninspected Disclosure layout. Main and production remain unchanged; no push occurred.

## What the independent verification covered

| # | Criterion | Result |
|---|---|---|
| 1 | Final computation sheet, SF and SME | PASS — fresh sheets reconcile (SF net 45,564.98; SME net 53,970.00) |
| 2 | CSA "In negotiation" count equals its filter | PASS — 2 / 2 / 1 across approved, disclosed, signed |
| 3 | CSA counteroffer (approved state) | PASS — wrong advance amounts rejected with no DB change; valid offer leaves one active unsigned version, clears votes, returns to Committee; signed/active files refused with 400 |
| 4 | Advance payment through release | PASS — installments 1–2 paid once; balance 98,298.72 = 137,618.22 − 39,319.50; AR ledger, Collector record-payment, Move of Payment, Remedial view agree |
| 5 | Account opening | PASS — LRA recalculation requires a reason; voucher shows code 5003015 and a separate Account Opening line |
| 6 | Lint follow-up | PASS — after this handover's fix, no suppressions remain in the two application pages |
| 7 | Templates | PASS — HTML and DOCX hashes match the manifests |
| 8 | Optional checks | PASS — goldens, determinism, live template round trip, no skips |

Final commands on the committed tree: `npm run test:client-five-fixes:live` 2,543 pass / 0 fail / 0 skipped; `tsc --noEmit --incremental false` clean; `npm run build` clean; eslint on changed files with `--max-warnings 0` clean; `git diff --check` clean.

## Change made during verification

The two existing `eslint-disable-next-line react-hooks/set-state-in-effect` lines were removed from `src/app/csa/applications/[id]/page.tsx` and `src/app/lra/applications/[id]/page.tsx`. Each effect now starts `load()` from a `setTimeout(..., 0)` and clears the timer on cleanup. Both pages were load-checked in the browser afterwards.

## Known items (not blockers)

- **1-centavo display difference.** Deduction lines can differ from `total_deductions` by 0.01 (for example 58,309.35 vs 58,309.36 on the Disclosure). This mirrors the SF workbook (`SEAMAN (offset)` F18 sums unrounded amounts and rounds once; F9 admin cost is unrounded). The code in `src/lib/computation/sf.ts` matches the workbook. Do not change it unless the client asks for lines that add up exactly.
- **Golden hashes are self-pinned** by the author after changing `deterministic.ts`; they prove stability, not correctness.
- **Cosmetic:** on the SME final sheet, right-aligned numbers touch neighbouring labels.
- **Follow-up PASS:** the original Disclosure concern came from text extraction. Actual SF/SME PDFs were subsequently inspected on every page and their amount-column/row coordinates verified; no shift or clipping was reproduced.
- **Follow-up PASS:** the originally untested disclosed (awaiting confirmation) and borrower-online entry points were completed on fresh QA7 fixtures, including fresh approval, disclosure, borrower signing and LRA handoff.
- `tmp/` is already tracked on main; not a candidate defect.

## Staging data left behind (do NOT carry to production)

- Applications `QA6-20261226-SF` and `QA6-20261226-SME` with computations, votes and 8 QA-sample documents (marked "NOT A SIGNED LOAN DOCUMENT").
- QA6 SF went through release to an AR account (masterlist `7beacd2b-be5a-49c5-8bf5-e7c3c7e06061`), assigned to UAT Collector and turned over to UAT Remedial. PDC check numbers 1001–1007 were entered.
- QA6 SME is untouched at status approved.
- Extra final-sheet `rendered_documents` rows exist on the QA5 SF/SME files.

Additional follow-up data retained: `QA7-20261226-SF-DISCLOSED` and `QA7-20261226-SME-ONLINE`, both now LRA Pending with signed QA computations and one fresh Committee vote. No release file or financial account was created for them. Audit/status history, versions and in-app notifications remain. Existing signed QA5/QA6 documents were only read; stored PDF hashes/signature timestamps were verified unchanged.

## Still required before production (needs the owner's approval)

1. Owner approval to touch production.
2. Apply the two migrations: `20261221120000_advance_paid_installments.sql` and `20261225232510_atomic_csa_counteroffer.sql`.
3. Publish the final-sheet v5 DOCX and the three HTML template versions (hashes in `release-manifest.json`).
4. Push the branch to main and deploy.
5. Production smoke checks: final sheet, CSA In-negotiation count, counteroffer, advance payment at release, account opening.

Production Supabase (`acopcwlhkovssjnrqygk`) was never read or changed in this verification.
