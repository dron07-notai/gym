// icons.js — iconos SVG de trazo, al estilo de SF Symbols (24×24).

const SVG_NS = 'http://www.w3.org/2000/svg';

const path = (d, attrs = {}) => ({ tag: 'path', attrs: { d, ...attrs } });
const circle = (cx, cy, r, attrs = {}) => ({ tag: 'circle', attrs: { cx, cy, r, ...attrs } });
const FILLED = { fill: 'currentColor', stroke: 'none' };

const GEAR =
  'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z';

const ICONS = {
  'chevron-left': [path('M15 18l-6-6 6-6')],
  'chevron-right': [path('M9 18l6-6-6-6')],
  'chevron-up': [path('M18 15l-6-6-6 6')],
  'chevron-down': [path('M6 9l6 6 6-6')],
  plus: [path('M12 5v14M5 12h14', { 'stroke-width': 2.5 })],
  minus: [path('M5 12h14', { 'stroke-width': 2.5 })],
  check: [path('M20 6 9 17l-5-5', { 'stroke-width': 2.5 })],
  'check-circle': [
    circle(12, 12, 10, FILLED),
    path('M7.5 12.5l3 3 6-6.5', { stroke: '#000', 'stroke-width': 2.5 }),
  ],
  circle: [circle(12, 12, 9.5, { 'stroke-width': 1.5 })],
  x: [path('M18 6 6 18M6 6l12 12', { 'stroke-width': 2.5 })],
  gear: [path(GEAR, { 'stroke-width': 1.8 }), circle(12, 12, 3, { 'stroke-width': 1.8 })],
  flame: [
    path(
      'M12 2.5c.4 2.9 2.1 4.7 3.8 6.3 1.8 1.7 3.2 3.5 3.2 6.2a7 7 0 0 1-14 0c0-2 .8-3.6 2-4.9.3 1.6 1.2 2.6 2.4 2.9-.6-3.6.6-7.4 2.6-10.5z',
      FILLED,
    ),
  ],
  grip: [
    circle(9, 6, 1.2, FILLED),
    circle(15, 6, 1.2, FILLED),
    circle(9, 12, 1.2, FILLED),
    circle(15, 12, 1.2, FILLED),
    circle(9, 18, 1.2, FILLED),
    circle(15, 18, 1.2, FILLED),
  ],
  'arrow-up': [path('M12 19V5M5 12l7-7 7 7')],
  play: [
    path('M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z', FILLED),
  ],
  // Exportar e importar: misma caja abierta y misma flecha; solo cambia la punta.
  share: [path('M8.5 9.5H7a2 2 0 0 0-2 2V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7.5a2 2 0 0 0-2-2h-1.5'), path('M12 3v11.5M8.75 6.25 12 3l3.25 3.25')],
  import: [path('M8.5 9.5H7a2 2 0 0 0-2 2V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7.5a2 2 0 0 0-2-2h-1.5'), path('M12 3v11.5M8.75 11.25 12 14.5l3.25-3.25')],
  calendar: [
    { tag: 'rect', attrs: { x: 3, y: 4.5, width: 18, height: 16.5, rx: 3 } },
    path('M3 10h18M8 2.5v4M16 2.5v4'),
  ],
};

/**
 * Crea un icono SVG.
 * @param {string} name Nombre del icono (ver ICONS).
 * @param {number} [size=22] Tamaño en px.
 * @returns {SVGSVGElement}
 */
export function icon(name, size = 22) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  const base = {
    class: 'icon',
    viewBox: '0 0 24 24',
    width: size,
    height: size,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 2,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  };
  for (const [key, value] of Object.entries(base)) {
    svg.setAttribute(key, String(value));
  }
  for (const part of ICONS[name] ?? []) {
    const child = document.createElementNS(SVG_NS, part.tag);
    for (const [key, value] of Object.entries(part.attrs)) {
      child.setAttribute(key, String(value));
    }
    svg.append(child);
  }
  return svg;
}
