import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { Builder } from './builder.js';
import { Materials } from './materials.js';
import { makeTextures } from './textures.js';
import { buildHouse, makeRooms, roomAt, visibleRooms } from './house.js';
import { furnish } from './furniture.js';
import { buildGarden, makeSky } from './garden.js';
import { Controls } from './controls.js';
import { EYE, Player } from './player.js';
import { Sound } from './audio.js';
import { gunModel, Shotgun } from './shotgun.js';
import { debugMenu } from './debug.js';
import { loadSettings } from './settings.js';
import { Updates } from './updates.js';

const $ = (id) => document.getElementById(id);
const REACH = 2.5;
const AVATAR_LAYER = 1; // only the mirror sees the player's body

const TIMES = {
  day: { label: 'Day', sun: [0.52, 0.62, 0.59], sunCol: '#fff1d8', power: 3.6, top: '#3f86d6', low: '#cfe4f2', sky: '#cfe2f5', skyPower: 1.0, ground: '#7d8a5c', night: 0, exposure: 0.98 },
  evening: { label: 'Evening', sun: [-0.8, 0.24, 0.55], sunCol: '#ff9a4d', power: 2.7, top: '#41568f', low: '#ffb98a', sky: '#d9a5a0', skyPower: 0.8, ground: '#8a7a5c', night: 0.12, exposure: 1.05 },
  night: { label: 'Night', sun: [0.45, 0.6, 0.66], sunCol: '#8fa8dc', power: 0.38, top: '#050a1c', low: '#1b2747', sky: '#4a639c', skyPower: 0.17, ground: '#141a22', night: 1, exposure: 1.2 },
};
const ORDER = ['day', 'evening', 'night'];

function prepare() {
  const t = {};
  for (const [k, v] of Object.entries(TIMES)) {
    t[k] = { ...v, sun: new THREE.Vector3(...v.sun).normalize() };
    for (const c of ['sunCol', 'top', 'low', 'sky', 'ground']) t[k][c] = new THREE.Color(v[c]);
  }
  return t;
}

class Game {
  constructor(renderer) {
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog('#cfe4f2', 34, 190);
    this.camera = new THREE.PerspectiveCamera(68, 1, 0.06, 320);
    this.camera.rotation.order = 'YXZ';
    this.sound = new Sound();
    this.settings = loadSettings();
    this.rooms = makeRooms();
    this.builder = new Builder(this.scene, new Materials(makeTextures()));
    const house = buildHouse(this.builder, this.rooms, this.sound);
    this.doors = house.doors;
    this.glass = house.glass;
    this.mirrorInfo = furnish(this.builder, this.rooms, this.sound).mirror;
    buildGarden(this.builder, this.rooms, this.sound);
    this.builder.flush();
    this.sky = makeSky();
    this.scene.add(this.sky);

    this.sun = new THREE.DirectionalLight('#fff', 1);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -19, right: 19, top: 17, bottom: -17, near: 1, far: 90 });
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.025;
    this.scene.add(this.sun, this.sun.target);
    this.sun.target.position.set(6.5, 0, 4.5);

    this.player = new Player(this.builder.colliders);
    this.walls = this.builder.colliders.filter((c) => c.wall);
    this.makeAvatar();
    this.makeMirror();
    this.gun = new Shotgun(this);

    this.times = prepare();
    this.time = 'day';
    this.light = { ...this.times.day };
    for (const c of ['sun', 'sunCol', 'top', 'low', 'sky', 'ground']) this.light[c] = this.times.day[c].clone();
    this.from = null;
    this.blend = 1;
    this.applyLight(0);

    this.clock = 0;
    this.near = (room) => room === this.room || Math.hypot(this.player.x - room.lamp.x, this.player.z - room.lamp.z) < 9;
    this.ray = new THREE.Raycaster();
    this.applySettings();
    renderer.shadowMap.needsUpdate = true;
  }

  applySettings() {
    const s = this.settings;
    this.player.pace = s.speed;
    this.player.flying = s.fly;
    this.sun.castShadow = s.shadows;
    this.renderer.shadowMap.needsUpdate = true;
    // 0 means automatic: start sharp, and let tune() lower it if needed.
    if (s.resolution !== this.resolution) {
      this.resolution = s.resolution;
      this.scale = s.resolution || Math.min(window.devicePixelRatio || 1, 2);
    }
    this.resize();
  }

  goTo(room) {
    const [x, z, yaw] = SPOTS[room.id];
    Object.assign(this.player, { x, z, yaw, y: room.outdoor ? -0.25 : room.y, pitch: -0.14, vx: 0, vz: 0, fall: 0 });
  }

  makeAvatar() {
    const b = this.builder;
    b.room = this.rooms.bath;
    this.avatar = b.part(() => {
      const [skin, hair, top, jeans] = ['#e0ac86', '#5a3a28', '#d9a441', '#3d5670'];
      b.ball('paint', skin, 0, 1.58, 0, 0.115, { sy: 1.2 });
      b.ball('paint', hair, 0, 1.63, 0.025, 0.125, { sy: 1.08 });
      b.cyl('paint', skin, 0, 1.36, 0, 0.048, 0.055, 0.12);
      b.box('fabric', top, 0, 0.88, 0, 0.42, 0.52, 0.23, { r: 0.09 });
      for (const s of [-1, 1]) {
        b.ball('gloss', '#2b2b2b', s * 0.042, 1.59, -0.105, 0.014, { seg: 10 });
        b.box('fabric', jeans, s * 0.1, 0.06, 0, 0.17, 0.86, 0.19, { r: 0.06 });
        b.box('gloss', '#f4f1ea', s * 0.1, 0, -0.04, 0.12, 0.08, 0.28, { r: 0.035 });
      }
      // Both hands hold the shotgun.
      b.tube('fabric', top, [[0.2, 1.33, 0], [0.31, 1.1, 0.0], [0.22, 0.98, -0.15]], 0.052);
      b.tube('fabric', top, [[-0.2, 1.33, 0], [-0.3, 1.12, -0.2], [-0.12, 1.12, -0.4]], 0.052);
      b.ball('paint', skin, 0.21, 0.98, -0.18, 0.05, { seg: 12 });
      b.ball('paint', skin, -0.09, 1.14, -0.44, 0.05, { seg: 12 });
      b.at(0.2, 1.02, -0.2, 0, () => {
        const m = b.m;
        b.m = m.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.55, 0.75, 0)));
        gunModel(b);
        b.m = m;
      });
      b.box('paint', '#b96a5a', 0, 1.515, -0.112, 0.05, 0.01, 0.015, { r: 0.004 });
    });
    this.avatar.traverse((o) => {
      o.layers.set(AVATAR_LAYER);
      o.castShadow = false;
    });
  }

  makeMirror() {
    const { matrix, w, h } = this.mirrorInfo;
    this.mirror = new Reflector(new THREE.PlaneGeometry(w, h), { textureWidth: 640, textureHeight: 480, color: '#c9d2d2', multisample: 2 });
    this.mirror.applyMatrix4(matrix);
    this.mirror.getReflectionCamera?.(this.camera).layers.set(0);
    this.mirror.getReflectionCamera?.(this.camera).layers.enable(AVATAR_LAYER);
    this.scene.add(this.mirror);
    // Cheap stand-in when the player is too far away to see a reflection.
    this.fakeMirror = new THREE.Mesh(this.mirror.geometry, new THREE.MeshBasicMaterial({ color: '#8fa3a6' }));
    this.fakeMirror.applyMatrix4(matrix);
    this.scene.add(this.fakeMirror);
  }

  setTime(name) {
    this.time = name;
    this.from = { ...this.light };
    for (const c of ['sun', 'sunCol', 'top', 'low', 'sky', 'ground']) this.from[c] = this.light[c].clone();
    this.blend = 0;
    for (const r of Object.values(this.rooms)) r.on = name !== 'day';
  }

  nextTime() { this.setTime(ORDER[(ORDER.indexOf(this.time) + 1) % ORDER.length]); }

  applyLight(dt) {
    const L = this.light;
    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + dt / 1.6);
      const k = this.blend * this.blend * (3 - 2 * this.blend);
      const to = this.times[this.time];
      for (const c of ['sunCol', 'top', 'low', 'sky', 'ground']) L[c].lerpColors(this.from[c], to[c], k);
      L.sun.lerpVectors(this.from.sun, to.sun, k).normalize();
      for (const c of ['power', 'skyPower', 'night', 'exposure']) L[c] = THREE.MathUtils.lerp(this.from[c], to[c], k);
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.sun.color.copy(L.sunCol);
    this.sun.intensity = L.power;
    this.sun.position.copy(this.sun.target.position).addScaledVector(L.sun, 45);
    this.scene.fog.color.copy(L.low);
    this.renderer.toneMappingExposure = L.exposure;
    const s = this.sky.material.uniforms;
    s.top.value.copy(L.top);
    s.low.value.copy(L.low);
    s.sun.value.copy(L.sun);
    s.sunCol.value.copy(L.sunCol);
    s.night.value = L.night;
    this.glass.opacity = 0.1 * (1 - L.night * 0.8);

    for (const r of Object.values(this.rooms)) {
      r.level += ((r.on ? 1 : 0) - r.level) * (dt ? 1 - Math.exp(-dt * 12) : 1);
      const lit = r.level * r.power;
      const u = r.uniforms;
      u.uLampCol.value[0].copy(r.lampColor).multiplyScalar(lit * (r.outdoor ? 1.0 : 1.35));
      r.bulb.color.set('#d8d2c6').multiplyScalar(0.12 + 0.6 * L.skyPower).lerp(BULB_ON, r.level);
      if (r.outdoor) {
        u.uAmbient.value.copy(L.sky).multiplyScalar(L.skyPower * 0.82);
        u.uGround.value.copy(L.ground).multiplyScalar(0.25 + L.skyPower * 0.75);
      } else {
        u.uSky.value.copy(L.sky).multiplyScalar(L.skyPower * 1.5);
        // Light that has bounced around the room.
        const open = 0.3 + Math.min(0.18, r.daylight * 0.04);
        u.uAmbient.value.copy(L.sky).lerp(BOUNCE, 0.7).multiplyScalar(L.skyPower * open * 1.25);
        AMB.copy(r.lampColor).multiplyScalar(lit * 0.3);
        u.uAmbient.value.add(AMB);
      }
      if (r === this.room && this.gun?.glow) u.uAmbient.value.add(AMB.set('#ffb35c').multiplyScalar(this.gun.glow * 0.7));
    }
  }

  // What the ray points at, if it is close enough and no wall is in the way.
  pick(ndc) {
    this.camera.updateMatrixWorld();
    this.ray.setFromCamera(ndc, this.camera);
    const { ray } = this.ray;
    let best = null;
    let bestD = REACH;
    for (const it of this.builder.interactables) {
      if (!ray.intersectBox(it.box, HIT)) continue;
      const d = HIT.distanceTo(ray.origin);
      if (d < bestD) {
        bestD = d;
        best = it;
      }
    }
    if (!best) return null;
    for (const w of this.walls) {
      if (w.on && ray.intersectBox(w.box, HIT) && HIT.distanceTo(ray.origin) < bestD - 0.2) return null;
    }
    return best;
  }

  update(dt, dir, look) {
    this.clock += dt;
    const p = this.player;
    const k = 0.0052 * this.settings.look;
    p.yaw -= look.x * k;
    p.pitch = THREE.MathUtils.clamp(p.pitch - look.y * k * (this.settings.invert ? -1 : 1), -1.35, 1.35);
    const stepped = p.walk(dir, dt);
    const room = roomAt(this.rooms, p.x, p.y, p.z);
    if (room !== this.room) {
      this.room = room;
      this.onRoom?.(room.name);
    }
    if (stepped) this.sound.step(p.surface(room));
    const bob = !this.settings.bob ? 0 : Math.sin((p.stride / 0.72) * Math.PI) ** 2 * 0.028 * Math.min(1, p.speed / 2);
    this.camera.position.set(p.x, p.y + EYE + bob, p.z);
    this.camera.rotation.set(p.pitch, p.yaw, 0);

    for (const d of this.doors) if (d.update(dt)) this.renderer.shadowMap.needsUpdate = true;
    this.cull(room);
    this.applyLight(dt);
    for (const u of this.builder.updaters) u(this.clock, dt, this.near);
    this.sky.material.uniforms.t.value = this.clock;
    this.sound.update(p, dt, room.outdoor, this.light.night > 0.5);

    const real = room.id === 'bath';
    this.mirror.visible = real;
    this.fakeMirror.visible = !real;
    this.avatar.visible = real;
    if (real) {
      this.avatar.position.set(p.x, p.y, p.z);
      this.avatar.rotation.y = p.yaw;
    }
    this.gun.update(dt, room, p);
    this.camera.rotation.x += this.gun.kick * 0.05;
    this.target = this.pick(CENTRE);
  }

  cull(here) {
    const seen = visibleRooms(this.rooms, this.doors, here);
    const key = [...seen].map((r) => r.id).sort().join();
    if (key === this.seen) return;
    this.seen = key;
    for (const r of Object.values(this.rooms)) for (const m of r.meshes) m.visible = seen.has(r);
    this.renderer.shadowMap.needsUpdate = true;
  }

  render() { this.renderer.render(this.scene, this.camera); }

  resize() {
    const [w, h] = [window.innerWidth, window.innerHeight];
    this.renderer.setPixelRatio(this.scale);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // The setting is the width of the view on a tall screen. Height follows from it,
    // within limits, so short phones do not get a stretched picture.
    const tall = 2 * Math.atan(Math.tan((this.settings.fov * Math.PI) / 360) / this.camera.aspect);
    this.camera.fov = THREE.MathUtils.clamp((tall * 180) / Math.PI, 40, w > h ? 66 : 108);
    // With the debug menu open, centre the view in the part still showing.
    if (this.covered) this.camera.setViewOffset(w, h, 0, h * this.covered * 0.5, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  // Lowers the resolution on slow phones until walking feels smooth.
  tune(dt) {
    this.slow = this.slow ?? { t: 0, n: 0 };
    const s = this.slow;
    s.t += dt;
    s.n += 1;
    if (s.t < 2) return;
    const fps = s.n / s.t;
    this.fps = fps;
    if (!this.resolution && fps < 42 && this.scale > 0.8) {
      this.scale = Math.max(0.75, this.scale * 0.85);
      this.resize();
    }
    this.slow = { t: 0, n: 0 };
  }
}

// Where the debug menu puts the player: x, z and the way to face.
const SPOTS = {
  outside: [7.1, 15.5, 0], living: [4.6, 9.3, 0.75], study: [4.3, 1.7, 1.7], hall: [7.0, 8.9, 0],
  utility: [8.6, 1.6, -1.57], kitchen: [8.5, 6.6, -1.2], bedroom: [4.5, 8.9, 0.7], kids: [4.5, 1.6, 2.1],
  landing: [7.0, 1.3, 3.14], bath: [8.8, 1.9, -1.8], music: [8.6, 6.1, -0.9],
};
const BULB_ON = new THREE.Color('#fff0d2').multiplyScalar(2.2);
const BOUNCE = new THREE.Color('#fff4e4');
const AMB = new THREE.Color();
const HIT = new THREE.Vector3();
const CENTRE = new THREE.Vector2(0, 0);

function boot() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    $('status').textContent = '3D graphics are not available. Update "Android System WebView" in the Play Store and try again.';
    return;
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.NeutralToneMapping;

  const game = new Game(renderer);
  const use = (it) => {
    if (!it) return;
    game.sound.start();
    it.action();
  };
  const controls = new Controls($('view'), $('stick'), (x, y) => {
    if (playing) use(game.pick(new THREE.Vector2((x / window.innerWidth) * 2 - 1, 1 - (y / window.innerHeight) * 2)));
  });

  const updates = new Updates($('update'));
  const showTime = () => {
    const next = ORDER[(ORDER.indexOf(game.time) + 1) % ORDER.length];
    $('time').dataset.time = game.time;
    $('time').setAttribute('aria-label', `Change to ${TIMES[next].label.toLowerCase()}`);
  };
  const menu = debugMenu($('menu'), game, game.settings, { onTime: showTime, updates });
  $('debug').addEventListener('click', () => (menu.isOpen ? menu.close() : menu.open()));
  // The Android back button closes the menu first. Returns whether it did.
  window.gameBack = () => {
    const was = menu.isOpen;
    menu.close();
    return was;
  };

  let playing = false;
  let label = '';
  let fade;
  game.onRoom = (name) => {
    const el = $('room');
    el.textContent = name;
    el.classList.add('on');
    clearTimeout(fade);
    fade = setTimeout(() => el.classList.remove('on'), 2200);
  };
  $('use').addEventListener('click', () => use(game.target));
  const shoot = () => {
    if (!playing) return;
    game.sound.start();
    game.gun.fire();
  };
  // Fires on touch, not on release, so it feels instant.
  $('fire').addEventListener('pointerdown', shoot);
  $('fire').addEventListener('click', (e) => { if (e.detail === 0) shoot(); });
  $('time').addEventListener('click', () => {
    game.nextTime();
    game.sound.click();
    showTime();
  });
  $('mute').addEventListener('click', () => {
    const m = !game.sound.muted;
    game.sound.mute(m);
    $('mute').classList.toggle('off', m);
    $('mute').setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off');
  });
  $('start').addEventListener('click', () => {
    playing = true;
    game.gun.ready = true;
    game.sound.start();
    game.sound.resume();
    document.body.classList.add('playing');
    game.onRoom(game.room.name);
    setTimeout(() => $('help').classList.add('gone'), 9000);
  });
  window.addEventListener('keydown', (e) => {
    if (e.repeat || !playing) return;
    if (e.code === 'KeyE') use(game.target);
    if (e.code === 'KeyF') shoot();
    if (e.code === 'KeyT') $('time').click();
  });
  window.addEventListener('resize', () => game.resize());
  $('view').addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    location.reload();
  });
  // Called by the Android activity too, because WebView keeps running when hidden.
  window.gamePause = (hidden) => {
    controls.reset();
    if (hidden) game.sound.suspend();
    else game.sound.resume();
  };
  document.addEventListener('visibilitychange', () => window.gamePause(document.hidden));

  const step = (dt) => {
    $('fire').hidden = !game.settings.gun;
    game.update(dt, playing ? controls.direction() : { x: 0, y: 0 }, playing ? controls.takeLook(dt) : { x: 0, y: 0 });
    const text = playing && game.target ? game.target.label() : '';
    if (text !== label) {
      label = text;
      $('use').classList.toggle('on', !!text);
      if (text) $('use').firstElementChild.textContent = text;
    }
  };
  let statsAt = 0;
  const showStats = (now) => {
    $('stats').hidden = !game.settings.stats || !playing;
    if ($('stats').hidden || now - statsAt < 250) return;
    statsAt = now;
    const p = game.player;
    const i = renderer.info.render;
    $('stats').textContent = [
      `${Math.round(game.fps ?? 0)} fps`,
      `${renderer.domElement.width} × ${renderer.domElement.height} px`,
      `${i.calls} draws, ${Math.round(i.triangles / 1000)}k triangles`,
      `x ${p.x.toFixed(1)}  y ${p.y.toFixed(1)}  z ${p.z.toFixed(1)}`,
    ].join('\n');
  };
  let last = performance.now();
  const frame = (now) => {
    const real = Math.max(0, (now - last) / 1000); // the first frame can be dated before `last`
    const dt = Math.min(0.1, real);
    last = now;
    step(dt);
    game.render();
    if (playing && !document.hidden) game.tune(real);
    showStats(now);
  };
  showTime();
  step(0);
  game.render();
  document.body.classList.add('ready');
  renderer.setAnimationLoop(frame);
  updates.check();
  window.game = Object.assign(game, { step, controls, loop: (on) => renderer.setAnimationLoop(on ? frame : null) });
}

// Let the loading screen paint before the heavy work starts.
requestAnimationFrame(() => setTimeout(() => {
  try {
    boot();
  } catch (e) {
    console.error(e);
    $('status').textContent = `Could not start: ${e.message}`;
  }
}, 30));
