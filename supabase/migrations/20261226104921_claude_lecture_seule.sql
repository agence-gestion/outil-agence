-- Un accès donné à une autre application (Claude) porte un `client_id` : il lit, il n'écrit jamais.
-- Ces règles s'ajoutent à « Son compte seulement » ; l'outil lui-même n'a pas de `client_id`.
do $$
declare
  target text;
begin
  foreach target in array array['owners', 'homes', 'tenants', 'payouts', 'payments', 'leases'] loop
    execute format(
      'create policy "Autres applications : pas d’ajout" on public.%I as restrictive for insert
        to authenticated with check ((select auth.jwt() ->> ''client_id'') is null)', target);
    execute format(
      'create policy "Autres applications : pas de changement" on public.%I as restrictive for update
        to authenticated using ((select auth.jwt() ->> ''client_id'') is null)', target);
    execute format(
      'create policy "Autres applications : pas de suppression" on public.%I as restrictive for delete
        to authenticated using ((select auth.jwt() ->> ''client_id'') is null)', target);
  end loop;
end;
$$;
