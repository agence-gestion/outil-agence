-- Données de l'agence. Chaque ligne appartient au compte connecté, et lui seul peut la lire.
-- Les clés étrangères incluent le compte : une ligne ne peut pas pointer vers celles d'un autre.

create table public.owners (
  account_id uuid not null default auth.uid() references auth.users (id),
  id uuid not null,
  name text not null check (name <> ''),
  phone text not null,
  id_number text not null,
  address text not null,
  pay_method text not null check (pay_method in ('Wave', 'Orange Money', 'Virement', 'Espèces')),
  pay_account text not null,
  rate numeric(5, 2) not null check (rate between 0 and 100),
  payout_day smallint not null check (payout_day between 1 and 28),
  primary key (account_id, id)
);

create table public.homes (
  account_id uuid not null default auth.uid() references auth.users (id),
  id uuid not null,
  owner_id uuid not null,
  type text not null check (type in ('Appartement', 'Studio', 'Chambre', 'Villa', 'Local')),
  address text not null,
  unit text not null,
  rooms text not null,
  rent integer not null check (rent > 0),
  charges integer not null check (charges >= 0),
  primary key (account_id, id),
  foreign key (account_id, owner_id) references public.owners (account_id, id)
);
create index on public.homes (account_id, owner_id);

create table public.tenants (
  account_id uuid not null default auth.uid() references auth.users (id),
  id uuid not null,
  home_id uuid not null,
  name text not null check (name <> ''),
  phone text not null,
  id_number text not null,
  job text not null,
  emergency_contact text not null,
  moved_in date not null,
  moved_out date,
  first_month text not null check (first_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  due_day smallint not null check (due_day between 1 and 28),
  due_next_month boolean not null,
  primary key (account_id, id),
  foreign key (account_id, home_id) references public.homes (account_id, id)
);
create index on public.tenants (account_id, home_id);
create unique index one_tenant_per_home on public.tenants (account_id, home_id)
  where moved_out is null;

create table public.payouts (
  account_id uuid not null default auth.uid() references auth.users (id),
  id uuid not null,
  owner_id uuid not null,
  sent_on date not null,
  primary key (account_id, id),
  unique (account_id, owner_id, id),
  foreign key (account_id, owner_id) references public.owners (account_id, id)
);

create table public.payments (
  account_id uuid not null default auth.uid() references auth.users (id),
  id uuid not null,
  receipt_id uuid not null,
  tenant_id uuid not null,
  owner_id uuid not null,
  month text not null check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  amount integer not null check (amount > 0),
  commission integer not null check (commission between 0 and amount),
  paid_on date not null,
  payout_id uuid,
  primary key (account_id, id),
  unique (account_id, receipt_id, month),
  foreign key (account_id, tenant_id) references public.tenants (account_id, id),
  foreign key (account_id, owner_id) references public.owners (account_id, id),
  -- Annuler un envoi remet ses loyers dans ce qui reste à reverser.
  foreign key (account_id, owner_id, payout_id)
    references public.payouts (account_id, owner_id, id) on delete set null (payout_id)
);
create index on public.payments (account_id, tenant_id, month);
create index on public.payments (account_id, owner_id, payout_id);

create table public.leases (
  account_id uuid not null default auth.uid() references auth.users (id),
  id uuid not null,
  created_on date not null,
  start date not null,
  duration text not null check (duration in ('3 ans', 'indéterminée')),
  rent integer not null check (rent > 0),
  charges integer not null check (charges >= 0),
  deposit integer not null check (deposit >= 0),
  agency_fee integer not null check (agency_fee >= 0),
  due_day smallint not null check (due_day between 1 and 28),
  due_next_month boolean not null,
  conditions text[] not null,
  other_condition text not null,
  owner jsonb not null,
  tenant jsonb not null,
  home jsonb not null,
  primary key (account_id, id)
);

-- Deux téléphones peuvent noter le même loyer : le locataire est verrouillé le temps du contrôle.
create function public.check_payment() returns trigger
language plpgsql set search_path = '' as $$
declare
  monthly_total integer;
  already_paid integer;
begin
  -- Même reçu renvoyé après une coupure : déjà enregistré, rien à ajouter.
  if exists (
    select from public.payments
    where account_id = new.account_id and receipt_id = new.receipt_id and month = new.month
  ) then
    return null;
  end if;

  select home.rent + home.charges into monthly_total
  from public.tenants as tenant
  join public.homes as home
    on home.account_id = tenant.account_id and home.id = tenant.home_id
  where tenant.account_id = new.account_id
    and tenant.id = new.tenant_id
    and home.owner_id = new.owner_id
  for update of tenant;

  select coalesce(sum(amount), 0) into already_paid
  from public.payments
  where account_id = new.account_id and tenant_id = new.tenant_id and month = new.month;

  if monthly_total is null or already_paid + new.amount > monthly_total then
    raise exception 'Ce paiement ne correspond plus au loyer dû.' using errcode = 'PT409';
  end if;
  return new;
end;
$$;

create trigger check_payment before insert on public.payments
  for each row execute function public.check_payment();

-- Note l'envoi et marque ses loyers ensemble, seulement s'ils sont tous encore à reverser.
create function public.record_payout(payout_id uuid, owner_id uuid, sent_on date, payment_ids uuid[])
returns void
language plpgsql set search_path = '' as $$
declare
  marked integer;
begin
  insert into public.payouts (id, owner_id, sent_on)
  values (record_payout.payout_id, record_payout.owner_id, record_payout.sent_on)
  on conflict do nothing;
  if not found then
    return;
  end if;

  update public.payments
  set payout_id = record_payout.payout_id
  where payments.id = any (payment_ids)
    and payments.owner_id = record_payout.owner_id
    and payments.payout_id is null;
  get diagnostics marked = row_count;

  if marked = 0 or marked <> cardinality(payment_ids) then
    raise exception 'Les loyers à reverser ont changé.' using errcode = 'PT409';
  end if;
end;
$$;

-- Droits : rien pour les visiteurs, le strict nécessaire pour le compte connecté.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;

grant select, insert, update on public.owners, public.homes, public.tenants to authenticated;
grant select, insert on public.leases to authenticated;
grant select, insert, delete on public.payouts to authenticated;
grant select, insert, delete, update (payout_id) on public.payments to authenticated;
grant execute on function public.record_payout to authenticated;

alter table public.owners enable row level security;
alter table public.homes enable row level security;
alter table public.tenants enable row level security;
alter table public.payouts enable row level security;
alter table public.payments enable row level security;
alter table public.leases enable row level security;

create policy "Son compte seulement" on public.owners for all to authenticated
  using (account_id = (select auth.uid())) with check (account_id = (select auth.uid()));
create policy "Son compte seulement" on public.homes for all to authenticated
  using (account_id = (select auth.uid())) with check (account_id = (select auth.uid()));
create policy "Son compte seulement" on public.tenants for all to authenticated
  using (account_id = (select auth.uid())) with check (account_id = (select auth.uid()));
create policy "Son compte seulement" on public.payouts for all to authenticated
  using (account_id = (select auth.uid())) with check (account_id = (select auth.uid()));
create policy "Son compte seulement" on public.payments for all to authenticated
  using (account_id = (select auth.uid())) with check (account_id = (select auth.uid()));
create policy "Son compte seulement" on public.leases for all to authenticated
  using (account_id = (select auth.uid())) with check (account_id = (select auth.uid()));

-- Un loyer déjà reversé ne s'annule pas : il faut d'abord annuler l'envoi.
create policy "Loyers pas encore reversés" on public.payments as restrictive for delete
  to authenticated using (payout_id is null);
