const integer = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

/** Espace insécable simple : l'espace fine d'Intl n'existe pas dans les polices du PDF. */
export const formatNumber = (value: number) => integer.format(value).replace(/\s/g, '\u00a0');

export const formatMoney = (value: number) => `${formatNumber(value)}\u00a0F`;

export const formatRate = (rate: number) => `${decimal.format(rate)}\u00a0%`;

/** « de Modou », « d’Awa », « d’octobre ». */
export const de = (word: string) =>
  /^[aeiouyàâéèêëîïôû]/i.test(word) ? `d’${word}` : `de ${word}`;

export const listWords = new Intl.ListFormat('fr-FR', { type: 'conjunction' });

export const plural = (count: number, word: string) =>
  `${count} ${count > 1 ? word.replace(/(\p{L}+)/gu, '$1s') : word}`;
