import { routineExercises, setWeeklyGoal } from '../logic.js';
import { exportBackup, importBackup } from '../backup.js';
import { icon } from '../icons.js';
import { haptic } from '../haptics.js';
import { h, navBar, glassButton, largeTitle, listGroup, listRow, compactStepper, scrollEdge, toast } from '../ui.js';
import { createRoutineEditorScreen } from './routine-editor.js';
import { createRecordScreen } from './record.js';

/** Crea la pantalla de ajustes. */
export function createSettingsScreen(app) {
  const screen = h('div', { class: 'screen settings-screen has-large-title' });
  const back = glassButton({ icon: 'chevron-left', label: 'Volver', onTap: () => app.nav.pop() });
  const scroll = h('div', { class: 'screen-scroll' });
  screen.append(navBar({ title: 'Ajustes', left: [back] }), scroll);
  scrollEdge(scroll, screen);

  function render() {
    const routines = app.state.routines.map((routine) => listRow({
      leading: h('span', { class: 'routine-dot', style: { background: routine.color } }),
      title: routine.name,
      value: String(routineExercises(app.state, routine.id).length),
      trailing: 'chevron',
      onTap: () => app.nav.push(createRoutineEditorScreen(app, { routineId: routine.id }))
    }));
    const goal = compactStepper({
      value: app.state.settings.weeklyGoal,
      step: 1,
      min: 1,
      max: 7,
      format: (value) => `${value} ${value === 1 ? 'día' : 'días'}`,
      ariaName: 'objetivo semanal',
      onChange: (value) => {
        try {
          setWeeklyGoal(app.state, value);
          app.commit();
        } catch (err) {
          toast(err.message, { icon: 'x' });
        }
      }
    });
    const autoSwitch = h('input', { class: 'ios-switch', attrs: { type: 'checkbox', role: 'switch', 'aria-label': 'Pasar al siguiente al guardar' } });
    autoSwitch.checked = app.state.settings.autoAdvance;
    autoSwitch.addEventListener('change', () => {
      app.state.settings.autoAdvance = autoSwitch.checked;
      app.commit();
      haptic('light');
    });
    const leadingIcon = (name) => h('span', { class: 'leading-icon' }, icon(name, 22));
    scroll.replaceChildren(
      largeTitle('Ajustes'),
      listGroup({ header: 'Rutinas', rows: routines }),
      listGroup({
        header: 'Entrenamiento',
        footer: 'Objetivo semanal: días que tienes que entrenar cada semana para mantener la racha. Pasar al siguiente: al guardar un ejercicio, abre el siguiente de la rutina.',
        rows: [
          listRow({ title: 'Objetivo semanal', trailing: goal.el }),
          listRow({ title: 'Pasar al siguiente al guardar', trailing: autoSwitch }),
        ]
      }),
      listGroup({
        header: 'Registros',
        rows: [listRow({
          leading: leadingIcon('calendar'),
          title: 'Añadir o corregir un registro',
          trailing: 'chevron',
          onTap: () => app.nav.push(createRecordScreen(app, {}))
        })]
      }),
      listGroup({
        header: 'Copia de seguridad',
        footer: 'La copia es un archivo .json con todos tus datos. Guárdala en Archivos o en Google Drive para no perderlos.',
        rows: [
          listRow({ leading: leadingIcon('share'), title: 'Exportar datos', tone: 'tint', onTap: () => exportBackup(app) }),
          listRow({ leading: leadingIcon('import'), title: 'Importar datos', tone: 'tint', onTap: () => importBackup(app) })
        ]
      }),
      h('p', { class: 'settings-version', text: 'Gym · versión 1' })
    );
  }

  render();
  return { el: screen, onShow: render };
}
