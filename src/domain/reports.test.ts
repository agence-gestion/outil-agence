import { expect, test } from 'vitest';
import { sampleData } from '../data/sample.ts';
import { agencyEarnings, owedToOwners, unpaidRents } from './reports.ts';

const NOW = '2026-12-25';
const data = sampleData(NOW);

test('les loyers impayés, le plus en retard d’abord', () => {
  const { loyers, total_en_retard } = unpaidRents(data, NOW);
  expect(loyers.map((rent) => [rent.locataire, rent.mois, rent.jours_de_retard])).toEqual([
    ['Ibou Seck', '2026-12', 6],
    ['Khady Gueye', '2026-12', 4],
  ]);
  expect(total_en_retard).toBe(loyers.reduce((total, rent) => total + rent.reste_a_payer, 0));
});

test('un loyer attendu mais pas encore échu ne compte pas comme un retard', () => {
  const early = unpaidRents(sampleData(NOW), '2026-12-19');
  expect(early.loyers.map((rent) => rent.jours_de_retard)).toEqual([0, 0]);
  expect(early.total_en_retard).toBe(0);
  expect(early.total_reste_a_payer).toBeGreaterThan(0);
});

test('ce qui revient aux propriétaires et à l’agence fait le total reçu', () => {
  const { proprietaires, total_a_reverser } = owedToOwners(data, NOW);
  expect(proprietaires.length).toBe(3);
  for (const owner of proprietaires) {
    expect(owner.a_reverser + owner.commission_agence).toBe(owner.loyers_recus);
  }
  expect(total_a_reverser).toBe(proprietaires.reduce((sum, owner) => sum + owner.a_reverser, 0));
});

test('les gains suivent le mois où l’argent est reçu', () => {
  const { mois } = agencyEarnings(data, NOW, '2026-12', 2);
  expect(mois.map(({ mois, mois_en_cours }) => [mois, mois_en_cours])).toEqual([
    ['2026-11', false],
    ['2026-12', true],
  ]);
  const december = data.payments.filter((payment) => payment.paidOn.startsWith('2026-12'));
  expect(mois[1]?.gains_agence).toBe(december.reduce((sum, p) => sum + p.commission, 0));
});

test('aucune information privée ne part vers Claude', () => {
  const sent = JSON.stringify([
    unpaidRents(data, NOW),
    owedToOwners(data, NOW),
    agencyEarnings(data, NOW, '2026-12', 12),
  ]);
  for (const { phone, idNumber } of [...data.owners, ...data.tenants]) {
    if (phone) expect(sent).not.toContain(phone);
    if (idNumber) expect(sent).not.toContain(idNumber);
  }
});
