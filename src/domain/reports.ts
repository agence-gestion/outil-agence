import { addMonths, type IsoDate, type Month, monthOf } from './dates.ts';
import { dueDate, openRents, placeOf, receivedIn, totals, unsentPayments } from './rents.ts';
import type { AgencyData } from './types.ts';

/* Réponses du connecteur Claude : mêmes calculs que les écrans, sans téléphone ni pièce d'identité. */

export function unpaidRents(data: AgencyData, now: IsoDate) {
  const rents = openRents(data, now).map(({ tenant, month, remaining, daysLate }) => {
    const { home, owner } = placeOf(data, tenant);
    return {
      locataire: tenant.name,
      logement: [home.type, home.unit, home.address].filter(Boolean).join(', '),
      proprietaire: owner.name,
      mois: month,
      reste_a_payer: remaining,
      date_limite: dueDate(month, tenant),
      jours_de_retard: daysLate,
    };
  });
  return {
    date: now,
    monnaie: 'FCFA',
    total_en_retard: rents
      .filter((rent) => rent.jours_de_retard > 0)
      .reduce((total, rent) => total + rent.reste_a_payer, 0),
    total_reste_a_payer: rents.reduce((total, rent) => total + rent.reste_a_payer, 0),
    loyers: rents,
  };
}

export function owedToOwners(data: AgencyData, now: IsoDate) {
  const owners = data.owners.flatMap((owner) => {
    const { received, commission, forOwner } = totals(unsentPayments(data, owner.id));
    return received > 0
      ? {
          proprietaire: owner.name,
          a_reverser: forOwner,
          loyers_recus: received,
          commission_agence: commission,
          a_envoyer_avant_le_jour: owner.payoutDay,
          moyen_de_paiement: owner.payMethod,
        }
      : [];
  });
  return {
    date: now,
    monnaie: 'FCFA',
    total_a_reverser: owners.reduce((total, owner) => total + owner.a_reverser, 0),
    proprietaires: owners,
  };
}

/** Commissions des loyers encaissés dans chaque mois, du plus ancien au plus récent. */
export function agencyEarnings(data: AgencyData, now: IsoDate, lastMonth: Month, count: number) {
  return {
    date: now,
    monnaie: 'FCFA',
    mois: Array.from({ length: count }, (_, index) => {
      const month = addMonths(lastMonth, index - count + 1);
      const { received, commission } = totals(receivedIn(data, month));
      return {
        mois: month,
        gains_agence: commission,
        loyers_recus: received,
        mois_en_cours: month === monthOf(now),
      };
    }),
  };
}
