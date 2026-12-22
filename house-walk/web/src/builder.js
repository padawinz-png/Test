// Collects simple shapes and merges them into one mesh per room and material.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { blobTexture } from './textures.js';

const boxCache = new Map();

export class Builder {
  constructor(scene, materials) {
    this.scene = scene;
    this.materials = materials;
    this.batches = new Map();
    this.room = null;
    this.m = new THREE.Matrix4();
    this.colliders = [];
    this.interactables = [];
    this.updaters = [];
    this.blobs = new Map();
    this.blob = new THREE.MeshBasicMaterial({
      map: blobTexture(), color: 0, transparent: true, opacity: 0.5, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
  }

  // Runs `fn` with a local origin at (x, y, z), turned `turns` quarter turns.
  at(x, y, z, turns, fn) {
    const saved = this.m;
    this.m = saved.clone().multiply(new THREE.Matrix4().makeRotationY((turns * Math.PI) / 2)
      .setPosition(x, y, z));
    fn();
    this.m = saved;
  }

  // Runs `fn` and returns what it built as a separate group that can move.
  // The group's origin is the current local origin.
  part(fn) {
    const saved = [this.batches, this.m];
    const group = new THREE.Group();
    group.applyMatrix4(this.m);
    this.batches = new Map();
    this.m = new THREE.Matrix4();
    fn(group);
    this.flush(group);
    [this.batches, this.m] = saved;
    this.scene.add(group);
    return group;
  }

  add(mat, color, geometry, matrix, map, keepUv) {
    let g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(g.attributes)) {
      if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    }
    const n = g.attributes.position.count;
    const size = map || keepUv ? 0 : this.materials.uvSize(mat);
    if (size) {
      const { position: p, normal: q, uv } = g.attributes;
      for (let i = 0; i < n; i++) {
        const ax = Math.abs(q.getX(i));
        const ay = Math.abs(q.getY(i));
        const az = Math.abs(q.getZ(i));
        const x = p.getX(i);
        const y = p.getY(i);
        const z = p.getZ(i);
        if (ay > ax && ay > az) uv.setXY(i, x / size, z / size);
        else if (ax > az) uv.setXY(i, z / size, y / size);
        else uv.setXY(i, x / size, y / size);
      }
    }
    g.applyMatrix4(matrix ? this.m.clone().multiply(matrix) : this.m);
    const c = new THREE.Color(color);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const material = this.materials.get(mat, this.room, map);
    if (!this.batches.has(material)) this.batches.set(material, []);
    this.batches.get(material).push(g);
  }

  flush(parent = this.scene) {
    for (const [material, list] of this.batches) {
      const mesh = new THREE.Mesh(mergeGeometries(list), material);
      const see = material.transparent;
      mesh.castShadow = !see;
      mesh.receiveShadow = !see;
      if (see) mesh.renderOrder = 1;
      parent.add(mesh);
      if (parent !== this.scene) continue;
      material.userData.room.meshes.push(mesh);
      // Where each shape sits in the merged mesh, so shots can skip most of it.
      let start = 0;
      mesh.userData.pieces = list.map((g) => {
        g.computeBoundingBox();
        const piece = { box: g.boundingBox, start, end: start + g.attributes.position.count };
        start = piece.end;
        return piece;
      });
    }
    this.batches.clear();
  }

  // Box standing on `y`, centred on x and z. `o.r` rounds the edges.
  box(mat, color, x, y, z, w, h, d, o = {}) {
    const r = o.r ? Math.min(o.r, w / 2.01, h / 2.01, d / 2.01) : 0;
    const key = `${w}|${h}|${d}|${r}`;
    let g = boxCache.get(key);
    if (!g) {
      g = r ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d);
      boxCache.set(key, g);
    }
    this.add(mat, color, g, pose(x, y + h / 2, z, o), o.map);
  }

  cyl(mat, color, x, y, z, top, bottom, h, o = {}) {
    this.add(mat, color, new THREE.CylinderGeometry(top, bottom, h, o.seg ?? 18, 1, o.open ?? false),
      pose(x, y + h / 2, z, o));
  }

  ball(mat, color, x, y, z, r, o = {}) {
    this.add(mat, color, new THREE.SphereGeometry(r, o.seg ?? 16, Math.round((o.seg ?? 16) * 0.7)), pose(x, y, z, o));
  }

  // Spun profile: `pts` is a list of [radius, height].
  lathe(mat, color, x, y, z, pts, o = {}) {
    this.add(mat, color, new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), o.seg ?? 20), pose(x, y, z, o));
  }

  tube(mat, color, pts, r) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    this.add(mat, color, new THREE.TubeGeometry(curve, pts.length * 6, r, 8));
  }

  // Axis-aligned rectangle facing `sign` along `axis`. For x and z planes the
  // ranges are (horizontal, vertical); for y planes they are (x, z).
  rect(mat, color, axis, pos, sign, a0, a1, b0, b1) {
    if (a1 - a0 < 1e-4 || b1 - b0 < 1e-4) return;
    const p = (a, b) => (axis === 'x' ? [pos, b, a] : axis === 'z' ? [a, b, pos] : [a, pos, b]);
    let c = [p(a0, b0), p(a1, b0), p(a1, b1), p(a0, b1)];
    const flip = axis === 'z' ? sign < 0 : sign > 0;
    if (flip) c = [c[1], c[0], c[3], c[2]];
    const g = new THREE.BufferGeometry();
    const order = [0, 1, 2, 0, 2, 3];
    g.setAttribute('position', new THREE.Float32BufferAttribute(order.flatMap((i) => c[i]), 3));
    const n = axis === 'x' ? [sign, 0, 0] : axis === 'z' ? [0, 0, sign] : [0, sign, 0];
    g.setAttribute('normal', new THREE.Float32BufferAttribute(order.flatMap(() => n), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(0), 2));
    this.add(mat, color, g);
  }

  // Flat picture (rug, painting) using its own texture. Faces +z, or up if `flat`.
  picture(map, x, y, z, w, h, flat = false) {
    this.add('paint', '#fff', new THREE.PlaneGeometry(w, h), pose(x, y, z, flat ? { rx: -Math.PI / 2 } : {}), map);
  }

  shadow(x, z, w, d, y = 0.012) {
    const g = new THREE.PlaneGeometry(w + 0.3, d + 0.3).toNonIndexed();
    g.applyMatrix4(this.m.clone().multiply(pose(x, y, z, { rx: -Math.PI / 2 })));
    // One copy of the material per room, so rooms can be hidden separately.
    let blob = this.blobs.get(this.room);
    if (!blob) {
      blob = this.blob.clone();
      blob.userData.room = this.room;
      this.blobs.set(this.room, blob);
    }
    if (!this.batches.has(blob)) this.batches.set(blob, []);
    this.batches.get(blob).push(g);
  }

  // Blocks the player inside a box standing on `y`.
  solid(x, y, z, w, h, d, o = {}) {
    const box = new THREE.Box3(new THREE.Vector3(x - w / 2, y, z - d / 2), new THREE.Vector3(x + w / 2, y + h, z + d / 2));
    box.applyMatrix4(this.m);
    const c = { box, on: true, wall: o.wall ?? false };
    this.colliders.push(c);
    return c;
  }

  // Furniture footprint: blocks the player and draws the contact shadow.
  footprint(x, z, w, d, h) {
    this.shadow(x, z, w, d);
    return this.solid(x, 0, z, w, h, d);
  }

  // Something the player can use. `label` may be a function.
  use(x, y, z, w, h, d, label, action) {
    const box = new THREE.Box3(new THREE.Vector3(x - w / 2, y, z - d / 2), new THREE.Vector3(x + w / 2, y + h, z + d / 2));
    box.applyMatrix4(this.m);
    const it = { box, label, action };
    this.interactables.push(it);
    return it;
  }
}

function pose(x, y, z, o) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)),
    new THREE.Vector3(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1),
  );
}
