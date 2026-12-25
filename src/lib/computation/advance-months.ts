import { halfUp, netInstallmentDue, toCentavos } from "./money";

/**
 * Advance payment months (client Report 4): when the borrower pays N months in
 * advance, the first N installments of the loan are marked paid at release.
 * Only a monthly schedule has exactly one installment per month, so the
 * months field is limited to it. Dependency-free so the panel can share it.
 */

/** Error message when the months can't be used, `null` when OK (incl. 0 / unset). */
export function validateAdvanceMonths(
  advanceMonths: number | null | undefined,
  terms: number,
  paymentFrequency: string | null | undefined,
): string | null {
  const months = advanceMonths ?? 0;
  if (!months) return null;
  if (!Number.isInteger(months) || months < 0) {
    return "Advance months must be a whole number";
  }
  if (paymentFrequency && paymentFrequency !== "monthly") {
    return "Advance months are only available on a monthly payment schedule";
  }
  if (months >= terms) {
    return `Advance months must be fewer than the ${terms} loan terms`;
  }
  return null;
}

/**
 * Installment amounts (net of discount) settled by the advance: the first
 * `advanceMonths` rows by installment number, never more than terms - 1.
 */
export function advancePaidAmounts(
  rows: ReadonlyArray<{ installmentNo: number; netDue: number }>,
  advanceMonths: number | null | undefined,
): Map<number, number> {
  const out = new Map<number, number>();
  const count = Math.max(0, Math.floor(advanceMonths ?? 0));
  if (count === 0) return out;
  const sorted = [...rows].sort((a, b) => a.installmentNo - b.installmentNo);
  const limit = Math.min(count, Math.max(0, sorted.length - 1));
  for (const row of sorted.slice(0, limit)) {
    if (row.netDue > 0) out.set(row.installmentNo, row.netDue);
  }
  return out;
}

/** Exact upfront amount for the first N monthly rows. N is always less than
 * terms, so the final rounding-adjustment row is never included. Uses the
 * same gross monthly and per-month interest basis as AR initialization. */
export function monthlyAdvancePayment(input: {
  terms: number;
  advanceMonths: number;
  principal: number;
  grossTotalInterest: number;
  originationDiscounts?: ReadonlyArray<{ installmentNo: number; percent: number }> | null;
}): number {
  const monthly = halfUp(halfUp(input.principal + input.grossTotalInterest) / input.terms);
  const interestPerMonth = halfUp(input.grossTotalInterest / input.terms);
  const discounts = new Map((input.originationDiscounts ?? []).map((d) => [d.installmentNo, d.percent]));
  let totalCents = 0;
  for (let no = 1; no <= input.advanceMonths; no++) {
    totalCents += toCentavos(netInstallmentDue({
      amountDue: monthly,
      discountAmount: halfUp(interestPerMonth * (discounts.get(no) ?? 0) / 100),
    }));
  }
  return totalCents / 100;
}

export function advancePaymentMismatch(expected: number, actual: number | null | undefined): string | null {
  if (!Number.isFinite(actual ?? 0) || toCentavos(actual ?? 0) !== toCentavos(expected)) {
    return `Advance payment must equal ${expected.toFixed(2)} for the selected months. Update the amount and recalculate.`;
  }
  return null;
}

/** Check the final real schedule again at release, including saved computations. */
export function validateAdvancePayment(
  rows: ReadonlyArray<{ installmentNo: number; netDue: number }>,
  advanceMonths: number | null | undefined,
  amount: number | null | undefined,
): string | null {
  if (!advanceMonths) return null; // compatible amount-only deductions settle no rows
  const totalCents = [...advancePaidAmounts(rows, advanceMonths).values()]
    .reduce((sum, value) => sum + toCentavos(value), 0);
  return advancePaymentMismatch(totalCents / 100, amount);
}
