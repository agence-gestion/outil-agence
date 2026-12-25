import type { Tenant } from './types.ts';

const MIN_AMOUNT = 1000;

const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const wordsOf = (text: string): string[] => normalize(text).match(/[a-z]+/g) ?? [];

/** Vrai si une seule lettre a été ajoutée, retirée ou changée (« hibou » pour « Ibou »). */
function isClose(a: string, b: string) {
  if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return false;
  let start = 0;
  while (start < a.length && a[start] === b[start]) start++;
  const skip = (word: string, other: string) => (word.length >= other.length ? start + 1 : start);
  return a.slice(skip(a, b)) === b.slice(skip(b, a));
}

function parseAmount(text: string) {
  const amounts = [...text.matchAll(/(\d[\d\s.]*)(\s*mille)?/gi)].map(
    ([, digits = '', thousand]) => Number(digits.replace(/\D/g, '')) * (thousand ? 1000 : 1),
  );
  return Math.max(0, ...amounts.filter((amount) => amount >= MIN_AMOUNT));
}

function findTenant(text: string, tenants: Tenant[]) {
  const spoken = wordsOf(text);
  const scored = tenants
    .map((tenant) => {
      const scores = wordsOf(tenant.name).map<number>((word) => {
        if (spoken.includes(word)) return 2;
        return spoken.some((heard) => isClose(heard, word)) ? 1 : 0;
      });
      return { tenant, score: scores.reduce((total, score) => total + score, 0) };
    })
    .sort((a, b) => b.score - a.score);
  const [best, second] = scored;
  const isClear = best && best.score > 0 && best.score > (second?.score ?? 0);
  return isClear ? best.tenant : undefined;
}

/** Lit « J'ai reçu 150 000 de Modou ». Ce qui n'est pas compris reste vide, jamais deviné. */
export const parseRentSentence = (text: string, tenants: Tenant[]) => ({
  amount: parseAmount(text),
  tenant: findTenant(text, tenants),
});
