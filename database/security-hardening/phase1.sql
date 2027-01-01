-- STAGED REVIEW SCRIPT: NOT AUTO-APPLIED. Test on a database clone first.
-- Deploy compatible application changes and conduct KYC/mission smoke tests before production.
begin;
set local lock_timeout = '5s';

-- Private identity documents; existing files remain intact.
update storage.buckets set public = false, file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf']
where id = 'kyc-documents';

drop policy if exists kyc_insert on storage.objects;
drop policy if exists kyc_select on storage.objects;
drop policy if exists kyc_update on storage.objects;
drop policy if exists af_kyc_own_objects on storage.objects;
drop policy if exists af_kyc_own_read on storage.objects;
drop policy if exists af_kyc_own_insert on storage.objects;
drop policy if exists af_kyc_own_update on storage.objects;
drop policy if exists af_kyc_isolation on storage.objects;

create policy af_kyc_own_read on storage.objects for select to authenticated using (bucket_id = 'kyc-documents' and split_part(name,'/',1) = 'kyc'
 and exists (select 1 from public.artisan_pros a where a.id::text = split_part(objects.name,'/',2) and a.user_id = (select auth.uid())));
create policy af_kyc_own_insert on storage.objects for insert to authenticated with check (bucket_id = 'kyc-documents' and split_part(name,'/',1) = 'kyc'
 and exists (select 1 from public.artisan_pros a where a.id::text = split_part(objects.name,'/',2) and a.user_id = (select auth.uid())));
create policy af_kyc_own_update on storage.objects for update to authenticated using (bucket_id = 'kyc-documents' and split_part(name,'/',1) = 'kyc'
 and exists (select 1 from public.artisan_pros a where a.id::text = split_part(objects.name,'/',2) and a.user_id = (select auth.uid()))) with check (bucket_id = 'kyc-documents' and split_part(name,'/',1) = 'kyc'
 and exists (select 1 from public.artisan_pros a where a.id::text = split_part(objects.name,'/',2) and a.user_id = (select auth.uid())));
-- Restrictive: even another permissive Storage policy cannot bypass ownership.
create policy af_kyc_isolation on storage.objects as restrictive for all to authenticated
using (bucket_id <> 'kyc-documents' or (split_part(name,'/',1) = 'kyc'
 and exists (select 1 from public.artisan_pros a where a.id::text = split_part(objects.name,'/',2) and a.user_id = (select auth.uid()))))
with check (bucket_id <> 'kyc-documents' or (split_part(name,'/',1) = 'kyc'
 and exists (select 1 from public.artisan_pros a where a.id::text = split_part(objects.name,'/',2) and a.user_id = (select auth.uid()))));

-- Allow replacing one's own public profile avatar, never another person's.
drop policy if exists af_avatar_update_own on storage.objects;
drop policy if exists af_avatar_insert_isolation on storage.objects;
create policy af_avatar_update_own on storage.objects for update to authenticated
using (bucket_id = 'avatars' and split_part(name,'/',1) = 'avatars' and split_part(split_part(name,'/',2),'.',1) = (select auth.uid())::text)
with check (bucket_id = 'avatars' and split_part(name,'/',1) = 'avatars' and split_part(split_part(name,'/',2),'.',1) = (select auth.uid())::text);
create policy af_avatar_insert_isolation on storage.objects as restrictive for insert to authenticated
with check (bucket_id <> 'avatars' or (split_part(name,'/',1) = 'avatars' and split_part(split_part(name,'/',2),'.',1) = (select auth.uid())::text));

-- Prevent non-participants from uploading mission proof. Moving existing proofs to a private bucket is a separate coordinated stage.
drop policy if exists proof_upload_participant on storage.objects;
drop policy if exists af_proof_upload_isolation on storage.objects;
create policy af_proof_upload_isolation on storage.objects as restrictive for insert to authenticated
with check (bucket_id <> 'portfolio' or split_part(name,'/',1) <> 'proof' or exists (
 select 1 from public.missions m join public.artisan_pros a on a.id=m.artisan_id
 where m.id::text=split_part(objects.name,'/',2) and a.user_id=(select auth.uid()) and m.status='en_cours'
));

-- A portfolio owner can delete their own showcase files, not evidence of other missions.
drop policy if exists portfolio_delete on storage.objects;
create policy portfolio_delete on storage.objects for delete to authenticated
using (bucket_id='portfolio' and split_part(name,'/',1)='portfolio'
 and exists (select 1 from public.artisan_pros a where a.id::text=split_part(objects.name,'/',2) and a.user_id=(select auth.uid())));

-- A user may create only their own zero-balance wallet; only backend may alter balances.
drop policy if exists wallet_own on public.wallets;
drop policy if exists af_wallet_initial_insert on public.wallets;
create policy af_wallet_initial_insert on public.wallets for insert to authenticated
with check (exists (select 1 from public.artisan_pros a where a.id=wallets.artisan_id and a.user_id=(select auth.uid()))
 and balance_available=0 and balance_escrow=0 and total_earned=0 and total_withdrawn=0);
revoke update, delete, truncate on public.wallets from public, anon, authenticated;

-- An artisan cannot self-approve their own identity review.
drop policy if exists artisans_manage_kyc on public.kyc_security;
drop policy if exists af_kyc_record_read on public.kyc_security;
drop policy if exists af_kyc_record_insert on public.kyc_security;
drop policy if exists af_kyc_record_update on public.kyc_security;
create policy af_kyc_record_read on public.kyc_security for select to authenticated
using (exists(select 1 from public.artisan_pros a where a.id=kyc_security.artisan_id and a.user_id=(select auth.uid())));
create policy af_kyc_record_insert on public.kyc_security for insert to authenticated
with check (status='pending' and reviewed_by is null and reviewed_at is null and exists(select 1 from public.artisan_pros a where a.id=kyc_security.artisan_id and a.user_id=(select auth.uid())));
create policy af_kyc_record_update on public.kyc_security for update to authenticated
using (status in ('pending','rejected') and exists(select 1 from public.artisan_pros a where a.id=kyc_security.artisan_id and a.user_id=(select auth.uid())))
with check (status in ('pending','rejected') and exists(select 1 from public.artisan_pros a where a.id=kyc_security.artisan_id and a.user_id=(select auth.uid())));
revoke insert, update, delete, truncate on public.kyc_security from public, anon, authenticated;
grant insert (artisan_id,status,cni_front_url,cni_back_url,diploma_urls) on public.kyc_security to authenticated;
grant update (status,submitted_at,rejection_reason,cni_front_url,cni_back_url,diploma_urls) on public.kyc_security to authenticated;

-- Internal financial function is not a public RPC. Legacy body must be rewritten before backend use.
revoke execute on function public.credit_escrow(uuid,integer) from public,anon,authenticated;
grant execute on function public.credit_escrow(uuid,integer) to service_role;
alter view public.taux_horaire_observe set (security_invoker = true);
revoke all on public.taux_horaire_observe from public,anon,authenticated;
grant select on public.taux_horaire_observe to service_role;

-- Trigger-only functions cannot be called by API users; triggers still execute normally.
do $$
declare f record;
begin
 for f in select p.proname, pg_get_function_identity_arguments(p.oid) args from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.prosecdef and p.prorettype='pg_catalog.trigger'::regtype
 loop execute format('revoke execute on function public.%I(%s) from public, anon, authenticated', f.proname, f.args); end loop;
end $$;

-- Atomic creation of mission and diagnostic; invoke only from the authenticated backend.
create or replace function public.create_diagnostic_mission(p_client_id uuid, p_is_test boolean, p_category text, p_quartier text, p_diagnostic jsonb)
returns uuid language plpgsql security invoker set search_path='' as $$
declare mid uuid;
begin
 if p_client_id is null or nullif(btrim(p_category),'') is null or nullif(btrim(p_diagnostic->>'raw_text'),'') is null then raise exception 'invalid diagnostic'; end if;
 insert into public.missions(client_id,is_test,status,category,quartier)
 values(p_client_id,coalesce(p_is_test,false),'diagnostic',p_category,p_quartier) returning id into mid;
 insert into public.diagnostics(mission_id,raw_text,ai_summary,category_detected,estimated_price_min,estimated_price_max,items_needed,urgency_level)
 values(mid,p_diagnostic->>'raw_text',p_diagnostic->>'ai_summary',p_diagnostic->>'category_detected',
 (p_diagnostic->>'estimated_price_min')::integer,(p_diagnostic->>'estimated_price_max')::integer,
 array(select jsonb_array_elements_text(coalesce(p_diagnostic->'items_needed','[]'::jsonb))),p_diagnostic->>'urgency_level');
 return mid;
end $$;
revoke all on function public.create_diagnostic_mission(uuid,boolean,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.create_diagnostic_mission(uuid,boolean,text,text,jsonb) to service_role;

-- Indexes identified by read-only inspection of current foreign keys.
create index if not exists idx_af_accepted_prices_mission_id on public.accepted_prices (mission_id);
create index if not exists idx_af_artisan_pros_user_id on public.artisan_pros (user_id);
create index if not exists idx_af_cas_c_reports_artisan_id on public.cas_c_reports (artisan_id);
create index if not exists idx_af_cas_c_reports_client_id on public.cas_c_reports (client_id);
create index if not exists idx_af_cas_c_reports_mission_id on public.cas_c_reports (mission_id);
create index if not exists idx_af_chat_history_sender_id on public.chat_history (sender_id);
create index if not exists idx_af_diagnostic_product_selections_selected_by on public.diagnostic_product_selections (selected_by);
create index if not exists idx_af_diagnostics_mission_id on public.diagnostics (mission_id);
create index if not exists idx_af_gps_tracking_artisan_id on public.gps_tracking (artisan_id);
create index if not exists idx_af_jeko_checkouts_mission_id on public.jeko_checkouts (mission_id);
create index if not exists idx_af_kyc_security_artisan_id on public.kyc_security (artisan_id);
create index if not exists idx_af_kyc_security_reviewed_by on public.kyc_security (reviewed_by);
create index if not exists idx_af_mission_events_actor_id on public.mission_events (actor_id);
create index if not exists idx_af_mission_events_mission_id on public.mission_events (mission_id);
create index if not exists idx_af_missions_related_mission_id on public.missions (related_mission_id);
create index if not exists idx_af_payment_simulations_client_id on public.payment_simulations (client_id);
create index if not exists idx_af_price_materials_added_by on public.price_materials (added_by);
create index if not exists idx_af_price_materials_confirmed_by on public.price_materials (confirmed_by);
create index if not exists idx_af_price_materials_source_id on public.price_materials (source_id);
create index if not exists idx_af_price_sources_added_by on public.price_sources (added_by);
create index if not exists idx_af_pricing_alerts_mission_id on public.pricing_alerts (mission_id);
create index if not exists idx_af_problem_embeddings_diagnostic_id on public.problem_embeddings (diagnostic_id);
create index if not exists idx_af_proof_of_work_mission_id on public.proof_of_work (mission_id);
create index if not exists idx_af_quotations_mission_id on public.quotations (mission_id);
create index if not exists idx_af_quote_requests_client_id on public.quote_requests (client_id);
create index if not exists idx_af_sentiment_logs_artisan_id on public.sentiment_logs (artisan_id);
create index if not exists idx_af_sentiment_logs_mission_id on public.sentiment_logs (mission_id);
commit;
