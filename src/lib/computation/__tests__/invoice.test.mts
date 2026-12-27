import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeInvoiceLoan } from "../invoice";

describe("computeInvoiceLoan", () => {
  describe("3-month term (full example from transcription)", () => {
    it("generates 12 weekly payments + principal due", () => {
      const result = computeInvoiceLoan({
        principal: 100_000,
        terms: 3,
        releaseDate: new Date("2026-09-01"),
      });

      assert.equal(result.principal, 100_000);
      assert.equal(result.terms, 3);
      assert.equal((result.weeklySchedule).length, 12);
      assert.equal(result.principalAmount, 100_000);
      assert.equal(result.penaltyAmount, 5_000); // 5% of 100k
    });

    it("calculates correct weekly amounts: 1% → 2% → 2.5%", () => {
      const result = computeInvoiceLoan({
        principal: 100_000,
        terms: 3,
        releaseDate: new Date("2026-09-01"),
      });

      // Month 1: weeks 1-4 at 1% each
      for (let i = 0; i < 4; i++) {
        assert.equal(result.weeklySchedule[i].amountDue, 1_000);
        assert.equal(result.weeklySchedule[i].interestRate, 0.01);
        assert.equal(result.weeklySchedule[i].month, 1);
      }

      // Month 2: weeks 5-8 at 2% each
      for (let i = 4; i < 8; i++) {
        assert.equal(result.weeklySchedule[i].amountDue, 2_000);
        assert.equal(result.weeklySchedule[i].interestRate, 0.02);
        assert.equal(result.weeklySchedule[i].month, 2);
      }

      // Month 3: weeks 9-12 at 2.5% each
      for (let i = 8; i < 12; i++) {
        assert.equal(result.weeklySchedule[i].amountDue, 2_500);
        assert.equal(result.weeklySchedule[i].interestRate, 0.025);
        assert.equal(result.weeklySchedule[i].month, 3);
      }
    });

    it("totals 22% interest over 3 months", () => {
      const result = computeInvoiceLoan({
        principal: 100_000,
        terms: 3,
        releaseDate: new Date("2026-09-01"),
      });

      // 4% + 8% + 10% = 22%
      assert.equal(result.totalInterest, 22_000);
    });

    it("sets principal due 1 week after final interest payment", () => {
      const result = computeInvoiceLoan({
        principal: 100_000,
        terms: 3,
        releaseDate: new Date("2026-09-01"),
      });

      // Release: Sep 1
      // Week 12 (final interest): Sep 1 + 12*7 = Nov 24
      // Principal due: Sep 1 + 13*7 = Dec 1
      assert.equal(result.principalDueDate, "2026-12-01");
    });

    it("generates correct weekly due dates (7 day intervals)", () => {
      const result = computeInvoiceLoan({
        principal: 100_000,
        terms: 3,
        releaseDate: new Date("2026-09-01"),
      });

      // Week 1: Sep 1 + 7 = Sep 8
      assert.equal(result.weeklySchedule[0].dueDate, "2026-09-08");
      assert.equal(result.weeklySchedule[0].weekNo, 1);

      // Week 4: Sep 1 + 28 = Sep 29
      assert.equal(result.weeklySchedule[3].dueDate, "2026-09-29");
      assert.equal(result.weeklySchedule[3].weekNo, 4);

      // Week 12: Sep 1 + 84 = Nov 24
      assert.equal(result.weeklySchedule[11].dueDate, "2026-11-24");
      assert.equal(result.weeklySchedule[11].weekNo, 12);
    });
  });

  describe("2-month term", () => {
    it("generates 8 weekly payments", () => {
      const result = computeInvoiceLoan({
        principal: 50_000,
        terms: 2,
        releaseDate: new Date("2026-09-01"),
      });

      assert.equal((result.weeklySchedule).length, 8);
      assert.equal(result.terms, 2);
    });

    it("calculates correct interest: 1% + 2% = 12% total", () => {
      const result = computeInvoiceLoan({
        principal: 50_000,
        terms: 2,
        releaseDate: new Date("2026-09-01"),
      });

      // Month 1: 4 weeks × 1% × 50k = 4 × 500 = 2,000
      // Month 2: 4 weeks × 2% × 50k = 4 × 1,000 = 4,000
      // Total: 6,000 (12% of 50k)
      assert.equal(result.totalInterest, 6_000);
    });

    it("sets principal due at week 9", () => {
      const result = computeInvoiceLoan({
        principal: 50_000,
        terms: 2,
        releaseDate: new Date("2026-09-01"),
      });

      // Release: Sep 1
      // Week 8 (final): Sep 1 + 8*7 = Oct 27
      // Principal due: Sep 1 + 9*7 = Nov 3
      assert.equal(result.principalDueDate, "2026-11-03");
    });
  });

  describe("1-month term", () => {
    it("generates 4 weekly payments", () => {
      const result = computeInvoiceLoan({
        principal: 25_000,
        terms: 1,
        releaseDate: new Date("2026-09-01"),
      });

      assert.equal((result.weeklySchedule).length, 4);
      assert.equal(result.terms, 1);
    });

    it("calculates correct interest: 1% × 4 = 4% total", () => {
      const result = computeInvoiceLoan({
        principal: 25_000,
        terms: 1,
        releaseDate: new Date("2026-09-01"),
      });

      // 4 weeks × 1% × 25k = 4 × 250 = 1,000
      assert.equal(result.totalInterest, 1_000);
    });

    it("sets principal due at week 5", () => {
      const result = computeInvoiceLoan({
        principal: 25_000,
        terms: 1,
        releaseDate: new Date("2026-09-01"),
      });

      // Release: Sep 1
      // Week 4 (final): Sep 1 + 4*7 = Sep 29
      // Principal due: Sep 1 + 5*7 = Oct 6
      assert.equal(result.principalDueDate, "2026-10-06");
    });
  });

  describe("validation", () => {
    it("throws on terms < 1", () => {
      assert.throws(() =>
        computeInvoiceLoan({
          principal: 100_000,
          terms: 0,
          releaseDate: new Date("2026-09-01"),
        }), new RegExp("Invoice financing terms must be 1, 2, or 3 months"));
    });

    it("throws on terms > 3", () => {
      assert.throws(() =>
        computeInvoiceLoan({
          principal: 100_000,
          terms: 4,
          releaseDate: new Date("2026-09-01"),
        }), new RegExp("Invoice financing terms must be 1, 2, or 3 months"));
    });

    it("throws on non-integer terms", () => {
      assert.throws(() =>
        computeInvoiceLoan({
          principal: 100_000,
          terms: 2.5,
          releaseDate: new Date("2026-09-01"),
        }), new RegExp("Invoice financing terms must be 1, 2, or 3 months"));
    });
  });

  describe("half-up rounding", () => {
    it("rounds amounts correctly", () => {
      // halfUp rounds to the nearest CENTAVO (2 decimal places), not the
      // nearest peso — 2.5 is already exact to 2 decimals, so it stays 2.5.
      // 100 × 1% = 1, 100 × 2% = 2, 100 × 2.5% = 2.5.
      const result = computeInvoiceLoan({
        principal: 100,
        terms: 3,
        releaseDate: new Date("2026-09-01"),
      });

      assert.equal(result.weeklySchedule[0].amountDue, 1); // 1% of 100
      assert.equal(result.weeklySchedule[4].amountDue, 2); // 2% of 100
      assert.equal(result.weeklySchedule[8].amountDue, 2.5); // 2.5% of 100
    });

    it("accumulates interest with half-up", () => {
      const result = computeInvoiceLoan({
        principal: 100,
        terms: 3,
        releaseDate: new Date("2026-09-01"),
      });

      // 4×1 + 4×2 + 4×2.5 = 4 + 8 + 10 = 22
      assert.equal(result.totalInterest, 22);
    });

    it("rounds a genuinely fractional-centavo amount up (true half-up case)", () => {
      // 101.5 × 1% = 1.015 — a third decimal digit that halfUp must round:
      // 1.015 → 1.02 (half-up rounds the exact-.5-at-the-third-decimal case
      // up, same convention as the rest of the money.ts module).
      const result = computeInvoiceLoan({
        principal: 101.5,
        terms: 1,
        releaseDate: new Date("2026-09-01"),
      });

      assert.equal(result.weeklySchedule[0].amountDue, 1.02);
    });
  });

  describe("penalty calculation", () => {
    it("calculates 5% penalty (informational)", () => {
      const result = computeInvoiceLoan({
        principal: 100_000,
        terms: 3,
        releaseDate: new Date("2026-09-01"),
      });

      assert.equal(result.penaltyAmount, 5_000); // 5% of 100k
    });

    it("rounds a genuinely fractional-centavo penalty up (true half-up case)", () => {
      // 101.5 × 5% = 5.075 — same third-decimal-.5 case as the weekly
      // amount test above: halfUp rounds 5.075 → 5.08, not truncates to 5.07.
      const result = computeInvoiceLoan({
        principal: 101.5,
        terms: 1,
        releaseDate: new Date("2026-09-01"),
      });

      assert.equal(result.penaltyAmount, 5.08);
    });
  });
});
