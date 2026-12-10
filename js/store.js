import { RANGES, clamp, round2, isISODate } from './util.js';
import { CONFIG } from './logic.js';
const NOTE_MAX = 500;
export const STORAGE_KEY = 'gymlog:v1';
export const ROUTINES = [
  { id: 'pecho', name: 'Pecho y tríceps', short: 'Pecho', color: 'var(--routine-pecho)' },
  { id: 'espalda', name: 'Espalda y bíceps', short: 'Espalda', color: 'var(--routine-espalda)' },
  { id: 'pierna', name: 'Pierna', short: 'Pierna', color: 'var(--routine-pierna)' }
];
const initial = [
  [['press-banca', 'Press banca', 2.5], ['press-inclinado', 'Press inclinado con mancuernas', 2], ['aperturas-polea', 'Aperturas en polea', 5], ['fondos', 'Fondos', 2.5], ['triceps-polea', 'Extensión de tríceps en polea', 5]],
  [['dominadas', 'Dominadas', 2.5], ['jalon-pecho', 'Jalón al pecho', 5], ['remo-barra', 'Remo con barra', 2.5], ['remo-polea', 'Remo en polea baja', 5], ['curl-barra', 'Curl con barra', 2.5]],
  [['sentadilla', 'Sentadilla', 2.5], ['prensa', 'Prensa', 10], ['peso-muerto-rumano', 'Peso muerto rumano', 5], ['curl-femoral', 'Curl femoral', 5], ['gemelos', 'Gemelos en máquina', 5]]
];
const routines = () => ROUTINES.map(r => ({ ...r }));
/** Crea el estado inicial. */
export function defaultState() { return { schema: 1, settings: { weeklyGoal: 3, chartRange: '3M', autoAdvance: true }, routines: routines(), exercises: initial.flatMap((group, i) => group.map(([id, name, step], order) => ({ id, name, routineId: ROUTINES[i].id, order, step, repCap: 10, archived: false, note: '' }))), logs: [] }; }
/** Valida y normaliza un estado sin modificarlo. */
export function normalize(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Archivo no válido: no contiene datos.');
  if (raw.schema !== 1) throw new Error('Archivo no válido: versión desconocida.');
  if (!Array.isArray(raw.exercises)) throw new Error('Archivo no válido: faltan los ejercicios.');
  if (!Array.isArray(raw.logs)) throw new Error('Archivo no válido: faltan los registros.');
  const settings = { weeklyGoal: Number.isFinite(raw.settings?.weeklyGoal) ? clamp(Math.round(raw.settings.weeklyGoal), 1, 7) : 3, chartRange: RANGES.includes(raw.settings?.chartRange) ? raw.settings.chartRange : '3M', autoAdvance: raw.settings?.autoAdvance !== false };
  const ids = new Set(), exercises = [];
  raw.exercises.forEach((e, i) => { if (!e || typeof e !== 'object' || typeof e.id !== 'string' || !e.id || ids.has(e.id) || typeof e.name !== 'string' || !e.name.trim() || !ROUTINES.some(r => r.id === e.routineId)) return; ids.add(e.id); exercises.push({ id: e.id, name: e.name.trim(), routineId: e.routineId, order: Number.isFinite(e.order) ? e.order : i, step: CONFIG.KG_STEPS.includes(e.step) ? e.step : 2.5, repCap: Number.isFinite(e.repCap) ? clamp(Math.round(e.repCap), 1, 100) : 10, archived: e.archived === true, note: typeof e.note === 'string' ? e.note.slice(0, NOTE_MAX) : '' }); });
  for (const r of ROUTINES) exercises.filter(e => e.routineId === r.id).sort((a, b) => a.order - b.order).forEach((e, i) => { e.order = i; });
  const logs = new Map();
  for (const l of raw.logs) { if (!l || typeof l !== 'object' || !ids.has(l.exerciseId) || !isISODate(l.date) || !Number.isFinite(l.kg) || l.kg < 0 || l.kg > CONFIG.KG_MAX || !Number.isFinite(l.reps) || Math.round(l.reps) < 1 || Math.round(l.reps) > CONFIG.REPS_MAX) continue; const item = { exerciseId: l.exerciseId, date: l.date, kg: round2(l.kg), reps: Math.round(l.reps), savedAt: Number.isFinite(l.savedAt) ? l.savedAt : 0 }, key = JSON.stringify([l.exerciseId, l.date]), previous = logs.get(key); if (!previous || item.savedAt >= previous.savedAt) logs.set(key, item); }
  return { schema: 1, settings, routines: routines(), exercises, logs: [...logs.values()].sort((a, b) => a.date.localeCompare(b.date) || a.exerciseId.localeCompare(b.exerciseId)) };
}
/** Carga el estado local. */
export function load() { if (typeof localStorage === 'undefined') return defaultState(); const text = localStorage.getItem(STORAGE_KEY); if (text === null) return defaultState(); try { return normalize(JSON.parse(text)); } catch { try { localStorage.setItem(STORAGE_KEY + ':corrupt:' + Date.now(), text); } catch {} return defaultState(); } }
/** Guarda el estado local. */
export function save(state) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; } catch { return false; } }
/** Genera una copia de seguridad. */
export function serializeBackup(state) { return JSON.stringify({ app: 'gymlog', schema: 1, exportedAt: new Date().toISOString(), data: state }, null, 2); }
/** Interpreta una copia de seguridad. */
export function parseBackup(text) { let obj; try { obj = JSON.parse(text); } catch { throw new Error('El archivo no es una copia válida (JSON incorrecto).'); } return normalize(obj && typeof obj === 'object' && obj.app === 'gymlog' && 'data' in obj ? obj.data : obj); }
/** Solicita persistencia al navegador. */
export async function requestPersistence() { try { if (typeof navigator === 'undefined') return false; if (navigator?.storage?.persisted && await navigator.storage.persisted()) return true; return (await navigator?.storage?.persist?.()) === true; } catch { return false; } }
