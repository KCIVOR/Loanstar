# Five client reports: verified release candidate

**December 27 release update:** approved production promotion is complete. Main was pushed, Vercel automatically deployed it, the two migrations are verified and required Word templates are published with previous versions retained. The December 26 preparation status below is historical. [Production evidence and remaining acceptance boundaries](client-five-fixes-production-release-2026-12-27.md).

Updated December 26, 2026 (Asia/Manila). Candidate: `codex/client-five-fixes-release`, isolated in `.worktrees/client-five-fixes-release`, based on main `91cd440`. All development database work targets **staging `ddsvqjaknuniekygpbdr`**. Main Git and production Supabase have not been changed. **Do not push yet.**

The scope is reports **2, 3, 4, 5 and 6** in the original December 3–4 client checklist. Report 3 has count and counteroffer corrections; reports 4 and 5 concern the same advance-payment feature. Report 1, No PDC, is excluded. The existing ATM surrender path used in QA is not a new No PDC implementation.

Current final gates: **2,543/2,543 tests pass with every optional check enabled (zero skips), full default types/build pass, strict changed-file lint has zero warnings.** [Final follow-up evidence](release-evidence/client-five-fixes-2026-12-26/followup/results.md) supersedes earlier warning/skip/template-issue notes. [Claude verification prompt](claude-verify-five-client-fixes-prompt-2026-12-26.md) is prepared for independent egolite review.

Claude's later timer-loading changes and the remaining Disclosure/counteroffer browser gaps have also been [independently checked](release-evidence/client-five-fixes-2026-12-26/claude-review/results.md). Both fresh entry points completed the entire new vote/disclosure/borrower-signing/LRA handoff; the Disclosure shift was not reproduced. No further application code fix was required.

## Client checklist

| Report | Corrected behavior | Current verification |
|---|---|---|
| 2 — Final Computation Sheet | One active computation in the client's Terms/Interest, Deduction and Summary layout, with separate SF/SME variants. Saved payment dates, account opening and advance amounts reach the printout. | Fresh browser-generated SF/SME sheets; final loader renders after the saved-date correction; both one-page PDFs visually inspected. A fresh SME packet and sheet were generated through the rebuilt app after the date fix. SF: account opening 4,500; advance 38,000; net 45,564.98. SME: account opening 4,250; advance 39,780; net 53,970. Payment dates agree with the saved schedule. |
| 3a — In negotiation | Approved files awaiting negotiation/disclosure appear in the shared count/filter. | Actual CSA approved queue: both dedicated QA files appear; count is 2, including after one file is disclosed, with no duplicate count. |
| 3b — CSA counteroffer | Unsigned approved terms can be recalculated. Computation, disclosure reset, return to Committee and removal of old votes are atomic. | Actual CSA counteroffers for SF/SME; old votes removed, one active unsigned computation, pending disclosure; actual Committee fresh votes/reapproval, CSA redisclosure and borrower confirmation. Pending Committee terms cannot be signed from the borrower portal. SQL failure/rollback and signed-file guards also verified. Rebuilt-app entry-point tests after disclosure and after a borrower online counteroffer also return to Committee with zero old votes and one unsigned active computation. |
| 4 — Advance payment | Staff can enter an amount and the first N monthly installments to settle. The deducted amount must match those installments, including discounts. | Browser rejected zero funding for 2 SF months with required amount 38,000. Committee cleared/saved/restored the fields. Two complete staging releases created 6 rows each, the first 2 paid: SF credits 38,000 and balance 76,000; SME credits 39,780 and balance 79,560. Accounting, Collector payment/move screens, borrower and Remedial ledgers show matching credits. |
| 5 — Advance screenshot | Supporting evidence for report 4. The voucher uses account code `5003015`. | Actual SF Check Voucher and SME Cash Voucher generated/downloaded; correct code and advance amounts verified. |
| 6 — Account opening | Enter, save and clear the amount; it reduces proceeds. SF Net less security no longer grosses up principal for other deductions. | Actual CSA/Committee save-clear-reload; LRA changed SF from 5,800 to 4,500 with a reason, reloaded and regenerated the sheet. Principal stays 100,000; proceeds rise by 1,300. Automated engine/payload regressions cover the corrected solving behavior. |

The first-N-months rule was previously chosen by the user, not supplied by the client's Excel. Amount-only entries with zero months remain deductions and settle no installments. Months are unavailable for non-monthly schedules and must be less than the term. Changes to terms, rates or discounts require the advance to match again; release validates the actual schedule before Accounting writes.

## Preparation corrections

- All **15 default TypeScript errors are fixed** in test fixtures/imports/assertions. Three obsolete Vitest files were converted to the repository's native test runner, preserving their assertions and adding 57 formerly unexecuted tests to `npm test`.
- Removed `tsconfig.build.json` and its Next configuration override. Both the build and standalone type check use the full default configuration, including tests. Type checking is enabled.
- Advance funding is checked before replacing a computation and before creating Accounting data. The initial account insert stores the reduced balance directly.
- Counteroffer save/reset runs in one transaction; forced insert failure restores computation, status, disclosure and votes. The API retains both permission checks; the function is service-role-only with invoker security.
- Real release generation exposed relative `logo.png` references in published HTML templates. The PDF renderer resolves those references to the bundled logo; the regression failed before the fix. Staging's renderer setting remains `pdfmake`.
- Repeated live Chromium renders exposed varying accessibility node IDs. Normalization preserves unique accessibility links, byte lengths and page content while stabilizing the generated IDs. Live reproducibility tests now pass.
- Fresh SME sheet review exposed dates independently recomputed using Seafarer rules. BLRI/document context now uses the stored first-payment date, retaining the existing fallback only for legacy rows without one. New regression failed before the fix; final SME dates are 08/10/2026–01/10/2027, matching Accounting.
- LRA hydrates saved path/ATM fields with the network response instead of a separate state-copy effect. Claude removed the two earlier CSA/LRA startup-effect lint exceptions; the scheduled initial loads have timer cleanup and passed fresh load/reload checks. All three calculator dependency warnings are now fixed without new suppressions; actual Committee refresh/save/reload behavior was verified.

## Evidence and checks

See [verification results](release-evidence/client-five-fixes-2026-12-26/verification-results.md), [browser completion record](release-evidence/client-five-fixes-2026-12-26/completion/browser-results.md) and [release manifest](release-evidence/client-five-fixes-2026-12-26/release-manifest.json). The `claude-review` folder contains the latest rerun logs and completed browser gaps; `followup` records the warning/template fixes, and `completion` retains the earlier full-release evidence. Earlier results are historical where superseded.

Both release paths completed in the actual UI: SF With PDC (6 encoded checks and collection confirmation), SME existing ATM surrender path, generated packets, in-branch signing confirmation, briefing, release and close to Accounting. Briefing used the authorized UAT Super Admin because the Briefer test account's known password was invalid; no password/permission was changed. All other role checks used their own accounts.

Dedicated `QA5-20261226-*` records and a separate QA borrower were created on staging. Prerequisite employment-contract and signed-scan uploads were seeded with clearly marked **QA samples, no legal effect**; they are setup data, not evidence of genuine signed documents or an upload-feature test. The generated packets, signing markers, audit entries, assignments, in-app notifications and test account are retained. No pre-existing customer's computation, payment or loan balance was edited. External email delivery was already disabled and was not enabled.

The SF QA account was manually assigned to Remedial **after** verifying its original current bucket and Collector views. This tests role visibility and ledger consistency, not automatic aging eligibility. No payment or move-of-payment was posted. The observed template issues are now fixed: Cash/Check Voucher labels follow the segment, and Disclosure deduction lines/total use the saved values. Corrected staging versions and actual PDFs are in the final follow-up record; this is not certification of unrelated legal content. Native Excel recalculation, broader historical calculator differences, the client's original 18,067.40/18,067.41 inputs and client layout acceptance are not claimed as complete.

## Production steps — pending approval

The earlier production preflight was read-only: project `acopcwlhkovssjnrqygk`, HTML renderer `chromium`, published final computation template HTML v1; advance column and atomic function absent. Refresh these facts before release.

- [ ] Review/approve this candidate; keep main unchanged until authorization.
- [ ] Apply only the **two exact migrations** in the [handover](handover-5-client-fixes-to-main-2026-12-26.md), checking grants and receipt mapping. No historical backfill/recalculation.
- [ ] Upload [the packaged Word template](release-assets/final-computation-sheet-v5.docx) and the three [corrected HTML templates](release-assets/client-five-fixes-html/manifest.json) as new production-local drafts. Verify current body diffs, preview and publish with matching code; retain prior versions.
- [ ] Merge/push when authorized; build/deploy source with production environment, not local staging `.next` assets or environment files.
- [ ] Verify the deployed production app, renderer and controlled workflow after deployment. A Git push alone does not establish deployment.
- [ ] Obtain final client acceptance of layout and calculation-policy boundaries.

The recorded checks support this tested candidate; they do not establish 100% correctness or production deployment.
