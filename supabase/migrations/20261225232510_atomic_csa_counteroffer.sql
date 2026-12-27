-- CSA counteroffers must either save all workflow/computation changes or none.
-- Invoker security plus service-role-only EXECUTE keeps this behind the
-- permission checks in the CSA API. No user/borrower receives a new privilege.
create or replace function public.submit_csa_counteroffer(
  p_application_id uuid,
  p_actor_id uuid,
  p_from_status text,
  p_computation jsonb
) returns setof public.computations
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_app public.loan_applications%rowtype;
  v_neg public.negotiations%rowtype;
  v_input public.computations%rowtype;
  v_saved public.computations%rowtype;
  v_version integer;
begin
  if p_actor_id is null or p_from_status is null or
     p_from_status not in ('approved', 'awaiting_confirmation', 'negotiating_terms') then
    raise exception 'A counteroffer requires approved, unsigned terms';
  end if;

  select * into v_app from public.loan_applications
    where id = p_application_id for update;
  if not found or v_app.status is distinct from p_from_status then
    raise exception 'The application status changed. Reload and try again';
  end if;

  select * into v_neg from public.negotiations
    where loan_application_id = p_application_id for update;
  if not found or v_neg.status is null or
     v_neg.status not in ('pending_disclosure', 'awaiting_signature', 'negotiating') then
    raise exception 'The borrower has already signed or these terms are unavailable';
  end if;

  v_input := jsonb_populate_record(null::public.computations, p_computation);
  if v_input.loan_application_id is distinct from p_application_id or
     v_input.computed_by is distinct from p_actor_id then
    raise exception 'Counteroffer computation does not match the application or actor';
  end if;
  select coalesce(max(version), 0) + 1 into v_version from public.computations
    where loan_application_id = p_application_id;

  update public.negotiations set status = 'pending_disclosure',
    disclosed_at = null, disclosed_by = null, last_counter_by = 'csa',
    last_counter_amount = null, updated_at = now()
    where id = v_neg.id;
  update public.loan_applications set status = 'for_approval',
    status_history = coalesce(status_history, '[]'::jsonb) || jsonb_build_array(
      jsonb_build_object('status', 'for_approval', 'at', now(), 'actorId', p_actor_id,
        'note', 'CSA counteroffer on behalf of the borrower'))
    where id = p_application_id;
  delete from public.committee_votes where loan_application_id = p_application_id;
  update public.computations set is_active = false
    where loan_application_id = p_application_id and is_active;

  insert into public.computations (
    loan_application_id, version, input_mode, seafarer_borrower_type, input_amount,
    terms, addon_months, pf_rate, interest_rate, security_fee_rate,
    loan_type_id, loan_type_name, other_deductions, principal, processing_fee,
    admin_cost, doc_stamp, notary_fee, security_fee, other_deductions_total,
    total_deductions, net_released, total_interest, gross_total_interest,
    total_loan, monthly_amortization, release_date, first_payment_date, due_day,
    origination_discounts, line_items, coverage_ratio, coverage_warning,
    admin_rate, chattel_rate, chattel_fee, with_ds_and_notary, payment_frequency,
    computed_by, is_active
  ) values (
    p_application_id, v_version, v_input.input_mode, v_input.seafarer_borrower_type, v_input.input_amount,
    v_input.terms, v_input.addon_months, v_input.pf_rate, v_input.interest_rate, v_input.security_fee_rate,
    v_input.loan_type_id, v_input.loan_type_name, v_input.other_deductions, v_input.principal, v_input.processing_fee,
    v_input.admin_cost, v_input.doc_stamp, v_input.notary_fee, v_input.security_fee, v_input.other_deductions_total,
    v_input.total_deductions, v_input.net_released, v_input.total_interest, v_input.gross_total_interest,
    v_input.total_loan, v_input.monthly_amortization, v_input.release_date, v_input.first_payment_date, v_input.due_day,
    v_input.origination_discounts, v_input.line_items, v_input.coverage_ratio, v_input.coverage_warning,
    v_input.admin_rate, v_input.chattel_rate, v_input.chattel_fee, v_input.with_ds_and_notary, v_input.payment_frequency,
    p_actor_id, true
  ) returning * into v_saved;

  update public.negotiations set active_computation_id = v_saved.id
    where id = v_neg.id;
  return next v_saved;
end;
$function$;

revoke all on function public.submit_csa_counteroffer(uuid, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.submit_csa_counteroffer(uuid, uuid, text, jsonb) to service_role;
