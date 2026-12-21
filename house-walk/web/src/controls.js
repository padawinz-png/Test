// Touch: the thumb at the lower left walks, any other finger looks, a tap uses things.
// Keyboard and mouse work too, for Chromebooks and testing in a browser.
const RADIUS = 58;

export class Controls {
  constructor(surface, stick, onTap) {
    this.move = { x: 0, y: 0 };
    this.look = { x: 0, y: 0 };
    this.keys = new Set();
    this.touches = new Map();
    this.stick = stick;
    this.knob = stick.firstElementChild;
    this.onTap = onTap;
    surface.addEventListener('pointerdown', (e) => this.down(e));
    window.addEventListener('pointermove', (e) => this.moved(e));
    window.addEventListener('pointerup', (e) => this.up(e, true));
    window.addEventListener('pointercancel', (e) => this.up(e, false));
    window.addEventListener('keydown', (e) => { if (!e.repeat) this.keys.add(e.code); });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.reset());
  }

  down(e) {
    const walking = [...this.touches.values()].some((t) => t.walk);
    const walk = e.pointerType !== 'mouse' && !walking && e.clientX < window.innerWidth * 0.5 && e.clientY > window.innerHeight * 0.45;
    this.touches.set(e.pointerId, { walk, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), far: 0 });
    if (walk) {
      this.stick.style.left = `${e.clientX}px`;
      this.stick.style.top = `${e.clientY}px`;
      this.stick.classList.add('on');
      this.setStick(0, 0);
    }
  }

  moved(e) {
    const t = this.touches.get(e.pointerId);
    if (!t) return;
    t.far = Math.max(t.far, Math.hypot(e.clientX - t.x0, e.clientY - t.y0));
    if (t.walk) {
      this.setStick(e.clientX - t.x0, e.clientY - t.y0);
    } else {
      this.look.x += e.clientX - t.x;
      this.look.y += e.clientY - t.y;
    }
    t.x = e.clientX;
    t.y = e.clientY;
  }

  up(e, ended) {
    const t = this.touches.get(e.pointerId);
    if (!t) return;
    this.touches.delete(e.pointerId);
    if (t.walk) {
      this.move.x = this.move.y = 0;
      this.stick.classList.remove('on');
      this.stick.style.left = this.stick.style.top = '';
      this.knob.style.transform = '';
    }
    if (ended && t.far < 10 && performance.now() - t.t < 350) this.onTap(e.clientX, e.clientY);
  }

  setStick(dx, dy) {
    const d = Math.hypot(dx, dy);
    const k = d > RADIUS ? RADIUS / d : 1;
    this.knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    const dead = d < 6 ? 0 : 1;
    this.move.x = (dx * k * dead) / RADIUS;
    this.move.y = (dy * k * dead) / RADIUS;
  }

  reset() {
    this.keys.clear();
    this.touches.clear();
    this.move.x = this.move.y = 0;
    this.stick.classList.remove('on');
    this.stick.style.left = this.stick.style.top = '';
    this.knob.style.transform = '';
  }

  // Walking direction: x is right, y is backwards. Length 1 is full speed.
  direction() {
    const k = (...c) => (c.some((n) => this.keys.has(n)) ? 1 : 0);
    let x = this.move.x + k('KeyD') - k('KeyA');
    let y = this.move.y + k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp');
    const d = Math.hypot(x, y);
    if (d > 1) {
      x /= d;
      y /= d;
    }
    return { x, y };
  }

  takeLook(dt) {
    const turn = (this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('ArrowLeft') ? 1 : 0);
    const l = { x: this.look.x + turn * dt * 380, y: this.look.y };
    this.look.x = this.look.y = 0;
    return l;
  }
}
