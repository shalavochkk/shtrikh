const numberFormat = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const rateFormat = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4
});

export function formatNumber(value: number, maximumFractionDigits = 2): string {
  if (maximumFractionDigits === 2) return numberFormat.format(value);
  return new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits
  }).format(value);
}

export function formatEur(value: number, withMinus = false): string {
  return `${withMinus ? '−' : ''}${formatNumber(Math.abs(value))} €`;
}

export function formatRub(value: number, withMinus = false): string {
  return `${withMinus ? '−' : ''}${formatNumber(Math.abs(value))} ₽`;
}

export function formatRate(value: number): string {
  return rateFormat.format(value);
}

export function formatPercent(value: number): string {
  if (value > 0 && value < 1) return '<1%';
  return `${Math.round(value)}%`;
}

export function parseAmount(raw: string): number | null {
  const normalized = raw.trim().replace(/\s/g, '').replace(',', '.');
  if (!normalized) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

/** Оставляет в поле только цифры и одну десятичную запятую (не больше 2 знаков после неё). */
export function normalizeAmountInput(raw: string): string {
  let cleaned = raw.replace(/\s/g, '').replace(/[^\d.,]/g, '').replace(/\./g, ',');
  const firstComma = cleaned.indexOf(',');
  if (firstComma >= 0) {
    cleaned = cleaned.slice(0, firstComma + 1) + cleaned.slice(firstComma + 1).replace(/,/g, '');
  }

  let [integerPart = '', decimalPart] = cleaned.split(',');
  integerPart = integerPart.slice(0, 9);
  if (decimalPart !== undefined) {
    decimalPart = decimalPart.slice(0, 2);
    return `${integerPart},${decimalPart}`;
  }
  return integerPart;
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function monthKeyOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function dateKeyOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function dateKeyOfIso(iso: string): string {
  return dateKeyOf(new Date(iso));
}

export function monthFromKey(key: string): Date {
  const [year, month] = key.split('-').map(Number);
  return new Date(year, month - 1, 1);
}

export function shiftMonthKey(key: string, shift: number): string {
  const date = monthFromKey(key);
  date.setMonth(date.getMonth() + shift);
  return monthKeyOf(date);
}

export function monthName(key: string, capitalized = false): string {
  const name = new Intl.DateTimeFormat('ru-RU', { month: 'long' }).format(monthFromKey(key));
  return capitalized ? name.charAt(0).toUpperCase() + name.slice(1) : name;
}

export function monthWithYear(key: string): string {
  return new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' }).format(monthFromKey(key));
}

export function fullTodayLabel(now = new Date()): string {
  return new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }).format(now);
}

export function dayMonth(date: Date): string {
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' }).format(date);
}

export function weekdayName(date: Date): string {
  return new Intl.DateTimeFormat('ru-RU', { weekday: 'long' }).format(date);
}

export function shortMonthName(date: Date): string {
  return new Intl.DateTimeFormat('ru-RU', { month: 'short' }).format(date).replace('.', '');
}

export function timeLabel(date: Date): string {
  return new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' }).format(date);
}

export function formatUpdatedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'время неизвестно';
  const now = new Date();
  const time = timeLabel(date);
  if (dateKeyOf(date) === dateKeyOf(now)) return `сегодня, ${time}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (dateKeyOf(date) === dateKeyOf(yesterday)) return `вчера, ${time}`;
  return `${dayMonth(date)}, ${time}`;
}

export function toDateTimeLocalValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function plural(count: number, forms: [string, string, string]): string {
  const mod10 = Math.abs(count) % 10;
  const mod100 = Math.abs(count) % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
  return forms[2];
}

export function localDateFromKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}
