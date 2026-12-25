import { describe, expect, it } from 'vitest';
import { sampleData } from '../data/sample.ts';
import { mustFind } from './rents.ts';
import { parseRentSentence } from './voice.ts';

const { tenants } = sampleData('2026-12-25');
const parse = (text: string) => {
  const { amount, tenant } = parseRentSentence(text, tenants);
  return [amount, tenant?.name];
};

describe('phrase dictée', () => {
  it.each([
    ['J’ai reçu 150 000 de Modou', 150_000, 'Modou Faye'],
    ['j’ai reçu 150000 francs de modou pour le 5 décembre', 150_000, 'Modou Faye'],
    ['Awa a payé 150 mille', 150_000, 'Awa Ndour'],
    ['Khady m’a donné 100.000 F', 100_000, 'Khady Gueye'],
    ['j’ai reçu 120 000 de hibou', 120_000, 'Ibou Seck'],
  ])('comprend « %s »', (text, amount, name) => {
    expect(parse(text)).toEqual([amount, name]);
  });

  it('laisse vide ce qui n’est pas dit, sans deviner', () => {
    expect(parse('Modou a payé')).toEqual([0, 'Modou Faye']);
    expect(parse('j’ai reçu 90 000')).toEqual([90_000, undefined]);
    expect(parse('bonjour')).toEqual([0, undefined]);
  });

  it('ne choisit pas entre deux locataires du même prénom', () => {
    const twin = { ...mustFind(tenants, 'locataire-d2'), id: 'autre', name: 'Modou Kane' };
    const both = [...tenants, twin];
    expect(parseRentSentence('150 000 de Modou', both).tenant).toBeUndefined();
    expect(parseRentSentence('150 000 de Modou Kane', both).tenant?.id).toBe('autre');
  });
});
