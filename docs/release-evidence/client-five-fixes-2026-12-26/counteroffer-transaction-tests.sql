begin;
set local role service_role;
create temporary table counteroffer_test_result (check_name text, passed boolean) on commit drop;
do $test$
declare
  v_app public.loan_applications%rowtype;
  v_prior public.computations%rowtype;
  v_new public.computations%rowtype;
  v_before jsonb;
  v_after jsonb;
begin
  select * into strict v_app from public.loan_applications where application_no='AN300004';
  select * into strict v_prior from public.computations where loan_application_id=v_app.id and is_active order by version desc limit 1;
  if v_prior.computed_by is null then raise exception 'Test actor missing'; end if;
  update public.loan_applications set status='approved' where id=v_app.id;
  update public.negotiations set status='awaiting_signature' where loan_application_id=v_app.id;
  if not found then raise exception 'Test negotiation missing'; end if;
  select jsonb_build_object('app',to_jsonb(a),'neg',to_jsonb(n),
    'computations',(select jsonb_agg(to_jsonb(c) order by id) from public.computations c where c.loan_application_id=v_app.id),
    'votes',(select jsonb_agg(to_jsonb(v) order by id) from public.committee_votes v where v.loan_application_id=v_app.id))
    into v_before from public.loan_applications a join public.negotiations n on n.loan_application_id=a.id where a.id=v_app.id;
  begin
    perform public.submit_csa_counteroffer(v_app.id,v_prior.computed_by,'approved',to_jsonb(v_prior)||'{"terms":0}'::jsonb);
    raise exception 'Invalid insert unexpectedly succeeded';
  exception when check_violation then null;
  end;
  select jsonb_build_object('app',to_jsonb(a),'neg',to_jsonb(n),
    'computations',(select jsonb_agg(to_jsonb(c) order by id) from public.computations c where c.loan_application_id=v_app.id),
    'votes',(select jsonb_agg(to_jsonb(v) order by id) from public.committee_votes v where v.loan_application_id=v_app.id))
    into v_after from public.loan_applications a join public.negotiations n on n.loan_application_id=a.id where a.id=v_app.id;
  if v_before is distinct from v_after then raise exception 'Failed save did not roll back'; end if;
  insert into counteroffer_test_result values ('invalid insert rolls back all workflow and computation writes',true);
  select * into strict v_new from public.submit_csa_counteroffer(v_app.id,v_prior.computed_by,'approved',to_jsonb(v_prior));
  if (select status from public.loan_applications where id=v_app.id) <> 'for_approval'
     or (select count(*) from public.computations where loan_application_id=v_app.id and is_active) <> 1
     or not exists (select 1 from public.computations where id=v_new.id and is_active and signed_at is null)
     or exists (select 1 from public.committee_votes where loan_application_id=v_app.id)
     or not exists (select 1 from public.negotiations where loan_application_id=v_app.id and status='pending_disclosure' and disclosed_at is null and disclosed_by is null and active_computation_id=v_new.id)
  then raise exception 'Successful counteroffer invariant failed'; end if;
  insert into counteroffer_test_result values ('successful counteroffer replaces active computation and clears disclosure and votes',true);
  begin
    perform public.submit_csa_counteroffer(v_app.id,v_prior.computed_by,'approved',to_jsonb(v_prior));
    raise exception 'Expected stale application rejection did not occur' using errcode='23514';
  exception when raise_exception then null;
  end;
  update public.loan_applications set status='approved' where id=v_app.id;
  update public.negotiations set status='signed' where loan_application_id=v_app.id;
  begin
    perform public.submit_csa_counteroffer(v_app.id,v_prior.computed_by,'approved',to_jsonb(v_prior));
    raise exception 'Expected signed negotiation rejection did not occur' using errcode='23514';
  exception when raise_exception then null;
  end;
  insert into counteroffer_test_result values ('stale status and signed negotiation rejected',true);
end;
$test$;
select * from counteroffer_test_result;
rollback;
select 'All counteroffer transaction assertions passed. Outer transaction rolled back; fixture unchanged.' as result;
