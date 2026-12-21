// All sound is synthesised, so the app ships no audio files.
export class Sound {
  constructor() {
    this.muted = false;
    this.loops = {};
  }

  // Browsers only allow audio after a touch.
  start() {
    if (this.ctx) return;
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    this.ctx = new C();
    this.out = this.ctx.createGain();
    this.out.gain.value = this.muted ? 0 : 0.8;
    this.out.connect(this.ctx.destination);
    const len = this.ctx.sampleRate * 2;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  mute(m) {
    this.muted = m;
    if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.02);
  }

  suspend() { this.ctx?.suspend(); }

  resume() { this.ctx?.resume(); }

  burst(freq, dur, vol, { type = 'lowpass', q = 0.8, delay = 0, to } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.008, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.out);
    s.start(t, Math.random());
    s.stop(t + dur + 0.02);
  }

  tone(freq, dur, vol, { type = 'sine', delay = 0, to, attack = 0.005, out } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out ?? this.out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  step(surface) {
    const k = 0.85 + Math.random() * 0.3;
    if (surface === 'grass') this.burst(1500 * k, 0.13, 0.07, { type: 'bandpass', q: 0.6 });
    else if (surface === 'tile') {
      this.burst(900 * k, 0.05, 0.16);
      this.burst(2600 * k, 0.03, 0.05, { type: 'bandpass' });
    } else {
      this.burst(320 * k, 0.09, 0.3);
      this.tone(92 * k, 0.08, 0.1, { to: 60 });
    }
  }

  click() {
    this.burst(3200, 0.02, 0.2, { type: 'bandpass', q: 2 });
    this.burst(1800, 0.03, 0.12, { type: 'bandpass', q: 2, delay: 0.03 });
  }

  door(open) {
    this.burst(1400, 0.05, 0.2, { type: 'bandpass', q: 2 });
    this.tone(150, 0.35, 0.02, { type: 'sawtooth', to: 210, delay: 0.08, attack: 0.1 });
    if (!open) {
      this.burst(240, 0.16, 0.5, { delay: 0.52 });
      this.tone(84, 0.14, 0.25, { delay: 0.52, to: 55 });
    }
  }

  note(midi, delay = 0, dur = 1.6, vol = 0.14, out) {
    const f = 440 * 2 ** ((midi - 69) / 12);
    [[1, 1], [2, 0.42], [3, 0.2], [4, 0.09]].forEach(([k, a]) => this.tone(f * k * (1 + k * k * 0.0002), dur / k ** 0.6, vol * a, { delay, attack: 0.004, out }));
  }

  piano(midi) { this.note(midi); }

  shotgun() {
    this.burst(3200, 0.22, 1, { to: 300 });
    this.burst(700, 0.7, 0.55, { to: 90 });
    this.tone(120, 0.32, 0.8, { to: 34 });
    // Pump: back, then forward.
    this.burst(1500, 0.06, 0.3, { type: 'bandpass', q: 2, delay: 0.36 });
    this.burst(2300, 0.05, 0.34, { type: 'bandpass', q: 2, delay: 0.56 });
  }

  tune() {
    // Ode to Joy, opening phrase.
    const m = [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62];
    const d = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5, 0.5, 2];
    let t = 0;
    m.forEach((n, i) => {
      this.note(n, t, 1.3, 0.13);
      if (i % 4 === 0) this.note(48 + (i % 8 ? 7 : 0), t, 1.8, 0.08);
      t += d[i] * 0.36;
    });
  }

  guitar() { [40, 47, 52, 56, 59, 64].forEach((n, i) => this.note(n, i * 0.035, 2, 0.09)); }

  drums() {
    [[0, 'k'], [0.2, 'h'], [0.4, 's'], [0.6, 'h'], [0.7, 'k'], [0.8, 'k'], [1.0, 'h'], [1.2, 's'], [1.4, 'h'], [1.6, 'c']].forEach(([d, k]) => {
      if (k === 'k' || k === 'c') this.tone(130, 0.22, 0.6, { to: 45, delay: d });
      if (k === 's') this.burst(2200, 0.16, 0.3, { type: 'bandpass', q: 0.5, delay: d });
      if (k === 'h') this.burst(8000, 0.05, 0.14, { type: 'highpass', delay: d });
      if (k === 'c') this.burst(6000, 1.1, 0.2, { type: 'highpass', delay: d });
    });
  }

  whistle(on) { if (on) [0, 0.28].forEach((d) => [660, 830].forEach((f) => this.tone(f, 0.22, 0.05, { type: 'triangle', delay: d, attack: 0.03 }))); else this.click(); }

  quack() { [0, 0.16].forEach((d) => this.tone(900, 0.11, 0.09, { type: 'square', to: 620, delay: d })); }

  flush() { this.burst(1800, 2.4, 0.3, { to: 260 }); }

  frog() { [0, 0.18, 0.55, 0.73].forEach((d) => { for (let i = 0; i < 5; i++) this.tone(190, 0.03, 0.12, { type: 'square', delay: d + i * 0.026, to: 150 }); }); }

  loop(name, on, make, pos) {
    const cur = this.loops[name];
    if (!on) {
      cur?.stop();
      delete this.loops[name];
    } else if (!cur && this.ctx) {
      const g = this.ctx.createGain();
      g.gain.value = 0;
      g.connect(this.out);
      const stop = make(g);
      this.loops[name] = { g, pos, stop: () => { stop(); g.disconnect(); } };
    }
  }

  noiseLoop(g, type, freq, vol) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const v = this.ctx.createGain();
    v.gain.value = vol;
    s.connect(f).connect(v).connect(g);
    s.start();
    return () => s.stop();
  }

  water(on, pos) { this.loop('water', on, (g) => this.noiseLoop(g, 'bandpass', 2400, 0.5), pos); }

  fire(on) {
    this.click();
    this.loop('fire', on, (g) => {
      const stop = this.noiseLoop(g, 'lowpass', 320, 0.5);
      const id = setInterval(() => {
        if (this.ctx.state === 'running' && Math.random() < 0.5) this.burst(1500 + Math.random() * 3000, 0.02, 0.14 * g.gain.value, { type: 'bandpass', q: 3 });
      }, 90);
      return () => { stop(); clearInterval(id); };
    }, { x: 0.6, y: 0.5, z: 7 });
  }

  record(on, pos) {
    this.click();
    this.loop('record', on, (g) => {
      // A slow jazz-like chord loop.
      const chords = [[50, 57, 60, 65, 69], [43, 55, 59, 65, 69], [48, 55, 59, 64, 67], [45, 55, 60, 64, 67]];
      const beat = 0.5;
      let next = this.ctx.currentTime + 0.1;
      let i = 0;
      const tick = () => {
        // After a pause, continue from now instead of catching up.
        next = Math.max(next, this.ctx.currentTime);
        while (next < this.ctx.currentTime + 0.4) {
          const c = chords[Math.floor(i / 4) % 4];
          const d = next - this.ctx.currentTime;
          if (i % 4 === 0) this.note(c[0], d, 1.6, 0.16, g);
          if (i % 4 === 1 || i % 8 === 6) c.slice(1).forEach((n) => this.note(n, d, 0.9, 0.05, g));
          if (i % 2 === 1 || Math.random() < 0.4) this.note(c[1 + Math.floor(Math.random() * 4)] + 12, d + (Math.random() < 0.3 ? beat / 2 : 0), 0.8, 0.07, g);
          next += beat;
          i++;
        }
      };
      const id = setInterval(tick, 100);
      return () => clearInterval(id);
    }, pos);
  }

  // Called every frame: fades loops with distance and adds birds or crickets.
  update(p, dt, outdoor, night) {
    if (!this.ctx) return;
    for (const l of Object.values(this.loops)) {
      const d = Math.hypot(p.x - l.pos.x, (p.y - l.pos.y) * 2, p.z - l.pos.z);
      l.g.gain.setTargetAtTime(Math.max(0, 1 - d / 11) ** 2, this.ctx.currentTime, 0.1);
    }
    this.wild = (this.wild ?? 2) - dt;
    if (this.wild > 0) return;
    const v = outdoor ? 0.045 : 0.008;
    if (night) {
      this.wild = 0.7 + Math.random() * 0.6;
      for (let i = 0; i < 4; i++) this.tone(4300, 0.035, v * 0.5, { delay: i * 0.055 });
    } else {
      this.wild = 1.5 + Math.random() * 4;
      const f = 2300 + Math.random() * 1700;
      const n = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) this.tone(f * (1 + Math.random() * 0.2), 0.09, v, { to: f * (0.8 + Math.random() * 0.6), delay: i * 0.13, attack: 0.02 });
    }
  }
}
