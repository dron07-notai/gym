import { h, pressable, navBar, glassButton, presentSheet, prefersReducedMotion, scrollEdge } from '../ui.js';
import { icon } from '../icons.js';
import { haptic } from '../haptics.js';
import { formatWeekdayLong, relativeDay, fromISO, WEEKDAY_INITIALS } from '../util.js';
import { routineStatus, routineExercises, logOn, streakInfo } from '../logic.js';
import { createSettingsScreen } from './settings.js';
import { createRoutineEditorScreen } from './routine-editor.js';
import { createExerciseScreen } from './exercise.js';

/** Crea la pantalla de inicio. */
export function createHomeScreen(app) {
  const el = h('div', { class: 'screen home' });
  const number = h('span', { class: 'streak-num' });
  const streak = pressable(h('button', { class: 'streak-pill', type: 'button' }, icon('flame', 18), number));
  streak.addEventListener('click', () => { haptic('light'); openStreakSheet(); });
  const bar = navBar({ left: [glassButton({ icon: 'gear', label: 'Ajustes', onTap: () => app.nav.push(createSettingsScreen(app)) })], right: [streak] });
  const scroll = h('div', { class: 'screen-scroll' });
  // Solo la fecha encima de las rutinas (sin título): se actualiza en refresh().
  const title = h('div', { class: 'large-title-eyebrow home-date' });
  const list = h('div', { class: 'routine-list' });
  const cards = app.state.routines.map(routine => {
    const name = h('div', { class: 'rc-title' });
    const subtitle = h('div', { class: 'rc-subtitle' });
    const progressBar = h('div', { class: 'rc-progress-bar' });
    const progress = h('div', { class: 'rc-progress' }, progressBar);
    const card = pressable(h('button', { class: 'routine-card', type: 'button' }, h('div', { class: 'rc-text' }, name, subtitle, progress)));
    card.addEventListener('click', () => {
      haptic('light');
      const exercises = routineExercises(app.state, routine.id);
      if (!exercises.length) { app.nav.push(createRoutineEditorScreen(app, { routineId: routine.id })); return; }
      let index = exercises.findIndex(ex => !logOn(app.state, ex.id, app.today()));
      if (index < 0) index = 0;
      app.nav.push(createExerciseScreen(app, { routineId: routine.id, index }));
    });
    list.append(card);
    return { id: routine.id, card, name, subtitle, progress, progressBar };
  });
  scroll.append(title, list);
  el.append(bar, scroll);
  scrollEdge(scroll, el);
  function refresh() {
    const today = app.today();
    title.textContent = formatWeekdayLong(today);
    const info = streakInfo(app.state, today);
    number.textContent = info.weeks;
    streak.classList.toggle('is-zero', info.weeks === 0);
    streak.setAttribute('aria-label', `Racha: ${info.weeks} ${info.weeks === 1 ? 'semana' : 'semanas'}`);
    cards.forEach(ref => {
      const routine = app.state.routines.find(r => r.id === ref.id);
      if (!routine) return;
      const { total, doneToday, lastDate, doneYesterday } = routineStatus(app.state, ref.id, today);
      const count = `${total} ${total === 1 ? 'ejercicio' : 'ejercicios'}`;
      const text = total === 0 ? 'Sin ejercicios' : doneToday > 0 ? `Hoy · ${doneToday} de ${total}` : doneYesterday ? 'Hecha ayer' : `${count} · ${lastDate ? relativeDay(lastDate, today) : 'Sin registros'}`;
      ref.name.textContent = routine.name;
      ref.subtitle.textContent = text;
      ref.card.setAttribute('aria-label', `${routine.name}. ${text}`);
      ref.card.style.setProperty('--accent', routine.color);
      ref.card.classList.toggle('is-dim', total > 0 && doneToday === 0 && doneYesterday);
      ref.progress.hidden = !doneToday;
      ref.progressBar.style.width = `${total ? doneToday / total * 100 : 0}%`;
    });
  }
  function openStreakSheet() {
    const today = app.today();
    const info = streakInfo(app.state, today);
    const hero = h('div', { class: 'streak-hero' }, icon('flame', 56), h('div', { class: 'streak-hero-num' }, String(info.weeks)), h('div', { class: 'streak-hero-label' }, info.weeks === 1 ? 'semana seguida' : 'semanas seguidas'));
    hero.classList.toggle('is-zero', info.weeks === 0);
    const strip = h('div', { class: 'week-strip' });
    const todayIndex = (fromISO(today).getDay() + 6) % 7;
    info.weekDays.forEach((done, i) => {
      const day = h('div', { class: 'week-day' }, h('span', { class: 'week-day-initial' }, WEEKDAY_INITIALS[i]), h('span', { class: 'week-day-dot' }, done ? icon('check', 16) : null));
      day.classList.toggle('is-done', done);
      day.classList.toggle('is-today', i === todayIndex);
      strip.append(day);
    });
    const days = info.goal === 1 ? 'día' : 'días';
    presentSheet({ title: 'Racha', content: h('div', { class: 'streak-sheet' }, hero, strip, h('p', { class: 'week-progress' }, `Esta semana: ${info.thisWeekDays} de ${info.goal} ${days}`), h('p', { class: 'streak-rule' }, `Cuenta las semanas, de lunes a domingo, en las que entrenas al menos ${info.goal} ${days}. La semana en curso no rompe la racha hasta que termina.`)) });
  }
  const unsubscribe = app.on('change', refresh);
  let first = true;
  return { el, onShow() { refresh(); if (first && !prefersReducedMotion()) cards.forEach((ref, i) => ref.card.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 540, delay: i * 60, easing: getComputedStyle(el).getPropertyValue('--spring-snappy').trim(), fill: 'backwards' })); first = false; }, destroy() { unsubscribe(); } };
}
