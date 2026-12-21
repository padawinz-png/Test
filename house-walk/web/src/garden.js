// Garden, sky and the wider landscape.
import * as THREE from 'three';
import { GROUND } from './house.js';
import { rng } from './textures.js';

export const YARD = { x0: -9, x1: 22, z0: -13, z1: 20 };

export function buildGarden(b, rooms, sound) {
  const out = rooms.outside;
  b.room = out;
  const r = rng(77);

  const lawn = new THREE.PlaneGeometry(320, 320);
  b.add('grass', '#fff', lawn, new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(6, GROUND, 4));

  b.at(0, GROUND, 0, 0, () => {
    // Garden path from the gate to the porch.
    for (let i = 0; i < 11; i++) {
      b.box('stone', '#e4dfd6', 7.1 + (r() - 0.5) * 0.12, 0, 12.75 + i * 0.68, 1.15 + r() * 0.15, 0.025, 0.58, { ry: (r() - 0.5) * 0.07, r: 0.012 });
    }
    fence();
    beds();
    patio();
    bench(1.8, 13.2, 2);
    pond(17.6, 13.2);
    shed(18.4, -8.6);
    mailbox();
    for (const [x, z, s, seed, c] of [[-5.2, 14.6, 1.15, 1, '#7ba552'], [-5.6, 1.5, 0.95, 2, '#8fb45c'], [18.6, 6, 1.1, 3, '#7ba552'], [-4.6, -8.8, 1.2, 4, '#6f9a50'], [12.6, 16.6, 0.85, 5, '#e3a0ad'], [2.4, 17.2, 0.8, 6, '#a9bf5e']]) tree(x, z, s, seed, c, true);
    // Woods beyond the fence.
    for (let i = 0; i < 46; i++) {
      const a = r() * Math.PI * 2;
      const d = 27 + r() * 38;
      const [x, z] = [6 + Math.cos(a) * d, 4 + Math.sin(a) * d];
      if (r() < 0.5) tree(x, z, 1.1 + r() * 0.9, 100 + i, ['#7ba552', '#6f9a50', '#8fb45c'][i % 3], false);
      else fir(x, z, 1 + r() * 1.1, ['#4d7a55', '#5a8560'][i % 2]);
    }
  });

  // Hills on the horizon.
  for (const [rad, h, c, k] of [[120, 13, '#7f9f78', 3], [145, 22, '#8fa9a4', 5]]) {
    const g = new THREE.CylinderGeometry(rad, rad, 1, 120, 1, true);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      p.setY(i, p.getY(i) > 0 ? h * (0.55 + 0.25 * Math.sin(a * k + 1) + 0.2 * Math.sin(a * k * 2 + 4)) : -2);
    }
    const n = g.attributes.normal;
    for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
    b.add('foliage', c, g, new THREE.Matrix4().makeTranslation(6, 0, 4));
  }

  tufts(b, out);

  function tree(x, z, s, seed, color, near) {
    const q = rng(seed);
    const h = 2.1 * s;
    b.cyl('wood', '#7a5c44', x, 0, z, 0.11 * s, 0.19 * s, h, { seg: 9 });
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + seed;
      b.tube('wood', '#7a5c44', [[x, h * 0.7, z], [x + Math.sin(a) * 0.4 * s, h * 1.05, z + Math.cos(a) * 0.4 * s], [x + Math.sin(a) * 0.8 * s, h * 1.35, z + Math.cos(a) * 0.8 * s]], 0.05 * s);
    }
    const n = near ? 11 : 5;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4;
      const d = i ? (0.45 + q() * 0.6) * s : 0;
      const rad = (near ? 0.72 : 1.0) * s * (0.8 + q() * 0.4);
      crown(x + Math.sin(a) * d, h + (0.75 + q() * 1.15) * s, z + Math.cos(a) * d, rad, near ? 3 : 1, color, q);
    }
    if (near) {
      b.solid(x, 0, z, 0.36 * s, 3, 0.36 * s);
      b.shadow(x, z, 1.1 * s, 1.1 * s, 0.02);
    }
  }

  function crown(x, y, z, rad, detail, color, q) {
    const g = new THREE.IcosahedronGeometry(rad, detail);
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    const [o1, o2] = [q() * 9, q() * 9];
    const normal = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const u = v.clone().normalize();
      const k = 1 + 0.13 * Math.sin(u.x * 6 + o1) * Math.cos(u.y * 5 + o2) + 0.09 * Math.sin(u.z * 11 + o2 + u.x * 7);
      p.setXYZ(i, v.x * k, v.y * k * 0.86, v.z * k);
      // Soften the shading, and bend it by the bumps.
      u.x += 0.35 * Math.cos(u.x * 11 + o1);
      u.z += 0.35 * Math.sin(u.z * 12 + o2);
      u.normalize();
      normal.setXYZ(i, u.x, u.y, u.z);
    }
    const c = new THREE.Color(color).multiplyScalar(0.85 + q() * 0.3);
    const { uv } = g.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 7 * rad, uv.getY(i) * 3.5 * rad);
    b.add('foliage', c, g, new THREE.Matrix4().makeTranslation(x, y, z), null, true);
  }

  function fir(x, z, s, color) {
    b.cyl('wood', '#6b4f3a', x, 0, z, 0.1 * s, 0.16 * s, 0.9 * s, { seg: 7 });
    for (let i = 0; i < 4; i++) b.cyl('foliage', color, x, (0.6 + i * 0.95) * s, z, 0.04, (1.35 - i * 0.28) * s, 1.6 * s, { seg: 11, ry: i });
  }

  function bush(x, z, rad, color, seed) {
    const q = rng(seed);
    b.shadow(x, z, rad * 2, rad * 2, 0.02);
    for (let i = 0; i < 4; i++) crown(x + (q() - 0.5) * rad, rad * 0.55 + q() * rad * 0.25, z + (q() - 0.5) * rad, rad * 0.75, 2, color, q);
    b.solid(x, 0, z, rad * 1.5, 1, rad * 1.5);
  }

  function fence() {
    const { x0, x1, z0, z1 } = YARD;
    const gate = 0.8;
    const run = (ax, az, bx, bz) => {
      const len = Math.hypot(bx - ax, bz - az);
      const alongX = az === bz;
      const n = Math.round(len / 0.2);
      for (let i = 0; i <= n; i++) {
        const [x, z] = [ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n];
        const post = i % 10 === 0;
        const [w, h] = post ? [0.1, 1.15] : [0.085, 0.92];
        b.box('paint', '#f7f5ef', x, 0.03, z, alongX || post ? w : 0.02, h, alongX && !post ? 0.02 : w);
      }
      for (const y of [0.25, 0.7]) b.box('paint', '#efece4', (ax + bx) / 2, y, (az + bz) / 2, alongX ? len : 0.035, 0.07, alongX ? 0.035 : len);
      b.solid((ax + bx) / 2, 0, (az + bz) / 2, alongX ? len : 0.12, 3, alongX ? 0.12 : len);
    };
    run(x0, z0, x1, z0);
    run(x0, z0, x0, z1);
    run(x1, z0, x1, z1);
    run(x0, z1, 7.1 - gate, z1);
    run(7.1 + gate, z1, x1, z1);
    // Garden gate, kept shut: it marks the edge of the world.
    for (let i = 0; i < 8; i++) b.box('paint', '#5f8287', 7.1 - 0.68 + i * 0.194, 0.08, z1, 0.09, 0.86 + Math.sin((i / 7) * Math.PI) * 0.16, 0.022);
    for (const y of [0.25, 0.7]) b.box('paint', '#5f8287', 7.1, y, z1 + 0.02, 1.5, 0.08, 0.03);
    b.solid(7.1, 0, z1, 1.7, 3, 0.12);
    for (const s of [-1, 1]) {
      b.box('paint', '#f7f5ef', 7.1 + s * gate, 0, z1, 0.15, 1.35, 0.15);
      b.lathe('bulb', '#fff', 7.1 + s * gate, 1.35, z1, [[0.05, 0], [0.09, 0.05], [0.09, 0.14], [0, 0.19]]);
    }
  }

  function beds() {
    const flowers = ['#e8b04b', '#d9577a', '#f4efe4', '#8d6cc4', '#e8703f'];
    const bed = (x, z, w, d, seed) => {
      const q = rng(seed);
      b.box('carpet', '#5b4332', x, 0, z, w, 0.07, d, { r: 0.03 });
      const n = Math.round(w * d * 15);
      for (let i = 0; i < n; i++) {
        const [px, pz] = [x + (q() - 0.5) * (w - 0.2), z + (q() - 0.5) * (d - 0.15)];
        const h = 0.2 + q() * 0.24;
        for (let k = 0; k < 2; k++) leafy(px, pz, q() * 6, h * 0.8);
        b.cyl('paint', '#5d8a4a', px, 0.05, pz, 0.006, 0.006, h, { seg: 5 });
        b.ball('paint', flowers[Math.floor(q() * 5)], px, 0.06 + h, pz, 0.045, { seg: 8, sy: 0.6 });
        b.ball('paint', '#7a5a20', px, 0.082 + h, pz, 0.017, { seg: 6 });
      }
    };
    const leafy = (x, z, a, h) => {
      const g = new THREE.PlaneGeometry(0.05, h);
      g.translate(0, h / 2, 0);
      b.add('foliage', '#6fa04f', g, new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeRotationX(0.45)).setPosition(x, 0.05, z));
    };
    bed(2.6, 10.65, 4.6, 0.75, 1);
    bed(11.1, 10.65, 3.6, 0.75, 2);
    bed(13.75, 5, 0.75, 6, 3);
    bush(-0.65, 10.6, 0.6, '#6f9a50', 4);
    bush(13.7, 10.7, 0.6, '#6f9a50', 5);
    bush(-0.9, 3.2, 0.62, '#7ba552', 6);
    bush(-0.9, 0.6, 0.55, '#6f9a50', 7);
    bush(12.6, -0.95, 0.6, '#7ba552', 8);
    bush(1.4, -0.95, 0.65, '#6f9a50', 9);
  }

  function patio() {
    // Garden table with a parasol on the back deck.
    b.at(8.7, 0.235, -2.35, 0, () => {
      b.footprint(0, 0, 1.15, 1.15, 0.74);
      b.cyl('wood', '#c79a6b', 0, 0.7, 0, 0.58, 0.58, 0.035, { seg: 36 });
      b.cyl('metal', '#3b3f42', 0, 0, 0, 0.05, 0.05, 0.7);
      b.cyl('metal', '#3b3f42', 0, 0, 0, 0.26, 0.28, 0.03, { seg: 28 });
      b.cyl('wood', '#d8b27c', 0, 0.7, 0, 0.022, 0.022, 1.65, { seg: 10 });
      const g = new THREE.ConeGeometry(1.5, 0.5, 8, 1, true);
      b.add('fabric', '#e07a5f', g, new THREE.Matrix4().makeTranslation(0, 2.2, 0));
      b.lathe('gloss', '#cfe3ea', 0.25, 0.735, 0.1, [[0, 0], [0.055, 0], [0.065, 0.18], [0.06, 0.18], [0.05, 0.01]]);
      for (const [x, z] of [[-0.2, 0.25], [-0.15, -0.25]]) b.cyl('gloss', '#e8b04b', x, 0.735, z, 0.03, 0.026, 0.1, { seg: 12 });
    });
    for (const [x, z, t] of [[8.7, -3.3, 0], [8.7, -1.4, 2], [9.7, -2.35, 3]]) {
      b.at(x, 0.235, z, t, () => {
        b.footprint(0, 0, 0.48, 0.48, 0.85);
        for (const px of [-0.2, 0.2]) {
          b.box('wood', '#b98a5e', px, 0, 0.2, 0.04, 0.62, 0.04);
          b.box('wood', '#b98a5e', px, 0, -0.2, 0.04, 0.88, 0.04);
          b.box('wood', '#b98a5e', px, 0.6, 0, 0.055, 0.025, 0.46);
        }
        for (let i = 0; i < 5; i++) b.box('wood', '#c79a6b', 0, 0.41, -0.18 + i * 0.09, 0.42, 0.022, 0.075);
        for (const y of [0.52, 0.64, 0.76]) b.box('wood', '#c79a6b', 0, y, -0.2, 0.38, 0.075, 0.02);
      });
    }
    // Barbecue.
    b.at(4.7, 0.235, -3.2, 0, () => {
      b.footprint(0, 0, 0.6, 0.6, 0.95);
      for (let i = 0; i < 3; i++) b.cyl('metal', '#6b7074', Math.sin(i * 2.1) * 0.18, 0, Math.cos(i * 2.1) * 0.18, 0.012, 0.012, 0.6, { seg: 6 });
      b.ball('gloss', '#23282b', 0, 0.76, 0, 0.29, { sy: 0.8, seg: 24 });
      b.cyl('metal', '#9aa0a4', 0, 0.755, 0, 0.3, 0.3, 0.012, { seg: 28 });
      b.box('wood', '#8a5f40', 0, 1.0, 0, 0.13, 0.025, 0.03, { r: 0.01 });
    });
    b.at(4.35, 0.235, -0.6, 0, () => {
      b.footprint(0, 0, 0.45, 0.45, 0.5);
      b.lathe('paint', '#c9754f', 0, 0, 0, [[0, 0], [0.16, 0], [0.22, 0.32], [0.24, 0.36], [0.2, 0.36], [0, 0.3]]);
      crown(0, 0.62, 0, 0.33, 2, '#7ba552', rng(12));
    });
  }

  function bench(x, z, turns) {
    b.at(x, 0, z, turns, () => {
      b.footprint(0, 0, 1.5, 0.5, 0.8);
      for (const s of [-1, 1]) {
        b.box('metal', '#2f3336', s * 0.62, 0, 0.17, 0.05, 0.42, 0.05);
        b.box('metal', '#2f3336', s * 0.62, 0, -0.19, 0.05, 0.86, 0.05, { rx: -0.08 });
        b.box('metal', '#2f3336', s * 0.62, 0.58, 0, 0.05, 0.03, 0.42);
      }
      for (let i = 0; i < 4; i++) b.box('wood', '#c79a6b', 0, 0.42, -0.15 + i * 0.11, 1.5, 0.028, 0.09, { r: 0.008 });
      for (let i = 0; i < 3; i++) b.box('wood', '#c79a6b', 0, 0.53 + i * 0.11, -0.2 - i * 0.012, 1.5, 0.09, 0.025, { r: 0.008 });
    });
  }

  function pond(x, z) {
    const q = rng(9);
    b.cyl('gloss', '#3f7c8c', x, 0.0, z, 1.75, 1.75, 0.03, { seg: 44 });
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      b.ball('stone', '#cfcbc2', x + Math.sin(a) * 1.8, 0.05, z + Math.cos(a) * 1.8, 0.2 + q() * 0.09, { sy: 0.65, ry: q() * 6, seg: 10 });
    }
    for (let i = 0; i < 6; i++) {
      const [a, d] = [q() * 6.3, 0.5 + q() * 0.8];
      b.cyl('paint', '#5f9450', x + Math.sin(a) * d, 0.03, z + Math.cos(a) * d, 0.17, 0.17, 0.006, { seg: 18 });
      if (i % 2) b.ball('paint', '#f3b7c6', x + Math.sin(a) * d, 0.065, z + Math.cos(a) * d, 0.055, { sy: 0.7, seg: 10 });
    }
    b.solid(x, 0, z, 3.5, 3, 2.4);
    b.solid(x, 0, z, 2.4, 3, 3.5);
    b.use(x, 0, z, 2, 0.4, 2, () => 'Call the frogs', () => sound.frog());
  }

  function shed(x, z) {
    b.shadow(x, z, 2.7, 2.3, 0.02);
    b.solid(x, 0, z, 2.6, 3, 2.2);
    b.box('siding', '#a5584a', x, 0, z, 2.6, 2.1, 2.2);
    for (const s of [-1, 1]) {
      b.box('roof', '#fff', x, 2.4, z + s * 0.66, 2.95, 0.07, 1.55, { rx: s * 0.5 });
      const pts = [[x + s * 1.3, 2.1, z - 1.1], [x + s * 1.3, 2.1, z + 1.1], [x + s * 1.3, 2.72, z]];
      if (s > 0) pts.reverse();
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(6).fill(0), 2));
      g.computeVertexNormals();
      b.add('siding', '#a5584a', g);
    }
    b.box('paint', '#f7f5ef', x - 0.3, 0.05, z + 1.1, 1.0, 1.9, 0.04);
    b.box('wood', '#8f4a3e', x - 0.3, 0.07, z + 1.12, 0.86, 1.8, 0.03);
    b.box('metal', '#2f3336', x + 0.03, 0.95, z + 1.14, 0.03, 0.14, 0.03);
    b.box('paint', '#f7f5ef', x + 0.8, 1.05, z + 1.1, 0.6, 0.6, 0.04);
    b.box('gloss', '#54707c', x + 0.8, 1.1, z + 1.115, 0.5, 0.5, 0.02);
  }

  function mailbox() {
    b.at(5.7, 0, 19.3, 0, () => {
      b.solid(0, 0, 0, 0.25, 1.3, 0.35);
      b.box('wood', '#c79a6b', 0, 0, 0, 0.08, 1.0, 0.08);
      b.box('gloss', '#b5473a', 0, 1.0, 0, 0.22, 0.2, 0.42, { r: 0.03 });
      b.box('gloss', '#f2d15c', 0.125, 1.1, -0.05, 0.015, 0.2, 0.05);
    });
  }
}

// Short grass blades scattered over the lawn, drawn in one call.
function tufts(b, out) {
  const r = rng(5);
  const pos = [];
  const nor = [];
  const col = [];
  for (let k = 0; k < 6; k++) {
    const a = r() * 6.3;
    const [cx, cz] = [(r() - 0.5) * 0.2, (r() - 0.5) * 0.2];
    const [dx, dz] = [Math.cos(a) * 0.011, Math.sin(a) * 0.011];
    const h = 0.05 + r() * 0.07;
    const [lx, lz] = [(r() - 0.5) * 0.08, (r() - 0.5) * 0.08];
    pos.push(cx - dx, 0, cz - dz, cx + dx, 0, cz + dz, cx + lx, h, cz + lz);
    // Both windings, so blades keep an upward normal from every side.
    pos.push(cx + dx, 0, cz + dz, cx - dx, 0, cz - dz, cx + lx, h, cz + lz);
    for (let i = 0; i < 6; i++) nor.push(0, 1, 0);
    for (let i = 0; i < 2; i++) col.push(0.13, 0.26, 0.055, 0.13, 0.26, 0.055, 0.3, 0.47, 0.13);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const n = 5200;
  const material = b.materials.get('paint', out);
  const mesh = new THREE.InstancedMesh(g, material, n);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  let i = 0;
  while (i < n) {
    const x = YARD.x0 + r() * (YARD.x1 - YARD.x0);
    const z = YARD.z0 + r() * (YARD.z1 - YARD.z0);
    const house = x > -0.8 && x < 14.2 && z > -0.3 && z < 11.1;
    const deck = x > 3.8 && x < 10.4 && z > -4.6 && z < 0;
    const path = Math.abs(x - 7.1) < 1.9 && z > 10 && (z < 12.4 || Math.abs(x - 7.1) < 0.75);
    const pond = Math.hypot(x - 17.6, z - 13.2) < 2;
    if (house || deck || path || pond) continue;
    const s = 0.7 + r() * 0.8;
    m.compose(new THREE.Vector3(x, GROUND, z), q.setFromAxisAngle(up, r() * 6.3), new THREE.Vector3(s, s, s));
    mesh.setMatrixAt(i++, m);
  }
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  b.scene.add(mesh);
}

export function makeSky() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color() }, low: { value: new THREE.Color() },
      sun: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() },
      night: { value: 0 }, t: { value: 0 },
    },
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `
      varying vec3 d;
      uniform vec3 top, low, sun, sunCol; uniform float night, t;
      float h(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec3 v = normalize(d);
        float y = max(v.y, 0.);
        vec3 c = mix(low, top, pow(y, .55));
        float s = max(dot(v, sun), 0.);
        c += sunCol * (pow(s, 7.) * .22 + pow(s, 90.) * .45);
        c += mix(sunCol * 5., vec3(.85, .9, 1.) * 1.6, night) * smoothstep(.99925, .9996, s);
        if (y > .01) {
          vec2 p = v.xz / (y + .16) * 1.5 + vec2(t * .006, 0.);
          float f = n(p)*.5 + n(p*2.1)*.27 + n(p*4.3)*.15 + n(p*8.7)*.08;
          float cl = smoothstep(.5, .78, f) * smoothstep(.01, .2, y);
          vec3 cc = mix(low * 1.05 + sunCol * .35, vec3(.05, .06, .1), night);
          c = mix(c, cc, cl * .8);
          vec2 g = v.xz / (y + .3) * 60.;
          float st = step(.985, h(floor(g))) * smoothstep(.42, .05, length(fract(g) - .5));
          c += st * night * (1. - cl) * smoothstep(.03, .25, y);
        }
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}
