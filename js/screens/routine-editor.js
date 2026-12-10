import { getRoutine, routineExercises, archivedExercises, reorderExercises } from '../logic.js';
import { clamp, formatNumber } from '../util.js';
import { haptic } from '../haptics.js';
import { icon } from '../icons.js';
import { h, navBar, glassButton, largeTitle, listGroup, listRow, emptyState, scrollEdge, toast } from '../ui.js';
import { openExerciseSheet } from './exercise-sheet.js';

/** Crea la pantalla de edición de una rutina. */
export function createRoutineEditorScreen(app, { routineId }) {
  const el = h('div', { class: 'screen routine-editor has-large-title' });
  const bar = navBar({ title: getRoutine(app.state, routineId).name, left: [glassButton({ icon: 'chevron-left', label: 'Volver', onTap: () => app.nav.pop() })] });
  const scroll = h('div', { class: 'screen-scroll' });
  el.append(bar, scroll);
  scrollEdge(scroll, el);

  function makeRow(ex, idx, list) {
    const main = h('button', { class: 'reorder-main', attrs: { type: 'button' }, onClick: () => openExerciseSheet(app, { exerciseId: ex.id, routineId, onDone: render }) },
      h('span', { class: 'order-num', text: String(idx + 1) }),
      h('div', { class: 'row-text' }, h('div', { class: 'row-title', text: ex.name }), h('div', { class: 'row-subtitle', text: `Paso ${formatNumber(ex.step)} kg · Aviso a ${ex.repCap} repes` })));
    main.addEventListener('pointerdown', () => main.classList.add('is-pressed'));
    for (const event of ['pointerup', 'pointercancel', 'pointerleave']) main.addEventListener(event, () => main.classList.remove('is-pressed'));
    const handle = h('button', { class: 'drag-handle', attrs: { type: 'button', 'aria-label': `Mover ${ex.name}` } }, icon('grip', 20));
    const row = h('div', { class: 'row reorder-row', dataset: { id: ex.id } }, main, handle);
    row.style.setProperty('--sep-inset', '58px');
    handle.addEventListener('pointerdown', e => {
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      const rows = [...list.children];
      const from = rows.indexOf(row);
      const rowH = row.offsetHeight;
      const startY = e.clientY;
      let target = from;
      row.classList.add('is-dragging');
      list.classList.add('is-reordering');
      haptic('light');
      function move(event) {
        const dy = event.clientY - startY;
        row.style.transform = `translateY(${dy}px) scale(1.02)`;
        const next = clamp(from + Math.round(dy / rowH), 0, rows.length - 1);
        if (next !== target) haptic('light');
        target = next;
        rows.forEach((other, k) => {
          if (other === row) return;
          const shift = from < target && k > from && k <= target ? -rowH : from > target && k >= target && k < from ? rowH : 0;
          other.style.transform = shift ? `translateY(${shift}px)` : '';
        });
      }
      function finish() {
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', finish);
        handle.removeEventListener('pointercancel', finish);
        row.classList.remove('is-dragging');
        row.style.transform = `translateY(${(target - from) * rowH}px)`;
        setTimeout(() => {
          const ids = rows.map(r => r.dataset.id);
          ids.splice(target, 0, ids.splice(from, 1)[0]);
          try {
            reorderExercises(app.state, routineId, ids);
            app.commit();
          } catch (err) {
            toast(err.message, { icon: 'x' });
          }
          render();
        }, 250);
      }
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', finish);
      handle.addEventListener('pointercancel', finish);
    });
    return row;
  }

  function render() {
    const routine = getRoutine(app.state, routineId);
    bar.setTitle(routine.name);
    const active = routineExercises(app.state, routineId);
    const archived = archivedExercises(app.state, routineId);
    const list = h('div', { class: 'list-group reorder-list' });
    active.forEach((ex, idx) => list.append(makeRow(ex, idx, list)));
    const order = active.length ? h('section', { class: 'list-section' }, h('h2', { class: 'list-header', text: 'Orden' }), list, h('p', { class: 'list-footer', text: 'Mantén pulsado ⠿ y arrastra para cambiar el orden. Pon primero los que haces siempre.' })) : emptyState({ title: 'Sin ejercicios', message: 'Añade el primero con el botón de abajo.' });
    const add = listGroup({ rows: [listRow({ leading: icon('plus', 22), title: 'Añadir ejercicio', tone: 'tint', onTap: () => openExerciseSheet(app, { routineId, onDone: render }) })] });
    const archive = archived.length ? listGroup({ header: 'Archivados', footer: 'No salen en la rutina. Su historial se conserva.', rows: archived.map(ex => listRow({ title: ex.name, tone: 'dim', trailing: 'chevron', onTap: () => openExerciseSheet(app, { exerciseId: ex.id, routineId, onDone: render }) })) }) : null;
    scroll.replaceChildren(largeTitle(routine.name, 'Rutina'), order, add, ...archive ? [archive] : []);
  }
  render();
  return { el, onShow: render };
}
