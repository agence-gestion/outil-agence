import { createClient, type PostgrestError } from '@supabase/supabase-js';
import type { AgencyData, Payment, Payout } from '../domain/types.ts';

/** Moins que la limite de Supabase (1000 lignes) : au-delà, il couperait la liste sans prévenir. */
const PAGE_SIZE = 500;
const TIMEOUT_MS = 10_000;

/** Codes renvoyés quand un autre appareil a changé les mêmes informations. */
const CONFLICT_CODES = ['PT409', '23505'];

export class ConflictError extends Error {}

type Row = Record<string, unknown>;
type Table = keyof AgencyData;

const toSnake = (key: string) => key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
const toCamel = (key: string) => key.replace(/_(.)/g, (_, letter: string) => letter.toUpperCase());

/** La base écrit `owner_id`, le code `ownerId`. */
const renameKeys = (row: object, rename: (key: string) => string): Row =>
  Object.fromEntries(Object.entries(row).map(([key, value]) => [rename(key), value]));

function check({ error }: { error: PostgrestError | null }) {
  if (!error) return;
  if (CONFLICT_CODES.includes(error.code)) throw new ConflictError(error.message);
  throw new Error(error.message);
}

function connect(url: string, key: string) {
  const client = createClient(url, key, {
    global: {
      fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) }),
    },
  });

  async function readAll<K extends Table>(table: K): Promise<AgencyData[K]> {
    const rows: Row[] = [];
    let page: Row[];
    do {
      const from = rows.length;
      const result = await client
        .from(table)
        .select()
        .order('id')
        .range(from, from + PAGE_SIZE - 1);
      check(result);
      page = result.data ?? [];
      rows.push(...page);
    } while (page.length === PAGE_SIZE);
    // Les colonnes de la base et les types du code portent les mêmes noms, contrôlés à l'écriture.
    return rows.map(({ account_id, ...row }) =>
      renameKeys(row, toCamel),
    ) as unknown as AgencyData[K];
  }

  const toRows = (items: object[]) => items.map((item) => renameKeys(item, toSnake));

  return {
    async load(): Promise<AgencyData> {
      const [owners, homes, tenants, payments, payouts, leases] = await Promise.all([
        readAll('owners'),
        readAll('homes'),
        readAll('tenants'),
        readAll('payments'),
        readAll('payouts'),
        readAll('leases'),
      ]);
      return { owners, homes, tenants, payments, payouts, leases };
    },

    async save<K extends 'owners' | 'homes' | 'tenants'>(table: K, items: AgencyData[K]) {
      check(await client.from(table).upsert(toRows(items)));
    },

    /** Un contrat ne change plus après sa création. */
    async addLease(lease: AgencyData['leases'][number]) {
      check(await client.from('leases').upsert(toRows([lease]), { ignoreDuplicates: true }));
    },

    async addPayments(payments: Payment[]) {
      check(await client.from('payments').insert(toRows(payments)));
    },

    async cancelRent(receiptId: string) {
      check(await client.from('payments').delete().eq('receipt_id', receiptId));
    },

    async addPayout({ id, ownerId, sentOn }: Payout, paymentIds: string[]) {
      check(
        await client.rpc('record_payout', {
          payout_id: id,
          owner_id: ownerId,
          sent_on: sentOn,
          payment_ids: paymentIds,
        }),
      );
    },

    async cancelPayout(payoutId: string) {
      check(await client.from('payouts').delete().eq('id', payoutId));
    },

    onSignedInChange(listener: (isSignedIn: boolean) => void) {
      client.auth.onAuthStateChange((_event, session) => {
        // Supabase attend la fin de cette fonction : la suite doit partir après elle.
        setTimeout(() => listener(session !== null));
      });
    },

    async signIn(email: string, password: string): Promise<'ok' | 'refused' | 'unreachable'> {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (!error) return 'ok';
      return error.code === 'invalid_credentials' ? 'refused' : 'unreachable';
    },

    signOut: () => client.auth.signOut({ scope: 'local' }),
  };
}

export type Server = ReturnType<typeof connect>;

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_KEY: key } = import.meta.env;

/** `null` sans réglages Supabase : l'outil marche alors avec des données d'exemple. */
export const server = url && key ? connect(url, key) : null;
