# Five client fixes: production verification

December 27, 2026 (Asia/Manila). Owner-authorized promotion; no destructive production action or client loan workflow test.

## Deployment

- Git Credential Manager authenticated as **KCIVOR**. Normal fast-forward push: `91cd440` → `863e5cfb0d1d25d7f3e569d7e1868c68b3183ddf` on main. Staging branch remains `780e55b037f47cf46f6716cfd8bac45ac3bbd43e`.
- GitHub's existing Vercel integration automatically deployed that exact SHA to **Production**, deployment `8865374557`, status **success** at 2026-12-26 16:34:19 UTC. [Vercel deployment](https://vercel.com/kcivors-projects/loanstar/9tYVP7Z3YLbx9fdny7YwXKhJ4Nta). [Receipt](deployment-863e5cf.json).
- [Live app](https://loanstar.vercel.app) returns HTTP 200. Authentication works and the newly deployed Admin validates the new final-sheet fields and renders the approved Word file. The immutable deployment URL requires Vercel login; no deployment protection was bypassed and direct immutable/alias chunk comparison is not claimed. [Origin check](production-alias-verification.json).
- No application source changed after verified `bc97ca4`; production additions are the narrowly adapted Word asset and release documentation/evidence. Prior candidate gates remain **2,543 tests passed, zero failures/skips, full types/build and zero-warning strict lint**. Those are candidate/staging results, not a production financial workflow test. The production Vercel build succeeded independently.

## Production database

Target **acopcwlhkovssjnrqygk**. Only two reviewed repository migrations applied: `20261221120000_advance_paid_installments.sql` → receipt `20261226160124`; `20261225232510_atomic_csa_counteroffer.sql` → receipt `20261226160126`. Numeric(14,2), default 0, non-null/nonnegative constraint verified. Counteroffer function body matches the reviewed implementation; invoker, empty search path, no anon/authenticated execute, service-role execute verified. No backlog migration push, data backfill, historical recalculation or policy/grant expansion.

## Template publication

| Template | Production result | Prior version |
|---|---|---|
| Final Computation Sheet | Word **v2**, `ea55a3bf-c0c4-4a36-9af9-8a27ec1a9ce0` | HTML v1 retained, archived |
| Disclosure Statement | Word **v13**, `a899f6bb-25f5-4f7c-9d56-7ff0c9453c1b` | Word v12 retained, archived |
| Check Voucher | Existing Word **v4** retained; already supports dynamic segment label/accounting rows | No version change |
| Cash Voucher | Existing Word **v5** retained; already supports dynamic segment label/accounting rows | No version change |

Published through authenticated deployed Admin routes, with persisted publication audit entries verified by an independent production SQL read. There is exactly one published version and no leftover draft for the two updated templates. [Publication receipts](production-template-publication-receipts.json), [independent database verification](production-template-state.json).

Final-sheet stored bytes match SHA256 `a3d716c3b73d7b37f9b7e131f4c4ce34e334ae1a75e8ba6665133f20327690e7`. Disclosure stored bytes match `a14a1f271d4f43bc0c42d3849f7a716e0333c9faafbae082bc1ee3d3fd95cfed`. Production versions/paths are environment-local. [Disclosure asset verification](disclosure-storage-verification.json).

The three staging HTML assets were not blindly substituted for production Word forms. Production vouchers already have the approved dynamic label/accounting rows. The Disclosure adaptation preserves package parts, layout and other wording; ten text-node changes bind approved deductions, label Security Fee, and remove amount-clipping padding. [Exact production delta](../../release-assets/disclosure-statement-production-diff.json). Both SF/SME variants of all three production Word forms were rendered using candidate financial contexts and every page visually reviewed before publication. These are production-template compatibility tests with staging QA inputs, not mutations or new loan documents in production.

Deployed draft and published-template previews return HTTP 200 and parse as one-page PDFs with resolved tags. Every preview page was visually inspected. Admin previews use fixed sample values, so they prove runtime rendering/layout rather than a live loan calculation or reconciliation of the sample constants. [Published preview checks](published-template-preview-checks.json). PDFs here are **sample previews, not signed borrower documents**.

## Read-only browser smoke

Actual egolite production session, authorized Super Admin: CSA negotiation queue and LRA queue APIs returned 200; existing CSA and LRA application pages loaded and reloaded the correct records with computation content and no application error. No fields were edited and no workflow action was submitted. Identities and financial payloads are omitted from exported smoke evidence. [Browser check results](deployed-browser-readonly-smoke.json).

Client loans, payments, balances, signatures, existing generated documents and financial accounts were not edited by this release verification. No production test borrowers, votes, approvals, disclosures, borrower signatures or releases were created. Email enabled, SMS disabled and Chromium renderer settings were left unchanged. Full counteroffer/advance/release workflow evidence remains the earlier isolated staging verification; client/legal acceptance and documented calculation-policy boundaries remain applicable.

The final documentation/evidence commit contains no application change. Its subsequent main SHA and automatic deployment status can be verified in GitHub; the implementation verified above is unchanged.
