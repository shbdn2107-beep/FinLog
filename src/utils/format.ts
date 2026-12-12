import type { CurrencyCode } from '../types/finance';

export const CURRENCY_RATES_TO_IDR: Record<CurrencyCode, number> = {
  IDR: 1,
  USD: 16200,
  SGD: 12100,
  JPY: 106,
};

export function formatNumberID(value: number, maxFractionDigits = 0): string {
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: maxFractionDigits,
  }).format(value);
}

export function formatCurrencyAmount(value: number, currency: CurrencyCode = 'IDR'): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (currency === 'IDR') {
    return `${sign}${formatNumberID(Math.round(abs))}`;
  }
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: currency === 'JPY' ? 0 : 2,
    maximumFractionDigits: currency === 'JPY' ? 0 : 2,
  }).format(abs);
  return `${sign}${formatted}`;
}

export function formatCompactID(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toFixed(1).replace('.', ',')} M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(1).replace('.', ',')} Jt`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)} Rb`;
  }
  return `${sign}${Math.round(abs)}`;
}

const MONTHS_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTHS_FULL_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
const DAYS_SHORT_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const DAYS_FULL_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function formatShortDateID(dateISO: string): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  if (!y || !m || !d) return dateISO;
  const date = new Date(y, m - 1, d);
  return `${DAYS_SHORT_ID[date.getDay()]}, ${d} ${MONTHS_SHORT_ID[m - 1]}`;
}

export function formatFullDateID(dateISO: string, timeLabel?: string): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  if (!y || !m || !d) return dateISO;
  const date = new Date(y, m - 1, d);
  const base = `${DAYS_FULL_ID[date.getDay()]}, ${d} ${MONTHS_SHORT_ID[m - 1]} ${y}`;
  return timeLabel ? `${base}, ${timeLabel}` : base;
}

export function formatMonthLabelID(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return `${MONTHS_SHORT_ID[m - 1]} ${y}`;
}

export function formatMonthFullLabelID(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return `${MONTHS_FULL_ID[m - 1]} ${y}`;
}
