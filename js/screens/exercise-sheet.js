import { CONFIG, getExercise, addExercise, updateExercise, setArchived, deleteExercise } from '../logic.js';
import { formatNumber } from '../util.js';
import { h, listGroup, listRow, segmented, compactStepper, presentSheet, alertDialog, toast } from '../ui.js';

/** Abre el formulario de un ejercicio. */
export function openExerciseSheet(app, { exerciseId, routineId, onDone }) {
  const isNew = !exerciseId;
  const initial = isNew ? { name: '', routineId, step: 2.5, repCap: CONFIG.REP_CAP_DEFAULT } : getExercise(app.state, exerciseId);
  let selRoutine = initial.routineId;
  let selStep = initial.step;
  let cap = initial.repCap;
  const input = h('input', { class: 'text-field', attrs: { type: 'text', placeholder: 'Ej.: Press banca', maxlength: 40, autocapitalize: 'sentences', autocomplete: 'off', enterkeyhint: 'done', 'aria-label': 'Nombre del ejercicio' } });
  input.value = initial.name;
  const routineControl = segmented({ options: app.state.routines.map(r => ({ value: r.id, label: r.short })), value: selRoutine, ariaLabel: 'Rutina', onChange: v => { selRoutine = v; } });
  const stepControl = segmented({ options: CONFIG.KG_STEPS.map(v => ({ value: v, label: formatNumber(v) })), value: selStep, ariaLabel: 'Paso de peso', onChange: v => { selStep = v; } });
  const capControl = compactStepper({ value: cap, step: 1, min: 1, max: 100, format: v => String(v), ariaName: 'repeticiones del aviso', onChange: v => { cap = v; } });
  async function onArchiveToggle() {
    const archived = getExercise(app.state, exerciseId)?.archived;
    if (!archived) {
      const i = await alertDialog({ title: '¿Archivar este ejercicio?', message: 'Dejará de salir en la rutina. Su historial se conserva y puedes recuperarlo cuando quieras.', actions: [{ text: 'Cancelar', style: 'cancel' }, { text: 'Archivar', style: 'destructive' }] });
      if (i !== 1) return;
    }
    try {
      setArchived(app.state, exerciseId, !archived);
      app.commit();
      await sheet.close();
      onDone?.();
      toast(archived ? 'Ejercicio recuperado' : 'Ejercicio archivado');
    } catch (err) {
      toast(err.message, { icon: 'x' });
    }
  }
  async function onDelete() {
    const count = app.state.logs.filter((l) => l.exerciseId === exerciseId).length;
    const history = count === 0 ? 'No tiene registros.' : count === 1 ? 'Se borrará también su registro.' : `Se borrarán también sus ${count} registros.`;
    const i = await alertDialog({ title: '¿Eliminar este ejercicio?', message: `${history} No se puede deshacer. Si solo quieres quitarlo de la rutina, archívalo.`, actions: [{ text: 'Cancelar', style: 'cancel' }, { text: 'Eliminar', style: 'destructive' }] });
    if (i !== 1) return;
    try {
      deleteExercise(app.state, exerciseId);
      app.commit();
      await sheet.close();
      onDone?.();
      toast('Ejercicio eliminado');
    } catch (err) {
      toast(err.message, { icon: 'x' });
    }
  }
  const content = h('div', { class: 'exercise-form' },
    listGroup({ header: 'Nombre', rows: [h('div', { class: 'row' }, input)] }),
    listGroup({ header: 'Rutina', rows: [h('div', { class: 'row row-control' }, routineControl.el)] }),
    listGroup({ header: 'Paso de peso', footer: 'Lo que suma o resta cada toque de + y − en el peso.', rows: [h('div', { class: 'row row-control' }, stepControl.el)] }),
    listGroup({ header: 'Aviso de subir peso', footer: 'Al llegar a estas repeticiones te sugeriremos subir un paso de peso.', rows: [listRow({ title: 'Repeticiones', trailing: capControl.el })] }),
    !isNew && listGroup({ rows: [listRow({ title: initial.archived ? 'Desarchivar ejercicio' : 'Archivar ejercicio', tone: initial.archived ? 'tint' : 'destructive', onTap: onArchiveToggle }), listRow({ title: 'Eliminar ejercicio', tone: 'destructive', onTap: onDelete })] }));
  const sheet = presentSheet({ title: isNew ? 'Nuevo ejercicio' : 'Editar ejercicio', confirmText: 'Guardar', content, onConfirm: () => {
    const name = input.value.trim();
    if (!name) {
      input.focus();
      return false;
    }
    try {
      const values = { name, routineId: selRoutine, step: selStep, repCap: cap };
      if (isNew) addExercise(app.state, values);
      else updateExercise(app.state, exerciseId, values);
      app.commit();
      toast(isNew ? 'Ejercicio añadido' : 'Cambios guardados');
      onDone?.();
    } catch (err) {
      toast(err.message, { icon: 'x' });
      return false;
    }
  } });
  sheet.setConfirmEnabled(input.value.trim() !== '');
  input.addEventListener('input', () => sheet.setConfirmEnabled(input.value.trim() !== ''));
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') input.blur();
  });
  if (isNew) setTimeout(() => input.focus(), 350);
}
