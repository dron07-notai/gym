// util.js — fechas, formato en español y utilidades pequeñas.
// Todas las fechas de la app son cadenas 'YYYY-MM-DD' en hora LOCAL.
// No depende del DOM: se puede importar desde Node (tests).

export const pad2 = (n) => String(n).padStart(2, '0');

/** Date -> 'YYYY-MM-DD' (hora local). */
export function toISO(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** 'YYYY-MM-DD' -> Date a las 12:00 locales (evita saltos por cambio de hora). */
export function fromISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function isISODate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return toISO(fromISO(s)) === s;
}

export function todayISO(now = new Date()) {
  return toISO(now);
}

export function addDays(iso, n) {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

/** Suma meses; si el día no existe en el mes destino, usa el último día del mes. */
export function addMonths(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const target = new Date(y, m - 1 + n, 1, 12);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0, 12).getDate();
  target.setDate(Math.min(d, lastDay));
  return toISO(target);
}

/** Lunes de la semana (lunes a domingo) que contiene iso. */
export function weekStartISO(iso) {
  const d = fromISO(iso);
  const dow = (d.getDay() + 6) % 7; // 0 = lunes … 6 = domingo
  d.setDate(d.getDate() - dow);
  return toISO(d);
}

/** Días de a hasta b (b - a). Entero. */
export function daysBetween(a, b) {
  const ua = Date.UTC(...a.split('-').map((v, i) => (i === 1 ? Number(v) - 1 : Number(v))));
  const ub = Date.UTC(...b.split('-').map((v, i) => (i === 1 ? Number(v) - 1 : Number(v))));
  return Math.round((ub - ua) / 86400000);
}

// ---------------------------------------------------------------- Rangos de la gráfica

export const RANGES = ['1M', '3M', '6M', '1A'];
export const RANGE_MONTHS = { '1M': 1, '3M': 3, '6M': 6, '1A': 12 };
export const RANGE_LABEL = { '1M': '1 mes', '3M': '3 meses', '6M': '6 meses', '1A': '1 año' };

/** Primer día incluido del rango. */
export function rangeStart(range, today) {
  return addMonths(today, -RANGE_MONTHS[range]);
}

/** Registros con rangeStart <= date <= today, en el mismo orden recibido. */
export function filterByRange(logs, range, today) {
  const start = rangeStart(range, today);
  return logs.filter((l) => l.date >= start && l.date <= today);
}

// ---------------------------------------------------------------- Números

const nf = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2, useGrouping: false });
const pf = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1, minimumFractionDigits: 0 });
export const MINUS = '−'; // signo menos tipográfico
export const TIMES = '×'; // ×
export const NBSP = ' ';

/** 62.5 -> '62,5' ; 60 -> '60' */
export function formatNumber(n) {
  return nf.format(n).replace('-', MINUS);
}

/** 62.5 -> '62,5 kg' */
export function formatKg(n) {
  return `${formatNumber(n)}${NBSP}kg`;
}

/** Serie: kg > 0 -> '60 kg × 8' ; kg = 0 -> '8 repes' (1 -> '1 repe') */
export function formatSet(kg, reps) {
  if (!kg) return formatReps(reps);
  return `${formatNumber(kg)}${NBSP}kg ${TIMES} ${reps}`;
}

export function formatReps(reps) {
  return `${reps}${NBSP}${reps === 1 ? 'repe' : 'repes'}`;
}

/** Con signo: +2,5 kg / −2,5 kg / +0 kg. unit: 'kg' | 'repes' */
export function formatSigned(n, unit) {
  const sign = n < 0 ? MINUS : '+';
  return `${sign}${formatNumber(Math.abs(n))}${NBSP}${unit}`;
}

/** 0.043 -> '+4,3 %' ; -0.1 -> '−10 %' */
export function formatPercent(fraction) {
  const sign = fraction < 0 ? MINUS : '+';
  return `${sign}${pf.format(Math.abs(fraction) * 100)}${NBSP}%`;
}

// ---------------------------------------------------------------- Fechas en texto

const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
const MONTHS_LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const WEEKDAY_INITIALS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']; // lunes..domingo

/** '2026-11-12' -> '12 nov' */
export function formatDateShort(iso) {
  const d = fromISO(iso);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

/** '2026-11-12' -> '12 nov 2026' */
export function formatDateLong(iso) {
  const d = fromISO(iso);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

/** '2026-12-10' -> 'miércoles, 10 de diciembre' */
export function formatWeekdayLong(iso) {
  const d = fromISO(iso);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} de ${MONTHS_LONG[d.getMonth()]}`;
}

/** 'Hoy' | 'Ayer' | 'Hace 3 días' | 'Hace 2 semanas' | 'Hace 3 meses' | 'Hace más de un año' */
export function relativeDay(iso, today) {
  const n = daysBetween(iso, today);
  if (n <= 0) return 'Hoy';
  if (n === 1) return 'Ayer';
  if (n < 14) return `Hace ${n} días`;
  if (n < 60) return `Hace ${Math.floor(n / 7)} semanas`;
  if (n < 365) return `Hace ${Math.floor(n / 30)} meses`;
  return 'Hace más de un año';
}

// ---------------------------------------------------------------- Varios

export function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

/** Redondea a 2 decimales para evitar 62.50000001. */
export function round2(v) {
  return Math.round(v * 100) / 100;
}

/** Identificador corto: 'ex_k3j9x2a1' */
export function uid(prefix = 'ex') {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

/** Interpreta texto escrito por el usuario: '62,5' o '62.5' -> 62.5 ; inválido -> null */
export function parseDecimal(text) {
  if (typeof text !== 'string') return null;
  const t = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
}
