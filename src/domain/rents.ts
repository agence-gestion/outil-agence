import { addMonths, dayOfMonth, daysBetween, type IsoDate, type Month, monthOf } from './dates.ts';
import type { AgencyData, DueTerms, Home, Owner, Payment, Tenant } from './types.ts';

/** Au-delà, un montant saisi est presque sûrement une faute de frappe. */
const MAX_MONTHS_PER_RECEIPT = 12;

export interface OpenRent {
  tenant: Tenant;
  month: Month;
  remaining: number;
  daysLate: number;
}

export interface Receipt {
  id: string;
  tenantId: string;
  paidOn: IsoDate;
  amount: number;
  lines: Payment[];
}

export interface RentShare {
  month: Month;
  amount: number;
  commission: number;
}

const sum = <T>(items: T[], value: (item: T) => number) =>
  items.reduce((total, item) => total + value(item), 0);

export function mustFind<T extends { id: string }>(items: T[], id: string | undefined): T {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) throw new Error(`Élément introuvable : ${id}`);
  return item;
}

export function placeOf(data: AgencyData, tenant: Tenant): { home: Home; owner: Owner } {
  const home = mustFind(data.homes, tenant.homeId);
  return { home, owner: mustFind(data.owners, home.ownerId) };
}

export const currentTenant = (data: AgencyData, homeId: string) =>
  data.tenants.find((tenant) => tenant.homeId === homeId && !tenant.movedOut);

export const dueDate = (month: Month, terms: DueTerms): IsoDate =>
  dayOfMonth(terms.dueNextMonth ? addMonths(month, 1) : month, terms.dueDay);

const monthlyTotal = (home: Home) => home.rent + home.charges;

function remainingFor(data: AgencyData, tenant: Tenant, month: Month) {
  const { home } = placeOf(data, tenant);
  const paid = data.payments.filter((p) => p.tenantId === tenant.id && p.month === month);
  return Math.max(0, monthlyTotal(home) - sum(paid, (p) => p.amount));
}

const isTracked = (tenant: Tenant, month: Month) =>
  !tenant.movedOut || month <= monthOf(tenant.movedOut);

/** Loyers non soldés dont la date limite tombe au plus tard à la fin de ce mois-ci. */
export function openRents(data: AgencyData, now: IsoDate): OpenRent[] {
  const rents = data.tenants.flatMap((tenant) => {
    const open: OpenRent[] = [];
    let month = tenant.firstMonth;
    while (isTracked(tenant, month) && monthOf(dueDate(month, tenant)) <= monthOf(now)) {
      const remaining = remainingFor(data, tenant, month);
      const daysLate = Math.max(0, daysBetween(dueDate(month, tenant), now));
      if (remaining > 0) open.push({ tenant, month, remaining, daysLate });
      month = addMonths(month, 1);
    }
    return open;
  });
  return rents.sort((a, b) => b.daysLate - a.daysLate);
}

/** La commission porte sur le loyer, pas sur les charges, même pour un paiement partiel. */
export const commissionOn = (amount: number, home: Home, rate: number) =>
  Math.round((amount * (home.rent / monthlyTotal(home)) * rate) / 100);

/**
 * Répartit un versement sur les mois non soldés, du plus ancien au plus récent.
 * Renvoie `null` si le montant ne peut pas correspondre à des loyers.
 */
export function splitPayment(data: AgencyData, tenant: Tenant, amount: number): RentShare[] | null {
  const { home, owner } = placeOf(data, tenant);
  const shares: RentShare[] = [];
  let left = amount;
  let month = tenant.firstMonth;
  while (left > 0 && shares.length < MAX_MONTHS_PER_RECEIPT && isTracked(tenant, month)) {
    const share = Math.min(left, remainingFor(data, tenant, month));
    if (share > 0) {
      shares.push({ month, amount: share, commission: commissionOn(share, home, owner.rate) });
      left -= share;
    }
    month = addMonths(month, 1);
  }
  return left === 0 && shares.length > 0 ? shares : null;
}

/** Montant à proposer : le reste du plus ancien loyer non soldé, sinon le prochain loyer. */
export function suggestedAmount(data: AgencyData, tenant: Tenant) {
  let month = tenant.firstMonth;
  while (isTracked(tenant, month)) {
    const remaining = remainingFor(data, tenant, month);
    if (remaining > 0) return remaining;
    month = addMonths(month, 1);
  }
  return 0;
}

export function totals(payments: Pick<Payment, 'amount' | 'commission'>[]) {
  const received = sum(payments, (p) => p.amount);
  const commission = sum(payments, (p) => p.commission);
  return { received, commission, forOwner: received - commission };
}

/** Paiements encaissés dont la part du propriétaire n'est pas encore partie. */
export const unsentPayments = (data: AgencyData, ownerId?: string) =>
  data.payments.filter((p) => !p.payoutId && (!ownerId || p.ownerId === ownerId));

export const receivedIn = (data: AgencyData, month: Month) =>
  data.payments.filter((p) => monthOf(p.paidOn) === month);

export function commissionHistory(data: AgencyData, lastMonth: Month, count: number) {
  return Array.from({ length: count }, (_, index) => {
    const month = addMonths(lastMonth, index - count + 1);
    return { month, commission: totals(receivedIn(data, month)).commission };
  });
}

/** Regroupe les lignes d'un même versement, le plus récent d'abord. */
export function receiptsOf(payments: Payment[]): Receipt[] {
  const receipts = new Map<string, Receipt>();
  for (const line of payments) {
    const receipt = receipts.get(line.receiptId);
    if (receipt) {
      receipt.amount += line.amount;
      receipt.lines.push(line);
    } else {
      const { receiptId, tenantId, paidOn, amount } = line;
      receipts.set(receiptId, { id: receiptId, tenantId, paidOn, amount, lines: [line] });
    }
  }
  return [...receipts.values()].sort((a, b) => b.paidOn.localeCompare(a.paidOn));
}

/** Premier loyer pas encore échu, sans remonter avant l'arrivée du locataire. */
export function defaultFirstMonth(movedIn: IsoDate, terms: DueTerms, now: IsoDate): Month {
  const thisMonth = monthOf(now);
  const candidates = [addMonths(thisMonth, -1), thisMonth, addMonths(thisMonth, 1)];
  const notDue = candidates.find((month) => dueDate(month, terms) >= now) ?? thisMonth;
  const arrival = monthOf(movedIn);
  return arrival > notDue || arrival === thisMonth ? arrival : notDue;
}
