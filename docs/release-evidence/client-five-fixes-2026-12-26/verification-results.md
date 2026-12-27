# Verification results — final five-client-fix candidate

December 26, 2026. Candidate `codex/client-five-fixes-release`, base main `91cd440`. **No push, merge or production deployment/database change.**

Claude change review and fresh browser gap completion: [current review](claude-review/results.md). No additional application code change was needed; all release gates were rerun successfully on the reviewed code.

Current authoritative results: [final follow-up record](followup/results.md) and [machine-readable summary](followup/check-summary.json).

| Gate | Final result |
|---|---|
| Full suite with all external/optional checks enabled | **2,543 passed; zero failed; zero skipped, twice** |
| Full default TypeScript including test fixtures | **Passed, zero errors** |
| Production build with default type checking | **Passed** |
| Strict ESLint across all changed candidate code/scripts | **Passed, zero errors and zero warnings** |
| Actual egolite workflow and ledger checks | Original SF/SME complete releases plus follow-up calculator/template retests passed |
| Formerly optional golden and live template round-trip checks | Both executed and passed; no TODO baseline or counted-as-pass skip |
| Template issues | Corrected, published on staging as new versions, verified in actual LRA PDFs and current-source Chromium renders |

Run all enabled tests using `npm run test:client-five-fixes:live`. The ordinary environment-free `npm test` profile still gates network tests; it alone is not the release gate. Current logs, figures, screenshots, baselines and exact limits are linked in the follow-up record. [Original browser record](completion/browser-results.md) retains the earlier full financial workflows and the now-superseded template findings.

All 15 former fixture type errors are fixed; the temporary test-excluding build configuration was removed. Source assertions remain meaningful, including 57 tests converted from obsolete Vitest files to the native runner. No application type checks were disabled.

The original SQL [transaction checks](database-verification.json) and [rollback script](counteroffer-transaction-tests.sql) remain valid evidence for atomic counteroffer behavior. The packaged Word [byte comparison](template-render-verification.json) remains valid. All earlier runtime/type/lint/render logs outside `followup/` are dated historical evidence where superseded, including the former 15 errors, 3 warnings, optional skips and wrong template headings/blank deductions. They must not be presented as current failures or current output.

Production approval, exactly two reviewed migrations, the final-sheet Word template plus three corrected HTML template versions, main push/deployment and deployed smoke verification remain pending. Review the [handover](../../handover-5-client-fixes-to-main-2026-12-26.md) and [client checklist](../../client-five-fixes-release-checklist-2026-12-26.md). Staging checks are not a claim of absolute correctness, native Excel parity beyond scope, production deployment or client acceptance.
