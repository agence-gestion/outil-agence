import { describe, expect, it } from 'vitest';
import { sampleData } from '../data/sample.ts';
import {
  commissionOn,
  defaultFirstMonth,
  dueDate,
  mustFind,
  openRents,
  receiptsOf,
  splitPayment,
  suggestedAmount,
  totals,
  unsentPayments,
} from './rents.ts';
import type { AgencyData, Tenant } from './types.ts';

const NOW = '2026-12-25';
const data = sampleData(NOW);
const modou = mustFind(data.tenants, 'locataire-d2');
const ibou = mustFind(data.tenants, 'locataire-d3');

const withTenant = (changed: Tenant): AgencyData => ({
  ...data,
  tenants: data.tenants.map((tenant) => (tenant.id === changed.id ? changed : tenant)),
});

describe('date limite', () => {
  it('tombe le mois suivant quand le loyer est payé après le mois occupé', () => {
    expect(dueDate('2026-12', { dueDay: 5, dueNextMonth: true })).toBe('2027-01-05');
    expect(dueDate('2026-12', { dueDay: 5, dueNextMonth: false })).toBe('2026-12-05');
  });
});

describe('loyers non soldés', () => {
  it('liste les retards, du plus ancien au plus récent', () => {
    expect(openRents(data, NOW).map((r) => [r.tenant.name, r.daysLate, r.remaining])).toEqual([
      ['Ibou Seck', 6, 120_000],
      ['Khady Gueye', 4, 100_000],
    ]);
  });

  it('ne réclame pas un loyer dont la date limite est le mois prochain', () => {
    const later = withTenant({ ...ibou, dueDay: 5, dueNextMonth: true });
    expect(openRents(later, NOW).some((r) => r.tenant.id === ibou.id)).toBe(false);
    expect(openRents(later, '2027-01-02').find((r) => r.tenant.id === ibou.id)?.daysLate).toBe(0);
    expect(openRents(later, '2027-01-08').find((r) => r.tenant.id === ibou.id)?.daysLate).toBe(3);
  });

  it('s’arrête après le départ du locataire', () => {
    const left = withTenant({ ...ibou, movedOut: '2026-11-30' });
    expect(openRents(left, '2027-03-01').some((r) => r.tenant.id === ibou.id)).toBe(false);
  });
});

describe('répartition d’un versement', () => {
  it('solde le mois le plus ancien avant de passer au suivant', () => {
    expect(splitPayment(data, ibou, 200_000)).toEqual([
      { month: '2026-12', amount: 120_000, commission: 12_000 },
      { month: '2027-01', amount: 80_000, commission: 8_000 },
    ]);
  });

  it('garde le reste à payer après un paiement partiel', () => {
    const [share] = splitPayment(data, ibou, 50_000) ?? [];
    const partial: AgencyData = {
      ...data,
      payments: [
        ...data.payments,
        {
          month: share?.month ?? '',
          amount: 50_000,
          commission: 5_000,
          id: 'p',
          receiptId: 'r',
          tenantId: ibou.id,
          ownerId: 'diop',
          paidOn: NOW,
          payoutId: null,
        },
      ],
    };
    expect(suggestedAmount(partial, ibou)).toBe(70_000);
  });

  it('refuse un montant vide, négatif ou bien trop grand', () => {
    expect(splitPayment(data, modou, 0)).toBeNull();
    expect(splitPayment(data, modou, -5)).toBeNull();
    expect(splitPayment(data, modou, Number.NaN)).toBeNull();
    expect(splitPayment(data, modou, 150_000_000)).toBeNull();
  });
});

describe('commission', () => {
  const home = mustFind(data.homes, 'd2');

  it('suit le taux du propriétaire', () => {
    expect(commissionOn(150_000, home, 8)).toBe(12_000);
    expect(commissionOn(150_000, home, 7.5)).toBe(11_250);
  });

  it('ne porte pas sur les charges', () => {
    expect(commissionOn(155_000, { ...home, charges: 5_000 }, 10)).toBe(15_000);
  });
});

describe('argent à reverser', () => {
  it('compte seulement les loyers reçus et pas encore envoyés', () => {
    expect(totals(unsentPayments(data, 'diop'))).toEqual({
      received: 300_000,
      commission: 30_000,
      forOwner: 270_000,
    });
  });

  it('sépare exactement la part de l’agence de celle des propriétaires', () => {
    const { received, commission, forOwner } = totals(data.payments);
    expect(commission + forOwner).toBe(received);
  });
});

describe('versements', () => {
  it('regroupe les mois payés en une fois', () => {
    const lines = data.payments.slice(0, 2).map((p) => ({ ...p, receiptId: 'même' }));
    const receipts = receiptsOf(lines);
    expect(receipts).toHaveLength(1);
    expect(receipts[0]?.amount).toBe(300_000);
  });
});

describe('premier loyer suivi', () => {
  const nextMonth = { dueDay: 5, dueNextMonth: true };
  const sameMonth = { dueDay: 5, dueNextMonth: false };

  it('commence au loyer pas encore échu pour un locataire déjà en place', () => {
    expect(defaultFirstMonth('2024-03-01', nextMonth, NOW)).toBe('2026-12');
    expect(defaultFirstMonth('2024-03-01', nextMonth, '2027-01-02')).toBe('2026-12');
    expect(defaultFirstMonth('2024-03-01', sameMonth, NOW)).toBe('2027-01');
  });

  it('commence à l’arrivée pour un nouveau locataire', () => {
    expect(defaultFirstMonth('2027-02-01', nextMonth, NOW)).toBe('2027-02');
    expect(defaultFirstMonth('2026-12-20', sameMonth, NOW)).toBe('2026-12');
  });
});

describe('données d’exemple', () => {
  it('restent cohérentes quel que soit le jour', () => {
    for (const day of ['2026-12-25', '2027-01-01', '2027-02-03', '2027-03-06', '2028-02-29']) {
      const late = openRents(sampleData(day), day).filter((r) => r.daysLate > 0);
      const names = new Set(late.map((r) => r.tenant.name));
      expect(names, day).toEqual(new Set(['Ibou Seck', 'Khady Gueye']));
    }
  });
});
