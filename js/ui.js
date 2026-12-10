import { icon } from './icons.js';
import { haptic } from './haptics.js';
import { clamp, formatNumber, parseDecimal, round2 } from './util.js';

export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const snappy = () => cssVar('--spring-snappy') || 'cubic-bezier(0.2, 0.9, 0.25, 1.02)';

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'class') el.className = value;
    else if (key === 'text') el.textContent = value;
    else if (key === 'attrs') {
      for (const [name, attr] of Object.entries(value)) {
        if (attr !== false && attr != null) el.setAttribute(name, attr === true ? '' : attr);
      }
    } else if (key === 'style') Object.assign(el.style, value);
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (/^on/i.test(key) && typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value);
  }
  for (const child of children.flat(Infinity)) {
    if (child == null || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

function pressed(el) {
  el.addEventListener('pointerdown', () => el.classList.add('is-pressed'));
  for (const event of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(event, () => el.classList.remove('is-pressed'));
  return el;
}
export function pressable(el) {
  el.classList.add('pressable');
  return pressed(el);
}
export function navBar({ title, subtitle, left = [], right = [] }) {
  const heading = h('div', { class: 'nav-title', text: title || '' });
  const sub = h('div', { class: 'nav-subtitle', text: subtitle || '' });
  const center = h('div', { class: 'nav-center' }, heading, subtitle ? sub : null);
  const bar = h('div', { class: 'nav-bar' }, h('div', { class: 'nav-left' }, left), center, h('div', { class: 'nav-right' }, right));
  bar.setTitle = (text) => { heading.textContent = text || ''; };
  bar.setSubtitle = (text) => {
    sub.textContent = text || '';
    if (text) center.append(sub);
    else sub.remove();
  };
  return bar;
}
export function glassButton({ icon: name, label, onTap }) {
  return pressable(h('button', { class: 'glass-btn', attrs: { 'aria-label': label, type: 'button' }, onClick: onTap }, icon(name, 20)));
}
export const glassCapsule = (buttons) => h('div', { class: 'glass-capsule' }, buttons);
export const largeTitle = (text, eyebrow) => h('div', { class: 'large-title' }, eyebrow && h('div', { class: 'large-title-eyebrow', text: eyebrow }), h('h1', { text }));
export const pillButton = ({ text, onTap, variant = 'primary' }) => pressable(h('button', { class: `pill-btn ${variant}`, text, onClick: onTap }));

function repeatButton(button, action) {
  let timer;
  let count = 0;
  const stop = () => clearTimeout(timer);
  const repeat = () => {
    action();
    count += 1;
    timer = setTimeout(repeat, count >= 10 ? 50 : 100);
  };
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    action();
    count = 0;
    timer = setTimeout(repeat, 400);
  });
  for (const event of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(event, stop);
  button.addEventListener('click', (event) => { if (event.detail === 0) action(); });
}
function stepControls({ value, step, min, max, onChange, minus, plus, render }) {
  let current = value;
  let increment = step;
  const update = () => {
    minus.disabled = current <= min;
    plus.disabled = current >= max;
  };
  const set = (next, animate = false) => {
    const old = current;
    current = next;
    render(current, animate && old !== current ? Math.sign(current - old) : 0);
    update();
  };
  const change = (next, animate = true) => {
    if (next === current) return;
    set(next, animate);
    haptic('light');
    onChange?.(current);
  };
  repeatButton(minus, () => change(Math.max(min, round2(current - increment))));
  repeatButton(plus, () => change(Math.min(max, round2(current + increment))));
  update();
  return { set, change, get: () => current, setStep: (s) => { increment = s; } };
}
export function bigStepper({ label, unit, value, step, min, max, onChange, ariaName }) {
  const minus = pressable(h('button', { class: 'bs-btn bs-minus', attrs: { 'aria-label': `Reducir ${ariaName}` } }, icon('minus', 28)));
  const plus = pressable(h('button', { class: 'bs-btn bs-plus', attrs: { 'aria-label': `Aumentar ${ariaName}` } }, icon('plus', 28)));
  const num = h('span', { class: 'bs-num', text: formatNumber(value), attrs: { 'aria-live': 'polite' } });
  const display = h('span', { class: 'bs-value' }, num, h('span', { class: 'bs-unit', text: unit }));
  const input = h('input', { class: 'bs-input', attrs: { hidden: true, inputmode: step === 1 && min >= 1 ? 'numeric' : 'decimal', enterkeyhint: 'done' } });
  const center = h('button', { class: 'bs-center', attrs: { 'aria-label': `Editar ${ariaName}` } }, h('span', { class: 'bs-label', text: label }), display, input);
  const controls = stepControls({ value, step, min, max, onChange, minus, plus, render: (v, dir) => dir ? rollText(num, formatNumber(v), dir) : num.textContent = formatNumber(v) });
  let editing = false;
  const finish = (save) => {
    if (!editing) return;
    editing = false;
    if (save) {
      let next = parseDecimal(input.value);
      if (next !== null) {
        if (step === 1) next = Math.round(next);
        controls.change(round2(clamp(next, min, max)), false);
      }
    }
    input.hidden = true;
    display.hidden = false;
  };
  center.addEventListener('click', (event) => {
    if (editing || event.target === input) return;
    editing = true;
    display.hidden = true;
    input.hidden = false;
    input.value = formatNumber(controls.get());
    input.focus();
    input.select();
  });
  input.addEventListener('blur', () => finish(true));
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      finish(event.key === 'Enter');
      center.focus();
    }
  });
  return { el: h('div', { class: 'big-stepper', attrs: { role: 'group', 'aria-label': label } }, minus, center, plus), setValue: (v, { animate = false } = {}) => controls.set(v, animate), getValue: controls.get, setStep: (s) => { step = s; controls.setStep(s); } };
}
export function compactStepper({ value, step, min, max, format = formatNumber, onChange, ariaName }) {
  const minus = h('button', { class: 'cs-btn', attrs: { 'aria-label': `Reducir ${ariaName}` } }, icon('minus', 18));
  const plus = h('button', { class: 'cs-btn', attrs: { 'aria-label': `Aumentar ${ariaName}` } }, icon('plus', 18));
  const text = h('span', { class: 'cs-value', text: format(value) });
  const controls = stepControls({ value, step, min, max, onChange, minus, plus, render: (v) => { text.textContent = format(v); } });
  return { el: h('div', { class: 'compact-stepper' }, text, h('div', { class: 'cs-buttons' }, minus, h('span', { class: 'cs-sep' }), plus)), setValue: controls.set, getValue: controls.get };
}
export function segmented({ options, value, onChange, ariaLabel }) {
  const thumb = h('span', { class: 'seg-thumb', style: { width: `calc((100% - 4px) / ${options.length})` } });
  const buttons = options.map((option) => h('button', { class: 'seg-option', text: option.label, attrs: { role: 'radio' }, onClick: () => {
    if (option.value === value) return;
    setValue(option.value);
    haptic('light');
    onChange?.(value);
  } }));
  function setValue(next) {
    value = next;
    const index = options.findIndex((option) => option.value === next);
    thumb.style.transform = `translateX(${index * 100}%)`;
    buttons.forEach((button, i) => button.setAttribute('aria-checked', String(i === index)));
  }
  setValue(value);
  return { el: h('div', { class: 'segmented', attrs: { role: 'radiogroup', 'aria-label': ariaLabel } }, thumb, buttons), setValue };
}
export const listGroup = ({ header, footer, rows }) => h('section', { class: 'list-section' }, header && h('h2', { class: 'list-header', text: header }), h('div', { class: 'list-group' }, rows), footer && h('p', { class: 'list-footer', text: footer }));
export function listRow({ title, subtitle, value, leading, trailing = null, onTap, tone = 'default' }) {
  const tail = trailing === 'chevron' ? icon('chevron-right', 16) : trailing === 'check' ? icon('check', 18) : trailing;
  const row = h(onTap ? 'button' : 'div', { class: `row${onTap ? ' is-tappable' : ''}${tone !== 'default' ? ` tone-${tone}` : ''}`, onClick: onTap }, leading && h('div', { class: 'row-leading' }, leading), h('div', { class: 'row-text' }, h('div', { class: 'row-title', text: title }), subtitle && h('div', { class: 'row-subtitle', text: subtitle })), value != null && h('div', { class: 'row-value', text: value }), tail && h('div', { class: `row-trailing${trailing === 'check' ? ' is-check' : ''}` }, tail));
  if (leading) row.style.setProperty('--sep-inset', '58px');
  return onTap ? pressed(row) : row;
}
export function scrollEdge(scrollEl, screenEl) {
  scrollEl.addEventListener('scroll', () => screenEl.classList.toggle('is-scrolled', scrollEl.scrollTop > 4), { passive: true });
}

export function presentSheet({ title, cancelText = 'Cancelar', confirmText = 'Guardar', onConfirm, content, onClose }) {
  const app = document.getElementById('app');
  const backdrop = h('div', { class: 'sheet-backdrop' });
  const grabber = h('div', { class: 'sheet-grabber' });
  const cancel = glassButton({ icon: 'x', label: cancelText, onTap: () => close() });
  const confirm = onConfirm ? h('button', { class: 'sheet-confirm', attrs: { 'aria-label': confirmText }, onClick: async () => {
    haptic('medium');
    if (await onConfirm() !== false) await close();
  } }, icon('check', 20)) : null;
  const header = h('header', { class: 'sheet-header' }, cancel, h('h2', { class: 'sheet-title', text: title }), confirm || h('div', { style: { width: '44px', height: '44px' } }));
  const sheet = h('div', { class: 'sheet', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabindex: '-1' } }, grabber, header, h('div', { class: 'sheet-body' }, content));
  const layer = h('div', { class: 'sheet-layer' }, backdrop, sheet);
  document.body.append(layer);
  app?.classList.add('is-sheet-behind');
  const reduced = prefersReducedMotion();
  const curve = 'cubic-bezier(0.32,0.72,0,1)';
  backdrop.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduced ? 200 : 300, fill: 'forwards' });
  sheet.animate(reduced ? [{ opacity: 0, transform: 'translateY(0)' }, { opacity: 1, transform: 'translateY(0)' }] : [{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], { duration: reduced ? 200 : 500, easing: curve, fill: 'forwards' });
  sheet.focus({ preventScroll: true });
  let closing = null;
  function close() {
    if (closing) return closing;
    app?.classList.remove('is-sheet-behind');
    document.removeEventListener('keydown', keydown);
    const animation = sheet.animate(reduced ? [{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(0)' }] : [{ transform: getComputedStyle(sheet).transform }, { transform: 'translateY(100%)' }], { duration: reduced ? 200 : 350, easing: curve, fill: 'forwards' });
    backdrop.animate([{ opacity: getComputedStyle(backdrop).opacity }, { opacity: 0 }], { duration: reduced ? 200 : 300, fill: 'forwards' });
    closing = animation.finished.then(() => {
      layer.remove();
      onClose?.();
    });
    return closing;
  }
  function keydown(event) {
    if (event.key === 'Escape') close();
  }
  document.addEventListener('keydown', keydown);
  backdrop.addEventListener('click', close);
  let drag = null;
  const start = (event) => {
    if (event.target.closest('button')) return;
    drag = { y: event.clientY, time: performance.now(), dy: 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event) => {
    if (!drag) return;
    drag.dy = event.clientY - drag.y;
    sheet.style.transform = `translateY(${drag.dy > 0 ? drag.dy : drag.dy / 4}px)`;
    backdrop.style.opacity = String(clamp(1 - drag.dy / 400, 0, 1));
    sheet.getAnimations().forEach((animation) => animation.cancel());
    backdrop.getAnimations().forEach((animation) => animation.cancel());
  };
  const end = () => {
    if (!drag) return;
    const dy = drag.dy;
    const velocity = dy / Math.max(1, performance.now() - drag.time);
    drag = null;
    if (dy > 120 || velocity > 0.6) close();
    else {
      sheet.animate([{ transform: sheet.style.transform }, { transform: 'translateY(0)' }], { duration: reduced ? 200 : 400, easing: snappy() });
      sheet.style.transform = 'translateY(0)';
      backdrop.style.opacity = '1';
    }
  };
  for (const target of [grabber, header]) {
    target.addEventListener('pointerdown', start);
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', end);
    target.addEventListener('pointercancel', end);
  }
  return { close, setConfirmEnabled: (enabled) => { if (confirm) confirm.disabled = !enabled; } };
}
export function alertDialog({ title, message, actions }) {
  return new Promise((resolve) => {
    let closing = false;
    const buttons = actions.map((action, index) => h('button', { class: `alert-btn${action.style === 'default' ? ' is-default' : action.style === 'destructive' ? ' is-destructive' : ''}`, text: action.text, onClick: () => finish(index) }));
    const box = h('div', { class: 'alert', attrs: { role: 'alertdialog', 'aria-modal': 'true' } }, h('p', { class: 'alert-title', text: title }), message && h('p', { class: 'alert-message', text: message }), h('div', { class: `alert-actions${actions.length > 2 ? ' is-stacked' : ''}` }, buttons));
    const layer = h('div', { class: 'alert-layer' }, box);
    document.body.append(layer);
    layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
    box.animate([{ opacity: 0, transform: 'scale(1.12)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 400, easing: snappy() });
    function keydown(event) {
      if (event.key !== 'Escape') return;
      const index = actions.findIndex((action) => action.style === 'cancel');
      if (index >= 0) finish(index);
    }
    function finish(index) {
      if (closing) return;
      closing = true;
      haptic('light');
      document.removeEventListener('keydown', keydown);
      layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }).finished.then(() => {
        layer.remove();
        resolve(index);
      });
    }
    document.addEventListener('keydown', keydown);
    buttons.at(-1)?.focus();
  });
}
let activeToast;
export function toast(text, { icon: name = 'check' } = {}) {
  activeToast?.remove();
  const el = h('div', { class: 'toast', attrs: { role: 'status' } }, icon(name, 18), h('span', { text }));
  activeToast = el;
  document.body.append(el);
  el.animate([{ opacity: 0, transform: 'translateX(-50%) translateY(-24px) scale(0.9)' }, { opacity: 1, transform: 'translateX(-50%) translateY(0) scale(1)' }], { duration: 500, easing: cssVar('--spring-bouncy') || 'cubic-bezier(0.2, 1.25, 0.35, 1)' });
  setTimeout(() => {
    el.animate([{ opacity: 1, transform: 'translateX(-50%) translateY(0)' }, { opacity: 0, transform: 'translateX(-50%) translateY(-16px)' }], { duration: 250, fill: 'forwards' }).finished.then(() => {
      el.remove();
      if (activeToast === el) activeToast = null;
    });
  }, 1600);
}
export function rollText(el, text, direction) {
  if (el._roll) el._roll.finish();
  if (el.textContent === text) return;
  if (prefersReducedMotion()) {
    el.textContent = text;
    return;
  }
  const old = h('span', { class: 'roll-span', text: el.textContent });
  const next = h('span', { class: 'roll-span', text, style: { position: 'absolute', left: '0', top: '0' } });
  el.replaceChildren(old, next);
  const options = { duration: 320, easing: snappy() };
  const animation = old.animate([{ transform: 'translateY(0)', opacity: 1 }, { transform: `translateY(${-60 * direction}%)`, opacity: 0 }], options);
  const incoming = next.animate([{ transform: `translateY(${60 * direction}%)`, opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], options);
  const finish = () => {
    animation.cancel();
    incoming.cancel();
    el.textContent = text;
    el._roll = null;
  };
  el._roll = { finish };
  animation.finished.then(() => { if (el._roll?.finish === finish) finish(); }).catch(() => {});
}
export const emptyState = ({ title, message, iconName }) => h('div', { class: 'empty-state' }, iconName && icon(iconName, 40), h('p', { class: 'empty-title', text: title }), message && h('p', { class: 'empty-message', text: message }));
