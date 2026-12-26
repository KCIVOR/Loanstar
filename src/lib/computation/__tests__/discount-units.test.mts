import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildDiscountUnits, maxDiscountUnits } from "../discount-units";

describe("maxDiscountUnits", () => {
  it("Monthly: one unit per term", () => {
    assert.equal(maxDiscountUnits("monthly", 6), 6);
    assert.equal(maxDiscountUnits(undefined, 6), 6);
  });

  it("Salary/Bi-Monthly: one unit per real payment — terms * 2, not terms (per-payment discount, confirmed 2026-08-31)", () => {
    assert.equal(maxDiscountUnits("semi_monthly", 6), 12);
    assert.equal(maxDiscountUnits("bi_monthly", 6), 12);
    assert.equal(maxDiscountUnits("semi_monthly", 3), 6);
  });

  it("Invoice: one unit per real weekly payment — terms * 4, not terms (per-payment discount, confirmed 2026-08-31)", () => {
    assert.equal(maxDiscountUnits("weekly", 3), 12);
    assert.equal(maxDiscountUnits("weekly", 1), 4);
  });

  it("Quarterly: terms / 3, not terms", () => {
    assert.equal(maxDiscountUnits("quarterly", 12), 4);
    assert.equal(maxDiscountUnits("quarterly", 6), 2);
  });

  it("Two-monthly: terms / 2, not terms", () => {
    assert.equal(maxDiscountUnits("two_monthly", 4), 2);
  });

  it("Quarterly Special / Two-monthly Special: same unit count as their non-special counterparts", () => {
    assert.equal(maxDiscountUnits("quarterly_special", 12), 4);
    assert.equal(maxDiscountUnits("quarterly_special", 6), 2);
    assert.equal(maxDiscountUnits("two_monthly_special", 4), 2);
  });

  it("Daily: zero — nothing to discount", () => {
    assert.equal(maxDiscountUnits("daily", 1), 0);
  });
});

describe("buildDiscountUnits — Invoice (weekly), one unit per real payment (confirmed 2026-08-31)", () => {
  it("12 real weekly units for a 3-month loan, each its own real interest amount, excludes the final principal row", () => {
    const units = buildDiscountUnits({
      paymentFrequency: "weekly",
      terms: 3,
      principal: 100_000,
      totalInterest: 22_000,
      totalLoan: 122_000,
      releaseDate: new Date("2026-09-01"),
    });

    assert.equal((units).length, 12); // 3 months x 4 real weekly payments
    assert.equal(units[0].label, "Week 1");
    assert.equal(units[0].interestAmount, 1_000); // 1% of 100,000
    assert.deepEqual(units[0].installmentNos, [1]);
    assert.equal(units[3].interestAmount, 1_000); // week 4, still 1%
    assert.equal(units[4].label, "Week 5");
    assert.equal(units[4].interestAmount, 2_000); // 2% of 100,000
    assert.equal(units[8].label, "Week 9");
    assert.equal(units[8].interestAmount, 2_500); // 2.5% of 100,000
    assert.equal(units[11].interestAmount, 2_500); // week 12, still 2.5%
    // Installment 13 (the final principal row) never appears as its own unit.
    const allInstallmentNos = units.flatMap((u) => u.installmentNos);
    assert.equal((allInstallmentNos).includes(13), false);
    assert.deepEqual(allInstallmentNos, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it("maxDiscountUnits and buildDiscountUnits agree on unit count", () => {
    const units = buildDiscountUnits({
      paymentFrequency: "weekly",
      terms: 3,
      principal: 100_000,
      totalInterest: 22_000,
      totalLoan: 122_000,
      releaseDate: new Date("2026-09-01"),
    });
    assert.equal((units).length, maxDiscountUnits("weekly", 3));
  });
});

describe("buildDiscountUnits — Quarterly / Two-monthly", () => {
  it("Quarterly: one unit per real due date, targeting only the interest row (never the principal row)", () => {
    const units = buildDiscountUnits({
      paymentFrequency: "quarterly",
      terms: 6,
      principal: 55_000,
      totalInterest: 5_000,
      totalLoan: 60_000,
      releaseDate: new Date("2026-09-01"),
      dueDay: 10,
    });

    assert.equal((units).length, 2); // 6 / 3
    assert.equal(units[0].label, "Quarter 1");
    assert.equal(units[0].interestAmount, 2_500);
    assert.equal((units[0].installmentNos).length, 1); // interest row only
    assert.equal(units[1].label, "Quarter 2");
  });

  it("Two-monthly: one unit per real due date, terms/2 units", () => {
    const units = buildDiscountUnits({
      paymentFrequency: "two_monthly",
      terms: 4,
      principal: 38_000,
      totalInterest: 2_000,
      totalLoan: 40_000,
      releaseDate: new Date("2026-09-01"),
      dueDay: 10,
    });

    assert.equal((units).length, 2); // 4 / 2
    assert.equal(units[0].label, "Payment 1");
    assert.equal(units[0].interestAmount, 1_000);
  });
});

describe("buildDiscountUnits — Quarterly Special / Two-monthly Special", () => {
  it("Quarterly Special: same unit count/interest/dates as regular Quarterly — the $0 principal placeholder rows never become units", () => {
    const units = buildDiscountUnits({
      paymentFrequency: "quarterly_special",
      terms: 6,
      principal: 55_000,
      totalInterest: 5_000,
      totalLoan: 60_000,
      releaseDate: new Date("2026-09-01"),
      dueDay: 10,
    });

    assert.equal((units).length, 2); // 6 / 3
    assert.equal(units[0].label, "Quarter 1 (Special)");
    assert.equal(units[0].interestAmount, 2_500);
    assert.equal((units[0].installmentNos).length, 1); // interest row only
    assert.equal(units[1].label, "Quarter 2 (Special)");
  });

  it("Two-monthly Special: same unit count/interest/dates as regular Two-monthly", () => {
    const units = buildDiscountUnits({
      paymentFrequency: "two_monthly_special",
      terms: 4,
      principal: 38_000,
      totalInterest: 2_000,
      totalLoan: 40_000,
      releaseDate: new Date("2026-09-01"),
      dueDay: 10,
    });

    assert.equal((units).length, 2); // 4 / 2
    assert.equal(units[0].label, "Payment 1 (Special)");
    assert.equal(units[0].interestAmount, 1_000);
  });

  it("maxDiscountUnits and buildDiscountUnits agree on unit count for both Special variants", () => {
    const quarterlySpecialUnits = buildDiscountUnits({
      paymentFrequency: "quarterly_special",
      terms: 12,
      principal: 168_300,
      totalInterest: 70_686,
      totalLoan: 238_986,
      releaseDate: new Date("2026-09-04"),
      dueDay: 10,
    });
    assert.equal((quarterlySpecialUnits).length, maxDiscountUnits("quarterly_special", 12));

    const twoMonthlySpecialUnits = buildDiscountUnits({
      paymentFrequency: "two_monthly_special",
      terms: 12,
      principal: 168_300,
      totalInterest: 70_686,
      totalLoan: 238_986,
      releaseDate: new Date("2026-09-04"),
      dueDay: 10,
    });
    assert.equal((twoMonthlySpecialUnits).length, maxDiscountUnits("two_monthly_special", 12));
    // Regression for the live AN300445 numbers: 6 payments, ₱11,781 interest each.
    assert.equal((twoMonthlySpecialUnits).length, 6);
    assert.equal(twoMonthlySpecialUnits[0].interestAmount, 11_781);
  });
});

describe("buildDiscountUnits — Bi-Monthly / Salary (one unit per real payment, confirmed 2026-08-31)", () => {
  it("Bi-Monthly: terms * 2 units, one real row each, flat interest split evenly across all real payments", () => {
    const units = buildDiscountUnits({
      paymentFrequency: "bi_monthly",
      terms: 6,
      principal: 100_000,
      totalInterest: 20_000,
      totalLoan: 120_000,
      releaseDate: new Date("2026-09-01"),
    });

    assert.equal((units).length, 12); // 6 months x 2 real payments
    assert.equal(units[0].label, "Payment 1");
    assert.equal(units[0].dueDate, "2026-09-16"); // release + 15
    assert.ok(Math.abs((units[0].interestAmount) - (20_000 / 12)) < 0.5 * 10 ** -(2));
    assert.deepEqual(units[0].installmentNos, [1]);
    assert.equal(units[11].dueDate, "2027-02-28"); // release + 180
    assert.deepEqual(units[11].installmentNos, [12]);
  });

  it("Salary (semi_monthly): terms * 2 units, one real row each, real alternating 15th/end-of-month dates", () => {
    const units = buildDiscountUnits({
      paymentFrequency: "semi_monthly",
      terms: 3,
      principal: 60_000,
      totalInterest: 6_000,
      totalLoan: 66_000,
      releaseDate: new Date("2026-09-01"),
      firstPaymentDate: "2026-09-15",
    });

    assert.equal((units).length, 6); // 3 months x 2 real payments
    assert.equal(units[0].label, "Payment 1");
    assert.equal(units[0].dueDate, "2026-09-15");
    assert.equal(units[1].dueDate, "2026-09-30");
    assert.equal(units[2].dueDate, "2026-10-15");
    assert.equal(units[3].dueDate, "2026-10-31");
    assert.equal(units[4].dueDate, "2026-11-15");
    assert.equal(units[5].dueDate, "2026-11-30");
    for (const unit of units) {
      assert.ok(Math.abs((unit.interestAmount) - (6_000 / 6)) < 0.5 * 10 ** -(2));
      assert.equal((unit.installmentNos).length, 1);
    }
  });

  it("Salary: returns no units when firstPaymentDate isn't available yet (no anchor to derive real dates from)", () => {
    const units = buildDiscountUnits({
      paymentFrequency: "semi_monthly",
      terms: 3,
      principal: 60_000,
      totalInterest: 6_000,
      totalLoan: 66_000,
      releaseDate: new Date("2026-09-01"),
    });

    assert.equal((units).length, 0);
  });

  it("maxDiscountUnits and buildDiscountUnits agree on unit count", () => {
    const biMonthlyUnits = buildDiscountUnits({
      paymentFrequency: "bi_monthly",
      terms: 6,
      principal: 100_000,
      totalInterest: 20_000,
      totalLoan: 120_000,
      releaseDate: new Date("2026-09-01"),
    });
    assert.equal((biMonthlyUnits).length, maxDiscountUnits("bi_monthly", 6));

    const salaryUnits = buildDiscountUnits({
      paymentFrequency: "semi_monthly",
      terms: 3,
      principal: 60_000,
      totalInterest: 6_000,
      totalLoan: 66_000,
      releaseDate: new Date("2026-09-01"),
      firstPaymentDate: "2026-09-15",
    });
    assert.equal((salaryUnits).length, maxDiscountUnits("semi_monthly", 3));
  });
});

describe("buildDiscountUnits — Monthly (default) and Daily", () => {
  it("Monthly: terms units, one real row each, flat interest split", () => {
    const units = buildDiscountUnits({
      paymentFrequency: "monthly",
      terms: 6,
      principal: 110_000,
      totalInterest: 19_800,
      totalLoan: 129_800,
      releaseDate: new Date("2026-09-01"),
      firstPaymentDate: "2026-10-01",
    });

    assert.equal((units).length, 6);
    assert.deepEqual(units[0].installmentNos, [1]);
    assert.ok(Math.abs((units[0].interestAmount) - (19_800 / 6)) < 0.5 * 10 ** -(2));
  });

  it("Monthly: clamps to Feb 28 instead of overflowing to March (month-overflow bug fix, 2026-08-30)", () => {
    const units = buildDiscountUnits({
      paymentFrequency: "monthly",
      terms: 6,
      principal: 110_000,
      totalInterest: 19_800,
      totalLoan: 129_800,
      releaseDate: new Date("2026-08-30"),
      firstPaymentDate: "2026-09-30",
    });

    assert.equal(units[5].dueDate, "2027-02-28"); // not 2027-03-02
  });

  it("Daily: no units at all — a single already-fixed payment has nothing to discount", () => {
    const units = buildDiscountUnits({
      paymentFrequency: "daily",
      terms: 1,
      principal: 100_000,
      totalInterest: 500,
      totalLoan: 100_500,
      releaseDate: new Date("2026-08-20"),
      firstPaymentDate: "2026-08-25",
    });

    assert.equal((units).length, 0);
  });
});
