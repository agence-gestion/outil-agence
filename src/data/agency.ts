import { type IsoDate, today } from '../domain/dates.ts';
import { mustFind, splitPayment, unsentPayments } from '../domain/rents.ts';
import type { AgencyData, Home, Lease, Owner, Payment, Payout, Tenant } from '../domain/types.ts';
import { createPersistentStore } from './persistent-store.ts';
import { sampleData } from './sample.ts';

/*
 * Seul fichier qui lit et écrit les données de l'agence. Elles vivent pour l'instant
 * dans le navigateur ; brancher Supabase se fera ici, sans toucher aux écrans.
 */
const store = createPersistentStore<AgencyData>('outil-agence:v1', () => sampleData(today()));

export const useAgency = store.use;

/** `crypto.randomUUID` n'existe pas en http hors localhost, donc pas sur un téléphone de test. */
export const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');

function upsert<T extends { id: string }>(items: T[], item: T) {
  return items.some(({ id }) => id === item.id)
    ? items.map((existing) => (existing.id === item.id ? item : existing))
    : [...items, item];
}

type Draft<T extends { id: string }> = Omit<T, 'id'> & { id?: string };

function save<K extends 'owners' | 'homes' | 'tenants' | 'leases'>(
  key: K,
  draft: Draft<AgencyData[K][number]>,
) {
  const id = draft.id ?? newId();
  store.update((data) => ({ ...data, [key]: upsert<{ id: string }>(data[key], { ...draft, id }) }));
  return id;
}

export const saveOwner = (owner: Draft<Owner>) => save('owners', owner);
export const saveHome = (home: Draft<Home>) => save('homes', home);
export const saveTenant = (tenant: Draft<Tenant>) => save('tenants', tenant);
export const saveLease = (lease: Draft<Lease>) => save('leases', lease);

export interface RentReceived {
  receiptId: string;
  tenantId: string;
  amount: number;
  paidOn: IsoDate;
}

/** Le numéro vient de l'écran : rappeler la fonction avec le même n'ajoute rien. */
export function recordRent({ receiptId, tenantId, amount, paidOn }: RentReceived) {
  const data = store.get();
  if (data.payments.some((p) => p.receiptId === receiptId)) return;
  const tenant = mustFind(data.tenants, tenantId);
  const shares = splitPayment(data, tenant, amount);
  if (!shares) throw new Error('Ce montant ne correspond à aucun loyer.');
  const { ownerId } = mustFind(data.homes, tenant.homeId);
  const lines = shares.map(
    (share): Payment => ({
      ...share,
      id: newId(),
      receiptId,
      tenantId,
      ownerId,
      paidOn,
      payoutId: null,
    }),
  );
  store.update((current) => ({ ...current, payments: [...current.payments, ...lines] }));
}

export const cancelRent = (receiptId: string) =>
  store.update((data) => ({
    ...data,
    payments: data.payments.filter((p) => p.receiptId !== receiptId || p.payoutId),
  }));

export function recordPayout({ id: payoutId, ownerId, sentOn }: Payout) {
  const sent = new Set(unsentPayments(store.get(), ownerId).map((p) => p.id));
  if (sent.size === 0) throw new Error('Rien à reverser à ce propriétaire.');
  store.update((data) => ({
    ...data,
    payouts: [...data.payouts, { id: payoutId, ownerId, sentOn }],
    payments: data.payments.map((p) => (sent.has(p.id) ? { ...p, payoutId } : p)),
  }));
}

export const cancelPayout = (payoutId: string) =>
  store.update((data) => ({
    ...data,
    payouts: data.payouts.filter(({ id }) => id !== payoutId),
    payments: data.payments.map((p) => (p.payoutId === payoutId ? { ...p, payoutId: null } : p)),
  }));

export const resetSample = () => store.update(() => sampleData(today()));
