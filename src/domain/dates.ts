/** Date locale « AAAA-MM-JJ », sans heure ni fuseau. */
export type IsoDate = string;
/** Mois « AAAA-MM ». */
export type Month = string;

const DAY_MS = 86_400_000;

const toDate = (iso: IsoDate) => new Date(`${iso}T00:00`);

function toIso(date: Date): IsoDate {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export const today = () => toIso(new Date());

export const monthOf = (iso: IsoDate): Month => iso.slice(0, 7);

export function addDays(iso: IsoDate, days: number): IsoDate {
  const date = toDate(iso);
  date.setDate(date.getDate() + days);
  return toIso(date);
}

export function addMonths(month: Month, count: number): Month {
  const date = toDate(`${month}-01`);
  date.setMonth(date.getMonth() + count);
  return monthOf(toIso(date));
}

export function addYears(iso: IsoDate, count: number): IsoDate {
  const date = toDate(iso);
  date.setFullYear(date.getFullYear() + count);
  return toIso(date);
}

export const dayOfMonth = (month: Month, day: number): IsoDate =>
  `${month}-${String(day).padStart(2, '0')}`;

export const daysBetween = (from: IsoDate, to: IsoDate) =>
  Math.round((toDate(to).getTime() - toDate(from).getTime()) / DAY_MS);

const longDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' });
const monthOnly = new Intl.DateTimeFormat('fr-FR', { month: 'long' });
const monthAndYear = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });

export const formatDate = (iso: IsoDate) => longDate.format(toDate(iso)).replace(/^1 /, '1er ');

export const formatMonth = (month: Month) => monthOnly.format(toDate(`${month}-01`));

export const formatMonthYear = (month: Month) => monthAndYear.format(toDate(`${month}-01`));

export function formatRecentDate(iso: IsoDate, now: IsoDate) {
  const days = daysBetween(iso, now);
  if (days === 0) return 'Aujourd’hui';
  if (days === 1) return 'Hier';
  return formatDate(iso);
}
