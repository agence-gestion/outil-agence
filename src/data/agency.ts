import { type IsoDate, today } from '../domain/dates.ts';
import { mustFind, splitPayment } from '../domain/rents.ts';
import type { AgencyData, Home, Lease, Owner, Payment, Payout, Tenant } from '../domain/types.ts';
import { sampleData } from './sample.ts';
import { ConflictError, type Server, server } from './server.ts';
import { createPersistentStore, createStore } from './store.ts';

/*
 * Seul fichier qui change les données de l'agence. Chaque changement part d'abord sur Supabase ;
 * l'écran ne se met à jour que s'il est bien enregistré. Sans réglages Supabase, tout reste dans
 * le navigateur, avec des données d'exemple.
 */
const EMPTY: AgencyData = {
  owners: [],
  homes: [],
  tenants: [],
  payments: [],
  payouts: [],
  leases: [],
};

type Connection = 'loading' | 'signedOut' | 'unreachable' | 'ready';

const store = server
  ? createStore(EMPTY)
  : createPersistentStore('outil-agence:v1', () => sampleData(today()));
const connection = createStore<Connection>(server ? 'loading' : 'ready');
const saving = createStore({ isSaving: false, error: '' });

export const isSample = !server;
export const useAgency = store.use;
export const useConnection = connection.use;
export const useSaving = saving.use;

/** Change à chaque écriture ou lecture : une réponse plus ancienne est ignorée. */
let version = 0;

export async function refresh() {
  if (!server || saving.get().isSaving) return;
  const started = ++version;
  try {
    const data = await server.load();
    if (started !== version) return;
    store.update(() => data);
    connection.update(() => 'ready');
  } catch {
    // Déjà ouvert, l'outil garde les dernières données lues ; l'écriture, elle, prévient.
    if (started === version && connection.get() !== 'ready') {
      connection.update(() => 'unreachable');
    }
  }
}

/** Relit tout en ligne : un autre appareil a pu ajouter des loyers depuis l'ouverture. */
export async function createBackup() {
  const data = server ? await server.load() : store.get();
  return new File([JSON.stringify(data, null, 2)], `Copie agence ${today()}.json`, {
    type: 'application/json',
  });
}

export function retry() {
  connection.update(() => 'loading');
  return refresh();
}

server?.onSignedInChange((isSignedIn) => {
  if (!isSignedIn) {
    version++;
    store.update(() => EMPTY);
    connection.update(() => 'signedOut');
  } else if (connection.get() !== 'ready') {
    retry();
  }
});

if (server) {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && connection.get() === 'ready') refresh();
  });
}

export const signIn = server?.signIn;
export const signOut = server?.signOut;
export const accessRequest = server?.accessRequest;
export const answerAccess = server?.answerAccess;

export const clearSaveError = () => {
  if (saving.get().error) saving.update((current) => ({ ...current, error: '' }));
};

/** Renvoie `true` si le changement est enregistré. */
async function commit(
  write: (server: Server) => Promise<void>,
  change: (data: AgencyData) => AgencyData,
) {
  if (saving.get().isSaving) return false;
  version++;
  saving.update(() => ({ isSaving: true, error: '' }));
  let error = '';
  try {
    if (server) await write(server);
    store.update(change);
  } catch (cause) {
    error =
      cause instanceof ConflictError
        ? 'Pas enregistré : ces informations ont changé sur un autre appareil. Vérifiez, puis recommencez.'
        : 'Pas enregistré. Vérifiez votre connexion internet, puis recommencez.';
  }
  saving.update(() => ({ isSaving: false, error }));
  refresh();
  return !error;
}

/** `crypto.randomUUID` n'existe pas en http hors localhost, donc pas sur un téléphone de test. */
export const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  )
    .join('')
    .replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, '$1-$2-$3-$4-$5');

const upsert = <T extends { id: string }>(items: T[], changed: T[]) => [
  ...items.map((item) => changed.find(({ id }) => id === item.id) ?? item),
  ...changed.filter(({ id }) => !items.some((item) => item.id === id)),
];

export const saveOwner = (owner: Owner, homes: Home[] = []) =>
  commit(
    async (target) => {
      await target.save('owners', [owner]);
      if (homes.length > 0) await target.save('homes', homes);
    },
    (data) => ({
      ...data,
      owners: upsert(data.owners, [owner]),
      homes: upsert(data.homes, homes),
    }),
  );

export const saveHome = (home: Home) =>
  commit(
    (target) => target.save('homes', [home]),
    (data) => ({ ...data, homes: upsert(data.homes, [home]) }),
  );

export const saveTenant = (tenant: Tenant) =>
  commit(
    (target) => target.save('tenants', [tenant]),
    (data) => ({ ...data, tenants: upsert(data.tenants, [tenant]) }),
  );

export const saveLease = (lease: Lease) =>
  commit(
    (target) => target.addLease(lease),
    (data) => ({ ...data, leases: upsert(data.leases, [lease]) }),
  );

export interface RentReceived {
  receiptId: string;
  tenantId: string;
  amount: number;
  paidOn: IsoDate;
}

/** Le numéro vient de l'écran : rappeler la fonction avec le même n'ajoute rien. */
export async function recordRent({ receiptId, tenantId, amount, paidOn }: RentReceived) {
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
  await commit(
    (target) => target.addPayments(lines),
    (current) => ({ ...current, payments: [...current.payments, ...lines] }),
  );
}

export const cancelRent = (receiptId: string) =>
  commit(
    (target) => target.cancelRent(receiptId),
    (data) => ({
      ...data,
      payments: data.payments.filter((p) => p.receiptId !== receiptId || p.payoutId),
    }),
  );

/** `payments` : les loyers comptés dans le montant que l'écran vient de montrer. */
export function recordPayout(payout: Payout, payments: Payment[]) {
  const sent = new Set(payments.map(({ id }) => id));
  return commit(
    (target) => target.addPayout(payout, [...sent]),
    (data) => ({
      ...data,
      payouts: upsert(data.payouts, [payout]),
      payments: data.payments.map((p) => (sent.has(p.id) ? { ...p, payoutId: payout.id } : p)),
    }),
  );
}

export const cancelPayout = (payoutId: string) =>
  commit(
    (target) => target.cancelPayout(payoutId),
    (data) => ({
      ...data,
      payouts: data.payouts.filter(({ id }) => id !== payoutId),
      payments: data.payments.map((p) => (p.payoutId === payoutId ? { ...p, payoutId: null } : p)),
    }),
  );

export const resetSample = () => store.update(() => sampleData(today()));
