import { addDays, addMonths, dayOfMonth, type IsoDate, monthOf } from '../domain/dates.ts';
import { commissionOn } from '../domain/rents.ts';
import type { AgencyData, Home, Owner, Payment, Payout, Tenant } from '../domain/types.ts';

const HISTORY_MONTHS = 3;

const owner = (id: string, name: string, rate: number): Owner => ({
  id,
  name,
  rate,
  phone: '77 000 00 00',
  idNumber: '1 000 0000 00000',
  address: 'Dakar',
  payMethod: 'Wave',
  payAccount: '77 000 00 00',
  payoutDay: 15,
});

const home = (id: string, ownerId: string, address: string, unit: string, rent: number): Home => ({
  id,
  ownerId,
  address,
  unit,
  rent,
  type: 'Appartement',
  rooms: '3',
  charges: 0,
});

/** Données inventées, calées sur la date du jour pour que les retards restent crédibles. */
export function sampleData(now: IsoDate): AgencyData {
  const firstMonth = addMonths(monthOf(now), -HISTORY_MONTHS);

  const owners = [
    owner('diop', 'M. Diop', 10),
    owner('fall', 'Mme Fall', 8),
    owner('sarr', 'M. Sarr', 12),
  ];
  const homes = [
    home('d1', 'diop', 'Liberté 6, Dakar', '1er étage, porte A', 150_000),
    home('d2', 'diop', 'Liberté 6, Dakar', '1er étage, porte B', 150_000),
    home('d3', 'diop', 'Liberté 6, Dakar', '2e étage, porte A', 120_000),
    home('f1', 'fall', 'Sicap Baobab, Dakar', 'Rez-de-chaussée', 200_000),
    home('f2', 'fall', 'Sicap Baobab, Dakar', '1er étage', 100_000),
    home('s1', 'sarr', 'Ouakam, Dakar', 'Porte 4', 160_000),
    home('s2', 'sarr', 'Ouakam, Dakar', 'Porte 5', 90_000),
  ];

  const tenants: Tenant[] = [];
  const payments: Payment[] = [];
  const payouts: Payout[] = owners.map(({ id }) => ({
    id: `envoi-${id}`,
    ownerId: id,
    sentOn: dayOfMonth(addMonths(monthOf(now), -1), 14),
  }));

  /** Les mois passés sont payés et reversés ; `lastPaidOn` est absent si le loyer est en retard. */
  function rentOut(homeId: string, name: string, dueOn: IsoDate, lastPaidOn?: IsoDate) {
    const place = homes.find(({ id }) => id === homeId);
    const landlord = owners.find(({ id }) => id === place?.ownerId);
    if (!place || !landlord) throw new Error(`Logement d’exemple inconnu : ${homeId}`);
    const id = `locataire-${homeId}`;
    tenants.push({
      id,
      homeId,
      name,
      phone: '78 000 00 00',
      idNumber: '2 000 0000 00000',
      job: '',
      emergencyContact: '',
      movedIn: dayOfMonth(firstMonth, 1),
      movedOut: null,
      firstMonth,
      dueDay: Math.min(28, Number(dueOn.slice(8))),
      dueNextMonth: false,
    });

    const pay = (month: string, paidOn: IsoDate, payoutId: string | null) =>
      payments.push({
        id: `${id}-${month}`,
        receiptId: `${id}-${month}`,
        tenantId: id,
        ownerId: landlord.id,
        month,
        amount: place.rent,
        commission: commissionOn(place.rent, place, landlord.rate),
        paidOn,
        payoutId,
      });
    const lastMonth = monthOf(dueOn);
    for (let month = firstMonth; month < lastMonth; month = addMonths(month, 1)) {
      pay(month, dayOfMonth(month, 5), `envoi-${landlord.id}`);
    }
    if (lastPaidOn) pay(lastMonth, lastPaidOn, null);
  }

  const dueThisMonth = dayOfMonth(monthOf(now), 5);
  rentOut('d1', 'Awa Ndour', dueThisMonth, addDays(now, -1));
  rentOut('d2', 'Modou Faye', dueThisMonth, now);
  rentOut('d3', 'Ibou Seck', addDays(now, -6));
  rentOut('f1', 'Fatou Diallo', dueThisMonth, addDays(now, -2));
  rentOut('f2', 'Khady Gueye', addDays(now, -4));
  rentOut('s1', 'Astou Ba', dueThisMonth, addDays(now, -3));

  return { owners, homes, tenants, payments, payouts, leases: [] };
}
