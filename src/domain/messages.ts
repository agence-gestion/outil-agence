import { formatDate, formatMonthYear } from './dates.ts';
import { de, formatMoney, listWords } from './format.ts';
import type { OpenRent, Receipt } from './rents.ts';
import type { Owner, Tenant } from './types.ts';

const SENEGAL_MOBILE = /^7\d{8}$/;

export const greetingName = (name: string) =>
  /^(M\.|Mme|Mlle)\s/.test(name) ? name : (name.split(' ')[0] ?? name);

function internationalNumber(phone: string) {
  const digits = phone.replace(/\D/g, '').replace(/^00/, '');
  return SENEGAL_MOBILE.test(digits) ? `221${digits}` : digits;
}

export const whatsappLink = (phone: string, text: string) =>
  `https://wa.me/${internationalNumber(phone)}?text=${encodeURIComponent(text)}`;

export const phoneLink = (phone: string) => `tel:+${internationalNumber(phone)}`;

export const reminderText = ({ tenant, month, remaining }: OpenRent) =>
  `Bonjour ${greetingName(tenant.name)}, je n’ai pas encore reçu le loyer ${de(formatMonthYear(month))} (${formatMoney(remaining)}). Pouvez-vous me dire quand vous payez ? Merci.`;

export const receiptMonths = (receipt: Pick<Receipt, 'lines'>) =>
  listWords.format(receipt.lines.map((line) => formatMonthYear(line.month)));

export const receiptText = (receipt: Receipt, tenant: Tenant) =>
  `Bonjour ${greetingName(tenant.name)}, j’ai bien reçu ${formatMoney(receipt.amount)} le ${formatDate(receipt.paidOn)} pour le loyer ${de(receiptMonths(receipt))}. Merci.`;

export const payoutText = (
  owner: Owner,
  sentOn: string,
  { received, commission, forOwner }: { received: number; commission: number; forOwner: number },
) =>
  `Bonjour ${owner.name}, je vous ai envoyé ${formatMoney(forOwner)} le ${formatDate(sentOn)} (${owner.payMethod}). Loyers reçus : ${formatMoney(received)}. Commission : ${formatMoney(commission)}.`;
