import { groundHeight, GROUND, UP } from './house.js';
import { YARD } from './garden.js';

const RADIUS = 0.27;
const HEIGHT = 1.72;
const STEP = 0.42;
export const EYE = 1.6;

export class Player {
  constructor(colliders) {
    this.colliders = colliders;
    this.x = 7.1;
    this.y = -0.25;
    this.z = 15.5;
    this.yaw = 0; // 0 looks towards -z, at the front door
    this.pitch = -0.1;
    this.speed = 0;
    this.vx = 0;
    this.vz = 0;
    this.fall = 0;
    this.stride = 0;
    this.pace = 1;
    this.flying = false;
  }

  // Moves in small slices so a slow frame can never skip through a wall.
  walk(dir, dt) {
    if (this.flying) return this.fly(dir, dt);
    const pace = (2.0 + 1.4 * Math.max(0, Math.hypot(dir.x, dir.y) - 0.8) * 5) * this.pace;
    const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    const wantX = (dir.x * c + dir.y * s) * pace;
    const wantZ = (dir.y * c - dir.x * s) * pace;
    const k = 1 - Math.exp(-dt * 11);
    this.vx += (wantX - this.vx) * k;
    this.vz += (wantZ - this.vz) * k;
    const [x0, z0] = [this.x, this.z];
    const n = Math.max(1, Math.ceil((Math.hypot(this.vx, this.vz) * dt) / 0.08));
    for (let i = 0; i < n; i++) {
      this.x += (this.vx * dt) / n;
      this.z += (this.vz * dt) / n;
      this.push();
      this.settle(dt / n);
    }
    const moved = Math.hypot(this.x - x0, this.z - z0);
    this.speed = dt > 0 ? moved / dt : 0;
    const before = Math.floor(this.stride / 0.72);
    this.stride += moved;
    return Math.floor(this.stride / 0.72) !== before;
  }

  // Debug option: moves where the camera looks and ignores walls and gravity.
  fly(dir, dt) {
    const d = 4 * this.pace * dt;
    const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    const level = Math.cos(this.pitch);
    const within = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    this.x = within(this.x + (dir.x * c + dir.y * s * level) * d, YARD.x0 + 0.5, YARD.x1 - 0.5);
    this.z = within(this.z + (dir.y * c * level - dir.x * s) * d, YARD.z0 + 0.5, YARD.z1 - 0.5);
    this.y = within(this.y - dir.y * Math.sin(this.pitch) * d, GROUND, 14);
    this.speed = this.vx = this.vz = this.fall = 0;
    return false;
  }

  settle(dt) {
    const g = groundHeight(this.x, this.z, this.y);
    if (g >= this.y) {
      this.y += (g - this.y) * (1 - Math.exp(-dt * 22));
      this.fall = 0;
    } else {
      this.fall += 12 * dt;
      this.y = Math.max(g, this.y - this.fall * dt - (this.y - g) * (1 - Math.exp(-dt * 14)));
      if (this.y === g) this.fall = 0;
    }
  }

  push() {
    // Two passes settle corners where two walls meet.
    for (let pass = 0; pass < 2; pass++) {
      for (const c of this.colliders) {
        if (!c.on) continue;
        const { min, max } = c.box;
        if (max.y <= this.y + STEP || min.y >= this.y + HEIGHT) continue;
        const nx = Math.max(min.x, Math.min(this.x, max.x));
        const nz = Math.max(min.z, Math.min(this.z, max.z));
        const dx = this.x - nx;
        const dz = this.z - nz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= RADIUS * RADIUS) continue;
        if (d2 > 1e-9) {
          const d = Math.sqrt(d2);
          this.x = nx + (dx / d) * RADIUS;
          this.z = nz + (dz / d) * RADIUS;
        } else {
          // Centre is inside the box: leave by the nearest side.
          const out = [[this.x - min.x, 'x', min.x - RADIUS], [max.x - this.x, 'x', max.x + RADIUS], [this.z - min.z, 'z', min.z - RADIUS], [max.z - this.z, 'z', max.z + RADIUS]];
          out.sort((a, b) => a[0] - b[0]);
          this[out[0][1]] = out[0][2];
        }
      }
    }
  }

  surface(room) {
    if (room.outdoor) return this.y < -0.2 ? 'grass' : 'wood';
    return ['checker', 'slate', 'whiteTile'].includes(room.floor[0]) ? 'tile' : 'wood';
  }

  get upstairs() { return this.y > UP / 2; }
}
