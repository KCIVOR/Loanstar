# Claude independent verification prompt

Copy the prompt below into Claude with access to this workspace and egolite.

---

Independently verify the Loanstar five-client-fix release candidate. Determine whether **100% of the listed acceptance criteria are satisfied**, and actively look for missed cases, regressions and misleading tests. Do not assume the earlier agent's conclusions are correct. Do not promise that software is universally bug-free; distinguish verified results, failures, blocked checks and remaining uncertainty.

Work in:
`C:\Users\Rovick\Desktop\Loanstar System\loanstar\.worktrees\client-five-fixes-release`

Expected branch: `codex/client-five-fixes-release`. Compare its final HEAD against base main `91cd440bc1788dd6ac77314a075621a09db59e08`, including the complete release manifest, not only the latest commit. Check the actual current branch, HEAD and working tree first. The original parent workspace is deliberately dirty; preserve it and all unrelated work.

**Do not push, merge, deploy, publish to production, apply production migrations, or modify production data.** This is an independent verification task. Record findings instead of quietly fixing code, weakening assertions, regenerating golden baselines, or changing shared renderer settings. Local/staging QA uses only project `ddsvqjaknuniekygpbdr`. Production `acopcwlhkovssjnrqygk` is out of bounds for mutations. Verify effective environment and the running checkout before any data-changing test.

Read these files first:

- `AGENTS.md` and the relevant installed guides under `node_modules/next/dist/docs/`.
- `docs/client-five-fixes-release-checklist-2026-12-26.md`.
- `docs/handover-5-client-fixes-to-main-2026-12-26.md`.
- `docs/release-evidence/client-five-fixes-2026-12-26/verification-results.md`.
- `docs/release-evidence/client-five-fixes-2026-12-26/followup/results.md`.
- The release manifest and `docs/release-assets/client-five-fixes-html/manifest.json`.

Use **egolite**, through the `ego-browser` CLI, for actual browser validation. Run `ego-browser skill` and follow its current guide. This is not Playwright. Verify the candidate is served on the expected local port; build and start it if necessary. Use the existing staging test accounts and ignored private fixture files/helpers without displaying passwords, service credentials or signed URLs. If required access is missing, mark the affected check blocked. Do not guess credentials.

Use clearly named QA fixtures. The prior `QA5-20261226-*` records and their exact purposes are in the evidence. Signed/released records are read-only. Make fresh QA files when a workflow requires new signatures or release. Never erase audit history or overwrite signed documents to make a test pass. Do not send external messages or enable notifications. Document all retained test artifacts and financial effects.

Verify these acceptance criteria with fresh evidence:

1. **Final sheet (report 2):** correct SF/SME layout, active figures only, payment dates matching persisted schedules, account-opening and advance lines, reconciled deductions/net. Download actual PDFs, extract values and visually inspect every page. Check both renderer paths where relevant.
2. **Negotiation count (3a):** approved unsigned files appear in the In negotiation count and filter exactly once, including before and after disclosure.
3. **CSA counteroffer (3b):** approved before disclosure, disclosed awaiting confirmation, and borrower online counteroffer entry points. Valid resubmission atomically returns to Committee, clears prior votes/disclosure and leaves exactly one unsigned active computation. Complete fresh vote/approval, redisclosure and borrower signing. Confirm signed files reject changes; failed saves preserve prior state. Check permissions, RPC grants and concurrency/stale-status guards from source and existing transaction tests.
4. **Advance (4/5):** amount/months save, clear and reload across CSA, Committee and LRA; reject insufficient/excess funding and months equal to term; revalidate after term/rate/discount changes. Complete controlled monthly SF and SME releases. First N installments must be paid exactly once, with matching funded credits, outstanding balances, ledgers and voucher code 5003015. Check Accounting, Collector payment/move screens, borrower and assigned Remedial visibility. Do not mistake manual QA turnover for automatic aging proof. Preserve amount-only/zero-month and non-monthly rules.
5. **Account opening (6):** entered/cleared values persist and reduce proceeds correctly. Principal remains correct in Seafarer Net less security mode. LRA changes require a reason and generated documents use the saved values.
6. **Lint follow-up:** all three warnings genuinely resolved, without new suppressions. Confirm identical parent refreshes preserve an unsaved calculator edit, changed saved values hydrate on reload, and dependent schedule/offset controls remain correct.
7. **Templates:** new staging Cash/Check Voucher versions use the correct segment heading. Disclosure prints positive advance/account-opening deductions and reconciles the non-finance total; existing other/previous-loan deductions work, zero values do not invent amounts. Verify both saved HTML and actual generated PDFs. Prior versions and signed history remain intact. Production publication remains pending.
8. **Optional checks now enabled:** pinned golden hashes pass without updating them; repeated and interleaved Chromium renders remain byte-identical. Inspect accessibility owner links, sorted name-tree references/bounds and byte-length/xref validity, not only hashes. Live published-template HTML editor round trips must pass; DOCX versions must verify their real assets rather than treating null HTML as coverage. Ensure the checks are not silently skipped.

Run the real checks and record commands, exit codes and final counts:

```powershell
npm.cmd run test:client-five-fixes:live
node node_modules/typescript/bin/tsc --noEmit --incremental false --pretty false
npm.cmd run build
$candidateFiles = @(git diff --name-only --diff-filter=ACMR 91cd440 HEAD -- '*.ts' '*.tsx' '*.mts' '*.mjs')
npx.cmd eslint @candidateFiles --max-warnings 0
git diff --check 91cd440 HEAD
```

The full live test command must finish with **zero failures and zero skips**. Ordinary `npm test` alone does not complete the external checks. Verify default TypeScript still includes tests, no build exclusions or `ignoreBuildErrors` hide failures, and baseline repairs retain meaningful assertions. Check manifest blobs, evidence links, template asset hashes and absence of credentials/build assets in the candidate. Repeat a failing/intermittent test to diagnose it; do not call it passing because one retry succeeds.

Return a concise readiness verdict, then a table of criteria with PASS/FAIL/BLOCKED, exact inputs/expected/actual results and fresh egolite/PDF evidence. List findings by severity with file/line or template/version references and reproduction steps. Give **NOT READY** if any scoped criterion fails, is blocked or remains unverified. If all pass, say **READY FOR RELEASE REVIEW — not pushed or production-verified**, and separately list the pending production approval/migrations/template publication/deployment/smoke steps. Do not equate staging success with production deployment or absolute 100% correctness.
