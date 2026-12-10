import { h, pressable, navBar, glassButton, glassCapsule, bigStepper, pillButton, emptyState, prefersReducedMotion, scrollEdge } from '../ui.js';
import { icon } from '../icons.js';
import { haptic } from '../haptics.js';
import { formatSet, formatDateShort, formatNumber } from '../util.js';
import { CONFIG, routineExercises, getExercise, prefill, logOn, lastLogBefore, weightSuggestion, isStagnant, exerciseLogs, setChartRange, saveLog, setExerciseNote } from '../logic.js';
import { createStockChart } from '../chart.js';
import { createFinishScreen } from './finish.js';

/** Crea la pantalla de ejercicio. */
export function createExerciseScreen(app, { routineId, index }) {
  const list = routineExercises(app.state, routineId).map(ex => ex.id);
  const n = list.length;
  let i = Math.max(0, Math.min(index, n - 1));
  let busy = false;
  let chart;
  let page;
  const el = h('div', { class: 'screen exercise-screen' });
  const scroll = h('div', { class: 'screen-scroll' });
  const pager = h('div', { class: 'ex-pager' });
  const prev = glassButton({ icon: 'chevron-left', label: 'Ejercicio anterior', onTap: () => { haptic('light'); goTo(i - 1, -1); } });
  const next = glassButton({ icon: 'chevron-right', label: 'Ejercicio siguiente', onTap: () => { haptic('light'); if (i < n - 1) goTo(i + 1, 1); else if (!busy) openFinish(); } });
  const bar = navBar({ title: '', subtitle: '', left: [glassButton({ icon: 'chevron-left', label: 'Volver', onTap: () => app.nav.pop() })], right: n ? [glassCapsule([prev, next])] : [] });
  el.append(bar, scroll);
  scrollEdge(scroll, el);
  if (!n) {
    scroll.append(emptyState({ title: 'Sin ejercicios', message: 'Añádelos en Ajustes.' }));
    return { el };
  }
  scroll.append(pager);
  function openFinish() {
    app.nav.push(createFinishScreen(app, { routineId, onPick: idx => goTo(idx, idx >= i ? 1 : -1) }));
  }
  function buildPage() {
    chart?.destroy();
    const ex = getExercise(app.state, list[i]);
    const today = app.today();
    const pre = prefill(app.state, ex.id, today);
    const todayLog = logOn(app.state, ex.id, today);
    const last = lastLogBefore(app.state, ex.id, today);
    const sug = weightSuggestion(app.state, ex.id, today);
    const stagnant = isStagnant(app.state, ex.id);
    const suggestion = pressable(h('button', { class: 'ex-suggest', type: 'button' }, icon('arrow-up', 16), sug ? `Llegaste a ${sug.reps} repes. ¿Subes a ${formatNumber(sug.toKg)} kg?` : ''));
    suggestion.hidden = !sug || !!todayLog;
    function hideSuggestion() {
      if (suggestion.hidden) return;
      const animation = suggestion.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150 });
      animation.finished.then(() => { suggestion.hidden = true; }).catch(() => {});
    }
    const kg = bigStepper({ label: 'Peso', unit: 'kg', value: pre.kg, step: ex.step, min: 0, max: CONFIG.KG_MAX, ariaName: 'peso', onChange: v => { if (sug && v !== sug.fromKg) hideSuggestion(); } });
    const reps = bigStepper({ label: 'Repeticiones', unit: 'repes', value: pre.reps, step: 1, min: 1, max: CONFIG.REPS_MAX, ariaName: 'repeticiones' });
    suggestion.addEventListener('click', () => { kg.setValue(sug.toKg, { animate: true }); haptic('light'); hideSuggestion(); });
    const saved = h('p', { class: 'ex-saved-today' }, icon('check-circle', 16), 'Guardado hoy');
    saved.hidden = !todayLog;
    const stag = h('p', { class: 'ex-stagnant' }, 'Sin mejora en 3 sesiones');
    stag.hidden = !stagnant;
    const save = pillButton({ text: todayLog ? 'Actualizar' : 'Guardar', onTap: onSave });
    save.classList.add('ex-save');
    function onSave() {
      if (busy) return;
      busy = true;
      haptic('medium');
      saveLog(app.state, { exerciseId: ex.id, date: app.today(), kg: kg.getValue(), reps: reps.getValue() });
      app.commit();
      save.replaceChildren(icon('check', 22), h('span', {}, 'Guardado'));
      save.classList.add('is-saved');
      save.disabled = true;
      setTimeout(() => {
        busy = false;
        if (!app.state.settings.autoAdvance) goTo(i, 1); // se queda: la página muestra «Guardado hoy»
        else if (i < n - 1) goTo(i + 1, 1);
        else openFinish();
      }, prefersReducedMotion() ? 150 : 450);
    }
    chart = createStockChart({ range: app.state.settings.chartRange, onRangeChange: r => { setChartRange(app.state, r); app.commit(); } });
    chart.setData({ logs: exerciseLogs(app.state, ex.id), today }, { animate: true });
    bar.setTitle(ex.name);
    bar.setSubtitle(`${i + 1} de ${n}`);
    prev.disabled = i === 0;
    return h('div', { class: 'ex-page' }, h('div', { class: 'ex-meta' }, h('p', { class: 'ex-last' }, last ? `Última vez: ${formatSet(last.kg, last.reps)} · ${formatDateShort(last.date)}` : 'Primera vez'), saved, suggestion, stag), h('div', { class: 'ex-controls' }, kg.el, reps.el), save, h('section', { class: 'ex-chart', 'aria-label': 'Gráfica' }, chart.el), noteBox(ex));
  }
  /** Recuadro de nota fija del ejercicio: se escribe directamente y se guarda solo. */
  function noteBox(ex) {
    const field = h('textarea', {
      class: 'ex-note-field',
      attrs: { rows: 1, maxlength: 500, placeholder: 'Máquina, agarre, ajustes…', 'aria-label': `Nota de ${ex.name}`, enterkeyhint: 'done' },
    });
    field.value = ex.note || '';
    const fit = () => {
      field.style.height = 'auto';
      field.style.height = `${field.scrollHeight}px`;
    };
    let timer;
    const persist = () => {
      clearTimeout(timer);
      if ((ex.note || '') === field.value.trim()) return;
      setExerciseNote(app.state, ex.id, field.value.trim());
      app.commit();
    };
    field.addEventListener('input', () => {
      fit();
      clearTimeout(timer);
      timer = setTimeout(persist, 600);
    });
    field.addEventListener('blur', persist);
    requestAnimationFrame(fit);
    const box = h('label', { class: 'ex-note' }, field);
    box.classList.toggle('has-text', !!field.value);
    field.addEventListener('input', () => box.classList.toggle('has-text', !!field.value));
    return box;
  }

  async function goTo(target, dir, fromOffset = 0) {
    if (busy || target < 0 || target >= n) return;
    if (target === i) { const nextPage = buildPage(); page.replaceWith(nextPage); page = nextPage; return; }
    busy = true;
    scroll.scrollTop = 0;
    const old = page;
    i = target;
    page = buildPage();
    if (prefersReducedMotion()) {
      old.replaceWith(page);
      await page.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 }).finished;
    } else {
      old.classList.add('is-leaving');
      pager.append(page);
      const options = { duration: 450, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' };
      const a = old.animate([{ transform: `translateX(${fromOffset}px)` }, { transform: `translateX(${-dir * 100}%)` }], { ...options, fill: 'forwards' });
      const b = page.animate([{ transform: `translateX(${dir * 100}%)` }, { transform: 'translateX(0)' }], options);
      await Promise.all([a.finished, b.finished]);
      old.remove();
    }
    busy = false;
  }
  let gesture;
  pager.addEventListener('pointerdown', e => {
    if (busy || e.target.closest('.sc-plot, .big-stepper, .ex-suggest, .ex-note, input, textarea, button') || e.clientX - el.getBoundingClientRect().left < 24) return;
    gesture = { x: e.clientX, y: e.clientY, tracking: 'maybe', offset: 0, samples: [[performance.now(), e.clientX]] };
  });
  pager.addEventListener('pointermove', e => {
    if (!gesture) return;
    const dx = e.clientX - gesture.x;
    const dy = e.clientY - gesture.y;
    if (gesture.tracking === 'maybe' && Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) gesture.tracking = 'no';
    if (gesture.tracking === 'maybe' && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) { gesture.tracking = 'yes'; pager.setPointerCapture(e.pointerId); }
    if (gesture.tracking !== 'yes') return;
    gesture.offset = (i === 0 && dx > 0) || (i === n - 1 && dx < 0) ? dx / (1 + Math.abs(dx) / 120) : dx;
    page.style.transform = `translateX(${gesture.offset}px)`;
    const now = performance.now();
    gesture.samples.push([now, e.clientX]);
    gesture.samples = gesture.samples.filter(sample => now - sample[0] <= 100);
  });
  function end(e) {
    if (!gesture || gesture.tracking !== 'yes') { gesture = null; return; }
    const dx = e.clientX - gesture.x;
    const samples = gesture.samples;
    const first = samples[0];
    const velocity = (e.clientX - first[1]) / Math.max(1, performance.now() - first[0]);
    const target = i - Math.sign(dx);
    const offset = gesture.offset;
    page.style.transform = '';
    if (e.type !== 'pointercancel' && (Math.abs(dx) > pager.clientWidth * 0.25 || Math.abs(velocity) > 0.4) && target >= 0 && target < n && target !== i) { haptic('light'); goTo(target, -Math.sign(dx), offset); }
    else if (!prefersReducedMotion()) page.animate([{ transform: `translateX(${offset}px)` }, { transform: 'translateX(0)' }], { duration: 400, easing: getComputedStyle(el).getPropertyValue('--spring-snappy').trim() });
    gesture = null;
  }
  pager.addEventListener('pointerup', end);
  pager.addEventListener('pointercancel', end);
  page = buildPage();
  pager.append(page);
  // La primera vez la página ya está construida; al volver (p. ej. desde Fin de rutina) se refresca.
  let shown = false;
  return {
    el,
    onShow() {
      if (shown && !busy) goTo(i, 1);
      shown = true;
    },
    destroy() {
      chart?.destroy();
    },
  };
}
