import type { SupabaseClient } from '@supabase/supabase-js';
import type { AgencyData } from '../domain/types.ts';

/* Lecture des tables, commune à l'outil et au connecteur Claude (`supabase/functions/agence`). */

/** Moins que la limite de Supabase (1000 lignes) : au-delà, il couperait la liste sans prévenir. */
const PAGE_SIZE = 500;

type Row = Record<string, unknown>;

const toCamel = (key: string) => key.replace(/_(.)/g, (_, letter: string) => letter.toUpperCase());

/** La base écrit `owner_id`, le code `ownerId`. */
export const renameKeys = (row: object, rename: (key: string) => string): Row =>
  Object.fromEntries(Object.entries(row).map(([key, value]) => [rename(key), value]));

export async function readAll<K extends keyof AgencyData>(
  client: Pick<SupabaseClient, 'from'>,
  table: K,
): Promise<AgencyData[K]> {
  const rows: Row[] = [];
  let page: Row[];
  do {
    const from = rows.length;
    const { data, error } = await client
      .from(table)
      .select()
      .order('id')
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    page = data ?? [];
    rows.push(...page);
  } while (page.length === PAGE_SIZE);
  // Les colonnes de la base et les types du code portent les mêmes noms, contrôlés à l'écriture.
  return rows.map(({ account_id, ...row }) => renameKeys(row, toCamel)) as unknown as AgencyData[K];
}
