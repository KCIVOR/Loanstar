-- Advance payment months: the first N installments of a loan can be marked paid
-- at release when the borrower pays that many months in advance (Report 4).
-- `advance_paid_amount` is the part of the installment settled by that advance;
-- the AR/borrower ledgers show it as a credit so the balance stays consistent.
alter table public.amortization_schedules
  add column if not exists advance_paid_amount numeric(14,2) not null default 0
  check (advance_paid_amount >= 0);
