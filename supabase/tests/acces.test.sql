-- Lancer avec `npx supabase test db` : chaque compte ne voit et ne change que ses données.
begin;
create extension if not exists pgtap with schema public;
select plan(23);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'a@exemple.sn'),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'b@exemple.sn');

create function pg_temp.sign_in(account uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', account)::text, true);
$$;

select is(
  (select count(*)::int from pg_class
   where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity),
  0, 'toutes les tables sont protégées');

-- Compte A : un propriétaire, un logement à 100 000 F, un locataire.
set local role authenticated;
select pg_temp.sign_in('aaaaaaaa-0000-0000-0000-000000000000');
insert into public.owners (id, name, phone, id_number, address, pay_method, pay_account, rate, payout_day)
values ('00000000-0000-0000-0000-000000000001', 'M. Diop', '', '', '', 'Wave', '', 10, 15);
insert into public.homes (id, owner_id, type, address, unit, rooms, rent, charges)
values ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001',
  'Studio', '', '', '', 90000, 10000);
insert into public.tenants (id, home_id, name, phone, id_number, job, emergency_contact, moved_in,
  first_month, due_day, due_next_month)
values ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002',
  'Awa', '', '', '', '', '2026-12-01', '2026-12', 5, false);

prepare pay (uuid, uuid, int) as
  insert into public.payments (id, receipt_id, tenant_id, owner_id, month, amount, commission, paid_on)
  values ($1, $2, '00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001',
    '2026-12', $3, 0, '2026-12-05');

select lives_ok($$execute pay('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 60000)$$, 'un paiement partiel passe');
select lives_ok($$execute pay('10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 60000)$$, 'le même reçu renvoyé ne bloque pas');
select is((select count(*)::int from public.payments), 1, 'et n’est compté qu’une fois');
select throws_ok($$execute pay('10000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000002', 60000)$$, 'PT409', null, 'un loyer ne se paie pas deux fois');
select throws_ok($$insert into public.tenants select account_id, gen_random_uuid(), home_id, name, phone, id_number, job, emergency_contact, moved_in, moved_out, first_month, due_day, due_next_month from public.tenants$$, '23505', null, 'un seul locataire par logement');
select throws_ok($$update public.payments set amount = 1$$, '42501', null, 'un montant encaissé ne se modifie pas');
select throws_ok($$delete from public.owners$$, '42501', null, 'un propriétaire ne se supprime pas');

select throws_ok($$select public.record_payout('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '2026-12-15', array[gen_random_uuid()])$$, 'PT409', null, 'un envoi périmé est refusé');
select is((select count(*)::int from public.payouts), 0, 'et rien n’est noté');
select lives_ok($$select public.record_payout('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '2026-12-15', array['10000000-0000-0000-0000-000000000001'::uuid])$$, 'un envoi à jour passe');
delete from public.payments;
select is((select count(*)::int from public.payments), 1, 'un loyer reversé ne s’annule pas');
delete from public.payouts;
select is((select payout_id from public.payments), null, 'annuler l’envoi remet le loyer à reverser');

-- Claude, avec l'accès du compte A : il lit tout, il n'écrit rien.
select set_config('request.jwt.claims',
  '{"sub": "aaaaaaaa-0000-0000-0000-000000000000", "client_id": "claude"}', true);
select is(
  (select count(*)::int from public.owners) + (select count(*)::int from public.payments),
  2, 'une autre application autorisée lit les données');
select throws_ok($$insert into public.owners (id, name, phone, id_number, address, pay_method, pay_account, rate, payout_day) values (gen_random_uuid(), 'X', '', '', '', 'Wave', '', 10, 15)$$, '42501', null, 'mais n’ajoute rien');
select throws_ok($$select public.record_payout(gen_random_uuid(), '00000000-0000-0000-0000-000000000001', '2026-12-15', array['10000000-0000-0000-0000-000000000001'::uuid])$$, '42501', null, 'ne note pas d’envoi');
update public.owners set rate = 50;
delete from public.payments;
select pg_temp.sign_in('aaaaaaaa-0000-0000-0000-000000000000');
select is((select rate from public.owners), 10.00, 'ne change rien');
select is((select count(*)::int from public.payments), 1, 'et n’efface rien');

-- Compte B : il ne voit rien de A et ne peut rien y accrocher.
select pg_temp.sign_in('bbbbbbbb-0000-0000-0000-000000000000');
select is(
  (select count(*)::int from public.owners) + (select count(*)::int from public.tenants)
    + (select count(*)::int from public.payments),
  0, 'un autre compte ne voit rien');
select throws_ok($$insert into public.homes (id, owner_id, type, address, unit, rooms, rent, charges) values (gen_random_uuid(), '00000000-0000-0000-0000-000000000001', 'Studio', '', '', '', 1, 0)$$, '23503', null, 'ni ne rattache un logement à un propriétaire étranger');
select throws_ok($$insert into public.payouts (account_id, id, owner_id, sent_on) values ('aaaaaaaa-0000-0000-0000-000000000000', gen_random_uuid(), '00000000-0000-0000-0000-000000000001', '2026-12-15')$$, '42501', null, 'ni n’écrit au nom d’un autre');

-- Visiteur sans connexion.
set local role anon;
select throws_ok($$select * from public.owners$$, '42501', null, 'un visiteur ne lit rien');
select throws_ok($$select public.record_payout(gen_random_uuid(), gen_random_uuid(), '2026-12-15', '{}')$$, '42501', null, 'un visiteur ne note rien');

select * from finish();
rollback;
