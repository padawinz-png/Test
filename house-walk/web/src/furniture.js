// Everything inside the rooms. `onWall` frames have +z pointing into the room.
import * as THREE from 'three';
import { onWall, UP } from './house.js';
import { paintingTexture, rng, rugTexture } from './textures.js';

const BOOKS = ['#7b2d26', '#2f4858', '#c9a227', '#4f6d4a', '#8d5a3b', '#d8cbb0', '#44344f', '#b5533c', '#25364a', '#a3b18a'];

export function furnish(b, rooms, sound) {
  const art = Object.fromEntries(['hills', 'sea', 'abstract', 'flowers'].map((k) => [k, paintingTexture(k)]));
  const rugs = Object.fromEntries(['persian', 'nordic', 'music', 'runner'].map((k) => [k, rugTexture(k)]));

  const painting = (map, y, w, h, frame = '#3b2a1e') => {
    b.box('gloss', frame, 0, y - h / 2 - 0.03, 0.015, w + 0.06, h + 0.06, 0.03);
    b.box('paint', '#f7f4ec', 0, y - h / 2, 0.028, w, h, 0.008);
    b.picture(map, 0, y, 0.034, w - 0.1, h - 0.1);
  };
  const rug = (map, x, z, w, d) => {
    b.box('carpet', '#cfc4ae', x, 0.001, z, w + 0.03, 0.008, d + 0.03);
    b.picture(map, x, 0.0105, z, w, d, true);
  };
  const pendant = (room, shade, y = 2.0, size = 1) => {
    b.room = room;
    b.at(room.lamp.x, room.y, room.lamp.z, 0, () => {
      b.cyl('paint', '#eee', 0, 2.67, 0, 0.06, 0.06, 0.03);
      b.cyl('paint', '#333', 0, y + 0.2 * size, 0, 0.006, 0.006, 2.7 - y - 0.2 * size, { seg: 6 });
      b.lathe('gloss', shade, 0, y, 0, [[0.21 * size, 0], [0.19 * size, 0.07 * size], [0.11 * size, 0.17 * size], [0.03 * size, 0.22 * size], [0, 0.22 * size]]);
      b.lathe('gloss', '#fff6e4', 0, y, 0, [[0, 0.2 * size], [0.1 * size, 0.165 * size], [0.18 * size, 0.07 * size], [0.205 * size, 0.002]]);
      b.ball('bulb', '#fff', 0, y + 0.06 * size, 0, 0.06 * size);
    });
  };
  const dome = (room) => {
    b.room = room;
    b.lathe('bulb', '#fff', room.lamp.x, room.y + 2.57, room.lamp.z, [[0, 0], [0.12, 0.012], [0.19, 0.05], [0.21, 0.1]]);
    b.cyl('metal', '#d9d5cc', room.lamp.x, room.y + 2.665, room.lamp.z, 0.23, 0.23, 0.035, { seg: 28 });
  };
  const plant = (x, z, s = 1, seed = 1, pot = '#c9754f') => {
    const r = rng(seed);
    b.footprint(x, z, 0.36 * s, 0.36 * s, 0.9 * s);
    b.lathe('paint', pot, x, 0, z, [[0, 0], [0.13 * s, 0], [0.18 * s, 0.3 * s], [0.195 * s, 0.33 * s], [0.165 * s, 0.33 * s], [0.16 * s, 0.28 * s], [0, 0.28 * s]]);
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4;
      const lean = 0.25 + r() * 0.75;
      const len = (0.5 + r() * 0.4) * s;
      leaf(b, x, 0.28 * s, z, a, lean, len, 0.075 * s, i % 3 ? '#4f8a48' : '#74a857');
    }
  };
  const bookcase = (w, h, d, seed, wood = '#d6b48c') => {
    const r = rng(seed);
    b.footprint(0, d / 2, w, d, h);
    const shelves = Math.round(h / 0.36);
    for (const s of [-1, 1]) b.box('wood', wood, s * (w / 2 - 0.015), 0, d / 2, 0.03, h, d);
    b.box('wood', wood, 0, 0.02, 0.012, w - 0.04, h - 0.04, 0.015);
    for (let i = 0; i <= shelves; i++) {
      const y = i === shelves ? h - 0.03 : 0.05 + (i * (h - 0.08)) / shelves;
      b.box('wood', wood, 0, y, d / 2, w - 0.05, 0.028, d - 0.01);
      if (i < shelves) books(b, r, -w / 2 + 0.05, y + 0.028, d / 2, w - 0.1, (h - 0.08) / shelves - 0.07, d * 0.68);
    }
  };
  const chair = (x, z, turns, color = '#d8b588', seat = '#e9e2d3') => b.at(x, 0, z, turns, () => {
    b.footprint(0, 0, 0.44, 0.44, 0.9);
    for (const sx of [-1, 1]) {
      b.cyl('wood', color, sx * 0.18, 0, 0.18, 0.018, 0.014, 0.44, { seg: 8 });
      b.cyl('wood', color, sx * 0.18, 0, -0.18, 0.018, 0.014, 0.86, { seg: 8, rx: -0.05 });
    }
    b.box('wood', color, 0, 0.42, 0, 0.44, 0.03, 0.44, { r: 0.012 });
    b.box('fabric', seat, 0, 0.445, 0.005, 0.41, 0.04, 0.4, { r: 0.018 });
    for (const y of [0.6, 0.76]) b.box('wood', color, 0, y, -0.2, 0.38, 0.08, 0.018, { r: 0.008 });
  });
  const sofa = (w, color, cushions) => {
    b.footprint(0, 0, w, 0.92, 0.8);
    b.box('fabric', color, 0, 0.13, 0, w - 0.08, 0.2, 0.86, { r: 0.04 });
    b.box('fabric', color, 0, 0.2, -0.36, w - 0.06, 0.62, 0.2, { r: 0.08 });
    for (const s of [-1, 1]) {
      b.box('fabric', color, s * (w / 2 - 0.1), 0.13, 0, 0.2, 0.5, 0.9, { r: 0.07 });
      for (const z of [-0.36, 0.36]) b.cyl('wood', '#8a6240', s * (w / 2 - 0.12), 0, z, 0.024, 0.016, 0.14, { seg: 10 });
    }
    const n = Math.max(1, Math.round((w - 0.4) / 0.75));
    const cw = (w - 0.42) / n;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 0.21 + cw * (i + 0.5);
      b.box('fabric', color, x, 0.31, 0.08, cw - 0.012, 0.16, 0.7, { r: 0.055 });
      b.box('fabric', color, x, 0.44, -0.2, cw - 0.03, 0.42, 0.17, { r: 0.07, rx: -0.14 });
    }
    cushions.forEach(([x, c, tilt]) => b.box('fabric', c, x, 0.46, 0.0, 0.4, 0.38, 0.14, { r: 0.065, rx: -0.3, rz: tilt }));
  };
  const drawers = (w, h, d, rows, cols, color, knob = '#b59a5c') => {
    b.footprint(0, d / 2, w, d, h);
    b.box('wood', color, 0, 0.08, d / 2, w, h - 0.08, d, { r: 0.008 });
    b.box('paint', '#2a2320', 0, 0, d / 2, w - 0.08, 0.08, d - 0.06);
    for (let i = 0; i < rows; i++) {
      for (let k = 0; k < cols; k++) {
        const [dw, dh] = [(w - 0.03) / cols, (h - 0.14) / rows];
        const x = -w / 2 + 0.015 + dw * (k + 0.5);
        const y = 0.1 + dh * i;
        b.box('wood', color, x, y + 0.006, d + 0.006, dw - 0.014, dh - 0.012, 0.016, { r: 0.005 });
        b.ball('metal', knob, x, y + dh / 2, d + 0.03, 0.015, { seg: 10 });
      }
    }
  };
  const tableLamp = (x, y, z, shade = '#f3e7cf') => {
    b.lathe('gloss', '#5f7f84', x, y, z, [[0, 0], [0.07, 0], [0.075, 0.05], [0.035, 0.16], [0.015, 0.22], [0, 0.22]]);
    b.cyl('bulb', shade, x, y + 0.21, z, 0.08, 0.13, 0.19, { open: false });
  };

  living(rooms.living);
  study(rooms.study);
  hall(rooms.hall);
  utility(rooms.utility);
  kitchen(rooms.kitchen);
  bedroom(rooms.bedroom);
  kids(rooms.kids);
  landing(rooms.landing);
  const mirror = bath(rooms.bath);
  music(rooms.music);
  return { mirror };

  function living(R) {
    pendant(R, '#38484c', 1.98, 1.25);
    b.at(0, 0, 0, 0, () => {
      rug(rugs.persian, 2.6, 6.7, 3.2, 2.3);
      b.at(2.6, 0, 8.25, 2, () => sofa(2.3, '#5f7c80', [[-0.75, '#d9a441', 0.12], [0.72, '#e8dfcd', -0.1], [0.42, '#b3563c', 0.1]]));
      b.at(4.35, 0, 6.55, 3, () => sofa(0.92, '#c08457', [[0, '#ece3d0', 0.06]]));
      // Coffee table.
      b.footprint(2.6, 6.75, 1.15, 0.6, 0.42);
      b.box('oak', '#e8c79c', 2.6, 0.38, 6.75, 1.15, 0.04, 0.6, { r: 0.015 });
      b.box('oak', '#e8c79c', 2.6, 0.15, 6.75, 1.0, 0.022, 0.48);
      for (const x of [-0.5, 0.5]) for (const z of [-0.23, 0.23]) b.box('wood', '#c79a6b', 2.6 + x, 0, 6.75 + z, 0.045, 0.38, 0.045);
      b.box('paint', '#c8553d', 2.3, 0.42, 6.7, 0.27, 0.025, 0.2, { ry: 0.3 });
      b.box('paint', '#e6dfd0', 2.31, 0.445, 6.7, 0.24, 0.02, 0.17, { ry: 0.1 });
      b.lathe('gloss', '#e9e3d6', 2.95, 0.42, 6.8, [[0, 0.01], [0.06, 0], [0.14, 0.07], [0.13, 0.075], [0.05, 0.02], [0, 0.02]]);
      for (const [x, z, c] of [[-0.04, 0, '#c9422f'], [0.04, 0.02, '#d98e2b'], [0, -0.045, '#8aa63c']]) b.ball('gloss', c, 2.95 + x, 0.475, 6.8 + z, 0.04, { seg: 12 });
      // Floor lamp.
      b.footprint(0.6, 9.35, 0.25, 0.25, 1.5);
      b.cyl('metal', '#2e2e2e', 0.6, 0, 9.35, 0.14, 0.15, 0.025);
      b.cyl('metal', '#2e2e2e', 0.6, 0, 9.35, 0.011, 0.011, 1.5, { seg: 8 });
      b.cyl('bulb', '#fff', 0.6, 1.38, 9.35, 0.14, 0.2, 0.27);
      plant(4.75, 7.5, 1.15, 5, '#e6dfd2');
      plant(0.45, 4.85, 0.9, 6);
    });

    // TV wall.
    onWall(b, R, 'z0', 2.6, () => {
      b.footprint(0, 0.22, 1.9, 0.42, 0.5);
      b.box('oak', '#e3bf93', 0, 0.12, 0.22, 1.9, 0.38, 0.42, { r: 0.01 });
      for (const x of [-0.62, 0, 0.62]) b.box('oak', '#efd0a8', x, 0.15, 0.435, 0.6, 0.32, 0.016, { r: 0.005 });
      for (const x of [-0.85, 0.85]) b.cyl('metal', '#333', x, 0, 0.22, 0.02, 0.014, 0.12, { seg: 8 });
      b.box('gloss', '#15171a', 0, 0.78, 0.045, 1.46, 0.84, 0.05, { r: 0.01 });
      b.box('gloss', '#e9e4da', -0.75, 0.5, 0.2, 0.16, 0.24, 0.12, { r: 0.02 });
      b.box('metal', '#26282b', 0.1, 0.5, 0.22, 0.32, 0.045, 0.2, { r: 0.01 });
      television(R);
    });
    onWall(b, R, 'z0', 4.55, () => bookcase(0.95, 2.05, 0.3, 11));

    // Fireplace.
    onWall(b, R, 'x0', 7.05, () => {
      b.footprint(0, 0.2, 1.5, 0.4, 1.3);
      for (const s of [-1, 1]) b.box('brick', '#fff', s * 0.58, 0, 0.2, 0.34, 1.12, 0.4);
      b.box('brick', '#fff', 0, 0.78, 0.2, 0.84, 0.34, 0.4);
      b.box('paint', '#1b1716', 0, 0, 0.02, 0.84, 0.8, 0.03);
      b.box('stone', '#ddd', 0, 0, 0.3, 1.6, 0.05, 0.75);
      b.box('darkOak', '#d1a578', 0, 1.12, 0.22, 1.72, 0.08, 0.5, { r: 0.012 });
      b.box('plaster', '#e9e8dc', 0, 1.2, 0.13, 1.2, 1.5, 0.26);
      b.at(0, 0, 0.26, 0, () => painting(art.hills, 1.85, 0.86, 0.64));
      for (const [x, h] of [[-0.68, 0.2], [-0.57, 0.14], [0.66, 0.17]]) {
        b.cyl('paint', '#f4eedf', x, 1.2, 0.3, 0.028, 0.028, h, { seg: 12 });
      }
      b.lathe('gloss', '#3f6b73', 0.5, 1.2, 0.36, [[0, 0], [0.05, 0], [0.075, 0.08], [0.03, 0.17], [0.04, 0.2]]);
      for (const [x, y, z, ry] of [[0, 0.07, 0.16, 0.1], [0.02, 0.07, 0.29, -0.15], [0, 0.155, 0.22, 0.35]]) {
        b.cyl('wood', '#6b4a33', x, y - 0.19, z, 0.05, 0.055, 0.5, { rz: Math.PI / 2, ry, seg: 10 });
      }
      fire(R);
    });
    onWall(b, R, 'x1', 6.2, () => painting(art.abstract, 1.55, 0.9, 0.7, '#e9e2d4'));
  }

  function television(R) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 144;
    const g = c.getContext('2d');
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ color: '#07080a' });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.785), mat);
    screen.applyMatrix4(b.m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 1.2, 0.073)));
    b.scene.add(screen);
    let on = false;
    let last = 0;
    const glow = R.uniforms.uLampCol.value[1];
    b.use(0, 0.78, 0.05, 1.46, 0.84, 0.08, () => (on ? 'Turn off TV' : 'Turn on TV'), () => {
      on = !on;
      sound.click();
      mat.map = on ? map : null;
      mat.color.set(on ? '#ffffff' : '#07080a');
      mat.needsUpdate = true;
      last = 0;
    });
    // A little cartoon: a boat crossing the sea at sunset.
    b.updaters.push((t, dt, near) => {
      R.tv = on;
      if (!on || !near(R) || t - last < 0.05) return;
      last = t;
      const s = g.createLinearGradient(0, 0, 0, 100);
      s.addColorStop(0, '#2b4a7d');
      s.addColorStop(1, '#ffb36b');
      g.fillStyle = s;
      g.fillRect(0, 0, 256, 144);
      g.fillStyle = '#ffe9b0';
      g.beginPath();
      g.arc(170, 78, 20, 0, 7);
      g.fill();
      const bx = ((t * 14) % 340) - 40;
      const by = 88 + Math.sin(t * 2) * 2;
      g.fillStyle = '#fff';
      g.beginPath();
      g.moveTo(bx + 18, by - 40);
      g.lineTo(bx + 18, by - 4);
      g.lineTo(bx + 42, by - 4);
      g.fill();
      g.fillStyle = '#7b2d26';
      g.fillRect(bx, by, 42, 8);
      for (let k = 0; k < 3; k++) {
        g.fillStyle = ['#2f6a8f', '#24557a', '#1a4163'][k];
        g.beginPath();
        g.moveTo(0, 144);
        for (let x = 0; x <= 256; x += 8) g.lineTo(x, 94 + k * 15 + Math.sin(x * 0.05 + t * (1.4 + k * 0.5) + k) * 4);
        g.lineTo(256, 144);
        g.fill();
      }
      map.needsUpdate = true;
    });
    R.glow = glow;
  }

  function fire(R) {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { t: { value: 0 } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `
        varying vec2 v; uniform float t;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
          return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        void main(){
          float f = n(vec2(v.x*5., v.y*3. - t*2.6))*.65 + n(vec2(v.x*11., v.y*7. - t*4.4))*.35;
          float shape = (1. - abs(v.x*2.-1.)*1.15) * 1.25 - v.y*1.25;
          float a = smoothstep(.12, .62, shape + (f-.5)*1.1) * smoothstep(0., .06, v.y);
          gl_FragColor = vec4(mix(vec3(1.,.22,.03), vec3(1.,.8,.32), smoothstep(.3, 1., a*(1.2-v.y))) * a * 1.3, a);
          #include <colorspace_fragment>
        }`,
    });
    const flames = [0.17, 0.25, 0.32].map((z, i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62 - i * 0.06, 0.6 - i * 0.07), mat);
      m.applyMatrix4(b.m.clone().multiply(new THREE.Matrix4().makeTranslation(i * 0.03 - 0.03, 0.38 - i * 0.03, z)));
      m.visible = false;
      b.scene.add(m);
      return m;
    });
    let on = false;
    b.use(0, 0, 0.25, 0.9, 0.8, 0.4, () => (on ? 'Put out fire' : 'Light fire'), () => {
      on = !on;
      sound.fire(on);
      flames.forEach((f) => { f.visible = on; });
    });
    const pos = R.uniforms.uLampPos.value[1];
    b.updaters.push((t) => {
      mat.uniforms.t.value = t % 1000;
      R.fire = on;
      // The room's second light is shared by the fire and the television.
      if (on) {
        pos.set(0.75, 0.5, 7.05);
        R.glow.set('#ff8a3c').multiplyScalar(1.25 + Math.sin(t * 9) * 0.1 + Math.sin(t * 23.7) * 0.08);
      } else if (R.tv) {
        pos.set(2.6, 1.2, 4.95);
        R.glow.set('#9cc0ff').multiplyScalar(0.55 + Math.sin(t * 1.7) * 0.05);
      } else R.glow.setScalar(0);
    });
  }

  function study(R) {
    pendant(R, '#b48a45', 2.0, 1.1);
    rugAt(R, rugs.persian, 2.7, 2.1, 2.5, 1.8);
    onWall(b, R, 'x0', 2.2, () => {
      b.footprint(0, 0.38, 1.6, 0.72, 0.75);
      b.box('darkOak', '#f0c79c', 0, 0.72, 0.38, 1.6, 0.04, 0.74, { r: 0.012 });
      for (const s of [-1, 1]) {
        b.box('darkOak', '#e2b88c', s * 0.58, 0.04, 0.38, 0.38, 0.68, 0.64);
        for (const y of [0.08, 0.3, 0.52]) {
          b.box('darkOak', '#f5cfa5', s * 0.58, y, 0.705, 0.34, 0.19, 0.016, { r: 0.004 });
          b.ball('metal', '#b59a5c', s * 0.58, y + 0.095, 0.725, 0.013, { seg: 10 });
        }
      }
      b.box('metal', '#9aa0a6', 0, 0.76, 0.42, 0.34, 0.014, 0.23, { r: 0.006 });
      b.box('metal', '#9aa0a6', 0, 0.77, 0.27, 0.34, 0.22, 0.01, { r: 0.005, rx: -0.25 });
      b.box('paint', '#20303c', 0, 0.78, 0.278, 0.315, 0.195, 0.006, { rx: -0.25 });
      b.box('paint', '#33383d', 0, 0.774, 0.385, 0.29, 0.003, 0.1);
      tableLamp(-0.62, 0.76, 0.3);
      b.cyl('gloss', '#c9574a', 0.42, 0.76, 0.35, 0.036, 0.034, 0.09);
      for (let i = 0; i < 4; i++) b.box('paint', BOOKS[i * 2], 0.62, 0.76 + i * 0.032, 0.35, 0.2, 0.03, 0.27, { ry: (i % 2) * 0.14 });
    });
    b.room = R;
    b.at(1.35, 0, 2.2, 3, () => {
      b.footprint(0, 0, 0.55, 0.55, 1);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        b.box('metal', '#2b2b2b', Math.sin(a) * 0.14, 0.06, Math.cos(a) * 0.14, 0.04, 0.03, 0.28, { ry: a, r: 0.01 });
        b.ball('gloss', '#1b1b1b', Math.sin(a) * 0.27, 0.032, Math.cos(a) * 0.27, 0.032, { seg: 10 });
      }
      b.cyl('metal', '#888', 0, 0.08, 0, 0.025, 0.025, 0.36, { seg: 10 });
      b.box('fabric', '#7a4a34', 0, 0.43, 0, 0.5, 0.09, 0.5, { r: 0.04 });
      b.box('fabric', '#7a4a34', 0, 0.55, -0.24, 0.46, 0.58, 0.08, { r: 0.04, rx: -0.12 });
    });
    for (const [x, seed] of [[0.95, 21], [2.15, 22], [3.35, 23]]) onWall(b, R, 'z1', x, () => bookcase(1.18, 2.35, 0.32, seed, '#7c5539'));
    onWall(b, R, 'z1', 4.55, () => {
      b.footprint(0, 0.3, 0.42, 0.42, 1);
      for (const a of [0, 2.1, 4.2]) b.cyl('darkOak', '#c99d74', Math.sin(a) * 0.13, 0, 0.3 + Math.cos(a) * 0.13, 0.014, 0.02, 0.64, { seg: 8 });
      b.cyl('darkOak', '#c99d74', 0, 0.62, 0.3, 0.23, 0.23, 0.03, { seg: 28 });
      b.ball('gloss', '#3d7ea6', 0, 0.86, 0.3, 0.19, { seg: 26 });
      const r = rng(8);
      for (let i = 0; i < 9; i++) {
        const [u, v] = [r() * 6.3, (r() - 0.5) * 2];
        b.ball('gloss', i % 3 ? '#7f9f52' : '#c9b06a', Math.cos(u) * Math.cos(v) * 0.125, 0.86 + Math.sin(v) * 0.125, 0.3 + Math.sin(u) * Math.cos(v) * 0.125, 0.075, { seg: 12 });
      }
    });
    onWall(b, R, 'z0', 0.75, () => painting(art.sea, 1.6, 0.8, 0.6));
    onWall(b, R, 'z0', 2.6, () => {
      drawers(1.5, 0.75, 0.42, 1, 3, '#8a5f40');
      b.lathe('gloss', '#d9d2c2', -0.5, 0.75, 0.22, [[0, 0], [0.06, 0], [0.09, 0.1], [0.045, 0.2], [0.055, 0.24]]);
      b.box('gloss', '#7a5230', 0.35, 0.75, 0.2, 0.3, 0.05, 0.16, { r: 0.01 });
      b.tube('metal', '#caa65a', [[0.35, 0.8, 0.2], [0.35, 0.95, 0.2], [0.35, 1.02, 0.24]], 0.01);
    });
    b.room = R;
    onWall(b, R, 'z0', 4.4, () => {
      clock(b, 1.75, 0.17);
    });
  }

  function hall(R) {
    pendant(R, '#e8e2d4', 2.05, 1.1);
    rugAt(R, rugs.runner, 7.05, 4.6, 0.95, 5.6);
    onWall(b, R, 'x1', 8.55, () => {
      b.footprint(0, 0.18, 0.95, 0.32, 0.8);
      b.box('oak', '#e3bf93', 0, 0.76, 0.18, 0.95, 0.035, 0.32, { r: 0.01 });
      b.box('oak', '#eccaa0', 0, 0.63, 0.18, 0.87, 0.13, 0.28);
      for (const x of [-0.42, 0.42]) for (const z of [0.06, 0.3]) b.box('oak', '#d9b487', x, 0, z, 0.04, 0.76, 0.04);
      b.ball('metal', '#b59a5c', 0, 0.695, 0.33, 0.014, { seg: 10 });
      tableLamp(-0.3, 0.795, 0.17);
      b.lathe('gloss', '#4b6f77', 0.28, 0.795, 0.17, [[0, 0.01], [0.04, 0], [0.1, 0.05], [0.095, 0.055], [0.03, 0.015], [0, 0.015]]);
      b.cyl('oak', '#e3bf93', 0, 1.215, 0.015, 0.34, 0.34, 0.03, { rx: Math.PI / 2, seg: 40, sx: 1 });
      b.cyl('gloss', '#b9c9cf', 0, 1.22, 0.022, 0.305, 0.305, 0.03, { rx: Math.PI / 2, seg: 40 });
    });
    onWall(b, R, 'x1', 4.2, () => {
      b.box('oak', '#e3bf93', 0, 1.62, 0.015, 1.3, 0.1, 0.03, { r: 0.008 });
      const coats = ['#41566b', '#b9693f', null, '#59664a', null];
      coats.forEach((c, i) => {
        const x = -0.52 + i * 0.26;
        b.cyl('metal', '#333', x, 1.63, 0.06, 0.012, 0.012, 0.07, { rx: Math.PI / 2, seg: 8 });
        if (c) {
          b.box('fabric', c, x, 0.8, 0.1, 0.3, 0.84, 0.12, { r: 0.055 });
          for (const s of [-1, 1]) b.box('fabric', c, x + s * 0.15, 0.92, 0.1, 0.09, 0.66, 0.1, { r: 0.04, rz: s * 0.09 });
        }
      });
      b.footprint(0, 0.17, 1.3, 0.3, 0.45);
      b.box('oak', '#e3bf93', 0, 0.4, 0.17, 1.3, 0.035, 0.32, { r: 0.01 });
      for (const x of [-0.62, 0, 0.62]) b.box('oak', '#d9b487', x, 0, 0.17, 0.03, 0.4, 0.3);
      for (const [x, c] of [[-0.42, '#2f3338'], [-0.2, '#a24d38'], [0.2, '#d8d2c4'], [0.43, '#4d6a4a']]) {
        for (const s of [-1, 1]) b.box('gloss', c, x + s * 0.05, 0.0, 0.18, 0.08, 0.085, 0.25, { r: 0.035 });
      }
    });
    onWall(b, R, 'z0', 5.75, () => { b.at(0, 0, 0.3, 0, () => plant(0, 0, 1.2, 9, '#52656b')); });
    onWall(b, R, 'x1', 2.7, () => painting(art.flowers, 1.55, 0.6, 0.6, '#e9e2d4'));
    onWall(b, R, 'x0', 2.7, () => clock(b, 1.8, 0.2));
  }

  function utility(R) {
    dome(R);
    onWall(b, R, 'z1', 10.7, () => {
      for (const [i, x] of [[0, 0.33], [1, -0.33]]) {
        b.footprint(x, 0.31, 0.62, 0.6, 0.88);
        b.box('gloss', '#f4f5f5', x, 0, 0.31, 0.6, 0.86, 0.6, { r: 0.02 });
        b.cyl('metal', '#c4c9cc', x, 0.24, 0.62, 0.2, 0.2, 0.03, { rx: Math.PI / 2, seg: 30 });
        b.cyl('gloss', i ? '#46525a' : '#5c7f95', x, 0.29, 0.633, 0.155, 0.155, 0.03, { rx: Math.PI / 2, seg: 30 });
        b.box('gloss', '#dfe3e5', x, 0.72, 0.612, 0.56, 0.11, 0.012, { r: 0.005 });
        b.cyl('metal', '#9aa0a4', x + 0.2, 0.75, 0.625, 0.028, 0.028, 0.03, { rx: Math.PI / 2 });
        b.box('gloss', '#1d2a30', x - 0.02, 0.745, 0.618, 0.14, 0.055, 0.01);
      }
      b.box('oak', '#e3bf93', 0, 0.87, 0.31, 1.32, 0.035, 0.64, { r: 0.008 });
      b.box('oak', '#e3bf93', 0, 1.5, 0.13, 1.32, 0.03, 0.26);
      const r = rng(31);
      for (let i = 0; i < 7; i++) {
        const c = ['#e5b13d', '#4f86a6', '#d8d4ca', '#7da35a', '#c55b45'][i % 5];
        b.cyl('gloss', c, -0.54 + i * 0.18, 1.53, 0.13, 0.03 + r() * 0.02, 0.05, 0.16 + r() * 0.1, { seg: 12 });
      }
      for (let i = 0; i < 4; i++) b.box('fabric', ['#e9e4d8', '#9db8c2', '#e2a98b', '#e9e4d8'][i], -0.35, 0.905 + i * 0.05, 0.32, 0.42, 0.05, 0.34, { r: 0.022 });
    });
    onWall(b, R, 'z1', 11.65, () => {
      b.footprint(0, 0.28, 0.5, 0.42, 0.55);
      b.lathe('fabric', '#c8a672', 0, 0, 0.28, [[0, 0], [0.19, 0], [0.24, 0.5], [0.22, 0.5], [0.18, 0.06]]);
      for (const [x, z, c] of [[-0.06, 0.24, '#7a94a6'], [0.08, 0.32, '#e6dccb'], [0.02, 0.2, '#b5533c']]) b.ball('fabric', c, x, 0.47, z, 0.12, { sy: 0.65 });
    });
    onWall(b, R, 'z0', 11.2, () => {
      const wood = '#d6b48c';
      b.footprint(0, 0.22, 2.4, 0.42, 1.9);
      for (const x of [-1.18, 0, 1.18]) for (const z of [0.04, 0.4]) b.box('wood', wood, x, 0, z, 0.04, 1.9, 0.04);
      const r = rng(33);
      [0.15, 0.7, 1.25, 1.8].forEach((y, row) => {
        b.box('wood', wood, 0, y, 0.22, 2.4, 0.03, 0.42);
        for (let i = 0; i < 5; i++) {
          const x = -0.95 + i * 0.475;
          const h = 0.2 + r() * 0.18;
          if (r() < 0.65) {
            const c = ['#b98d5c', '#5f7c80', '#c9c2b2', '#a9563f'][Math.floor(r() * 4)];
            b.box('paint', c, x, y + 0.03, 0.22, 0.36, h, 0.32, { r: 0.012 });
            b.box('paint', '#f4f0e6', x, y + 0.03 + h * 0.4, 0.383, 0.12, 0.06, 0.005);
          } else if (row < 3) {
            b.cyl('metal', '#c3c8ca', x, y + 0.03, 0.22, 0.1, 0.1, 0.19);
            b.cyl('paint', ['#d9a441', '#6b8f71', '#c9574a'][i % 3], x, y + 0.08, 0.22, 0.102, 0.102, 0.09);
          }
        }
      });
    });
    onWall(b, R, 'z0', 9.2, () => {
      b.footprint(0, 0.16, 0.6, 0.28, 1.3);
      b.cyl('wood', '#d8b27c', -0.12, 0.02, 0.12, 0.012, 0.012, 1.35, { rx: -0.05, seg: 8 });
      b.box('fabric', '#c55b45', -0.12, 0.0, 0.16, 0.3, 0.12, 0.06, { r: 0.02 });
      b.cyl('gloss', '#4f86a6', 0.2, 0, 0.17, 0.15, 0.11, 0.28);
    });
  }

  function kitchen(R) {
    const navy = '#35506a';
    const cabinet = (x, w, doors, y0 = 0.1, h = 0.77, d = 0.58) => {
      b.box('paint', navy, x, y0, d / 2, w, h, d);
      const dw = w / doors;
      for (let i = 0; i < doors; i++) {
        const cx = x - w / 2 + dw * (i + 0.5);
        b.box('gloss', navy, cx, y0 + 0.012, d + 0.008, dw - 0.012, h - 0.024, 0.018, { r: 0.004 });
        b.box('gloss', '#3d5b77', cx, y0 + 0.07, d + 0.018, dw - 0.12, h - 0.14, 0.006);
        const hy = y0 < 1 ? y0 + h - 0.17 : y0 + 0.06;
        b.box('metal', '#c8a55e', cx + (i % 2 ? -1 : 1) * (dw / 2 - 0.035), hy, d + 0.032, 0.012, 0.12, 0.012, { r: 0.005 });
      }
    };
    const top = (x, w) => {
      b.box('marble', '#fff', x, 0.87, 0.305, w, 0.04, 0.63, { r: 0.006 });
      b.box('paint', '#22303c', x, 0, 0.27, w, 0.1, 0.5);
    };
    // Sink run below the side window: local x = world z - 5.65.
    onWall(b, R, 'x1', 5.65, () => {
      b.footprint(0, 0.31, 4.7, 0.62, 0.91);
      cabinet(0, 4.7, 8);
      top(0, 4.7);
      b.rect('subway', '#fff', 'z', 0.004, 1, -2.35, 2.35, 0.91, 1.1);
      const sx = -0.25;
      b.box('metal', '#aeb6ba', sx, 0.905, 0.31, 0.72, 0.012, 0.44, { r: 0.005 });
      b.box('metal', '#5f676b', sx, 0.912, 0.31, 0.62, 0.007, 0.35, { r: 0.003 });
      b.tube('metal', '#d3d9dc', [[sx, 0.91, 0.07], [sx, 1.17, 0.07], [sx, 1.25, 0.14], [sx, 1.19, 0.24]], 0.014);
      const water = b.part(() => b.cyl('gloss', '#cfe8f2', sx, 0.915, 0.243, 0.007, 0.009, 0.27, { seg: 8 }));
      water.visible = false;
      b.use(sx, 0.9, 0.2, 0.5, 0.36, 0.34, () => (water.visible ? 'Turn off tap' : 'Turn on tap'), () => {
        water.visible = !water.visible;
        sound.water(water.visible, new THREE.Vector3(12.6, 1, 5.4));
      });
      // Things on the worktop.
      b.box('wood', '#c99a66', 1.25, 0.91, 0.18, 0.34, 0.24, 0.02, { r: 0.01, rx: -0.15 });
      b.lathe('gloss', '#e9e3d6', 0.95, 0.91, 0.22, [[0, 0], [0.07, 0], [0.075, 0.15], [0.065, 0.15], [0.06, 0.02]]);
      for (let i = 0; i < 5; i++) b.cyl('wood', '#c99a66', 0.95 + Math.sin(i * 1.3) * 0.03, 0.95, 0.22 + Math.cos(i * 1.3) * 0.03, 0.011, 0.007, 0.27, { seg: 6, rz: Math.sin(i * 1.3) * 0.18 });
      b.box('metal', '#c7ccce', 1.9, 0.91, 0.25, 0.3, 0.2, 0.18, { r: 0.05 });
      b.lathe('gloss', '#3f6b73', -1.2, 0.91, 0.25, [[0, 0], [0.06, 0], [0.085, 0.09], [0.055, 0.2], [0.03, 0.22], [0, 0.22]]);
      for (let i = 0; i < 9; i++) leaf(b, -1.75, 1.0, 0.25, i * 2.4, 0.5, 0.2, 0.03, '#69a04e');
      b.lathe('paint', '#d68a5c', -1.75, 0.91, 0.25, [[0, 0], [0.05, 0], [0.07, 0.11], [0.055, 0.11], [0, 0.09]]);
    });
    for (const [c, w] of [[3.95, 1.0], [7.25, 1.4]]) {
      onWall(b, R, 'x1', c, () => {
        cabinet(0, w, w > 1.2 ? 3 : 2, 1.5, 0.75, 0.34);
      });
    }
    // Cooker run on the back wall.
    onWall(b, R, 'z0', 11.05, () => {
      b.footprint(0, 0.31, 2.55, 0.62, 0.91);
      cabinet(-0.8, 0.95, 2);
      cabinet(0.85, 1.05, 2);
      top(-0.8, 0.95);
      top(0.85, 1.05);
      b.rect('subway', '#fff', 'z', 0.004, 1, -1.27, 1.7, 0.91, 1.5);
      b.box('metal', '#b4b9bc', 0, 0.02, 0.31, 0.64, 0.89, 0.61, { r: 0.008 });
      b.box('gloss', '#14171a', 0, 0.91, 0.31, 0.62, 0.012, 0.57, { r: 0.004 });
      b.box('gloss', '#1b2126', 0, 0.2, 0.618, 0.52, 0.4, 0.012, { r: 0.008 });
      b.box('metal', '#e2e6e8', 0, 0.65, 0.65, 0.5, 0.022, 0.022, { r: 0.01 });
      for (let i = 0; i < 5; i++) b.cyl('metal', '#2a2d30', -0.2 + i * 0.1, 0.76, 0.625, 0.02, 0.02, 0.03, { rx: Math.PI / 2, seg: 12 });
      for (const x of [-0.15, 0.15]) for (const z of [0.18, 0.43]) b.cyl('metal', '#3a3f43', x, 0.922, z, 0.085, 0.085, 0.004, { seg: 24 });
      b.cyl('gloss', '#c9574a', -0.15, 0.926, 0.43, 0.1, 0.095, 0.12, { seg: 24 });
      b.cyl('gloss', '#c9574a', -0.15, 1.046, 0.43, 0.02, 0.1, 0.025, { seg: 24 });
      b.ball('metal', '#d8c08a', -0.15, 1.085, 0.43, 0.017, { seg: 10 });
      b.box('metal', '#c3c8ca', 0, 1.62, 0.24, 0.62, 0.09, 0.48, { r: 0.006 });
      b.box('metal', '#c3c8ca', 0, 1.7, 0.16, 0.3, 1.0, 0.28);
      cabinet(-0.8, 0.95, 2, 1.5, 0.75, 0.34);
      cabinet(1.0, 1.35, 3, 1.5, 0.75, 0.34);
      b.lathe('gloss', '#efe9dc', 0.75, 0.91, 0.25, [[0, 0], [0.08, 0], [0.1, 0.09], [0.13, 0.14], [0.12, 0.14], [0, 0.03]]);
    });
    // Fridge with a door that opens.
    onWall(b, R, 'z0', 9.25, () => {
      const [w, h, d] = [0.72, 1.85, 0.62];
      b.footprint(0, d / 2, w, d, h);
      const c = '#e2e6e6';
      for (const s of [-1, 1]) b.box('gloss', c, s * (w / 2 - 0.02), 0.03, d / 2, 0.04, h - 0.03, d);
      b.box('gloss', c, 0, h - 0.04, d / 2, w, 0.04, d);
      b.box('gloss', c, 0, 0.03, d / 2, w, 0.05, d);
      b.box('paint', '#f7fafa', 0, 0.05, 0.03, w - 0.06, h - 0.06, 0.04);
      const r = rng(17);
      [0.08, 0.5, 0.88, 1.24, 1.55].forEach((y, i) => {
        b.box('gloss', '#dfeef2', 0, y, 0.3, w - 0.08, 0.015, 0.5);
        for (let k = 0; k < 4; k++) {
          const x = -0.24 + k * 0.155;
          const col = ['#d95d39', '#f0b23e', '#6fa35a', '#e8e3d4', '#8a4f7d', '#4f86a6'][Math.floor(r() * 6)];
          if ((i + k) % 3 === 0) b.box('gloss', col, x, y + 0.015, 0.32, 0.11, 0.1 + r() * 0.1, 0.16, { r: 0.01 });
          else if ((i + k) % 3 === 1) b.cyl('gloss', col, x, y + 0.015, 0.34, 0.032, 0.042, 0.2, { seg: 14 });
          else b.ball('gloss', col, x, y + 0.065, 0.36, 0.05);
        }
      });
      const door = [];
      b.at(-w / 2, 0, d + 0.005, 0, () => {
        door.push(b.part(() => {
          b.box('gloss', c, w / 2, 0.03, 0.03, w, h - 0.03, 0.055, { r: 0.012 });
          b.box('metal', '#aeb5b8', w - 0.07, 0.75, 0.08, 0.022, 0.55, 0.022, { r: 0.009 });
          b.box('paint', '#f2d15c', 0.25, 1.35, 0.06, 0.09, 0.09, 0.004, { rz: 0.1 });
          b.box('paint', '#e88f7a', 0.4, 1.28, 0.06, 0.12, 0.09, 0.004, { rz: -0.08 });
        }));
      });
      let open = false;
      let t = 0;
      b.use(0, 0.03, d / 2 + 0.1, w, h, d, () => (open ? 'Close fridge' : 'Open fridge'), () => {
        open = !open;
        sound.door(open);
      });
      b.updaters.push((_, dt) => {
        t = THREE.MathUtils.clamp(t + (open ? dt : -dt) * 2, 0, 1);
        door[0].rotation.y = -1.75 * t * t * (3 - 2 * t);
      });
    });
    // Island with stools.
    b.room = R;
    b.at(10.45, 0, 5.75, 1, () => {
      b.footprint(0, 0, 1.75, 0.85, 0.94);
      b.box('paint', '#f1efe9', 0, 0.08, 0.05, 1.6, 0.8, 0.6);
      b.box('paint', '#5b5750', 0, 0, 0.05, 1.5, 0.08, 0.5);
      for (let i = 0; i < 4; i++) {
        b.box('gloss', '#f7f5f0', -0.6 + i * 0.4, 0.1, 0.358, 0.385, 0.76, 0.018, { r: 0.004 });
        b.box('metal', '#c8a55e', -0.6 + i * 0.4 + (i % 2 ? -0.15 : 0.15), 0.62, 0.38, 0.012, 0.12, 0.012);
      }
      b.box('marble', '#fff', 0, 0.88, 0, 1.75, 0.045, 0.86, { r: 0.008 });
      b.lathe('wood', '#c99a66', 0.3, 0.925, 0, [[0, 0], [0.09, 0], [0.18, 0.09], [0.17, 0.095], [0.08, 0.02], [0, 0.02]]);
      [[0, 0.06, '#d98e2b'], [0.08, -0.02, '#d98e2b'], [-0.07, -0.03, '#c9422f'], [0.01, -0.07, '#8aa63c']].forEach(([x, z, c]) => b.ball('gloss', c, 0.3 + x, 1.0, z, 0.048, { seg: 14 }));
      b.box('wood', '#d8aa74', -0.4, 0.925, 0.05, 0.42, 0.022, 0.26, { r: 0.008, ry: 0.15 });
      b.ball('paint', '#cf9350', -0.42, 0.985, 0.05, 0.075, { sx: 1.8, sy: 0.75 });
      for (const x of [-0.5, 0.5]) {
        b.shadow(x, -0.62, 0.36, 0.36);
        b.solid(x, 0, -0.62, 0.32, 0.68, 0.32);
        b.cyl('wood', '#d8b27c', x, 0.64, -0.62, 0.17, 0.16, 0.04, { seg: 24 });
        for (let k = 0; k < 4; k++) {
          const a = (k + 0.5) * (Math.PI / 2);
          b.cyl('metal', '#2e3236', x + Math.sin(a) * 0.12, 0, -0.62 + Math.cos(a) * 0.12, 0.01, 0.01, 0.65, { seg: 6 });
        }
        b.cyl('metal', '#2e3236', x, 0.2, -0.62, 0.13, 0.13, 0.012, { seg: 24 });
      }
    });
    // Dining table by the front window.
    b.at(10.5, 0, 8.45, 0, () => {
      b.footprint(0, 0, 1.8, 0.9, 0.75);
      b.box('oak', '#ecca9f', 0, 0.71, 0, 1.8, 0.042, 0.92, { r: 0.016 });
      for (const x of [-0.8, 0.8]) for (const z of [-0.36, 0.36]) b.cyl('wood', '#d0a272', x, 0, z, 0.033, 0.022, 0.71, { seg: 12 });
      b.box('fabric', '#7f9a96', 0, 0.752, 0, 1.3, 0.004, 0.3);
      b.lathe('gloss', '#f0ece2', 0, 0.756, 0, [[0, 0], [0.05, 0], [0.07, 0.09], [0.035, 0.19], [0.045, 0.22]]);
      const r = rng(3);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4;
        const [x, y, z] = [Math.sin(a) * 0.1 * r(), 1.1 + r() * 0.13, Math.cos(a) * 0.1 * r()];
        b.tube('paint', '#5d8a4a', [[0, 0.93, 0], [x * 0.5, 1.03, z * 0.5], [x, y, z]], 0.004);
        b.ball('paint', ['#e8b04b', '#e07a5f', '#f4efe2'][i % 3], x, y, z, 0.033, { seg: 10, sy: 0.7 });
      }
      for (const x of [-0.45, 0.45]) for (const z of [-0.3, 0.3]) {
        b.lathe('gloss', '#f6f4ee', x, 0.755, z, [[0, 0.004], [0.08, 0], [0.12, 0.014], [0.118, 0.018], [0.08, 0.006], [0, 0.008]]);
        b.cyl('gloss', '#c4dbe2', x + 0.17, 0.755, z * 0.75, 0.032, 0.027, 0.11, { seg: 14 });
      }
    });
    for (const x of [-0.45, 0.45]) {
      chair(10.5 + x, 7.78, 0);
      chair(10.5 + x, 9.12, 2);
    }
    pendant(R, '#c8a55e', 1.72, 1.3);
    onWall(b, R, 'x0', 8.7, () => painting(art.flowers, 1.55, 0.95, 0.72));
    onWall(b, R, 'x0', 4.4, () => {
      drawers(1.3, 0.9, 0.42, 2, 2, '#d6b48c');
      for (let i = 0; i < 3; i++) b.lathe('gloss', ['#c9574a', '#efe9dc', '#4f86a6'][i], -0.4 + i * 0.17, 0.9, 0.22, [[0, 0], [0.05, 0], [0.055, 0.14 + i * 0.03], [0.02, 0.16 + i * 0.03], [0, 0.17 + i * 0.03]]);
      b.box('gloss', '#e9e4da', 0.35, 0.9, 0.22, 0.34, 0.2, 0.18, { r: 0.05 });
    });
    onWall(b, R, 'x0', 5.35, () => clock(b, 2.0, 0.16));
    b.room = R;
    b.at(12.55, 0, 9.5, 0, () => plant(0, 0, 1.3, 14, '#52656b'));
  }

  function bedroom(R) {
    pendant(R, '#e9dcc2', 2.0, 1.3);
    rugAt(R, rugs.nordic, 2.4, 6.7, 3.4, 2.4);
    onWall(b, R, 'z0', 2.4, () => {
      bed(1.8, 2.05, '#6d7f92', '#f1ede4', '#c9ab84', 2);
      for (const s of [-1, 1]) {
        b.at(s * 1.24, 0, 0, 0, () => {
          drawers(0.46, 0.5, 0.38, 2, 1, '#d6b48c');
          tableLamp(0, 0.5, 0.18);
        });
      }
      b.at(0, 0, 0, 0, () => painting(art.sea, 1.85, 1.1, 0.7, '#e9e2d4'));
    });
    onWall(b, R, 'x1', 6.0, () => {
      const [w, h, d] = [2.5, 2.3, 0.6];
      b.footprint(0, d / 2, w, d, h);
      b.box('paint', '#efeae0', 0, 0, d / 2, w, h, d);
      for (let i = 0; i < 4; i++) {
        const x = -w / 2 + (w / 4) * (i + 0.5);
        b.box('gloss', '#f7f3ea', x, 0.08, d + 0.01, w / 4 - 0.012, h - 0.12, 0.02, { r: 0.004 });
        b.box('gloss', '#efeae0', x, 0.2, d + 0.022, w / 4 - 0.16, h - 0.36, 0.006);
        b.box('metal', '#8f7a4e', x + (i % 2 ? -1 : 1) * (w / 8 - 0.05), 1.0, d + 0.035, 0.014, 0.2, 0.014, { r: 0.006 });
      }
    });
    onWall(b, R, 'x0', 6.9, () => {
      drawers(1.3, 0.82, 0.45, 3, 2, '#d6b48c');
      b.box('wood', '#d6b48c', 0, 0.86, 0.03, 0.86, 0.86, 0.03, { r: 0.01 });
      b.box('gloss', '#b9c9cf', 0, 0.9, 0.045, 0.78, 0.78, 0.008);
      b.lathe('gloss', '#c08457', 0.48, 0.82, 0.22, [[0, 0], [0.05, 0], [0.06, 0.12], [0.025, 0.15], [0.03, 0.18]]);
      b.box('gloss', '#efe3cb', -0.45, 0.82, 0.22, 0.22, 0.1, 0.15, { r: 0.012 });
    });
    b.room = R;
    onWall(b, R, 'z1', 2.6, () => {
      b.footprint(0, 0.3, 1.5, 0.45, 0.46);
      b.box('fabric', '#c98f63', 0, 0.32, 0.3, 1.5, 0.14, 0.45, { r: 0.05 });
      for (const x of [-0.65, 0.65]) for (const z of [0.14, 0.46]) b.cyl('wood', '#8a6240', x, 0, z, 0.022, 0.016, 0.34, { seg: 8 });
    });
    b.room = R;
    b.at(0.5, UP, 9.5, 0, () => plant(0, 0, 1.2, 15, '#e6dfd2'));
    onWall(b, R, 'z1', 4.55, () => painting(art.hills, 1.55, 0.7, 0.55));
  }

  function bed(w, l, blanket, linen, wood, pillows) {
    b.footprint(0, l / 2 + 0.06, w + 0.06, l, 0.6);
    b.box('wood', wood, 0, 0.1, 0.035, w + 0.1, 1.0, 0.06, { r: 0.02 });
    b.box('wood', wood, 0, 0.12, l / 2 + 0.05, w + 0.06, 0.2, l, { r: 0.015 });
    for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) for (const z of [0.15, l - 0.05]) b.box('wood', wood, x, 0, z, 0.07, 0.14, 0.07);
    b.box('fabric', linen, 0, 0.3, l / 2 + 0.06, w - 0.02, 0.22, l - 0.06, { r: 0.07 });
    b.box('fabric', blanket, 0, 0.27, l * 0.63 + 0.06, w + 0.07, 0.3, l * 0.7, { r: 0.07 });
    b.box('fabric', linen, 0, 0.5, l * 0.31 + 0.02, w + 0.06, 0.085, 0.24, { r: 0.04 });
    for (let i = 0; i < pillows; i++) {
      const x = pillows === 1 ? 0 : (i - 0.5) * (w * 0.48);
      b.box('fabric', '#fbf9f4', x, 0.5, 0.29, Math.min(0.72, w * 0.8), 0.17, 0.42, { r: 0.08, rx: 0.3 });
    }
  }

  function kids(R) {
    dome(R);
    b.room = R;
    // Round play mat.
    b.at(2.9, UP, 2.35, 0, () => {
      b.cyl('carpet', '#e8a94c', 0, 0.001, 0, 0.98, 0.98, 0.01, { seg: 48 });
      b.cyl('carpet', '#f4ecd9', 0, 0.002, 0, 0.8, 0.8, 0.012, { seg: 48 });
      b.cyl('carpet', '#5f9ea0', 0, 0.003, 0, 0.5, 0.5, 0.014, { seg: 48 });
      // Wooden train on a round track.
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        b.box('wood', '#d8b27c', Math.sin(a) * 0.62, 0.014, Math.cos(a) * 0.62, 0.15, 0.012, 0.035, { ry: a });
      }
      const cars = ['#c9422f', '#e8b04b', '#4f86a6'].map((c, i) => b.part(() => {
        b.box('gloss', c, 0, 0.045, 0, 0.12, 0.05, 0.06, { r: 0.008 });
        if (!i) {
          b.cyl('gloss', c, -0.01, 0.08, 0, 0.026, 0.026, 0.07, { rz: Math.PI / 2, seg: 14 });
          b.box('gloss', '#2f3338', 0.04, 0.09, 0, 0.045, 0.055, 0.055, { r: 0.006 });
          b.cyl('gloss', '#2f3338', -0.035, 0.135, 0, 0.012, 0.009, 0.035, { seg: 10 });
        }
        for (const x of [-0.035, 0.035]) for (const z of [-0.033, 0.033]) b.cyl('gloss', '#2b2b2b', x, 0.032, z, 0.02, 0.02, 0.01, { rx: Math.PI / 2, seg: 12 });
      }));
      const origin = new THREE.Vector3(2.9, UP, 2.35);
      let run = false;
      let a = 0.6;
      const place = () => cars.forEach((c, i) => {
        const q = a - i * 0.235;
        c.position.set(origin.x + Math.sin(q) * 0.62, origin.y, origin.z + Math.cos(q) * 0.62);
        c.rotation.y = q + Math.PI;
      });
      place();
      b.use(0, 0, 0, 1.4, 0.2, 1.4, () => (run ? 'Stop train' : 'Start train'), () => {
        run = !run;
        sound.whistle(run);
      });
      b.updaters.push((_, dt) => {
        if (!run) return;
        a += dt * 1.1;
        place();
      });
    });
    onWall(b, R, 'z1', 1.25, () => {
      b.at(0, 0, 0, 0, () => {
        // Single bed standing lengthways along the wall.
        b.at(1.06, 0, 0.55, 3, () => bed(0.95, 2.0, '#e07a5f', '#f6f1e4', '#f1ead9', 1));
      });
      // Teddy bear.
      const [x, y, z] = [-0.45, 0.62, 0.32];
      const fur = '#b98452';
      b.ball('fabric', fur, x, y, z, 0.12, { sy: 1.1 });
      b.ball('fabric', fur, x, y + 0.2, z, 0.095);
      b.ball('fabric', '#e6c79c', x, y + 0.18, z + 0.075, 0.045);
      b.ball('gloss', '#222', x, y + 0.195, z + 0.118, 0.014, { seg: 8 });
      for (const s of [-1, 1]) {
        b.ball('fabric', fur, x + s * 0.075, y + 0.28, z, 0.036, { seg: 10 });
        b.ball('gloss', '#222', x + s * 0.034, y + 0.225, z + 0.086, 0.011, { seg: 8 });
        b.ball('fabric', fur, x + s * 0.13, y + 0.04, z + 0.05, 0.045, { sy: 1.4 });
        b.ball('fabric', fur, x + s * 0.075, y - 0.08, z + 0.12, 0.052, { sz: 1.4 });
      }
    });
    onWall(b, R, 'z1', 3.75, () => {
      b.footprint(0, 0.17, 1.4, 0.34, 0.95);
      const r = rng(44);
      for (let row = 0; row < 2; row++) for (let i = 0; i < 4; i++) {
        const x = -0.52 + i * 0.35;
        const y = 0.02 + row * 0.44;
        b.box('wood', '#f1ead9', x, y, 0.012, 0.35, 0.42, 0.02);
        for (const s of [-1, 1]) b.box('wood', '#f1ead9', x + s * 0.17, y, 0.17, 0.018, 0.44, 0.34);
        b.box('wood', '#f1ead9', x, y, 0.17, 0.34, 0.018, 0.34);
        if ((i + row) % 2) b.box('fabric', ['#e07a5f', '#e8a94c', '#5f9ea0', '#81b29a'][i], x, y + 0.02, 0.18, 0.31, 0.3, 0.3, { r: 0.02 });
        else books(b, r, x - 0.15, y + 0.02, 0.17, 0.3, 0.28, 0.2);
      }
      b.box('wood', '#f1ead9', 0, 0.9, 0.17, 1.4, 0.022, 0.35);
      // Rocket.
      b.lathe('gloss', '#f4efe4', -0.4, 1.0, 0.18, [[0.05, 0], [0.075, 0.1], [0.07, 0.2], [0.04, 0.3], [0, 0.36]]);
      b.lathe('gloss', '#c9422f', -0.4, 1.0, 0.18, [[0.05, 0.27], [0.03, 0.33], [0, 0.375]]);
      for (let i = 0; i < 3; i++) b.box('gloss', '#c9422f', -0.4 + Math.sin(i * 2.1) * 0.075, 0.925, 0.18 + Math.cos(i * 2.1) * 0.075, 0.012, 0.15, 0.08, { ry: i * 2.1 });
      ['#e8b04b', '#5f9ea0', '#e07a5f', '#81b29a', '#e8b04b', '#c9422f'].forEach((c, i) => {
        const p = [[0.1, 0], [0.24, 0], [0.38, 0], [0.17, 1], [0.31, 1], [0.24, 2]][i];
        b.box('paint', c, p[0], 0.922 + p[1] * 0.11, 0.18, 0.108, 0.108, 0.108, { r: 0.01, ry: i * 0.12 });
      });
    });
    onWall(b, R, 'z0', 2.6, () => {
      b.footprint(0, 0.28, 1.2, 0.5, 0.6);
      b.box('wood', '#f1ead9', 0, 0.6, 0.28, 1.2, 0.03, 0.52, { r: 0.01 });
      for (const x of [-0.55, 0.55]) for (const z of [0.08, 0.48]) b.cyl('wood', '#e8a94c', x, 0, z, 0.022, 0.018, 0.6, { seg: 10 });
      b.box('paint', '#fff', 0.05, 0.63, 0.3, 0.3, 0.003, 0.21, { ry: 0.1 });
      ['#c9422f', '#4f86a6', '#81b29a', '#e8b04b'].forEach((c, i) => b.cyl('paint', c, 0.3 + i * 0.03, 0.56, 0.3, 0.006, 0.006, 0.15, { rz: Math.PI / 2, ry: i * 0.3, seg: 6 }));
      tableLamp(-0.42, 0.63, 0.2);
    });
    b.room = R;
    b.at(2.6, UP, 0.95, 2, () => {
      b.footprint(0, 0, 0.32, 0.32, 0.4);
      b.cyl('wood', '#5f9ea0', 0, 0.34, 0, 0.17, 0.17, 0.035, { seg: 24 });
      for (let k = 0; k < 4; k++) b.cyl('wood', '#f1ead9', Math.sin(k * 1.571 + 0.785) * 0.12, 0, Math.cos(k * 1.571 + 0.785) * 0.12, 0.014, 0.014, 0.34, { seg: 8 });
    });
    // Teepee in the corner.
    b.at(0.85, UP, 0.85, 0, () => {
      b.footprint(0, 0, 1.0, 1.0, 1.4);
      b.add('fabric', '#f0e2c4', new THREE.CylinderGeometry(0.05, 0.62, 1.5, 6, 1, true, 0.75 + Math.PI / 5, Math.PI * 2 - Math.PI / 2.5), new THREE.Matrix4().makeTranslation(0, 0.75, 0));
      for (let i = 0; i < 6; i++) {
        const a = 0.75 + Math.PI / 5 + (i / 5) * (Math.PI * 2 - Math.PI / 2.5);
        b.tube('wood', '#c99a66', [[Math.sin(a) * 0.63, 0, Math.cos(a) * 0.63], [Math.sin(a) * 0.3, 0.85, Math.cos(a) * 0.3], [-Math.sin(a) * 0.07, 1.75, -Math.cos(a) * 0.07]], 0.012);
      }
      b.box('fabric', '#e07a5f', 0.05, 0.02, 0.05, 0.55, 0.12, 0.55, { r: 0.055, ry: 0.7 });
    });
    onWall(b, R, 'x1', 3.4, () => painting(art.abstract, 1.45, 0.6, 0.6, '#e8a94c'));
  }

  function landing(R) {
    pendant(R, '#e8e2d4', 2.1, 1.1);
    rugAt(R, rugs.runner, 7.15, 4.6, 0.95, 5.4);
    onWall(b, R, 'x1', 3.95, () => {
      b.at(0, 0, 0, 0, () => bookcase(1.2, 1.0, 0.27, 51));
      b.lathe('gloss', '#5f7f84', -0.35, 1.0, 0.14, [[0, 0], [0.05, 0], [0.075, 0.09], [0.03, 0.2], [0.04, 0.23]]);
      b.box('gloss', '#3b2a1e', 0.3, 1.0, 0.12, 0.22, 0.17, 0.02, { rx: -0.15 });
      b.at(0.3, 1.09, 0.136, 0, () => b.add('paint', '#fff', new THREE.PlaneGeometry(0.19, 0.14), new THREE.Matrix4().makeRotationX(-0.15), art.sea));
    });
    onWall(b, R, 'x1', 8.3, () => painting(art.hills, 1.55, 1.1, 0.8, '#e9e2d4'));
    onWall(b, R, 'x0', 5.4, () => painting(art.abstract, 1.55, 1.2, 0.9, '#3b2a1e'));
    b.room = R;
    b.at(5.75, UP, 0.6, 0, () => plant(0, 0, 1.25, 19, '#c9754f'));
    onWall(b, R, 'z1', 6.6, () => {
      b.footprint(0, 0.26, 1.3, 0.42, 0.46);
      b.box('oak', '#e3bf93', 0, 0, 0.26, 1.3, 0.36, 0.42, { r: 0.01 });
      b.box('fabric', '#7f9a96', 0, 0.36, 0.26, 1.28, 0.09, 0.42, { r: 0.035 });
      b.box('fabric', '#d9a441', 0.45, 0.45, 0.2, 0.36, 0.34, 0.13, { r: 0.06, rx: -0.25 });
    });
  }

  function bath(R) {
    dome(R);
    // Bath under the window.
    onWall(b, R, 'x1', 1.8, () => {
      b.footprint(0, 0.42, 1.75, 0.8, 0.6);
      const [w, d] = [1.72, 0.78];
      b.box('gloss', '#f8f9f8', 0, 0.0, 0.42, w, 0.24, d, { r: 0.03 });
      for (const s of [-1, 1]) {
        b.box('gloss', '#f8f9f8', s * (w / 2 - 0.05), 0.1, 0.42, 0.1, 0.48, d, { r: 0.04 });
        b.box('gloss', '#f8f9f8', 0, 0.1, 0.42 + s * (d / 2 - 0.05), w, 0.48, 0.1, { r: 0.04 });
      }
      b.box('gloss', '#a9d6de', 0, 0.42, 0.42, w - 0.17, 0.012, d - 0.17);
      b.tube('metal', '#d3d9dc', [[-0.72, 0.56, 0.42], [-0.72, 0.74, 0.42], [-0.66, 0.79, 0.42], [-0.57, 0.74, 0.42]], 0.016);
      b.box('wood', '#c99a66', 0.3, 0.585, 0.42, 0.2, 0.022, 0.86, { r: 0.008 });
      b.cyl('paint', '#f4eedf', 0.3, 0.607, 0.3, 0.03, 0.03, 0.09, { seg: 14 });
      // Rubber duck.
      b.ball('gloss', '#f6c931', -0.2, 0.46, 0.4, 0.05, { sx: 1.25, sy: 0.85 });
      b.ball('gloss', '#f6c931', -0.24, 0.515, 0.4, 0.032);
      b.ball('gloss', '#e8792b', -0.276, 0.51, 0.4, 0.012, { sx: 1.5, seg: 8 });
      b.use(-0.2, 0.42, 0.4, 0.3, 0.2, 0.3, () => 'Squeeze duck', () => sound.quack());
    });
    onWall(b, R, 'z0', 9.6, () => {
      b.footprint(0, 0.34, 0.4, 0.66, 0.8);
      b.box('gloss', '#f8f9f8', 0, 0.38, 0.1, 0.4, 0.4, 0.18, { r: 0.035 });
      b.box('gloss', '#fdfdfc', 0, 0.77, 0.1, 0.42, 0.035, 0.2, { r: 0.012 });
      b.cyl('metal', '#c3c8ca', 0, 0.8, 0.1, 0.025, 0.025, 0.01);
      b.lathe('gloss', '#f8f9f8', 0, 0, 0.42, [[0, 0], [0.12, 0], [0.11, 0.12], [0.17, 0.32], [0.185, 0.39], [0, 0.39]], { sz: 1.25 });
      b.cyl('gloss', '#ffffff', 0, 0.39, 0.42, 0.19, 0.19, 0.03, { sz: 1.25, seg: 30 });
      b.use(0, 0.3, 0.2, 0.45, 0.6, 0.5, () => 'Flush', () => sound.flush());
    });
    onWall(b, R, 'z0', 10.35, () => {
      b.cyl('metal', '#c3c8ca', 0, 0.62, 0.07, 0.008, 0.008, 0.16, { rz: Math.PI / 2, seg: 8 });
      b.cyl('paint', '#fbfaf6', 0, 0.635, 0.07, 0.05, 0.05, 0.11, { rz: Math.PI / 2, seg: 18 });
    });
    b.room = R;
    b.at(10.6, UP, 1.7, 0, () => b.box('carpet', '#7fb0ad', 0, 0.001, 0, 1.0, 0.02, 0.65, { r: 0.009 }));
    // Vanity and a working mirror.
    let mirror;
    onWall(b, R, 'z1', 10.9, () => {
      b.at(0, 0, 0, 0, () => drawers(1.4, 0.8, 0.48, 2, 2, '#d6b48c', '#3a3a3a'));
      b.box('marble', '#fff', 0, 0.8, 0.25, 1.44, 0.035, 0.52, { r: 0.006 });
      b.lathe('gloss', '#fbfcfb', 0, 0.835, 0.27, [[0, 0.02], [0.12, 0], [0.21, 0.11], [0.2, 0.115], [0.11, 0.025], [0, 0.03]]);
      b.tube('metal', '#d3d9dc', [[0, 0.83, 0.05], [0, 1.05, 0.05], [0, 1.09, 0.1], [0, 1.04, 0.18]], 0.013);
      b.cyl('gloss', '#81b29a', 0.45, 0.835, 0.2, 0.035, 0.035, 0.12);
      b.cyl('gloss', '#e9e3d6', -0.45, 0.835, 0.2, 0.035, 0.03, 0.1);
      for (const [dx, c] of [[-0.012, '#4f86a6'], [0.014, '#e07a5f']]) b.cyl('gloss', c, -0.45 + dx, 0.86, 0.2, 0.004, 0.004, 0.17, { rz: -dx * 14, seg: 6 });
      b.box('metal', '#d9d5cc', 0, 1.12, 0.012, 1.24, 0.94, 0.024, { r: 0.006 });
      mirror = { matrix: b.m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 1.59, 0.026)), w: 1.16, h: 0.86, room: R };
      b.cyl('bulb', '#fff', 0, 1.64, 0.1, 0.03, 0.03, 0.9, { rz: Math.PI / 2, seg: 14 });
    });
    // Glass shower in the corner.
    b.room = R;
    b.at(8.62, UP, 3.0, 0, () => {
      b.box('gloss', '#f8f9f8', 0, 0, 0, 1.0, 0.07, 0.98, { r: 0.02 });
      b.solid(0, 0, 0, 1.0, 2.0, 0.98);
      b.cyl('metal', '#c3c8ca', 0, 2.1, 0.36, 0.11, 0.11, 0.02, { seg: 24 });
      b.tube('metal', '#c3c8ca', [[-0.0, 1.0, 0.47], [0, 2.0, 0.47], [0, 2.18, 0.43], [0, 2.13, 0.36]], 0.012);
      for (const [x, z, w, d] of [[0.49, 0, 0.012, 0.98], [0, -0.48, 1.0, 0.012]]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.95, d), new THREE.MeshBasicMaterial({ color: '#bfe0e4', transparent: true, opacity: 0.16, depthWrite: false }));
        m.applyMatrix4(b.m.clone().multiply(new THREE.Matrix4().makeTranslation(x, 1.04, z)));
        m.renderOrder = 2;
        b.scene.add(m);
        b.box('metal', '#c3c8ca', x, 2.0, z, Math.max(w, 0.025), 0.03, Math.max(d, 0.025));
      }
      b.cyl('metal', '#c3c8ca', 0.49, 0.05, -0.48, 0.013, 0.013, 1.97, { seg: 8 });
    });
    onWall(b, R, 'x0', 0.55, () => {
      for (const y of [0.9, 1.15, 1.4]) b.cyl('metal', '#d3d9dc', 0, y - 0.3, 0.08, 0.012, 0.012, 0.6, { rz: Math.PI / 2, seg: 8 });
      b.box('fabric', '#e2a98b', 0.02, 0.78, 0.09, 0.42, 0.64, 0.045, { r: 0.018 });
    });
    return mirror;
  }

  function music(R) {
    pendant(R, '#2f4450', 2.0, 1.25);
    rugAt(R, rugs.music, 10.5, 6.6, 3.0, 2.2);
    // Upright piano: every key plays its own note.
    onWall(b, R, 'z0', 10.4, () => {
      b.footprint(0, 0.33, 1.5, 0.62, 1.2);
      const c = '#23201f';
      b.box('gloss', c, 0, 0, 0.19, 1.5, 1.2, 0.34, { r: 0.008 });
      b.box('gloss', c, 0, 1.2, 0.2, 1.54, 0.03, 0.4, { r: 0.01 });
      b.box('gloss', c, 0, 0.6, 0.48, 1.5, 0.09, 0.32, { r: 0.008 });
      for (const s of [-1, 1]) {
        b.box('gloss', c, s * 0.725, 0.6, 0.48, 0.05, 0.2, 0.32, { r: 0.01 });
        b.box('gloss', c, s * 0.7, 0, 0.58, 0.07, 0.6, 0.07, { r: 0.01 });
      }
      b.box('gloss', '#2d2928', 0, 0.86, 0.372, 1.36, 0.26, 0.014, { rx: -0.08 });
      b.box('paint', '#f7f1e2', 0.0, 0.88, 0.395, 0.42, 0.26, 0.006, { rx: -0.12 });
      const n = 28;
      const kw = 1.38 / n;
      const scale = [0, 2, 4, 5, 7, 9, 11];
      for (let i = 0; i < n; i++) {
        const x = -0.69 + kw * (i + 0.5);
        b.box('gloss', '#fbf9f2', x, 0.69, 0.52, kw - 0.003, 0.02, 0.17, { r: 0.003 });
        if (![2, 6].includes(i % 7) && i < n - 1) b.box('gloss', '#171717', x + kw / 2, 0.71, 0.482, kw * 0.5, 0.014, 0.1, { r: 0.003 });
        b.use(x, 0.68, 0.51, kw, 0.06, 0.2, () => 'Play piano', () => sound.piano(48 + 12 * Math.floor(i / 7) + scale[i % 7]));
      }
      // A short tune when the piano itself is used.
      b.use(0, 0.8, 0.25, 1.4, 0.4, 0.3, () => 'Play a tune', () => sound.tune());
      for (const x of [-0.05, 0.05]) b.box('metal', '#c8a55e', x, 0.05, 0.42, 0.03, 0.012, 0.13, { r: 0.005 });
      b.lathe('gloss', '#d8a657', 0.55, 1.23, 0.18, [[0, 0], [0.045, 0], [0.07, 0.09], [0.03, 0.17], [0.036, 0.2]]);
      b.box('gloss', '#7a5230', -0.55, 1.23, 0.18, 0.11, 0.2, 0.09, { r: 0.012 });
      b.at(0, 0, 0.85, 0, () => {
        b.footprint(0, 0.08, 0.7, 0.3, 0.5);
        b.box('fabric', '#5b2f2a', 0, 0.44, 0.08, 0.72, 0.07, 0.32, { r: 0.03 });
        b.box('gloss', c, 0, 0.39, 0.08, 0.7, 0.05, 0.3);
        for (const x of [-0.31, 0.31]) for (const z of [-0.03, 0.19]) b.box('gloss', c, x, 0, z, 0.045, 0.4, 0.045);
      });
    });
    // Record player.
    onWall(b, R, 'x1', 4.55, () => {
      b.at(0, 0, 0, 0, () => drawers(1.2, 0.72, 0.44, 1, 2, '#d6b48c'));
      b.box('wood', '#8a5f40', 0.1, 0.72, 0.23, 0.46, 0.09, 0.36, { r: 0.01 });
      b.cyl('metal', '#c3c8ca', 0.05, 0.81, 0.23, 0.155, 0.155, 0.01, { seg: 32 });
      const disc = [];
      b.at(0.05, 0.82, 0.23, 0, () => disc.push(b.part(() => {
        b.cyl('gloss', '#151515', 0, 0, 0, 0.15, 0.15, 0.006, { seg: 40 });
        b.cyl('paint', '#d95d39', 0, 0.004, 0, 0.05, 0.05, 0.004, { seg: 24 });
        b.box('paint', '#f4e8cf', 0.025, 0.0085, 0, 0.03, 0.001, 0.012);
      })));
      b.tube('metal', '#d3d9dc', [[0.27, 0.83, 0.1], [0.27, 0.86, 0.12], [0.24, 0.85, 0.26], [0.15, 0.835, 0.31]], 0.006);
      let playing = false;
      b.use(0.1, 0.7, 0.23, 0.5, 0.25, 0.4, () => (playing ? 'Stop record' : 'Play record'), () => {
        playing = !playing;
        sound.record(playing, new THREE.Vector3(12.6, UP + 1, 4.55));
      });
      b.updaters.push((_, dt) => { if (playing) disc[0].rotation.y -= dt * 3.5; });
      for (let i = 0; i < 9; i++) b.box('paint', BOOKS[i], -0.5 + i * 0.022, 0.72, 0.2, 0.014, 0.3, 0.3, { rz: 0.04 });
    });
    onWall(b, R, 'x1', 6.8, () => b.at(0, 0, 0.5, 0, () => sofa(1.9, '#40606b', [[-0.55, '#d8a657', 0.1], [0.55, '#c96f4a', -0.12]])));
    // Guitar on a stand.
    onWall(b, R, 'z0', 8.95, () => {
      b.footprint(0, 0.22, 0.42, 0.34, 1);
      b.at(0, 0.12, 0.2, 0, () => {
        const tilt = { rx: Math.PI / 2 - 0.16 };
        b.cyl('gloss', '#c98540', 0, 0.12, 0.02, 0.2, 0.2, 0.09, { ...tilt, seg: 32 });
        b.cyl('gloss', '#c98540', 0, 0.38, -0.025, 0.15, 0.15, 0.09, { ...tilt, seg: 32 });
        b.cyl('paint', '#24170f', 0, 0.306, 0.026, 0.05, 0.05, 0.012, { ...tilt, seg: 24 });
        b.box('wood', '#5a3622', 0, 0.38, -0.034, 0.05, 0.62, 0.022, { rx: -0.16 });
        b.box('wood', '#5a3622', 0, 0.98, -0.092, 0.075, 0.13, 0.018, { rx: -0.22, r: 0.006 });
        b.box('wood', '#5a3622', 0, 0.09, 0.077, 0.12, 0.018, 0.012);
        for (const s of [-1, 1]) b.tube('metal', '#2e2e2e', [[s * 0.18, -0.12, 0.12], [s * 0.1, 0.0, 0.1], [0, 0.3, -0.09], [0, -0.12, -0.12]], 0.009);
      });
      b.use(0, 0.1, 0.2, 0.45, 1.1, 0.3, () => 'Strum guitar', () => sound.guitar());
    });
    // Drum kit.
    b.room = R;
    b.at(9.15, UP, 8.85, 0, () => {
      b.footprint(0, 0, 1.2, 1.1, 0.9);
      const red = '#a23b2e';
      const drum = (x, y, z, r, h, o = {}) => {
        b.cyl('gloss', red, x, y, z, r, r, h, { seg: 28, ...o });
        b.cyl('metal', '#d3d9dc', x, y - 0.004, z, r + 0.007, r + 0.007, 0.018, { seg: 28 });
        b.cyl('metal', '#d3d9dc', x, y + h - 0.014, z, r + 0.007, r + 0.007, 0.018, { seg: 28 });
        b.cyl('paint', '#f4f0e6', x, y + h - 0.004, z, r - 0.004, r - 0.004, 0.01, { seg: 28 });
      };
      b.cyl('gloss', red, 0, 0.09, -0.1, 0.28, 0.28, 0.38, { rx: Math.PI / 2, seg: 32 });
      for (const z of [-0.3, 0.1]) b.cyl('metal', '#d3d9dc', 0, 0.265, z, 0.29, 0.29, 0.03, { rx: Math.PI / 2, seg: 32 });
      b.cyl('paint', '#f4f0e6', 0, 0.27, -0.31, 0.27, 0.27, 0.02, { rx: Math.PI / 2, seg: 32 });
      drum(-0.16, 0.6, -0.05, 0.13, 0.17);
      drum(0.17, 0.6, -0.05, 0.15, 0.19);
      drum(0.46, 0.2, 0.25, 0.19, 0.34);
      drum(-0.42, 0.45, 0.28, 0.17, 0.13);
      for (const [x, z] of [[-0.42, 0.28]]) b.cyl('metal', '#9aa0a4', x, 0, z, 0.012, 0.012, 0.45, { seg: 8 });
      for (const [x, y, z, r] of [[-0.48, 1.0, -0.2, 0.21], [0.5, 1.05, -0.2, 0.24]]) {
        b.cyl('metal', '#9aa0a4', x, 0, z, 0.01, 0.01, y, { seg: 8 });
        b.lathe('metal', '#d6b04e', x, y, z, [[r, 0], [0.05, 0.016], [0.03, 0.035], [0, 0.04]], { rx: 0.18, seg: 32 });
      }
      b.use(0, 0, 0, 1.3, 1.2, 1.1, () => 'Play drums', () => sound.drums());
    });
    onWall(b, R, 'x0', 7.7, () => painting(art.abstract, 1.55, 0.9, 0.7));
    b.room = R;
    b.at(12.5, UP, 9.5, 0, () => plant(0, 0, 1.2, 23, '#d8a657'));
  }

  function rugAt(R, map, x, z, w, d) {
    b.room = R;
    const long = d > w;
    b.at(x, R.y, z, long ? 1 : 0, () => rug(map, 0, 0, long ? d : w, long ? w : d));
  }
}

function books(b, r, x0, y, z, w, h, d) {
  let x = x0;
  while (x < x0 + w - 0.03) {
    const bw = 0.018 + r() * 0.03;
    if (r() < 0.07) {
      x += 0.07 + r() * 0.09;
      continue;
    }
    const bh = h * (0.68 + r() * 0.3);
    b.box('paint', BOOKS[Math.floor(r() * BOOKS.length)], x + bw / 2, y, z, bw - 0.002, bh, d * (0.85 + r() * 0.15));
    x += bw;
  }
}

// A curved leaf growing from (x, y, z) in direction `a`.
export function leaf(b, x, y, z, a, lean, len, width, color) {
  const seg = 6;
  const g = new THREE.PlaneGeometry(1, 1, 2, seg);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5;
    const side = p.getX(i) * 2;
    const out = len * lean * t ** 1.5;
    const up = len * (t - 0.42 * lean * t * t);
    const half = width * Math.sin(Math.PI * Math.min(0.97, t * 0.9 + 0.1)) ** 0.8;
    p.setXYZ(i, side * half, up + Math.abs(side) * half * 0.35, out);
  }
  const place = new THREE.Matrix4().makeRotationY(a).setPosition(x, y, z);
  if (!b.room.outdoor) {
    // Bend leaves back inside when they would poke through a wall.
    const world = b.m.clone().multiply(place);
    const back = world.clone().invert();
    const { uMin, uMax } = b.room.uniforms;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(world);
      v.x = THREE.MathUtils.clamp(v.x, uMin.value.x + 0.03, uMax.value.x - 0.03);
      v.z = THREE.MathUtils.clamp(v.z, uMin.value.z + 0.03, uMax.value.z - 0.03);
      v.applyMatrix4(back);
      p.setXYZ(i, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  b.add('foliage', color, g, place);
}

function clock(b, y, r) {
  b.cyl('gloss', '#2e2a27', 0, y - 0.015, 0.018, r + 0.02, r + 0.02, 0.03, { rx: Math.PI / 2, seg: 36 });
  b.cyl('paint', '#fbf8f0', 0, y - 0.015, 0.024, r, r, 0.03, { rx: Math.PI / 2, seg: 36 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b.box('paint', '#333', Math.sin(a) * r * 0.86, y + Math.cos(a) * r * 0.86 - r * 0.05, 0.041, r * 0.035, r * 0.1, 0.003, { rz: -a });
  }
  const hands = [[0.5, 0.05], [0.76, 0.035]].map(([len, w], i) => {
    let g;
    b.at(0, y, 0.044 + i * 0.004, 0, () => {
      g = new THREE.Group();
      const inner = b.part(() => b.box('paint', '#222', 0, -0.02, 0, r * w, r * len + 0.02, 0.003));
      g.applyMatrix4(b.m);
      inner.position.set(0, 0, 0);
      inner.quaternion.identity();
      g.add(inner);
      b.scene.add(g);
    });
    return g.children[0];
  });
  b.updaters.push(() => {
    const d = new Date();
    const m = d.getMinutes() + d.getSeconds() / 60;
    hands[0].rotation.z = -((d.getHours() % 12) + m / 60) * (Math.PI / 6);
    hands[1].rotation.z = -m * (Math.PI / 30);
  });
}
