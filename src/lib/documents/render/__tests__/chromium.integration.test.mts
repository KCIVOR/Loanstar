import test from "node:test";
import assert from "node:assert/strict";

import { renderTemplateToPdf, hashPdf } from "../index";
import { TABLE_TPL, HEADING_TPL, CTX } from "./chromium-fixtures";

/**
 * Chromium (Gotenberg) renderer — determinism + validity.
 *
 * SKIPPED unless `GOTENBERG_URL` is set, because it needs the deployed service.
 * Run against the dev service:
 *
 *   GOTENBERG_URL=https://loanstar-gotenberg.fly.dev \
 *   GOTENBERG_BASIC_AUTH_USER=loanstar GOTENBERG_BASIC_AUTH_PASS=… \
 *   npm test -- --test-name-pattern="chromium"
 *
 * The pdfmake determinism tests in `render.test.mts` stay as the always-run
 * guarantee for the current default engine; this file is the parallel guarantee
 * for the chromium path. When pdfmake is retired (Phase 6) the render.test.mts
 * ones are deleted and these become the sole coverage.
 */

const LIVE = Boolean(process.env.GOTENBERG_URL);
const opts = { engine: "chromium" as const };


test("chromium: produces a valid PDF", { skip: !LIVE }, async () => {
  const pdf = await renderTemplateToPdf(TABLE_TPL, CTX, opts);
  assert.ok(pdf.length > 1000);
  assert.equal(Buffer.from(pdf.subarray(0, 5)).toString("latin1"), "%PDF-");
});

test("chromium: byte-deterministic across renders", { skip: !LIVE }, async () => {
  const a = await renderTemplateToPdf(TABLE_TPL, CTX, opts);
  await new Promise((r) => setTimeout(r, 50));
  const b = await renderTemplateToPdf(TABLE_TPL, CTX, opts);
  assert.equal(hashPdf(a), hashPdf(b), "identical input must yield identical bytes");
});

test(
  "chromium: determinism holds with interleaved different documents",
  { skip: !LIVE },
  async () => {
    const firstPdf = await renderTemplateToPdf(TABLE_TPL, CTX, opts);
    const first = hashPdf(firstPdf);
    for (let i = 0; i < 4; i += 1) {
      await renderTemplateToPdf(HEADING_TPL, { ...CTX, amount: `${i}` }, opts);
      const againPdf = await renderTemplateToPdf(TABLE_TPL, CTX, opts);
      const again = hashPdf(againPdf);
      assert.equal(again, first, `render #${i} diverged`);
    }
  },
);

test("chromium: different data yields a different hash", { skip: !LIVE }, async () => {
  const a = await renderTemplateToPdf(TABLE_TPL, CTX, opts);
  // TABLE_TPL prints row-scoped amounts, not the unrelated top-level amount.
  const b = await renderTemplateToPdf(TABLE_TPL, { ...CTX, pdcSchedule: [{ checkNumber: "102901", amount: "45,000.00" }] }, opts);
  assert.notEqual(hashPdf(a), hashPdf(b));
});

test("chromium: output differs from the pdfmake engine (proves the switch)", { skip: !LIVE }, async () => {
  const chromium = await renderTemplateToPdf(TABLE_TPL, CTX, opts);
  const pdfmake = await renderTemplateToPdf(TABLE_TPL, CTX, { engine: "pdfmake" });
  assert.notEqual(hashPdf(chromium), hashPdf(pdfmake));
});

/** Initial baseline captured December 26, 2026, after byte-stability fixes.
 * Both PDFs were visually reviewed and their text checked. Changes to renderer,
 * fonts or fixture content require deliberate baseline review; never auto-update.
 * See docs/release-evidence/client-five-fixes-2026-12-26/followup/.
 */
const GOLDEN: Record<string, string> = {
  table: "defd064bd442974b242c83f5a3f4e9762e27b31c79cc222ce041f3905d8e5724",
  heading: "6f0ea66179043b31edfecaddf88cfdfc3cac3f028576a7445a12019e54613404",
};

test("chromium: matches pinned golden hashes", { skip: !LIVE }, async () => {
  const table = hashPdf(await renderTemplateToPdf(TABLE_TPL, CTX, opts));
  const heading = hashPdf(await renderTemplateToPdf(HEADING_TPL, CTX, opts));
  console.log("[chromium golden] table  =", table);
  console.log("[chromium golden] heading=", heading);
  assert.equal(table, GOLDEN.table);
  assert.equal(heading, GOLDEN.heading);
});
