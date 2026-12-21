// The house shell: rooms, walls, doors, windows, stairs and roof. Units are metres.
// Ground floor is y = 0, upstairs is y = 3, the front door faces +z.
import * as THREE from 'three';
import { roomUniforms } from './materials.js';

export const UP = 3;
export const GROUND = -0.25;
const CEIL = 2.7;
const IN = 0.1; // wall centre line to interior face
const OUT = 0.12; // wall centre line to exterior face
const TOP = 5.85;
export const STAIR = { x0: 5.3, x1: 6.25, z0: 3.2, z1: 7.6, steps: 17 };
const HOUSE = { x0: 0, x1: 13, z0: 0, z1: 10 };

const WARM = '#ffe0ba';
const ROOMS = [
  { id: 'living', name: 'Living room', y: 0, r: [0, 5.2, 4.4, 10], wall: ['plaster', '#dfe0d2'], floor: ['oak', '#fff'], sw: ['x1', 7.75] },
  { id: 'study', name: 'Study', y: 0, r: [0, 5.2, 0, 4.4], wall: ['plaster', '#51685c'], floor: ['darkOak', '#fff'], sw: ['x1', 2.4] },
  { id: 'hall', name: 'Hallway', y: 0, r: [5.2, 8, 0, 10], wall: ['plaster', '#e9e0d2'], floor: ['oak', '#fff'], sw: ['x1', 7.4], lampZ: 8.7, lampX: 7.1 },
  { id: 'utility', name: 'Utility room', y: 0, r: [8, 13, 0, 3.2], wall: ['plaster', '#eddfb6'], floor: ['slate', '#fff'], sw: ['x0', 2.45] },
  { id: 'kitchen', name: 'Kitchen', y: 0, r: [8, 13, 3.2, 10], wall: ['plaster', '#eef0ec'], floor: ['checker', '#fff'], sw: ['x0', 7.4], lampZ: 8.3, lampX: 10.5 },
  { id: 'bedroom', name: 'Main bedroom', y: UP, r: [0, 5.2, 4.4, 10], wall: ['wallpaper', '#b9c6d0'], floor: ['oak', '#fff'], sw: ['x1', 7.95] },
  { id: 'kids', name: "Kids' room", y: UP, r: [0, 5.2, 0, 4.4], wall: ['stars', '#cfe3ea'], floor: ['oak', '#fff'], sw: ['x1', 2.4] },
  { id: 'landing', name: 'Landing', y: UP, r: [5.2, 8, 0, 10], wall: ['plaster', '#e9e0d2'], floor: ['oak', '#fff'], sw: ['x1', 6.85], lampZ: 5.2, lampX: 7.1 },
  { id: 'bath', name: 'Bathroom', y: UP, r: [8, 13, 0, 3.6], wall: ['subway', '#eefaf5'], floor: ['whiteTile', '#cfdcdc'], sw: ['x0', 1.05] },
  { id: 'music', name: 'Music room', y: UP, r: [8, 13, 3.6, 10], wall: ['plaster', '#d99b78'], floor: ['darkOak', '#fff'], sw: ['x0', 6.85] },
];

// axis 'x' = wall plane at x = at, running along z (and the other way round).
const DOORS = [
  { y: 0, axis: 'z', at: 10, c: 7.1, w: 1.0, rooms: ['hall', 'outside'], into: 'hall', hinge: -1, name: 'front door', color: '#a8402f' },
  { y: 0, axis: 'z', at: 0, c: 7.1, w: 0.95, rooms: ['hall', 'outside'], into: 'hall', hinge: 1, name: 'back door', color: '#2f5a62' },
  { y: 0, axis: 'x', at: 5.2, c: 8.7, w: 1.4, h: 2.2, rooms: ['hall', 'living'] },
  { y: 0, axis: 'x', at: 8, c: 6.5, w: 1.2, h: 2.2, rooms: ['hall', 'kitchen'] },
  { y: 0, axis: 'x', at: 5.2, c: 1.65, w: 0.95, rooms: ['hall', 'study'], into: 'study', hinge: -1, name: 'door' },
  { y: 0, axis: 'x', at: 8, c: 1.65, w: 0.95, rooms: ['hall', 'utility'], into: 'utility', hinge: -1, name: 'door' },
  { y: UP, axis: 'x', at: 5.2, c: 8.65, w: 0.95, rooms: ['landing', 'bedroom'], into: 'bedroom', hinge: 1, name: 'door' },
  { y: UP, axis: 'x', at: 5.2, c: 1.65, w: 0.95, rooms: ['landing', 'kids'], into: 'kids', hinge: -1, name: 'door' },
  { y: UP, axis: 'x', at: 8, c: 1.85, w: 0.95, rooms: ['landing', 'bath'], into: 'bath', hinge: -1, name: 'door' },
  { y: UP, axis: 'x', at: 8, c: 6.05, w: 0.95, rooms: ['landing', 'music'], into: 'music', hinge: -1, name: 'door' },
];

const WINDOWS = [
  { room: 'living', side: 'z1', c: 2.6, w: 2.4, sill: 0.6, h: 1.7, curtain: '#c98f63' },
  { room: 'living', side: 'x0', c: 5.3, w: 0.9, sill: 0.8, h: 1.5 },
  { room: 'living', side: 'x0', c: 8.8, w: 0.9, sill: 0.8, h: 1.5 },
  { room: 'study', side: 'x0', c: 2.2, w: 1.7, sill: 0.95, h: 1.35 },
  { room: 'study', side: 'z0', c: 2.6, w: 1.6, sill: 0.95, h: 1.35, curtain: '#b88d4e' },
  { room: 'kitchen', side: 'x1', c: 5.4, w: 1.8, sill: 1.15, h: 1.15 },
  { room: 'kitchen', side: 'z1', c: 10.5, w: 2.4, sill: 0.6, h: 1.7, curtain: '#e7e2d6' },
  { room: 'utility', side: 'x1', c: 1.6, w: 1.0, sill: 1.1, h: 1.1 },
  { room: 'bedroom', side: 'z1', c: 2.6, w: 2.2, sill: 0.8, h: 1.45, curtain: '#6d7f92' },
  { room: 'bedroom', side: 'x0', c: 8.8, w: 0.9, sill: 0.8, h: 1.45 },
  { room: 'kids', side: 'x0', c: 2.2, w: 1.4, sill: 0.95, h: 1.3, curtain: '#e8a94c' },
  { room: 'kids', side: 'z0', c: 2.6, w: 1.4, sill: 0.95, h: 1.3 },
  { room: 'landing', side: 'z1', c: 6.6, w: 1.5, sill: 0.8, h: 1.45 },
  { room: 'landing', side: 'z0', c: 6.6, w: 1.5, sill: 0.8, h: 1.45 },
  { room: 'bath', side: 'x1', c: 1.8, w: 1.1, sill: 1.15, h: 1.1 },
  { room: 'music', side: 'x1', c: 6.8, w: 1.8, sill: 0.9, h: 1.35 },
  { room: 'music', side: 'z1', c: 10.5, w: 2.4, sill: 0.8, h: 1.45, curtain: '#3d5561' },
];

const SIDES = {
  x0: { axis: 'x', sign: 1, turns: 1 },
  x1: { axis: 'x', sign: -1, turns: 3 },
  z0: { axis: 'z', sign: 1, turns: 0 },
  z1: { axis: 'z', sign: -1, turns: 2 },
};

export function makeRooms() {
  const rooms = {};
  for (const def of ROOMS) {
    const [x0, x1, z0, z1] = def.r;
    const room = { ...def, x0, x1, z0, z1, on: def.id === 'hall', level: 0, lampColor: new THREE.Color(WARM), power: 1.0 };
    room.uniforms = roomUniforms(room);
    room.bulb = new THREE.MeshBasicMaterial();
    room.bulb.userData.room = room;
    room.meshes = [];
    room.uniforms.uMin.value.set(x0 + IN, def.y, z0 + IN);
    room.uniforms.uMax.value.set(x1 - IN, def.y + CEIL, z1 - IN);
    room.lamp = room.uniforms.uLampPos.value[0].set(def.lampX ?? (x0 + x1) / 2, def.y + 2.1, def.lampZ ?? (z0 + z1) / 2);
    room.daylight = 0;
    rooms[def.id] = room;
  }
  const outside = { id: 'outside', name: 'Garden', outdoor: true, y: 0, on: false, level: 0, lampColor: new THREE.Color(WARM), power: 1.5 };
  outside.uniforms = roomUniforms(outside);
  outside.bulb = new THREE.MeshBasicMaterial();
  outside.bulb.userData.room = outside;
  outside.meshes = [];
  outside.lamp = outside.uniforms.uLampPos.value[0].set(7.1, 2.3, 11.2);
  rooms.outside = outside;
  return rooms;
}

// Local frame on a room's wall: +z points into the room, y = 0 is its floor.
export function onWall(b, room, side, c, fn) {
  const s = SIDES[side];
  const face = room[side] + s.sign * IN;
  b.room = room;
  b.at(s.axis === 'x' ? face : c, room.y, s.axis === 'x' ? c : face, s.turns, fn);
}

// Fills a wall rectangle, leaving the holes open. The wall is cut on one shared
// grid so neighbouring pieces meet corner to corner and no gaps shimmer through.
function wallWithHoles(b, mat, color, axis, pos, sign, a0, a1, y0, y1, holes) {
  const open = holes.filter((h) => h.y0 < y1 && h.y1 > y0 && h.a0 < a1 && h.a1 > a0);
  const cuts = (lo, hi, from, to) => [...new Set([lo, hi, ...open.flatMap((h) => [h[from], h[to]])])]
    .filter((v) => v >= lo && v <= hi).sort((p, q) => p - q);
  const as = cuts(a0, a1, 'a0', 'a1');
  const ys = cuts(y0, y1, 'y0', 'y1');
  for (let i = 0; i + 1 < as.length; i++) {
    for (let k = 0; k + 1 < ys.length; k++) {
      const [a, y] = [(as[i] + as[i + 1]) / 2, (ys[k] + ys[k + 1]) / 2];
      if (open.some((h) => h.a0 < a && h.a1 > a && h.y0 < y && h.y1 > y)) continue;
      b.rect(mat, color, axis, pos, sign, as[i], as[i + 1], ys[k], ys[k + 1]);
    }
  }
}

// The four inner faces of an opening, between two depths of the wall.
function reveal(b, color, axis, h, from, to) {
  const [d0, d1] = [Math.min(from, to), Math.max(from, to)];
  const other = axis === 'x' ? 'z' : 'x';
  if (axis === 'x') {
    b.rect('paint', color, other, h.a0, 1, d0, d1, h.y0, h.y1);
    b.rect('paint', color, other, h.a1, -1, d0, d1, h.y0, h.y1);
    b.rect('paint', color, 'y', h.y1, -1, d0, d1, h.a0, h.a1);
    if (h.window) b.rect('paint', color, 'y', h.y0, 1, d0, d1, h.a0, h.a1);
  } else {
    b.rect('paint', color, other, h.a0, 1, d0, d1, h.y0, h.y1);
    b.rect('paint', color, other, h.a1, -1, d0, d1, h.y0, h.y1);
    b.rect('paint', color, 'y', h.y1, -1, h.a0, h.a1, d0, d1);
    if (h.window) b.rect('paint', color, 'y', h.y0, 1, h.a0, h.a1, d0, d1);
  }
}

const doorHole = (d) => ({ a0: d.c - d.w / 2, a1: d.c + d.w / 2, y0: d.y, y1: d.y + (d.h ?? 2.06), door: true });
const windowHole = (w, y) => ({ a0: w.c - w.w / 2, a1: w.c + w.w / 2, y0: y + w.sill, y1: y + w.sill + w.h, window: true });
const TRIM = '#f6f3ec';

export function buildHouse(b, rooms, sound) {
  const glass = new THREE.MeshBasicMaterial({ color: '#dcebf2', transparent: true, opacity: 0.1, depthWrite: false });

  for (const room of Object.values(rooms)) {
    if (room.outdoor) continue;
    b.room = room;
    const { x0, x1, z0, z1, y } = room;

    for (const [side, s] of Object.entries(SIDES)) {
      const line = room[side];
      const alongX = s.axis === 'z';
      const [n0, n1] = alongX ? [x0, x1] : [z0, z1];
      const face = line + s.sign * IN;
      const holes = [
        ...DOORS.filter((d) => d.y === y && d.axis === s.axis && d.at === line && d.c > n0 && d.c < n1).map(doorHole),
        ...WINDOWS.filter((w) => w.room === room.id && w.side === side).map((w) => windowHole(w, y)),
      ];
      wallWithHoles(b, room.wall[0], room.wall[1], s.axis, face, s.sign, n0 + IN, n1 - IN, y, y + CEIL, holes);
      for (const h of holes) reveal(b, TRIM, s.axis, h, face, line);

      // Skirting, crown moulding and wall colliders between the doorways.
      const exterior = line === HOUSE[side];
      const stops = [n0 + IN, ...holes.filter((h) => h.door).flatMap((h) => [h.a0, h.a1]).sort((p, q) => p - q), n1 - IN];
      for (let i = 0; i < stops.length; i += 2) {
        const len = stops[i + 1] - stops[i];
        if (len < 0.02) continue;
        const mid = (stops[i] + stops[i + 1]) / 2;
        const depth = exterior ? IN + OUT : IN;
        const centre = face - (s.sign * depth) / 2;
        const skirt = face + s.sign * 0.009;
        const trimLen = Math.max(0.01, len - 0.08);
        if (alongX) {
          b.solid(mid, y - 0.3, centre, len, CEIL + 0.3, depth, { wall: true });
          b.box('paint', TRIM, mid, y, skirt, trimLen, 0.11, 0.018);
        } else {
          b.solid(centre, y - 0.3, mid, depth, CEIL + 0.3, len, { wall: true });
          b.box('paint', TRIM, skirt, y, mid, 0.018, 0.11, trimLen);
        }
      }
      if (room.id !== 'hall' || side !== 'x0') {
        const crown = face + s.sign * 0.025;
        const len = n1 - n0 - IN * 2;
        const mid = (n0 + n1) / 2;
        if (alongX) b.box('paint', TRIM, mid, y + CEIL - 0.06, crown, len, 0.06, 0.05);
        else b.box('paint', TRIM, crown, y + CEIL - 0.06, mid, 0.05, 0.06, len);
      }
      for (const h of holes) {
        onWall(b, room, side, (h.a0 + h.a1) / 2, () => casing(b, h.a1 - h.a0, h.y0 - y, h.y1 - y, h.window));
      }
    }

    const stairs = [STAIR.x0 - IN, STAIR.x1, STAIR.z0, STAIR.z1];
    const slab = (mat, color, py, sign, hole) => {
      if (!hole) return b.rect(mat, color, 'y', py, sign, x0, x1, z0, z1);
      b.rect(mat, color, 'y', py, sign, x0, x1, z0, hole[2]);
      b.rect(mat, color, 'y', py, sign, x0, x1, hole[3], z1);
      return b.rect(mat, color, 'y', py, sign, hole[1], x1, hole[2], hole[3]);
    };
    slab(room.floor[0], room.floor[1], y, 1, room.id === 'landing' && stairs);
    slab('paint', '#fbfaf6', y + CEIL, -1, room.id === 'hall' && stairs);

    onWall(b, room, room.sw[0], room.sw[1], () => {
      b.box('gloss', '#fdfdfb', 0, 1.12, 0.006, 0.085, 0.13, 0.012, { r: 0.004 });
      b.box('gloss', '#efece4', 0, 1.155, 0.014, 0.035, 0.06, 0.012, { r: 0.004 });
      b.use(0, 1.0, 0.02, 0.24, 0.36, 0.1, () => (room.on ? 'Lights off' : 'Lights on'), () => {
        room.on = !room.on;
        sound.click();
      });
    });
  }

  WINDOWS.forEach((w) => buildWindow(b, rooms, w, glass));
  const doors = DOORS.filter((d) => d.into).map((d) => buildDoor(b, rooms, d, sound));
  buildStairs(b, rooms);
  buildShell(b, rooms.outside);
  return { glass, doors };
}

function casing(b, w, y0, y1, isWindow) {
  const t = 0.075;
  for (const s of [-1, 1]) b.box('paint', TRIM, s * (w / 2 + t / 2), y0, 0.012, t, y1 - y0, 0.024);
  b.box('paint', TRIM, 0, y1, 0.015, w + t * 2 + 0.03, 0.09, 0.03);
  if (isWindow) b.box('paint', TRIM, 0, y0 - 0.045, 0.025, w + 0.24, 0.045, 0.1, { r: 0.01 });
}

function buildWindow(b, rooms, w, glass) {
  const room = rooms[w.room];
  const s = SIDES[w.side];
  const y = room.y + w.sill;
  const u = room.uniforms;
  const i = u.uWinSize.value.findIndex((v) => v.x === 0);
  const line = room[w.side];
  u.uWinPos.value[i].set(s.axis === 'x' ? line : w.c, y + w.h / 2, s.axis === 'x' ? w.c : line);
  u.uWinNor.value[i].set(s.axis === 'x' ? s.sign : 0, 0, s.axis === 'z' ? s.sign : 0);
  u.uWinSize.value[i].set(w.w, w.h);
  room.daylight += w.w * w.h;

  onWall(b, room, w.side, w.c, () => {
    const panes = Math.max(1, Math.round(w.w / 0.75));
    // Inner half of the frame is lit by the room, outer half by the sky.
    for (const [owner, z] of [[room, -0.085], [rooms.outside, -0.115]]) {
      b.room = owner;
      const f = 0.055;
      for (const k of [-1, 1]) b.box('paint', '#fbfaf7', k * (w.w / 2 - f / 2), w.sill, z, f, w.h, 0.03);
      b.box('paint', '#fbfaf7', 0, w.sill, z, w.w, f, 0.03);
      b.box('paint', '#fbfaf7', 0, w.sill + w.h - f, z, w.w, f, 0.03);
      for (let p = 1; p < panes; p++) b.box('paint', '#fbfaf7', -w.w / 2 + (p * w.w) / panes, w.sill, z, 0.04, w.h, 0.03);
      b.box('paint', '#fbfaf7', 0, w.sill + w.h * 0.68, z, w.w, 0.03, 0.03);
    }
    b.room = room;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w.w, w.h), glass);
    pane.applyMatrix4(b.m.clone().multiply(new THREE.Matrix4().makeTranslation(0, w.sill + w.h / 2, -0.1)));
    pane.material.side = THREE.DoubleSide;
    pane.renderOrder = 2;
    b.scene.add(pane);
    if (w.curtain) {
      const top = w.sill + w.h + 0.16;
      b.cyl('metal', '#6b5a48', 0, top - 0.6 - w.w / 2, 0.11, 0.012, 0.012, w.w + 1.2, { rz: Math.PI / 2, seg: 8 });
      for (const k of [-1, 1]) {
        b.ball('metal', '#6b5a48', k * (w.w / 2 + 0.62), top, 0.11, 0.028, { seg: 10 });
        curtain(b, w.curtain, k * (w.w / 2 + 0.24), top - 0.01, 0.11, 0.56, top - 0.05);
      }
    }
  });
}

function curtain(b, color, x, top, z, w, h) {
  const g = new THREE.PlaneGeometry(w, h, 44, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / w) * Math.PI * 14) * 0.035);
  g.computeVertexNormals();
  b.add('fabric', color, g, new THREE.Matrix4().makeTranslation(x, top - h / 2, z));
}

function buildDoor(b, rooms, d, sound) {
  const h = (d.h ?? 2.06) - 0.012;
  const w = d.w - 0.012;
  const into = rooms[d.into];
  const alongX = d.axis === 'z';
  const hinge = d.c + (d.hinge * d.w) / 2;
  const dir = -d.hinge; // leaf runs this way along the wall
  const base = alongX ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? -Math.PI / 2 : Math.PI / 2);
  const pivot = new THREE.Group();
  pivot.position.set(alongX ? hinge : d.at, d.y + 0.006, alongX ? d.at : hinge);
  pivot.rotation.y = base;
  b.scene.add(pivot);

  // Room seen by the leaf's local +z side when the door is shut.
  const n = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), base);
  const inward = new THREE.Vector3(
    alongX ? 0 : Math.sign((into.x0 + into.x1) / 2 - d.at), 0,
    alongX ? Math.sign((into.z0 + into.z1) / 2 - d.at) : 0,
  );
  const front = n.dot(inward) > 0;
  const other = rooms[d.rooms.find((r) => r !== d.into)];
  const swing = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), base + Math.PI / 2).dot(inward) > 0 ? 1 : -1;

  const swaps = [];
  for (const s of [1, -1]) {
    const room = (s > 0) === front ? into : other;
    b.room = room;
    const leaf = b.part(() => {
      const c = d.color ?? '#f4f1e9';
      b.box('gloss', c, w / 2, 0, s * 0.011, w, h, 0.022);
      const pw = w / 2 - 0.15;
      for (const px of [0.115 + pw / 2, w - 0.115 - pw / 2]) {
        for (const [py, ph] of [[0.2, 0.72], [1.04, 0.62], [1.76, 0.2]]) {
          b.box('gloss', c, px, py, s * 0.026, pw, ph, 0.01, { r: 0.004 });
          b.box('gloss', c, px, py + 0.05, s * 0.032, pw - 0.1, ph - 0.1, 0.012, { r: 0.005 });
        }
      }
      b.cyl('metal', '#b59a5c', w - 0.075, 0.955, s * 0.04, 0.026, 0.026, 0.02, { rx: Math.PI / 2, seg: 14 });
      b.cyl('metal', '#b59a5c', w - 0.075, 0.96, s * 0.055, 0.009, 0.009, 0.03, { rx: Math.PI / 2, seg: 8 });
      b.box('metal', '#b59a5c', w - 0.125, 0.957, s * 0.068, 0.125, 0.018, 0.018, { r: 0.007 });
    });
    pivot.add(leaf);
    if (room !== into) {
      leaf.traverse((m) => {
        if (!m.isMesh) return;
        const shut = m.material;
        const name = [...b.materials.cache].find(([, v]) => v === shut)[0].split('|')[0];
        swaps.push({ m, shut, open: b.materials.get(name, into) });
      });
    }
  }

  const half = 0.06;
  const block = alongX ? b.solid(d.c, d.y, d.at, d.w, h, half * 2, { wall: true }) : b.solid(d.at, d.y, d.c, half * 2, h, d.w, { wall: true });
  const door = { open: false, t: 0, block, name: d.name, rooms: d.rooms };
  const it = b.use(0, 0, 0, 1, 1, 1, () => `${door.open ? 'Close' : 'Open'} ${d.name}`, () => {
    door.open = !door.open;
    sound.door(door.open);
  });
  const place = () => {
    const e = door.t * door.t * (3 - 2 * door.t);
    pivot.rotation.y = base + swing * e * 1.62;
    pivot.updateWorldMatrix(true, true);
    it.box.setFromObject(pivot);
    for (const s of swaps) s.m.material = door.t > 0.25 ? s.open : s.shut;
    block.on = door.t < 0.35;
  };
  place();
  door.update = (dt) => {
    const goal = door.open ? 1 : 0;
    if (door.t === goal) return false;
    door.t = goal ? Math.min(1, door.t + dt * 1.7) : Math.max(0, door.t - dt * 1.7);
    place();
    return true;
  };
  return door;
}

function buildStairs(b, rooms) {
  const { x0, x1, z0, z1, steps } = STAIR;
  const run = (z1 - z0) / steps;
  const rise = UP / steps;
  const cx = (x0 + x1) / 2;
  const w = x1 - x0;
  b.room = rooms.hall;
  for (let i = 0; i < steps; i++) {
    const h = (i + 1) * rise;
    const z = z1 - (i + 0.5) * run;
    b.box('paint', '#f3efe6', cx, 0, z, w, h - 0.03, run);
    b.box('oak', '#e2bd92', cx + 0.012, h - 0.03, z + 0.012, w + 0.024, 0.03, run + 0.024, { r: 0.008 });
    b.solid(cx, 0, z, w, h - 0.02, run);
    if (i > 1) b.solid(x1 + 0.02, h, z, 0.05, 0.9, run);
    b.box('paint', '#faf8f3', x1 - 0.03, h, z, 0.026, 0.86, 0.026);
  }
  const slope = Math.atan2(rise, run);
  const length = Math.hypot(UP, z1 - z0) - 0.1;
  b.box('darkOak', '#c79a70', x1 - 0.03, UP / 2 + 0.98, (z0 + z1) / 2 + 0.05, 0.065, 0.055, length, { rx: slope, r: 0.02 });
  b.box('darkOak', '#c79a70', x1 - 0.03, 0, z1 + 0.06, 0.095, 1.12, 0.095, { r: 0.012 });
  b.ball('darkOak', '#c79a70', x1 - 0.03, 1.17, z1 + 0.06, 0.062);
  b.solid(x1 - 0.03, 0, z1 + 0.06, 0.1, 1.1, 0.1);

  // Edge of the upper floor around the stairwell.
  b.room = rooms.landing;
  const edge = '#f6f3ec';
  b.rect('paint', edge, 'x', x1, -1, z0, z1, CEIL, UP);
  b.rect('paint', edge, 'x', x0, 1, z0, z1, CEIL, UP);
  b.rect('paint', edge, 'z', z1, -1, x0, x1, CEIL, UP);
  b.rect('paint', edge, 'z', z0, 1, x0, x1, CEIL, UP);

  const rail = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.round(len / 0.13);
    const [mx, mz] = [(ax + bx) / 2, (az + bz) / 2];
    const [sx, sz] = [Math.max(0.065, Math.abs(bx - ax)), Math.max(0.065, Math.abs(bz - az))];
    for (let i = 1; i < n; i++) b.box('paint', '#faf8f3', ax + ((bx - ax) * i) / n, UP, az + ((bz - az) * i) / n, 0.026, 0.94, 0.026);
    b.box('darkOak', '#c79a70', mx, UP + 0.93, mz, sx, 0.055, sz, { r: 0.02 });
    b.solid(mx, UP, mz, sx, 1.0, sz);
    for (const [px, pz] of [[ax, az], [bx, bz]]) b.box('darkOak', '#c79a70', px, UP, pz, 0.09, 1.06, 0.09, { r: 0.012 });
  };
  rail(x1 + 0.05, z0 + 0.05, x1 + 0.05, z1 + 0.05);
  rail(x0 + 0.05, z1 + 0.05, x1 + 0.05, z1 + 0.05);
}

function buildShell(b, outside) {
  b.room = outside;
  const wall = '#c3d0cd';
  for (const [side, s] of Object.entries(SIDES)) {
    const line = HOUSE[side];
    const pos = line - s.sign * OUT;
    const alongX = s.axis === 'z';
    const [a0, a1] = alongX ? [-OUT, HOUSE.x1 + OUT] : [-OUT, HOUSE.z1 + OUT];
    const holes = [
      ...DOORS.filter((d) => d.axis === s.axis && d.at === line && d.rooms.includes('outside')).map(doorHole),
      ...WINDOWS.filter((w) => w.side === side && ROOMS.find((r) => r.id === w.room).r[{ x0: 0, x1: 1, z0: 2, z1: 3 }[side]] === line)
        .map((w) => windowHole(w, ROOMS.find((r) => r.id === w.room).y)),
    ];
    wallWithHoles(b, 'siding', wall, s.axis, pos, -s.sign, a0, a1, 0.12, TOP, holes);
    wallWithHoles(b, 'stone', '#fff', s.axis, pos, -s.sign, a0, a1, GROUND, 0.12, holes);
    for (const h of holes) {
      reveal(b, '#fbfaf7', s.axis, h, pos, line);
      const c = (h.a0 + h.a1) / 2;
      b.at(alongX ? c : pos, 0, alongX ? pos : c, (s.turns + 2) % 4, () => casing(b, h.a1 - h.a0, h.y0, h.y1, h.window));
    }
  }
  for (const x of [-OUT, 13 + OUT]) for (const z of [-OUT, 10 + OUT]) b.box('paint', '#fbfaf7', x, GROUND, z, 0.14, TOP - GROUND, 0.14);

  // Gable roof with its ridge along x.
  const ridge = 9.9;
  const half = 5 + OUT;
  const slope = (ridge - TOP) / half;
  const angle = Math.atan(slope);
  const reach = half + 0.55;
  for (const s of [-1, 1]) {
    const y = ridge - (reach / 2) * slope;
    b.box('roof', '#fff', 6.5, y + 0.03, 5 + (s * reach) / 2, 14.3, 0.1, reach / Math.cos(angle) + 0.05, { rx: s * angle });
    b.box('paint', '#f4f1ea', 6.5, y - 0.05, 5 + (s * reach) / 2, 14.2, 0.07, reach / Math.cos(angle), { rx: s * angle });
    b.box('paint', '#e9e6df', 6.5, ridge - reach * slope - 0.1, 5 + s * reach, 14.35, 0.13, 0.1, { r: 0.03 });
  }
  b.box('roof', '#ddd', 6.5, ridge + 0.03, 5, 14.3, 0.1, 0.28, { r: 0.04 });
  for (const s of [-1, 1]) {
    const x = s < 0 ? -OUT : 13 + OUT;
    const pts = [[x, TOP, -OUT], [x, TOP, 10 + OUT], [x, ridge, 5]];
    if (s > 0) pts.reverse();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(6).fill(0), 2));
    g.computeVertexNormals();
    b.add('siding', wall, g);
    b.cyl('paint', '#fbfaf7', x, 7.3, 5, 0.42, 0.42, 0.08, { rz: Math.PI / 2, seg: 28 });
    b.cyl('gloss', '#41525c', x + s * 0.02, 7.3, 5, 0.33, 0.33, 0.08, { rz: Math.PI / 2, seg: 28 });
  }

  // Chimney behind the living-room fireplace.
  b.box('brick', '#fff', -0.42, GROUND, 7.05, 0.6, 10.6, 1.3);
  b.box('stone', '#fff', -0.42, 10.35, 7.05, 0.74, 0.12, 1.44);
  for (const z of [6.75, 7.35]) b.cyl('paint', '#b56a4c', -0.42, 10.47, z, 0.11, 0.13, 0.35);
  b.solid(-0.42, GROUND, 7.05, 0.6, 3, 1.3);

  // Front porch.
  b.box('deck', '#fff', 7.1, GROUND, 11.02, 3.4, 0.235, 1.8);
  b.box('deck', '#fff', 7.1, GROUND, 12.1, 2.0, 0.12, 0.36);
  for (const x of [5.6, 8.6]) {
    b.box('paint', '#fbfaf7', x, -0.02, 11.75, 0.13, 2.62, 0.13);
    b.box('paint', '#fbfaf7', x, -0.02, 11.75, 0.2, 0.2, 0.2);
    b.solid(x, GROUND, 11.75, 0.16, 2.8, 0.16);
  }
  b.box('paint', '#fbfaf7', 7.1, 2.6, 11.05, 3.4, 0.14, 1.75);
  b.box('roof', '#fff', 7.1, 2.86, 11.06, 3.7, 0.08, 2.05, { rx: 0.16 });
  b.box('siding', wall, 7.1, 2.7, 10.7, 3.3, 0.16, 1.0);
  b.cyl('metal', '#3a3a3a', 7.1, 2.42, 11.2, 0.01, 0.01, 0.2, { seg: 6 });
  b.lathe('bulb', '#fff', 7.1, 2.24, 11.2, [[0, 0], [0.08, 0.02], [0.11, 0.1], [0.08, 0.18], [0, 0.2]]);
  b.use(8.0, 1.1, 10.16, 0.3, 0.4, 0.16, () => (outside.on ? 'Porch light off' : 'Porch light on'), () => { outside.on = !outside.on; });
  b.box('gloss', '#fdfdfb', 8.0, 1.2, 10.135, 0.085, 0.13, 0.02, { r: 0.004 });

  // Back deck.
  b.box('deck', '#fff', 7.1, GROUND, -2.12, 6.4, 0.235, 4.0);
  b.box('deck', '#fff', 7.1, GROUND, -4.3, 2.4, 0.12, 0.36);
}

// Walkable surfaces. The player stands on the highest one within stepping reach.
export function groundHeight(x, z, feet) {
  let best = GROUND;
  const offer = (y) => { if (y <= feet + 0.45 && y > best) best = y; };
  const inside = x > HOUSE.x0 - OUT && x < HOUSE.x1 + OUT && z > HOUSE.z0 - OUT && z < HOUSE.z1 + OUT;
  const box = (x0, x1, z0, z1) => x > x0 && x < x1 && z > z0 && z < z1;
  if (box(5.4, 8.8, 10, 11.92) || box(3.9, 10.3, -4.12, 0)) offer(-0.015);
  if (box(6.1, 8.1, 11.9, 12.28) || box(5.9, 8.3, -4.48, -4.1)) offer(-0.13);
  if (!inside) return best;
  offer(0);
  const stairs = box(STAIR.x0 - IN, STAIR.x1, STAIR.z0, STAIR.z1);
  if (stairs) offer(((STAIR.z1 - z) / (STAIR.z1 - STAIR.z0)) * UP);
  else offer(UP);
  return best;
}

export function roomAt(rooms, x, y, z) {
  for (const r of Object.values(rooms)) {
    if (!r.outdoor && x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1 && Math.abs(y - r.y) < 1.5) return r;
  }
  return rooms.outside;
}

// Rooms that could be on screen. Indoors, a room behind a shut door is skipped.
export function visibleRooms(rooms, doors, here) {
  const all = Object.values(rooms);
  if (here.outdoor) return new Set(all);
  const seen = new Set([here, rooms.outside]);
  const links = [
    ...doors.filter((d) => d.t > 0).map((d) => d.rooms),
    ...DOORS.filter((d) => !d.into).map((d) => d.rooms),
    ['hall', 'landing'],
  ].filter((l) => !l.includes('outside'));
  for (let grew = true; grew;) {
    grew = false;
    for (const [a, b] of links) {
      if (seen.has(rooms[a]) === seen.has(rooms[b])) continue;
      seen.add(rooms[a]).add(rooms[b]);
      grew = true;
    }
  }
  return seen;
}
