const DURATION = 500;
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
const PARALLAX = -30;
const DIM = 0.35;
const EDGE = 24;

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Navigator {
  constructor(rootEl) {
    this.root = rootEl;
    this.stack = [];
    this._queue = Promise.resolve();
    this._busy = false;
    this._gesture = null;
    rootEl.addEventListener('pointerdown', e => this._down(e));
    rootEl.addEventListener('pointermove', e => this._move(e));
    rootEl.addEventListener('pointerup', e => this._end(e));
    rootEl.addEventListener('pointercancel', e => this._end(e));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !document.querySelector('.sheet-layer, .alert-layer')) {
        this.pop();
      }
    });
  }

  get top() {
    return this.stack[this.stack.length - 1];
  }

  _prepare(screen, index) {
    screen.el.classList.add('screen');
    screen.el.style.zIndex = String(index + 1);
    this.root.append(screen.el);
  }

  setRoot(screen) {
    for (const old of this.stack) {
      old.el.remove();
      old.destroy?.();
    }
    this.stack = [screen];
    this._prepare(screen, 0);
    screen.onShow?.();
  }

  _enqueue(action) {
    this._queue = this._queue.then(async () => {
      this._busy = true;
      try {
        await action();
      } finally {
        this._busy = false;
      }
    });
    return this._queue;
  }

  push(screen, { animated = true } = {}) {
    return this._enqueue(() => this._doPush(screen, animated));
  }

  pop({ animated = true } = {}) {
    return this._enqueue(() => this._doPop(animated));
  }

  popToRoot({ animated = true } = {}) {
    return this._enqueue(() => this._doPopToRoot(animated));
  }

  _dim(screen, opacity = 0) {
    const dim = document.createElement('div');
    dim.className = 'screen-dim';
    dim.style.opacity = String(opacity);
    screen.el.append(dim);
    return dim;
  }

  async _animate(items, duration = DURATION) {
    await Promise.all(items.map(([el, frames]) => el.animate(frames, {
      duration,
      easing: EASE,
      fill: 'forwards'
    }).finished.then(animation => animation.cancel())));
  }

  async _doPush(screen, animated) {
    const prev = this.top;
    if (!prev) {
      this.setRoot(screen);
      return;
    }
    prev.onHide?.();
    this._prepare(screen, this.stack.length);
    let dim;
    if (animated) {
      this.root.classList.add('is-transitioning');
      screen.el.classList.add('is-entering');
      if (reducedMotion()) {
        await this._animate([[screen.el, [{ opacity: 0 }, { opacity: 1 }]]], 200);
      } else {
        dim = this._dim(prev);
        await this._animate([
          [screen.el, [{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }]],
          [prev.el, [{ transform: 'translateX(0)' }, { transform: `translateX(${PARALLAX}%)` }]],
          [dim, [{ opacity: 0 }, { opacity: DIM }]]
        ]);
      }
    }
    dim?.remove();
    this.root.classList.remove('is-transitioning');
    screen.el.classList.remove('is-entering');
    prev.el.style.visibility = 'hidden';
    prev.el.inert = true;
    this.stack.push(screen);
    screen.onShow?.();
  }

  _finishPop(cur, prev) {
    cur.el.remove();
    cur.onHide?.();
    cur.destroy?.();
    prev.onShow?.();
  }

  async _doPop(animated) {
    if (this.stack.length <= 1) return;
    const cur = this.stack.pop();
    const prev = this.top;
    prev.el.style.visibility = '';
    prev.el.inert = false;
    let dim;
    if (animated) {
      this.root.classList.add('is-transitioning');
      cur.el.classList.add('is-entering');
      if (reducedMotion()) {
        await this._animate([[cur.el, [{ opacity: 1 }, { opacity: 0 }]]], 200);
      } else {
        dim = this._dim(prev, DIM);
        await this._animate([
          [cur.el, [{ transform: 'translateX(0)' }, { transform: 'translateX(100%)' }]],
          [prev.el, [{ transform: `translateX(${PARALLAX}%)` }, { transform: 'translateX(0)' }]],
          [dim, [{ opacity: DIM }, { opacity: 0 }]]
        ]);
      }
    }
    dim?.remove();
    cur.el.classList.remove('is-entering');
    this.root.classList.remove('is-transitioning');
    this._finishPop(cur, prev);
  }

  async _doPopToRoot(animated) {
    if (this.stack.length <= 1) return;
    const root = this.stack[0];
    const top = this.top;
    for (const screen of this.stack.slice(1, -1)) {
      screen.el.remove();
      screen.destroy?.();
    }
    this.stack = [root, top];
    await this._doPop(animated);
  }

  _down(e) {
    if (this.stack.length <= 1 || this._busy || this._gesture || e.clientX - this.root.getBoundingClientRect().left >= EDGE) return;
    this._gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, points: [[performance.now(), e.clientX]], p: 0 };
  }

  _move(e) {
    const g = this._gesture;
    if (!g || g.id !== e.pointerId) return;
    const dx = Math.max(0, e.clientX - g.x);
    const dy = e.clientY - g.y;
    if (!g.started && dx > 10 && dx > Math.abs(dy)) {
      g.started = true;
      this._busy = true;
      this.root.setPointerCapture(e.pointerId);
      g.cur = this.top;
      g.prev = this.stack[this.stack.length - 2];
      g.prev.el.style.visibility = '';
      g.dim = this._dim(g.prev, DIM);
      g.cur.el.classList.add('is-entering');
    }
    if (!g.started) return;
    g.p = Math.min(1, dx / this.root.getBoundingClientRect().width);
    g.cur.el.style.transform = `translateX(${dx}px)`;
    g.prev.el.style.transform = `translateX(${PARALLAX * (1 - g.p)}%)`;
    g.dim.style.opacity = String(DIM * (1 - g.p));
    const now = performance.now();
    g.points.push([now, e.clientX]);
    g.points = g.points.filter(point => now - point[0] <= 100);
  }

  _end(e) {
    const g = this._gesture;
    if (!g || g.id !== e.pointerId) return;
    this._gesture = null;
    if (!g.started) return;
    const now = performance.now();
    g.points.push([now, e.clientX]);
    g.points = g.points.filter(point => now - point[0] <= 100);
    const first = g.points[0];
    const velocity = (e.clientX - first[1]) / Math.max(1, now - first[0]);
    const complete = g.p > 0.35 || velocity > 0.5;
    this._queue = this._queue.then(async () => {
      this.root.classList.add('is-transitioning');
      const duration = complete ? Math.max(150, 350 * (1 - g.p)) : 300;
      if (!reducedMotion()) {
        await this._animate([
          [g.cur.el, [{ transform: g.cur.el.style.transform }, { transform: complete ? 'translateX(100%)' : 'translateX(0)' }]],
          [g.prev.el, [{ transform: g.prev.el.style.transform }, { transform: `translateX(${complete ? 0 : PARALLAX}%)` }]],
          [g.dim, [{ opacity: Number(g.dim.style.opacity) }, { opacity: complete ? 0 : DIM }]]
        ], duration);
      }
      g.cur.el.style.transform = '';
      g.prev.el.style.transform = '';
      g.cur.el.classList.remove('is-entering');
      g.dim.remove();
      this.root.classList.remove('is-transitioning');
      if (complete) {
        this.stack.pop();
        g.prev.el.inert = false;
        this._finishPop(g.cur, g.prev);
      } else {
        g.prev.el.style.visibility = 'hidden';
        g.prev.el.inert = true;
      }
      this._busy = false;
    });
  }
}
