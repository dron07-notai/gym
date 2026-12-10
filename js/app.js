// app.js — arranque y objeto compartido `app` (CONTRATO §9).
import { load, save, requestPersistence } from './store.js';
import { Navigator } from './nav.js';
import { toast } from './ui.js';
import { todayISO } from './util.js';
import { createHomeScreen } from './screens/home.js';

const listeners = new Map();

export const app = {
  /** @type {import('./logic.js').State | null} */
  state: null,
  /** @type {Navigator | null} */
  nav: null,

  /** Fecha de hoy (se recalcula en cada llamada). */
  today() {
    return todayISO();
  },

  /** Guarda el estado y avisa a las pantallas. */
  commit() {
    if (!save(app.state)) {
      toast('No se pudo guardar', { icon: 'x' });
    }
    app.emit('change');
  },

  /** Suscribe a un evento. Devuelve la función para desuscribirse. */
  on(event, fn) {
    if (!listeners.has(event)) {
      listeners.set(event, new Set());
    }
    listeners.get(event).add(fn);
    return () => listeners.get(event)?.delete(fn);
  },

  emit(event, payload) {
    for (const fn of listeners.get(event) ?? []) {
      fn(payload);
    }
  },
};

app.state = load();
requestPersistence();
app.nav = new Navigator(document.getElementById('app'));
app.nav.setRoot(createHomeScreen(app));

// La app puede quedar abierta pasada la medianoche: al volver, se refresca.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    app.emit('change');
  }
});

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
