import { addDays, addYears, formatDate, type IsoDate } from './dates.ts';
import { formatMoney } from './format.ts';
import type { DueTerms, Home, Lease } from './types.ts';

/** Plafonds du décret sénégalais 2023-382, à faire confirmer par un juriste. */
const REGULATED_RENT = 500_000;
export const DEPOSIT_INSTALLMENTS = 12;

export const LEASE_CONDITIONS = [
  {
    title: 'État des lieux à joindre',
    hint: 'Fait ensemble à la remise des clés',
    clause: 'Un état des lieux est fait ensemble à la remise des clés et joint au contrat.',
  },
  {
    title: 'Pas de sous-location',
    hint: 'Sauf accord écrit du propriétaire',
    clause: 'Le preneur ne peut pas sous-louer sans l’accord écrit du bailleur.',
  },
  {
    title: 'Entretien courant',
    hint: 'Petites réparations au locataire',
    clause: 'Le preneur prend en charge l’entretien courant et les petites réparations.',
  },
  {
    title: 'Quittance à chaque paiement',
    hint: 'Envoyée sur WhatsApp',
    clause: 'Une quittance est remise au preneur pour chaque loyer payé.',
  },
  {
    title: 'Animaux interdits',
    hint: 'Seulement si le propriétaire le veut',
    clause: 'Les animaux ne sont pas acceptés dans le logement.',
  },
] as const;

export const leaseEnd = (start: IsoDate) => addDays(addYears(start, 3), -1);

/** Plafonds de caution et de frais d'agence, ou `undefined` si le loyer n'est pas encadré. */
export const leaseLimits = (rent: number) =>
  rent <= REGULATED_RENT
    ? { deposit: rent * 2, agencyFee: Math.floor(rent / 2) }
    : { deposit: undefined, agencyFee: undefined };

/** Un mois de caution à l'entrée, le reste étalé sur un an quand le loyer est encadré. */
export function depositSchedule(rent: number, deposit: number) {
  const atEntry = rent <= REGULATED_RENT ? Math.min(rent, deposit) : deposit;
  return { atEntry, monthly: Math.ceil((deposit - atEntry) / DEPOSIT_INSTALLMENTS) };
}

export const homeLabel = ({ address, unit }: Pick<Home, 'address' | 'unit'>) =>
  [address, unit].filter(Boolean).join(', ');

export const roomsLabel = ({ type, rooms }: Pick<Home, 'type' | 'rooms'>) =>
  rooms ? `${type}, ${rooms} ${Number(rooms) > 1 ? 'pièces' : 'pièce'}` : type;

export const dueLabel = ({ dueDay, dueNextMonth }: DueTerms) =>
  `${dueDay} du mois${dueNextMonth ? ' suivant' : ''}`;

/** Texte du contrat, partagé par l'aperçu à l'écran et le PDF. */
export function leaseSections(lease: Omit<Lease, 'id'>) {
  const { owner, tenant, home, rent, charges, deposit, agencyFee, start } = lease;
  const { atEntry, monthly } = depositSchedule(rent, deposit);
  const sections = [
    {
      title: 'Entre',
      lines: [
        `${owner.name}, bailleur, carte d’identité n° ${owner.idNumber}, demeurant à ${owner.address},`,
        `et ${tenant.name}, preneur, carte d’identité n° ${tenant.idNumber}${tenant.job && `, ${tenant.job}`}.`,
      ],
    },
    { title: 'Le logement', lines: [`${roomsLabel(home)}, ${homeLabel(home)}.`] },
    {
      title: 'La durée',
      lines: [
        lease.duration === '3 ans'
          ? `3 ans, du ${formatDate(start)} au ${formatDate(leaseEnd(start))}, renouvelable. Le bailleur qui ne veut pas renouveler prévient 6 mois avant la fin.`
          : `Sans date de fin, à compter du ${formatDate(start)}.`,
      ],
    },
    {
      title: 'Le loyer',
      lines: [
        `${formatMoney(rent)} par mois${charges ? `, plus ${formatMoney(charges)} de charges` : ''}, à payer avant le ${dueLabel(lease)}.`,
      ],
    },
  ];
  if (deposit) {
    const rest = monthly
      ? `, puis ${formatMoney(monthly)} par mois pendant ${DEPOSIT_INSTALLMENTS} mois`
      : '';
    sections.push({
      title: 'La caution',
      lines: [`${formatMoney(deposit)} : ${formatMoney(atEntry)} à l’entrée${rest}.`],
    });
  }
  if (agencyFee) {
    sections.push({ title: 'Les frais d’agence', lines: [`${formatMoney(agencyFee)}.`] });
  }
  const conditions = [...lease.conditions, lease.otherCondition].filter(Boolean);
  if (conditions.length) sections.push({ title: 'Les conditions', lines: conditions });
  return sections;
}
