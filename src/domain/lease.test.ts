import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { formatDate } from './dates.ts';
import {
  depositSchedule,
  LEASE_CONDITIONS,
  leaseEnd,
  leaseLimits,
  leaseSections,
} from './lease.ts';
import { createLeasePdf } from './lease-pdf.ts';
import type { Lease } from './types.ts';

const lease: Lease = {
  id: 'bail',
  createdOn: '2026-12-25',
  start: '2027-01-01',
  duration: '3 ans',
  rent: 150_000,
  charges: 5_000,
  deposit: 300_000,
  agencyFee: 75_000,
  dueDay: 5,
  dueNextMonth: true,
  conditions: LEASE_CONDITIONS.map(({ clause }) => clause),
  otherCondition: '',
  owner: { name: 'M. Ibrahima Ndiaye', idNumber: '1', address: 'Sacré-Cœur 3, Dakar' },
  tenant: { name: 'Penda Sow', idNumber: '2', job: 'Enseignante', phone: '78 000 00 00' },
  home: { type: 'Appartement', address: 'Liberté 6, Dakar', unit: '2e, porte B', rooms: '3' },
};

const fullText = (value: Lease) =>
  leaseSections(value)
    .flatMap(({ lines }) => lines)
    .join(' ')
    .replaceAll('\u00a0', ' ');

describe('durée du bail', () => {
  it('finit la veille du troisième anniversaire', () => {
    expect(leaseEnd('2027-01-01')).toBe('2029-12-31');
    expect(leaseEnd('2028-02-29')).toBe('2031-02-28');
  });

  it('écrit les dates en français', () => {
    expect(formatDate('2027-01-01')).toBe('1er janvier 2027');
  });
});

describe('caution', () => {
  it('demande un mois à l’entrée puis étale le reste sur un an', () => {
    expect(depositSchedule(150_000, 300_000)).toEqual({ atEntry: 150_000, monthly: 12_500 });
    expect(depositSchedule(150_000, 100_000)).toEqual({ atEntry: 100_000, monthly: 0 });
  });

  it('n’est pas plafonnée au-dessus du loyer encadré', () => {
    expect(leaseLimits(500_000).deposit).toBe(1_000_000);
    expect(leaseLimits(600_000).deposit).toBeUndefined();
    expect(depositSchedule(600_000, 1_800_000)).toEqual({ atEntry: 1_800_000, monthly: 0 });
  });
});

describe('texte du contrat', () => {
  it('reprend les informations saisies', () => {
    const text = fullText(lease);
    expect(text).toContain('M. Ibrahima Ndiaye');
    expect(text).toContain('du 1er janvier 2027 au 31 décembre 2029');
    expect(text).toContain('150 000 F par mois, plus 5 000 F de charges');
    expect(text).toContain('12 500 F par mois pendant 12 mois');
  });

  it('n’écrit ni caution ni frais quand il n’y en a pas', () => {
    const titles = leaseSections({ ...lease, deposit: 0, agencyFee: 0 }).map(({ title }) => title);
    expect(titles).not.toContain('La caution');
    expect(titles).not.toContain('Les frais d’agence');
  });
});

describe('PDF', () => {
  it('est créé même avec des lettres absentes de la police ou un texte très long', async () => {
    const bytes = await createLeasePdf({
      ...lease,
      tenant: { ...lease.tenant, name: 'Ŋoné Sène 😀' },
      otherCondition: `${'Une condition détaillée. '.repeat(300)}${'x'.repeat(400)}`,
    });
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBeGreaterThan(1);
  });
});
