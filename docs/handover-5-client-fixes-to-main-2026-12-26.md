# Handover: five client reports to main — corrected release candidate

**December 27 release update:** promotion is complete; the earlier pending/no-push instructions below are historical. [Production release and verification](client-five-fixes-production-release-2026-12-27.md) records the main push, successful automatic deployment, exact migration receipts and production Word template preservation/publication.

Updated December 26, 2026 (Asia/Manila). This replaces the earlier audit-only instructions. See [the client release checklist](client-five-fixes-release-checklist-2026-12-26.md) for per-report implementation, evidence and outstanding acceptance checks.

Final follow-up is complete: **2,543 tests pass with zero skips, full default type check/build pass, strict changed-file lint has zero warnings.** Both formerly optional checks executed. The remaining template issues are fixed on staging. See [final follow-up](release-evidence/client-five-fixes-2026-12-26/followup/results.md) and [Claude verification prompt](claude-verify-five-client-fixes-prompt-2026-12-26.md).

Latest verification: [Claude code review and completed browser gaps](release-evidence/client-five-fixes-2026-12-26/claude-review/results.md). Claude's two startup-effect changes are retained, with no further application fix required. Disclosed and borrower-online counteroffers now have fresh full approval/signing/LRA-handoff evidence; both Disclosure layouts were visually inspected. Current tests/types/build/strict lint pass. No push or production change.

## Current boundary

- Candidate: `codex/client-five-fixes-release`, isolated at `.worktrees/client-five-fixes-release`, based on main `91cd440`.
- Original staging checkout is preserved, including its unrelated edits. Production branch and database have not been changed.
- Remote refs were read directly: main `91cd440`, staging `780e55b`; their committed difference is documentation only.
- The original 39 files were copied selectively, then corrected. The final candidate also contains regression coverage, test-fixture repairs, full default type checking, renderer and saved-date corrections, this checklist, a packaged template and minimized evidence. **The old 39-file list is not the complete final release.** Use the [release manifest](release-evidence/client-five-fixes-2026-12-26/release-manifest.json).
- Local validation uses **staging** environment variables. Do not deploy the local `.next` output or copy `.env.local` into production. The production pipeline must build the reviewed source using its own production environment.

## Scope

The client reports are **2 through 6**. Report 3 has count and counteroffer sub-fixes; reports 4 and 5 concern the same advance-payment feature. Report 1 (No PDC) is not built and is excluded.

1. Final Computation Sheet: one active set of figures in the client's three-section print layout, with SF/SME variants. It is not a single-column layout.
2. CSA negotiation: approved files count under In negotiation; unsigned approved terms can be recalculated and returned to Committee for new votes.
3. Advance payment: amount input, monthly first-N-paid behavior, net deduction, ledger credit and voucher line `5003015`. The deducted amount must match the selected installments including discounts, and is checked before save and before AR creation. Amount-only deductions with zero months settle no installments.
4. Account opening: typed amount, save/clear behavior and corrected Seafarer Net less security solving.
5. Client-workbook centavo alignment is included where needed for these calculations. The seven previously identified broader calculator differences remain unresolved; this release is not full Excel parity or client acceptance.

## Database changes: TWO migrations

| Repository file | Purpose | Current staging receipt | Production status |
|---|---|---|---|
| `supabase/migrations/20261221120000_advance_paid_installments.sql` | Nonnegative `advance_paid_amount numeric(14,2) not null default 0` on schedules | `20261220223317`, name `advance_paid_installments` | Column and migration absent at preflight |
| `supabase/migrations/20261225232510_atomic_csa_counteroffer.sql` | Service-role-only, security-invoker function to save computation and reset workflow/votes in one transaction | `20261225232745`, name `atomic_csa_counteroffer` | Function absent at preflight |

Apply both exact reviewed SQL files **before deploying the candidate code**. Existing code remains compatible with the additive changes. JSON deductions require no separate columns. No RLS policy is widened and no new environment variable is introduced.

The hosted migration tool records its own timestamp, so receipt versions differ from the local filenames. Preserve and check the explicit version/name/content mapping; do not invent history equality, blindly replay migrations, rename historical files, or run a blanket `supabase db push` across the unrelated migration backlog. When applying to production, prefer a controlled migration runner that preserves repository versions; if the tool assigns a timestamp, record that receipt alongside the reviewed SQL and resolve the history mapping deliberately before later CLI deployments.

Counteroffer migration was applied **only to staging** during this preparation. Successful-save, failed-insert rollback, stale-status and signed-negotiation database assertions passed. The test transaction was rolled back. `anon` and `authenticated` cannot execute the function; `service_role` can. Existing unrelated advisor findings were not changed by this release.

## Template and rendering

The release artifact is [final-computation-sheet-v5.docx](release-assets/final-computation-sheet-v5.docx), 153,747 bytes, SHA-256 `a3d716c3b73d7b37f9b7e131f4c4ce34e334ae1a75e8ba6665133f20327690e7`. This preparation downloaded staging's published Word asset and verified byte-for-byte equality. Fresh SF and SME PDF renders succeeded using the candidate's real staging context loader and Gotenberg. The completion run also generated actual test-loan documents through the authenticated browser; those staging test artifacts are retained and separately identified in the checklist.

Production currently publishes HTML v1 for `final_computation_sheet`. Upload the packaged Word file through Admin as a **new production-local draft version**. The next production version number need not be 5; do not reuse staging template/version IDs or storage paths. Preview with the matching candidate and publish in coordination with its code deployment. Keep production v1 for rollback.

Production `doc_render_engine` was read and is `chromium`; its Gotenberg URL is configured. Endpoint health, credentials in the deployed runtime and an actual production render remain smoke checks. Staging remains `pdfmake`; no shared render setting was changed. Word templates use Gotenberg's LibreOffice route regardless of the HTML engine setting. The actual missing `logo.png` cause observed in this candidate was corrected by resolving the bundled logo in the renderer. Both QA release packets now generate on unchanged staging pdfmake. Production Chromium rendering and deployment still require smoke verification.

Three additional HTML template publications are now part of the approved release scope: [Cash Voucher, Check Voucher and Disclosure Statement assets](release-assets/client-five-fixes-html/manifest.json). New staging versions are respectively v2, v2 and v6; prior versions are retained. Publish new production-local drafts using that environment's own identities/numbers. Verify the target's current legal-body diff before applying; preserve intervening changes. Publish with the matching code because Disclosure's total also changed. No new schema migration was added by this follow-up.

## Validation and limits

[Final verification results](release-evidence/client-five-fixes-2026-12-26/verification-results.md) and [browser completion evidence](release-evidence/client-five-fixes-2026-12-26/completion/browser-results.md) record the current results.

All 15 full-default TypeScript errors were repaired. The temporary `tsconfig.build.json` workaround and Next override were removed. The default type check and production build include test fixtures; type checking is enabled. Three obsolete Vitest files now use the repository's native test runner, preserving their assertions and executing 57 previously omitted tests.

Fresh staging browser work completed CSA counteroffer → new Committee votes/approval → CSA disclosure → borrower confirmation → LRA documents/signing → briefing → release/close → Accounting. Advance credits and balances were checked in Accounting, Collector payment/move screens, borrower and Remedial. Saved/cleared deductions and revised LRA documents were checked. See the completion record for exact fixtures, amounts and scope.

The browser-discovered logo and SME saved-date issues and live Chromium reproducibility issue are fixed with regressions. Signed QA packets produced before the saved-date fix remain immutable evidence; corrected final-context PDFs and fresh unsigned source states verify the revised output without altering signed history. No claim is made that old signed PDFs were silently repaired.

The final code must be rechecked if changed. Both formerly optional checks and all 3 warning repairs are complete; the entire live-enabled suite passes twice with zero skips. Native Excel recalculation, broader historic calculator differences and client sign-off remain outside the completed checks. Production migrations, template publication, push and deployment remain pending. Dedicated staging fixtures and sample prerequisite files are retained; no real customer balances were edited.

## Excluded changes

Do not copy quick-login UI, seed-account helpers, ESTRADA rate changes, nine historical production-reconciliation SQL files, unrelated scripts, debug/test output, environment files or arbitrary original-worktree documentation. The two existing test files formerly excluded by the earlier handover now have narrowly scoped deterministic test-harness repairs in the candidate; take the candidate versions, not all original-worktree edits.

## Release order — after approval

1. Review the final candidate and manifest; confirm the recorded tests/build are from its final code. Recheck origin/main and the production prerequisites for drift.
2. Confirm the production deployment environment targets `acopcwlhkovssjnrqygk`, not the candidate's local staging environment. Do not copy local secrets or compiled staging assets.
3. Apply only the two reviewed migrations to production and verify column type/default/check, function definition and grants, and migration receipts. Do not backfill historical installments or recalculate existing loans as part of this release.
4. Upload the packaged Word template and three corrected HTML assets as drafts; verify bytes/body diff and preview. Retain the old published versions.
5. Merge/push the reviewed candidate to main when authorized, and deploy through the existing production pipeline. Publish the new Word and HTML versions with their matching deployed code.
6. Smoke-test production with the allowed test record: CSA count/filter, unsigned counteroffer to Committee with cleared votes, reapproval/disclosure, signed-file rejection, account-opening and advance save/reload, advance funding consistency, generated SF/SME sheets, and a controlled release/ledger check if authorized. Read-only checks alone cannot prove paid-installment creation.
7. Mark production tasks complete only after the application deployment, template publication and smoke evidence are verified. A Git push, a migration receipt or an earlier staging pass alone is insufficient.

## Rollback

Revert the application release and republish production's prior Word and three HTML template versions. Leave the additive column and unused counteroffer function installed unless there is a separately reviewed reason to remove them. Never drop `advance_paid_amount` as an automatic rollback: nonzero paid-installment credits are financial data and must remain available to compatible readers or an explicit reconciliation plan. Reverting code does not undo applications already returned to Committee or advances already applied.
