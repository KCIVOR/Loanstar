import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  generateAmortizationSchedule,
  generateBiMonthlySchedule,
  generateQuarterlySchedule,
  generateQuarterlySpecialSchedule,
  generateTwoMonthlySchedule,
  generateTwoMonthlySpecialSchedule,
} from "../schedule";

describe("generateAmortizationSchedule — month-overflow bug fix (2026-08-30)", () => {
  it("clamps to Feb 28 instead of overflowing to March when the anchor day is the 30th", () => {
    // Regression guard for the live repro: Sep 30 first payment, 6th
    // installment (index 5) must land on Feb 28, 2027, not March 2.
    const result = generateAmortizationSchedule({
      terms: 6,
      monthlyAmortization: 21_633.33,
      releaseDate: "2026-08-30",
      addonMonths: 0,
      firstPaymentDate: "2026-09-30",
      totalLoan: 129_800,
    });

    assert.equal((result).length, 6);
    assert.equal(result[0].dueDate, "2026-09-30");
    assert.equal(result[1].dueDate, "2026-10-30");
    assert.equal(result[2].dueDate, "2026-11-30");
    assert.equal(result[3].dueDate, "2026-12-30");
    assert.equal(result[4].dueDate, "2027-01-30");
    assert.equal(result[5].dueDate, "2027-02-28"); // not 2027-03-02
  });

  it("clamps to Feb 29 in a leap year", () => {
    const result = generateAmortizationSchedule({
      terms: 6,
      monthlyAmortization: 10_000,
      releaseDate: "2027-08-31",
      addonMonths: 0,
      firstPaymentDate: "2027-09-30",
      totalLoan: 60_000,
    });

    assert.equal(result[5].dueDate, "2028-02-29");
  });
});

describe("generateBiMonthlySchedule", () => {
  it("generates 12 installments for 6-month term", () => {
    const result = generateBiMonthlySchedule({
      terms: 6,
      monthlyAmortization: 20_000,
      releaseDate: new Date("2026-09-01"),
      totalLoan: 120_000,
    });

    assert.equal((result).length, 12); // 6 months × 2
    assert.equal(result[0].dueDate, "2026-09-16"); // release + 15
    assert.equal(result[1].dueDate, "2026-10-01"); // release + 30
    assert.equal(result[11].dueDate, "2027-02-28"); // release + 180
  });

  it("splits monthly amount in half", () => {
    const result = generateBiMonthlySchedule({
      terms: 6,
      monthlyAmortization: 20_000,
      releaseDate: new Date("2026-09-01"),
    });

    // Each installment is half of monthly (with rounding)
    assert.equal(result[0].amountDue, 10_000); // halfUp(20000 / 2)
  });

  it("adjusts last installment for total loan", () => {
    const result = generateBiMonthlySchedule({
      terms: 6,
      monthlyAmortization: 20_000,
      releaseDate: new Date("2026-09-01"),
      totalLoan: 120_000,
    });

    const total = result.reduce((sum, row) => sum + row.amountDue, 0);
    assert.equal(total, 120_000);
  });
});

describe("generateQuarterlySchedule", () => {
  it("generates 8 installments for 12-month term (dual-line)", () => {
    const result = generateQuarterlySchedule({
      terms: 12,
      totalLoan: 120_000,
      totalInterest: 10_000,
      releaseDate: new Date("2026-09-01"),
      dueDay: 10,
    });

    assert.equal((result).length, 8); // 4 quarters x 2 lines

    // Q1
    assert.equal(result[0].dueDate, "2026-12-10");
    assert.equal(result[0].lineType, "interest");
    assert.equal(result[0].amountDue, 2_500);

    assert.equal(result[1].dueDate, "2026-12-10");
    assert.equal(result[1].lineType, "principal");
    assert.equal(result[1].amountDue, 27_500);

    // Q4
    assert.equal(result[6].dueDate, "2027-09-10");
    assert.equal(result[6].lineType, "interest");
    assert.equal(result[6].amountDue, 2_500);

    assert.equal(result[7].dueDate, "2027-09-10");
    assert.equal(result[7].lineType, "principal");
    assert.equal(result[7].amountDue, 27_500);
  });

  it("supports a 6-month term (terms divisible by 3, not just 12)", () => {
    const result = generateQuarterlySchedule({
      terms: 6,
      totalLoan: 60_000,
      totalInterest: 5_000,
      releaseDate: new Date("2026-09-01"),
      dueDay: 10,
    });

    assert.equal((result).length, 4); // 2 quarters x 2 lines

    assert.equal(result[0].dueDate, "2026-12-10");
    assert.equal(result[0].lineType, "interest");
    assert.equal(result[0].amountDue, 2_500);
    assert.equal(result[1].lineType, "principal");
    assert.equal(result[1].amountDue, 27_500);

    assert.equal(result[2].dueDate, "2027-03-10");
    assert.equal(result[2].lineType, "interest");
    assert.equal(result[2].amountDue, 2_500);
    assert.equal(result[3].lineType, "principal");
    assert.equal(result[3].amountDue, 27_500);

    const total = result.reduce((sum, row) => sum + row.amountDue, 0);
    assert.equal(total, 60_000);
  });

  it("rejects terms not divisible by 3", () => {
    assert.throws(() => {
      generateQuarterlySchedule({
        terms: 7,
        totalLoan: 120_000,
        totalInterest: 10_000,
        releaseDate: new Date("2026-09-01"),
      });
    }, new RegExp("Quarterly loans require terms divisible by 3"));
  });

  it("does not skip a month when the release day overflows the target month (month-skip bug fix, 2026-08-30)", () => {
    // Regression guard for the live repro: release Aug 31 + 3 months used to
    // overflow "Nov 31" into Dec 1 before dueDay got applied, landing a full
    // month late on Dec 10 instead of the correct Nov 10.
    const result = generateQuarterlySchedule({
      terms: 6,
      totalLoan: 129_800,
      totalInterest: 19_800,
      releaseDate: new Date(2026, 7, 31), // Aug 31, 2026
      dueDay: 10,
    });

    assert.equal(result[0].dueDate, "2026-11-10"); // not 2026-12-10
    assert.equal(result[2].dueDate, "2027-02-10");
  });
});

describe("generateTwoMonthlySchedule", () => {
  it("generates 12 installments for 12-month term (dual-line)", () => {
    const result = generateTwoMonthlySchedule({
      terms: 12,
      totalLoan: 120_000,
      totalInterest: 10_000,
      releaseDate: new Date("2026-09-01"),
      dueDay: 10,
    });

    assert.equal((result).length, 12); // 6 payments x 2 lines

    // Payment 1
    assert.equal(result[0].dueDate, "2026-11-10");
    assert.equal(result[0].lineType, "interest");
    assert.equal(result[0].amountDue, 1666.67); // 10000 / 6

    assert.equal(result[1].dueDate, "2026-11-10");
    assert.equal(result[1].lineType, "principal");
    assert.equal(result[1].amountDue, 18333.33); // (120000 / 6) - 1666.67

    // Payment 6 (last)
    assert.equal(result[10].dueDate, "2027-09-10");
    assert.equal(result[10].lineType, "interest");
    assert.equal(result[10].amountDue, 1666.67);

    assert.equal(result[11].dueDate, "2027-09-10");
    assert.equal(result[11].lineType, "principal");
    assert.equal(result[11].amountDue, 18333.35); // rounding diff applied
  });

  it("supports a 4-month term (terms divisible by 2, not just 12)", () => {
    const result = generateTwoMonthlySchedule({
      terms: 4,
      totalLoan: 40_000,
      totalInterest: 2_000,
      releaseDate: new Date("2026-09-01"),
      dueDay: 10,
    });

    assert.equal((result).length, 4); // 2 payments x 2 lines

    assert.equal(result[0].dueDate, "2026-11-10");
    assert.equal(result[0].lineType, "interest");
    assert.equal(result[0].amountDue, 1_000);
    assert.equal(result[1].lineType, "principal");
    assert.equal(result[1].amountDue, 19_000);

    assert.equal(result[2].dueDate, "2027-01-10");
    assert.equal(result[2].lineType, "interest");
    assert.equal(result[2].amountDue, 1_000);
    assert.equal(result[3].lineType, "principal");
    assert.equal(result[3].amountDue, 19_000);

    const total = result.reduce((sum, row) => sum + row.amountDue, 0);
    assert.equal(total, 40_000);
  });

  it("rejects terms not divisible by 2", () => {
    assert.throws(() => {
      generateTwoMonthlySchedule({
        terms: 5,
        totalLoan: 120_000,
        totalInterest: 10_000,
        releaseDate: new Date("2026-09-01"),
      });
    }, new RegExp("Two-monthly loans require terms divisible by 2"));
  });

  it("does not skip a month when the release day overflows the target month (month-skip bug fix, 2026-08-30)", () => {
    // Third payment (offset 6 months from an Aug 31 release) used to
    // overflow "Feb 31" into March 3 before dueDay got applied, landing a
    // full month late on Mar 10 instead of the correct Feb 10.
    const result = generateTwoMonthlySchedule({
      terms: 6,
      totalLoan: 129_800,
      totalInterest: 19_800,
      releaseDate: new Date(2026, 7, 31), // Aug 31, 2026
      dueDay: 10,
    });

    assert.equal(result[0].dueDate, "2026-10-10");
    assert.equal(result[2].dueDate, "2026-12-10");
    assert.equal(result[4].dueDate, "2027-02-10"); // not 2027-03-10
  });
});

describe("generateQuarterlySpecialSchedule", () => {
  it("puts full principal on the final due date and zero principal on earlier dates", () => {
    const result = generateQuarterlySpecialSchedule({
      terms: 12,
      totalLoan: 120_000,
      totalInterest: 10_000,
      releaseDate: new Date("2026-09-01"),
      dueDay: 10,
    });

    assert.equal((result).length, 8); // 4 quarters x 2 lines

    const interestRows = result.filter((row) => row.lineType === "interest");
    const principalRows = result.filter((row) => row.lineType === "principal");

    assert.equal((interestRows).length, 4);
    assert.equal(interestRows.every((row) => row.amountDue === 2_500), true);

    assert.equal((principalRows).length, 4);
    assert.equal(principalRows[0].amountDue, 0);
    assert.equal(principalRows[1].amountDue, 0);
    assert.equal(principalRows[2].amountDue, 0);
    assert.equal(principalRows[3].amountDue, 110_000);

    const total = result.reduce((sum, row) => sum + row.amountDue, 0);
    assert.equal(total, 120_000);
  });

  it("rejects terms not divisible by 3", () => {
    assert.throws(() => {
      generateQuarterlySpecialSchedule({
        terms: 7,
        totalLoan: 120_000,
        totalInterest: 10_000,
        releaseDate: new Date("2026-09-01"),
      });
    }, new RegExp("Quarterly Special loans require terms divisible by 3"));
  });
});

describe("generateTwoMonthlySpecialSchedule", () => {
  it("puts full principal on the final due date and zero principal on earlier dates", () => {
    const result = generateTwoMonthlySpecialSchedule({
      terms: 12,
      totalLoan: 120_000,
      totalInterest: 10_000,
      releaseDate: new Date("2026-09-01"),
      dueDay: 10,
    });

    assert.equal((result).length, 12); // 6 payments x 2 lines

    const interestRows = result.filter((row) => row.lineType === "interest");
    const principalRows = result.filter((row) => row.lineType === "principal");

    assert.equal((interestRows).length, 6);
    assert.equal(interestRows.every((row) => row.amountDue === 1666.67), true);

    assert.equal((principalRows).length, 6);
    assert.equal(principalRows.slice(0, 5).every((row) => row.amountDue === 0), true);
    // 6 x 1666.67 = 10,000.02 (2 cents over totalInterest from per-row
    // rounding), so the final principal absorbs that drift: 120,000 -
    // 10,000.02 = 109,999.98 — keeps the whole schedule summing to totalLoan.
    assert.equal(principalRows[5].amountDue, 109_999.98);

    const total = result.reduce((sum, row) => sum + row.amountDue, 0);
    assert.equal(total, 120_000);
  });

  it("rejects terms not divisible by 2", () => {
    assert.throws(() => {
      generateTwoMonthlySpecialSchedule({
        terms: 5,
        totalLoan: 120_000,
        totalInterest: 10_000,
        releaseDate: new Date("2026-09-01"),
      });
    }, new RegExp("Two-Monthly Special loans require terms divisible by 2"));
  });
});
