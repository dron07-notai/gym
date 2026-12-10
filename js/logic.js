import { addDays, weekStartISO, isISODate, clamp, round2, uid, RANGES } from './util.js';
// (propuesta) Valores por defecto no confirmados por el usuario: cámbialos aquí.
export const CONFIG = { WEEKLY_GOAL_DEFAULT: 3, REP_CAP_DEFAULT: 10, STAGNATION_SESSIONS: 3, KG_STEPS: [1, 2, 2.5, 5, 10], KG_MAX: 999, REPS_MAX: 100, DEFAULT_KG: 0, DEFAULT_REPS: 8 };
const better = (a, b) => a.kg > b.kg || (a.kg === b.kg && a.reps > b.reps);
const renumber = (s, r) => s.exercises.filter(e => e.routineId === r).sort((a, b) => a.order - b.order).forEach((e, i) => { e.order = i; });
const maxOrder = (s, r, except) => Math.max(-1, ...s.exercises.filter(e => e.routineId === r && e !== except).map(e => e.order));
const cap = n => Number.isFinite(n) ? clamp(Math.round(n), 1, 100) : CONFIG.REP_CAP_DEFAULT;
/** Busca una rutina. */
export const getRoutine = (s, id) => s.routines.find(r => r.id === id) ?? null;
/** Busca un ejercicio. */
export const getExercise = (s, id) => s.exercises.find(e => e.id === id) ?? null;
/** Lista ejercicios activos. */
export const routineExercises = (s, r) => s.exercises.filter(e => e.routineId === r && !e.archived).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'es'));
/** Lista ejercicios archivados. */
export const archivedExercises = (s, r) => s.exercises.filter(e => e.routineId === r && e.archived).sort((a, b) => a.name.localeCompare(b.name, 'es'));
/** Lista registros. */
export const exerciseLogs = (s, id) => s.logs.filter(l => l.exerciseId === id).sort((a, b) => a.date.localeCompare(b.date));
/** Busca un registro diario. */
export const logOn = (s, id, d) => s.logs.find(l => l.exerciseId === id && l.date === d) ?? null;
/** Busca el registro anterior. */
export const lastLogBefore = (s, id, d) => exerciseLogs(s, id).filter(l => l.date < d).at(-1) ?? null;
/** Calcula valores iniciales. */
export function prefill(s, id, today) { const l = logOn(s, id, today); if (l) return { kg: l.kg, reps: l.reps, source: 'today' }; const p = lastLogBefore(s, id, today); return p ? { kg: p.kg, reps: p.reps, source: 'last' } : { kg: CONFIG.DEFAULT_KG, reps: CONFIG.DEFAULT_REPS, source: 'default' }; }
/** Calcula la racha semanal. */
export function streakInfo(s, today) { const goal = s.settings.weeklyGoal, dates = new Set(s.logs.filter(l => l.date <= today).map(l => l.date)), count = new Map(); for (const d of dates) { const w = weekStartISO(d); count.set(w, (count.get(w) ?? 0) + 1); } const thisWeek = weekStartISO(today), thisWeekDays = count.get(thisWeek) ?? 0, thisWeekMet = thisWeekDays >= goal; let weeks = 0, w = addDays(thisWeek, -7); while ((count.get(w) ?? 0) >= goal) { weeks++; w = addDays(w, -7); } if (thisWeekMet) weeks++; return { weeks, goal, thisWeekDays, thisWeekMet, weekDays: Array.from({ length: 7 }, (_, i) => dates.has(addDays(thisWeek, i))) }; }
/** Resume una rutina. */
export function routineStatus(s, r, today) { const ids = new Set(s.exercises.filter(e => e.routineId === r).map(e => e.id)), active = routineExercises(s, r), logs = s.logs.filter(l => ids.has(l.exerciseId)); return { total: active.length, doneToday: active.filter(e => logOn(s, e.id, today)).length, lastDate: logs.filter(l => l.date <= today).map(l => l.date).sort().at(-1) ?? null, doneYesterday: logs.some(l => l.date === addDays(today, -1)) }; }
/** Sugiere el siguiente peso. */
export function weightSuggestion(s, id, today) { const e = getExercise(s, id), l = lastLogBefore(s, id, today); return e && l && l.reps >= e.repCap ? { fromKg: l.kg, toKg: Math.min(CONFIG.KG_MAX, round2(l.kg + e.step)), reps: l.reps, cap: e.repCap } : null; }
/** Detecta estancamiento. */
export function isStagnant(s, id) { const logs = exerciseLogs(s, id), n = CONFIG.STAGNATION_SESSIONS; if (logs.length < n + 1) return false; const best = logs.slice(0, -n).reduce((b, l) => better(l, b) ? l : b); return !logs.slice(-n).some(l => better(l, best)); }
/** Guarda o sustituye un registro. */
export function saveLog(s, { exerciseId, date, kg, reps, now }) { if (!getExercise(s, exerciseId)) throw new Error('Ejercicio no encontrado.'); if (!isISODate(date)) throw new Error('Fecha no válida.'); if (!Number.isFinite(kg) || !Number.isFinite(reps)) throw new Error('Valores no válidos.'); kg = round2(clamp(kg, 0, CONFIG.KG_MAX)); reps = clamp(Math.round(reps), 1, CONFIG.REPS_MAX); const savedAt = now ?? Date.now(), old = logOn(s, exerciseId, date); if (old) Object.assign(old, { kg, reps, savedAt }); else s.logs.push({ exerciseId, date, kg, reps, savedAt }); s.logs.sort((a, b) => a.date.localeCompare(b.date) || a.exerciseId.localeCompare(b.exerciseId)); return s; }
/** Elimina un registro. */
export function deleteLog(s, id, date) { s.logs = s.logs.filter(l => l.exerciseId !== id || l.date !== date); return s; }
/** Añade un ejercicio. */
export function addExercise(s, { name, routineId, step, repCap }) { name = String(name ?? '').trim(); if (!name) throw new Error('Escribe un nombre.'); if (!getRoutine(s, routineId)) throw new Error('Rutina no válida.'); let id; do { id = uid('ex'); } while (getExercise(s, id)); const e = { id, name, routineId, order: maxOrder(s, routineId) + 1, step: CONFIG.KG_STEPS.includes(step) ? step : 2.5, repCap: cap(repCap), archived: false, note: '' }; s.exercises.push(e); return e; }
/** Actualiza un ejercicio. */
/** Guarda la nota fija de un ejercicio (máquina, agarre, ajustes…). */
export function setExerciseNote(s, id, text) {
  const e = getExercise(s, id);
  if (!e) throw new Error('Ejercicio no encontrado.');
  e.note = String(text ?? '').slice(0, 500);
  return s;
}

export function updateExercise(s, id, patch) { const e = getExercise(s, id); if (!e) throw new Error('Ejercicio no encontrado.'); const name = 'name' in patch ? String(patch.name ?? '').trim() : e.name; if (!name) throw new Error('Escribe un nombre.'); if ('routineId' in patch && !getRoutine(s, patch.routineId)) throw new Error('Rutina no válida.'); e.name = name; if ('step' in patch) e.step = CONFIG.KG_STEPS.includes(patch.step) ? patch.step : 2.5; if ('repCap' in patch) e.repCap = cap(patch.repCap); if ('routineId' in patch && patch.routineId !== e.routineId) { const old = e.routineId; e.routineId = patch.routineId; e.order = maxOrder(s, e.routineId, e) + 1; renumber(s, old); renumber(s, e.routineId); } return s; }
/** Cambia el archivo de un ejercicio. */
/** Elimina un ejercicio y todo su historial. No se puede deshacer. */
export function deleteExercise(s, id) {
  const e = getExercise(s, id);
  if (!e) throw new Error('Ejercicio no encontrado.');
  s.exercises = s.exercises.filter((x) => x.id !== id);
  s.logs = s.logs.filter((l) => l.exerciseId !== id);
  renumber(s, e.routineId);
  return s;
}

export function setArchived(s, id, archived) { const e = getExercise(s, id); if (!e) throw new Error('Ejercicio no encontrado.'); const was = e.archived; e.archived = !!archived; if (was && !e.archived) e.order = maxOrder(s, e.routineId, e) + 1; renumber(s, e.routineId); return s; }
/** Reordena los ejercicios. */
export function reorderExercises(s, r, ids) { const active = routineExercises(s, r), map = new Map(active.map(e => [e.id, e])), ordered = []; for (const id of ids) if (map.has(id)) { ordered.push(map.get(id)); map.delete(id); } ordered.push(...active.filter(e => map.has(e.id))); ordered.push(...s.exercises.filter(e => e.routineId === r && e.archived).sort((a, b) => a.order - b.order)); ordered.forEach((e, i) => { e.order = i; }); return s; }
/** Cambia el objetivo semanal. */
export function setWeeklyGoal(s, n) { if (Number.isFinite(n)) s.settings.weeklyGoal = clamp(Math.round(n), 1, 7); return s; }
/** Cambia el rango de la gráfica. */
export function setChartRange(s, range) { if (RANGES.includes(range)) s.settings.chartRange = range; return s; }
