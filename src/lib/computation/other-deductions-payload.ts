import type { OtherDeductions } from "./types";

/** Deductions object for a compute request, or undefined to leave it out. */
export function buildOtherDeductionsPayload(input: {
  otherLoans: NonNullable<OtherDeductions["otherLoans"]>;
  offsets: NonNullable<OtherDeductions["offsets"]>;
  accountOpening: string;
  advancePayment: string;
  /** Months paid in advance (whole number); blank or 0 for none. */
  advanceMonths?: string;
  saved: OtherDeductions | null | undefined;
}): OtherDeductions | undefined {
  const { otherLoans, offsets, saved } = input;
  const accountOpening = Number(input.accountOpening) || 0;
  const advancePayment = Number(input.advancePayment) || 0;
  const advanceMonths = Math.max(0, Math.floor(Number(input.advanceMonths) || 0));
  // A saved amount that was emptied must be sent as 0: Committee and LRA keep
  // the saved deductions when the request leaves them out.
  if (
    !otherLoans.length && !offsets.length && !accountOpening && !advancePayment && !advanceMonths &&
    !saved?.accountOpening && !saved?.advancePayment && !saved?.advanceMonths &&
    !saved?.offsets?.length && !saved?.otherLoans?.length && !saved?.offset && !saved?.otherLoan
  ) {
    return undefined;
  }
  return {
    otherLoans,
    offsets,
    accountOpening,
    advancePayment,
    advanceMonths,
    ...(saved?.previousLoanBalance ? { previousLoanBalance: saved.previousLoanBalance } : {}),
  };
}
