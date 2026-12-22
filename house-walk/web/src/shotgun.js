// The player's pump-action shotgun: model, firing, recoil and pellet marks.
import * as THREE from 'three';
import { rng } from './textures.js';

export const GUN_LAYER = 2; // seen by the player's own camera, not by the mirror
const PELLETS = 9;
const RANGE = 45;
const COOLDOWN = 0.85;
const MARKS = 270;
const SKIN = '#e0ac86';
const SLEEVE = '#d9a441';

// Built around the grip, pointing towards -z.
function body(b) {
  b.box('metal', '#3a3f44', 0, -0.03, -0.07, 0.042, 0.075, 0.24, { r: 0.01 });
  b.cyl('metal', '#2c3034', 0, -0.32, -0.49, 0.0135, 0.0135, 0.68, { rx: Math.PI / 2, seg: 16 });
  b.cyl('metal', '#2c3034', 0, -0.255, -0.41, 0.0115, 0.0115, 0.5, { rx: Math.PI / 2, seg: 14 });
  b.cyl('paint', '#050505', 0, 0.0185, -0.8305, 0.0105, 0.0105, 0.003, { rx: Math.PI / 2, seg: 14 });
  b.box('metal', '#2c3034', 0, -0.018, -0.64, 0.03, 0.045, 0.02, { r: 0.006 });
  b.ball('metal', '#d8b04e', 0, 0.037, -0.81, 0.005, { seg: 8 });
  b.box('paint', '#141618', 0.0205, 0.003, -0.08, 0.004, 0.026, 0.075);
  b.box('darkOak', '#c99468', 0, -0.075, 0.09, 0.036, 0.055, 0.14, { r: 0.015, rx: 0.42 });
  b.box('darkOak', '#c99468', 0, -0.135, 0.24, 0.04, 0.105, 0.24, { r: 0.016, rx: 0.12 });
  b.box('paint', '#1d1d1d', 0, -0.152, 0.365, 0.041, 0.115, 0.018, { r: 0.006, rx: 0.12 });
  b.tube('metal', '#2c3034', [[0, -0.03, -0.05], [0, -0.066, -0.035], [0, -0.066, 0.01], [0, -0.035, 0.03]], 0.0035);
  b.box('metal', '#2c3034', 0, -0.056, -0.005, 0.005, 0.028, 0.006, { rx: 0.25 });
}

function pump(b) {
  b.cyl('darkOak', '#c99468', 0, -0.085, -0.42, 0.024, 0.024, 0.16, { rx: Math.PI / 2, seg: 16 });
  for (let i = 0; i < 6; i++) b.cyl('darkOak', '#8f6443', 0, -0.0085, -0.365 - i * 0.022, 0.0252, 0.0252, 0.007, { rx: Math.PI / 2, seg: 16 });
}

// Used for the player's reflection.
export function gunModel(b) {
  body(b);
  pump(b);
}

export class Shotgun {
  constructor(game) {
    this.game = game;
    const b = game.builder;
    b.room = game.rooms.outside;
    this.view = new THREE.Group();
    this.pump = b.part(() => {
      pump(b);
      b.ball('paint', SKIN, -0.008, -0.03, -0.42, 0.036, { sx: 0.95, sy: 0.85, sz: 1.25, seg: 14 });
      for (let i = 0; i < 4; i++) b.ball('paint', SKIN, 0.024, -0.004, -0.455 + i * 0.022, 0.0125, { sy: 1.6, seg: 10 });
      b.tube('paint', SKIN, [[-0.012, -0.045, -0.41], [-0.05, -0.085, -0.34], [-0.075, -0.11, -0.29]], 0.024);
      b.tube('fabric', SLEEVE, [[-0.07, -0.105, -0.3], [-0.15, -0.18, -0.13], [-0.22, -0.3, 0.05]], 0.034);
    });
    this.body = b.part(() => {
      body(b);
      b.ball('paint', SKIN, 0.004, -0.06, 0.06, 0.036, { sy: 1.25, seg: 14 });
      for (let i = 0; i < 3; i++) b.ball('paint', SKIN, -0.02, -0.045 - i * 0.02, 0.05 + i * 0.006, 0.0125, { sz: 1.7, seg: 10 });
      b.tube('fabric', SLEEVE, [[0.012, -0.08, 0.09], [0.06, -0.15, 0.22], [0.12, -0.24, 0.4]], 0.036);
    });
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshBasicMaterial({
      map: flashTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.flash.position.set(0, 0.018, -0.87);
    this.flash.visible = false;
    this.view.add(this.body, this.pump, this.flash);
    this.meshes = [];
    const { cache } = b.materials;
    this.view.traverse((o) => {
      if (!o.isMesh) return;
      o.layers.set(GUN_LAYER);
      o.castShadow = false;
      o.frustumCulled = false;
      // Drawn in a thin slice of depth at the front, so it never dips into walls.
      o.onBeforeRender = (r) => r.getContext().depthRange(0, 0.02);
      o.onAfterRender = (r) => r.getContext().depthRange(0, 1);
      const entry = [...cache].find(([, v]) => v === o.material);
      if (entry) this.meshes.push({ o, name: entry[0].split('|')[0] });
    });
    game.camera.add(this.view);
    game.camera.layers.enable(GUN_LAYER);
    game.scene.add(game.camera);

    this.ready = false; // hidden until the title screen closes
    this.since = 10;
    this.kick = 0;
    this.glow = 0;
    this.queue = [];
    this.ray = new THREE.Raycaster();
    this.ray.far = RANGE;
    this.makeMarks();
  }

  makeMarks() {
    const material = new THREE.MeshBasicMaterial({
      map: holeTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    });
    this.marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, MARKS);
    this.marks.count = 0;
    this.marks.frustumCulled = false;
    this.next = 0;
    this.game.scene.add(this.marks);
    this.dust = Array.from({ length: PELLETS }, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTexture(), transparent: true, depthWrite: false }));
      s.visible = false;
      s.userData.age = 1;
      this.game.scene.add(s);
      return s;
    });
  }

  clearMarks() {
    this.marks.count = 0;
    this.next = 0;
  }

  fire() {
    if (!this.game.settings.gun || this.since < COOLDOWN) return false;
    this.since = 0;
    this.kick = 1;
    this.glow = 1;
    this.flash.rotation.z = Math.random() * 6.3;
    this.game.sound.shotgun();
    const { camera } = this.game;
    camera.updateMatrixWorld();
    const origin = camera.getWorldPosition(new THREE.Vector3());
    this.targets = [];
    this.game.scene.traverseVisible((o) => {
      if (o.isMesh && !o.isInstancedMesh && !o.material.transparent && o.layers.isEnabled(0) && o !== this.game.sky) this.targets.push(o);
    });
    for (let i = 0; i < PELLETS; i++) {
      const a = i * 2.4 + Math.random();
      const r = 0.045 * Math.sqrt((i + 0.3) / PELLETS);
      const dir = new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, -1).transformDirection(camera.matrixWorld);
      this.queue.push({ origin, dir });
    }
    return true;
  }

  // First surface along the ray: { point, normal, moves }.
  nearest() {
    const { ray } = this.ray;
    let best = RANGE;
    let found = null;
    for (const o of this.targets) {
      const { pieces } = o.userData;
      if (!pieces) {
        const h = this.ray.intersectObject(o, false)[0];
        if (h && h.distance < best) {
          best = h.distance;
          found = { point: h.point, normal: h.face.normal.clone().transformDirection(o.matrixWorld), moves: true };
        }
        continue;
      }
      const p = o.geometry.attributes.position;
      for (const { box, start, end } of pieces) {
        if (!ray.intersectBox(box, AT)) continue;
        if (!box.containsPoint(ray.origin) && AT.distanceTo(ray.origin) > best) continue;
        for (let i = start; i < end; i += 3) {
          A.fromBufferAttribute(p, i);
          B.fromBufferAttribute(p, i + 1);
          C.fromBufferAttribute(p, i + 2);
          if (!ray.intersectTriangle(A, B, C, false, AT)) continue;
          const d = AT.distanceTo(ray.origin);
          if (d >= best) continue;
          best = d;
          found = { point: AT.clone(), normal: B.clone().sub(A).cross(C.clone().sub(A)).normalize(), moves: false };
        }
      }
    }
    return found;
  }

  hit({ origin, dir }) {
    this.ray.set(origin, dir);
    const h = this.nearest();
    if (!h) return;
    const n = h.normal;
    if (n.dot(dir) > 0) n.negate();
    const s = this.dust[this.queue.length % PELLETS];
    s.position.copy(h.point).addScaledVector(n, 0.05);
    s.userData.age = 0;
    s.visible = true;
    // Marks stay in the world, so only leave them on things that never move.
    if (h.moves) return;
    const size = 0.022 + Math.random() * 0.014;
    MARK.position.copy(h.point).addScaledVector(n, 0.002);
    MARK.lookAt(TO.copy(MARK.position).add(n));
    MARK.rotateZ(Math.random() * 6.3);
    MARK.scale.setScalar(size);
    MARK.updateMatrix();
    this.marks.setMatrixAt(this.next, MARK.matrix);
    this.marks.instanceMatrix.needsUpdate = true;
    this.next = (this.next + 1) % MARKS;
    this.marks.count = Math.min(MARKS, Math.max(this.marks.count, this.next || MARKS));
  }

  update(dt, room, player) {
    // Two pellets a frame keeps the shot from stuttering on slow phones.
    for (let i = 0; i < 2 && this.queue.length; i++) this.hit(this.queue.shift());
    for (const s of this.dust) {
      if (!s.visible) continue;
      s.userData.age += dt * 2.2;
      const a = s.userData.age;
      s.scale.setScalar(0.06 + a * 0.2);
      s.material.opacity = 0.5 * (1 - a);
      s.visible = a < 1;
    }
    this.since += dt;
    this.kick *= Math.exp(-dt * 9);
    this.glow = Math.max(0, this.glow - dt * 14);
    this.flash.visible = this.glow > 0;
    this.view.visible = this.ready && this.game.settings.gun;
    if (room !== this.room) {
      this.room = room;
      for (const m of this.meshes) m.o.material = this.game.builder.materials.get(m.name, room);
    }
    // Pump back and forward after each shot.
    const t = (this.since - 0.3) / 0.42;
    const slide = t > 0 && t < 1 ? Math.sin(t * Math.PI) : 0;
    this.pump.position.z = slide * 0.11;
    const step = (player.stride / 0.72) * Math.PI;
    const sway = Math.min(1, player.speed / 2) * (this.game.settings.bob ? 1 : 0);
    this.view.position.set(0.105 + Math.sin(step) * 0.005 * sway, -0.165 - Math.abs(Math.cos(step)) * 0.006 * sway - slide * 0.012, -0.36 + this.kick * 0.07);
    this.view.rotation.set(this.kick * 0.16 + slide * 0.07, 0.055, slide * -0.12);
  }
}

const [A, B, C, AT] = [0, 0, 0, 0].map(() => new THREE.Vector3());
const MARK = new THREE.Object3D();
const TO = new THREE.Vector3();

function paint(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function holeTexture() {
  return paint(64, (g, s) => {
    const r = rng(6);
    g.translate(s / 2, s / 2);
    g.fillStyle = 'rgba(190,178,160,.75)';
    g.beginPath();
    for (let i = 0; i < 14; i++) {
      const [a, d] = [(i / 14) * 6.283, s * (0.3 + r() * 0.17)];
      g.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    g.fill();
    g.fillStyle = '#15110e';
    g.beginPath();
    g.arc(0, 0, s * 0.23, 0, 7);
    g.fill();
  });
}

function dustTexture() {
  return paint(64, (g, s) => {
    const k = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    k.addColorStop(0, 'rgba(225,216,200,1)');
    k.addColorStop(1, 'rgba(225,216,200,0)');
    g.fillStyle = k;
    g.fillRect(0, 0, s, s);
  });
}

function flashTexture() {
  return paint(128, (g, s) => {
    g.translate(s / 2, s / 2);
    const k = g.createRadialGradient(0, 0, 0, 0, 0, s / 2);
    k.addColorStop(0, '#fffbe0');
    k.addColorStop(0.3, '#ffc24d');
    k.addColorStop(1, 'rgba(255,90,10,0)');
    g.fillStyle = k;
    g.beginPath();
    for (let i = 0; i < 18; i++) {
      const d = i % 2 ? s * 0.16 : s * (0.34 + (i % 4) * 0.07);
      g.lineTo(Math.cos((i / 18) * 6.283) * d, Math.sin((i / 18) * 6.283) * d);
    }
    g.fill();
  });
}
