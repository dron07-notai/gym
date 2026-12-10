import { CONFIG, getExercise, routineExercises, archivedExercises, exerciseLogs, logOn, lastLogBefore, saveLog, deleteLog } from '../logic.js';
import { addDays, isISODate, formatSet, formatDateLong } from '../util.js';
import { haptic } from '../haptics.js';
import { icon } from '../icons.js';
import { h, navBar, glassButton, largeTitle, listGroup, listRow, bigStepper, pillButton, scrollEdge, emptyState, alertDialog, toast } from '../ui.js';

/** Crea la pantalla de registro de otro día. */
export function createRecordScreen(app, { exerciseId }) {
  let exId = exerciseId ?? routineExercises(app.state, 'pecho')[0]?.id ?? app.state.exercises[0]?.id;
  let date = addDays(app.today(), -1);
  const back = glassButton({ icon: 'chevron-left', label: 'Volver', onTap: () => app.nav.pop() });
  const scroll = h('div', { class: 'screen-scroll' }, largeTitle('Registro', 'Otro día'));
  const el = h('div', { class: 'screen record-screen has-large-title' }, navBar({ title: 'Registro', left: [back] }), scroll);
  scrollEdge(scroll, el);

  if (!app.state.exercises.length) {
    scroll.append(emptyState({ title: 'Sin ejercicios', message: 'Crea alguno en Ajustes.' }));
    return { el };
  }

  const select = h('select', { class: 'row-select', attrs: { 'aria-label': 'Ejercicio' } });
  for (const routine of app.state.routines) {
    const exercises = [...routineExercises(app.state, routine.id), ...archivedExercises(app.state, routine.id)];
    const options = exercises.map((ex) => h('option', { attrs: { value: ex.id }, text: ex.archived ? `${ex.name} (archivado)` : ex.name }));
    select.append(h('optgroup', { attrs: { label: routine.name } }, options));
  }
  select.value = exId;
  const dateInput = h('input', { class: 'row-date', attrs: { type: 'date', max: app.today(), 'aria-label': 'Fecha' } });
  dateInput.value = date;
  const status = h('p', { class: 'record-status' });
  const ex = getExercise(app.state, exId);
  const kg = bigStepper({ label: 'Peso', unit: 'kg', value: CONFIG.DEFAULT_KG, step: ex.step, min: 0, max: CONFIG.KG_MAX, ariaName: 'peso' });
  const reps = bigStepper({ label: 'Repeticiones', unit: 'repes', value: CONFIG.DEFAULT_REPS, step: 1, min: 1, max: CONFIG.REPS_MAX, ariaName: 'repeticiones' });
  const saveBtn = pillButton({ text: 'Guardar', onTap: onSave });
  const delBtn = pillButton({ text: 'Eliminar registro', variant: 'destructive', onTap: onDelete });
  const history = h('div', { class: 'record-history' });
  scroll.append(
    listGroup({ rows: [
      h('div', { class: 'row row-field' }, h('span', { class: 'row-title', text: 'Ejercicio' }), h('span', { class: 'select-wrap' }, select, icon('chevron-down', 14))),
      h('div', { class: 'row row-field' }, h('span', { class: 'row-title', text: 'Fecha' }), dateInput)
    ] }),
    status,
    h('div', { class: 'record-steppers' }, kg.el, reps.el),
    h('div', { class: 'record-actions' }, saveBtn, delBtn),
    history
  );
  select.addEventListener('change', () => {
    exId = select.value;
    refresh(true);
  });
  dateInput.addEventListener('change', () => {
    if (isISODate(dateInput.value) && dateInput.value <= app.today()) {
      date = dateInput.value;
      refresh(true);
    } else {
      dateInput.value = date;
      toast('Elige una fecha válida', { icon: 'x' });
    }
  });

  function refresh(resetValues) {
    const exercise = getExercise(app.state, exId);
    kg.setStep(exercise.step);
    const existing = logOn(app.state, exId, date);
    if (resetValues) {
      const values = existing ?? lastLogBefore(app.state, exId, date) ?? { kg: CONFIG.DEFAULT_KG, reps: CONFIG.DEFAULT_REPS };
      kg.setValue(values.kg);
      reps.setValue(values.reps);
    }
    status.textContent = existing ? `Ya hay un registro ese día: ${formatSet(existing.kg, existing.reps)}. Al guardar se sustituye.` : 'No hay registro ese día.';
    saveBtn.textContent = existing ? 'Corregir' : 'Guardar';
    delBtn.hidden = !existing;
    const logs = exerciseLogs(app.state, exId).reverse();
    const rows = logs.length ? logs.map((log) => listRow({
      title: formatDateLong(log.date),
      value: formatSet(log.kg, log.reps),
      trailing: log.date === date ? 'check' : null,
      onTap: () => {
        date = log.date;
        dateInput.value = date;
        refresh(true);
        scroll.scrollTo({ top: 0, behavior: 'smooth' });
      }
    })) : [listRow({ title: 'Sin registros todavía', tone: 'dim' })];
    history.replaceChildren(listGroup({ header: 'Historial', rows }));
  }

  function onSave() {
    try {
      const wasExisting = !!logOn(app.state, exId, date);
      saveLog(app.state, { exerciseId: exId, date, kg: kg.getValue(), reps: reps.getValue() });
      app.commit();
      haptic('medium');
      toast(wasExisting ? 'Registro corregido' : 'Registro añadido');
      refresh(false);
    } catch (err) {
      toast(err.message, { icon: 'x' });
    }
  }

  async function onDelete() {
    const exercise = getExercise(app.state, exId);
    const existing = logOn(app.state, exId, date);
    if (!existing) return;
    const selected = await alertDialog({
      title: '¿Eliminar este registro?',
      message: `${exercise.name}, ${formatDateLong(date)}: ${formatSet(existing.kg, existing.reps)}. No se puede deshacer.`,
      actions: [{ text: 'Cancelar', style: 'cancel' }, { text: 'Eliminar', style: 'destructive' }]
    });
    if (selected !== 1) return;
    try {
      deleteLog(app.state, exId, date);
      app.commit();
      toast('Registro eliminado');
      refresh(true);
    } catch (err) {
      toast(err.message, { icon: 'x' });
    }
  }

  refresh(true);
  return { el };
}
