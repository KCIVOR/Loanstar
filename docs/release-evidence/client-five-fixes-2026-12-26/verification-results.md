# Verification results — final five-report candidate

December 26, 2026 (Asia/Manila). Base main: `91cd440`. Candidate branch: `codex/client-five-fixes-release`. Production checks were read-only; development database work targeted `ddsvqjaknuniekygpbdr`.

| Check | Result | Evidence / limit |
|---|---|---|
| Clean main baseline, `npm test` | 2,426 tests; 2,412 passed, 5 failed, 9 skipped | Reproduced all five failures before copying the candidate files. Three date fixtures, one workbook assertion, one Windows newline comparison. |
| Final candidate, `npm test` | **2,480 tests; 2,471 passed, 0 failed, 9 skipped** | [Final test log](final-tests.txt). Existing opt-in external renderer/live-template tests remain skipped. Two fresh Word renders were run separately. |
| Strict application type check | Passed | `node node_modules/typescript/bin/tsc -p tsconfig.build.json --noEmit --incremental false --pretty false` passed; the final production build also performs this application type check. |
| Final production build, `npm run build` | **Passed** | [Build log](final-build.txt). Local build used ignored staging environment; deploy source through the production environment, not this `.next` directory. |
| Full default `tsc` including test fixtures | The same 15 baseline errors remain; zero new errors | [Baseline](baseline-typecheck.txt) and [candidate](candidate-full-typecheck.txt). Normalizing source line numbers gives identical error lists. This check is not reported as passing. Build configuration explicitly excludes test fixtures while runtime unit tests still run. |
| Focused ESLint on preparation changes | 0 errors, 3 pre-existing dependency warnings | [Lint log](candidate-lint.txt). The ordinary rate-history click handler was renamed to remove the existing false Hook-name classification. This is not a full-repository lint pass. |
| Advance-payment regressions | Passed | Reject zero/short/excess funding for positive months; preserve amount-only behavior; account for first-month discounts; check CSA/Committee/LRA service paths and SF/SME/Individual; reject mismatched saved values before AR writes. Added tests failed before the guards. |
| Counteroffer transaction, staging | Passed | Successful save and forced constraint failure, stale source status, signed negotiation and execution privileges. Tests run with an outer transaction and rollback. Full workflow/computation snapshots match after forced failure. |
| Template identity | Passed | [Storage comparison](template-render-verification.json): local packaged bytes equal staging's published v5 object, SHA-256 `a3d716c3b73d7b37f9b7e131f4c4ce34e334ae1a75e8ba6665133f20327690e7`. |
| Fresh SF/SME Word renders | 2/2 passed; images inspected | [SF](final-computation-SF.png), [SME](final-computation-SME.png). Real staging loader, redacted identity fields, local output through Gotenberg. No product document rows/uploads. This proves successful rendering and visible layout; it is not a new native-Excel comparison of every displayed figure. |
| Actual CSA browser login | Controls present; signed counteroffer rejected with HTTP 400 | [CSA screenshot](csa-role-fields.png). The screenshot/input smoke preceded the final helper-text/preview refinement; the final code subsequently passed build/tests. No valid financial save was made in this browser run. |
| Prior end-to-end evidence | Retained, not rerun in full | Original workspace `output/e2e-2026-12-22/` and associated checklists. Earlier role/release/PDF passes do not establish a fresh complete final-candidate workflow pass. |

No production migration, template publication, branch push or application deployment occurred. The new counteroffer function was installed on staging; SQL test fixture changes rolled back. Browser test sessions signed out and unsaved edits were discarded. Existing audit/session records were not erased. No setting was changed to switch staging's HTML renderer.

The successful production build followed the last application-code edit. A subsequent test-clock typing adjustment was followed by another complete runtime test run and default type-error comparison; application code was unchanged. Both SQL transaction test runs passed, including the repeat under `service_role`. The reproducible [database test SQL](counteroffer-transaction-tests.sql) ends in a rollback.

Remaining release/acceptance work is listed in the [client release checklist](../../client-five-fixes-release-checklist-2026-12-26.md). The final successful build is application validation, not proof that all legacy test fixtures type-check, all external tests ran, all old calculator differences are fixed, or the production site has deployed.
