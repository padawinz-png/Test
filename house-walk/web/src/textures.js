// Every texture is painted on a canvas at start-up, so the app ships no image files.
import * as THREE from 'three';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w, h, draw, seed = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h, rng(seed));
  return c;
}

export function toTexture(c, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const tex = (size, draw, seed) => toTexture(canvas(size, size, draw, seed));
const grey = (v, a = 1) => `rgba(${v},${v},${v},${a})`;

// Adds fine per-pixel noise so flat colours do not look like plastic.
function grain(g, w, h, r, amount) {
  const d = g.getImageData(0, 0, w, h);
  for (let i = 0; i < d.data.length; i += 4) {
    const n = (r() - 0.5) * amount;
    d.data[i] += n;
    d.data[i + 1] += n;
    d.data[i + 2] += n;
  }
  g.putImageData(d, 0, 0);
}

function plank(g, r, x, y, w, h, base, vary) {
  const k = 1 + (r() - 0.5) * vary;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = `rgb(${base.map((c) => Math.min(255, c * k)).join(',')})`;
  g.fillRect(x, y, w, h);
  const lines = Math.round(w / 3);
  for (let i = 0; i < lines; i++) {
    const lx = x + r() * w;
    const bend = (r() - 0.5) * 8;
    g.strokeStyle = r() < 0.6 ? `rgba(50,25,5,${0.04 + r() * 0.1})` : `rgba(255,225,180,${r() * 0.09})`;
    g.lineWidth = 0.6 + r() * 1.8;
    g.beginPath();
    g.moveTo(lx, y);
    g.bezierCurveTo(lx + bend, y + h * 0.3, lx - bend, y + h * 0.7, lx, y + h);
    g.stroke();
  }
  g.restore();
}

function planks(cols, base, vary, gap) {
  return (g, w, h, r) => {
    const pw = w / cols;
    for (let i = 0; i < cols; i++) {
      const cut = Math.floor(r() * h);
      const len = h * (0.45 + r() * 0.15);
      // Draw twice, one tile apart, so the joints wrap without a seam.
      const parts = [[cut, len], [cut + len, h - len]];
      for (const [y, l] of parts) {
        const seed = Math.floor(r() * 1e9);
        for (const off of [0, -h]) plank(g, rng(seed), i * pw, y + off, pw, l, base, vary);
        g.fillStyle = gap;
        g.fillRect(i * pw, y % h, pw, 2);
      }
      g.fillStyle = gap;
      g.fillRect(i * pw, 0, 1.6, h);
    }
    grain(g, w, h, r, 9);
  };
}

function tiles(n, a, b, grout, noise = 8) {
  return (g, w, h, r) => {
    g.fillStyle = grout;
    g.fillRect(0, 0, w, h);
    const s = w / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const c = (x + y) % 2 ? a : b;
        const k = 1 + (r() - 0.5) * 0.06;
        g.fillStyle = `rgb(${c.map((v) => Math.min(255, v * k)).join(',')})`;
        g.fillRect(x * s + 1.5, y * s + 1.5, s - 3, s - 3);
      }
    }
    grain(g, w, h, r, noise);
  };
}

function bricks(rows, cols, colours, mortar, inset) {
  return (g, w, h, r) => {
    g.fillStyle = mortar;
    g.fillRect(0, 0, w, h);
    const bh = h / rows;
    const bw = w / cols;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const c = colours[Math.floor(r() * colours.length)];
        const k = 0.88 + r() * 0.24;
        g.fillStyle = `rgb(${c.map((v) => Math.min(255, v * k)).join(',')})`;
        const px = (x + (y % 2) / 2) * bw;
        for (const off of [0, -w]) g.fillRect(px + off + inset, y * bh + inset, bw - inset * 2, bh - inset * 2);
      }
    }
    grain(g, w, h, r, 22);
  };
}

export function makeTextures() {
  return {
    oak: tex(512, planks(5, [196, 148, 98], 0.24, 'rgba(60,32,12,.75)'), 3),
    darkOak: tex(512, planks(5, [134, 88, 56], 0.26, 'rgba(30,14,4,.8)'), 4),
    wood: tex(256, planks(1, [255, 246, 232], 0.02, 'rgba(0,0,0,0)'), 5),
    deck: tex(512, planks(7, [168, 132, 100], 0.2, 'rgba(30,20,12,.95)'), 6),
    checker: tex(512, tiles(4, [232, 230, 224], [92, 104, 112], '#8d8c88'), 7),
    slate: tex(512, tiles(4, [148, 150, 152], [160, 161, 161], '#77787a', 14), 8),
    whiteTile: tex(512, tiles(8, [240, 244, 244], [234, 240, 241], '#b9c2c4', 4), 9),
    subway: tex(512, bricks(10, 5, [[242, 244, 242], [236, 240, 238]], '#b4bab8', 2), 10),
    brick: tex(512, bricks(12, 5, [[158, 82, 62], [172, 94, 70], [140, 70, 54], [180, 108, 84]], '#b8aea2', 3), 11),
    stone: tex(512, bricks(7, 4, [[142, 138, 132], [160, 156, 148], [124, 122, 118]], '#8a867e', 4), 12),
    roof: tex(512, (g, w, h, r) => {
      bricks(12, 8, [[84, 72, 74], [96, 82, 82], [72, 64, 68]], '#3c3438', 1.5)(g, w, h, r);
      for (let i = 0; i < 12; i++) {
        const s = g.createLinearGradient(0, (i * h) / 12, 0, ((i + 1) * h) / 12);
        s.addColorStop(0, 'rgba(0,0,0,.42)');
        s.addColorStop(0.5, 'rgba(0,0,0,0)');
        g.fillStyle = s;
        g.fillRect(0, (i * h) / 12, w, h / 12);
      }
    }, 13),
    siding: tex(256, (g, w, h, r) => {
      const n = 8;
      for (let i = 0; i < n; i++) {
        const s = g.createLinearGradient(0, (i * h) / n, 0, ((i + 1) * h) / n);
        s.addColorStop(0, grey(178));
        s.addColorStop(0.12, grey(236));
        s.addColorStop(1, grey(252));
        g.fillStyle = s;
        g.fillRect(0, (i * h) / n, w, h / n + 1);
      }
      grain(g, w, h, r, 6);
    }, 14),
    plaster: tex(256, (g, w, h, r) => {
      g.fillStyle = grey(248);
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) {
        g.fillStyle = grey(r() < 0.5 ? 236 : 255, 0.16);
        g.fillRect(r() * w, r() * h, 6 + r() * 26, 1 + r() * 3);
      }
      grain(g, w, h, r, 5);
    }, 15),
    wallpaper: tex(256, (g, w, h, r) => {
      g.fillStyle = grey(248);
      g.fillRect(0, 0, w, h);
      g.fillStyle = grey(226);
      for (let i = 0; i < 4; i++) g.fillRect((i * w) / 4, 0, w / 8, h);
      grain(g, w, h, r, 4);
    }, 16),
    stars: tex(256, (g, w, h, r) => {
      g.fillStyle = grey(246);
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9; i++) {
        const x = ((i % 3) + 0.5 + (r() - 0.5) * 0.4) * (w / 3);
        const y = (Math.floor(i / 3) + 0.5 + (r() - 0.5) * 0.4) * (h / 3);
        const s = 7 + r() * 6;
        g.fillStyle = 'rgba(255,205,96,.9)';
        g.beginPath();
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
          const q = k % 2 ? s * 0.45 : s;
          g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
        }
        g.fill();
      }
    }, 17),
    fabric: tex(128, (g, w, h, r) => {
      g.fillStyle = grey(240);
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < w; i += 4) {
        g.fillStyle = grey(200, 0.35);
        g.fillRect(i, 0, 1.4, h);
        g.fillRect(0, i, w, 1.4);
      }
      grain(g, w, h, r, 20);
    }, 18),
    carpet: tex(256, (g, w, h, r) => {
      g.fillStyle = grey(236);
      g.fillRect(0, 0, w, h);
      grain(g, w, h, r, 58);
    }, 19),
    marble: tex(512, (g, w, h, r) => {
      g.fillStyle = '#eeedeb';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 22; i++) {
        g.strokeStyle = `rgba(120,124,132,${0.05 + r() * 0.2})`;
        g.lineWidth = 0.6 + r() * 3.5;
        g.beginPath();
        let x = r() * w;
        let y = r() * h;
        g.moveTo(x, y);
        for (let k = 0; k < 7; k++) {
          x += (r() - 0.25) * 110;
          y += (r() - 0.4) * 90;
          g.lineTo(x, y);
        }
        g.stroke();
      }
      grain(g, w, h, r, 5);
    }, 20),
    grass: tex(512, (g, w, h, r) => {
      g.fillStyle = '#6f9a48';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) {
        const l = r();
        g.strokeStyle = `rgba(${70 + l * 90},${115 + l * 85},${40 + l * 50},.5)`;
        const x = r() * w;
        const y = r() * h;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (r() - 0.5) * 7, y - 4 - r() * 8);
        g.stroke();
      }
    }, 21),
    foliage: tex(256, (g, w, h, r) => {
      g.fillStyle = grey(168);
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 1500; i++) {
        g.fillStyle = grey(130 + r() * 125, 0.75);
        g.beginPath();
        g.ellipse(r() * w, r() * h, 3 + r() * 5, 2 + r() * 2.5, r() * 3, 0, 7);
        g.fill();
      }
    }, 22),
  };
}

export function rugTexture(kind) {
  return toTexture(canvas(512, 384, (g, w, h, r) => {
    const sets = {
      persian: ['#7c2f2c', '#d9b98a', '#23384c', '#b5593f'],
      nordic: ['#e6e0d4', '#5d6e74', '#c9a26b', '#e6e0d4'],
      music: ['#2f4450', '#d8a657', '#c96f4a', '#e8dcc4'],
      runner: ['#33475b', '#d8c7a3', '#8e3f36', '#d8c7a3'],
    };
    const c = sets[kind];
    g.fillStyle = c[0];
    g.fillRect(0, 0, w, h);
    [[14, c[1], 5], [28, c[2], 14], [48, c[1], 4]].forEach(([i, col, lw]) => {
      g.strokeStyle = col;
      g.lineWidth = lw;
      g.strokeRect(i, i, w - i * 2, h - i * 2);
    });
    g.save();
    g.beginPath();
    g.rect(56, 56, w - 112, h - 112);
    g.clip();
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 10; x++) {
        const px = 40 + x * 48 + (y % 2) * 24;
        const py = 48 + y * 48;
        const d = (s, col) => {
          g.fillStyle = col;
          g.beginPath();
          g.moveTo(px, py - s);
          g.lineTo(px + s, py);
          g.lineTo(px, py + s);
          g.lineTo(px - s, py);
          g.fill();
        };
        d(22, c[2]);
        d(15, c[(x + y) % 2 ? 1 : 3]);
        d(7, c[0]);
      }
    }
    g.restore();
    grain(g, w, h, r, 34);
  }, 30), false);
}

export function paintingTexture(kind) {
  return toTexture(canvas(384, 288, (g, w, h, r) => {
    const sky = (a, b) => {
      const s = g.createLinearGradient(0, 0, 0, h);
      s.addColorStop(0, a);
      s.addColorStop(1, b);
      g.fillStyle = s;
      g.fillRect(0, 0, w, h);
    };
    const ridge = (base, amp, col, f) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 4) {
        g.lineTo(x, base + Math.sin(x * f + base) * amp + Math.sin(x * f * 2.7) * amp * 0.4);
      }
      g.lineTo(w, h);
      g.fill();
    };
    if (kind === 'hills') {
      sky('#f3b27a', '#f8e3c0');
      g.fillStyle = '#fff3d6';
      g.beginPath();
      g.arc(w * 0.66, h * 0.36, 26, 0, 7);
      g.fill();
      ridge(150, 26, '#a4788a', 0.017);
      ridge(192, 20, '#6b5876', 0.021);
      ridge(232, 14, '#3a3b58', 0.03);
    } else if (kind === 'sea') {
      sky('#a9cbd9', '#eef2e6');
      ridge(150, 2, '#3f7f95', 0.05);
      ridge(196, 4, '#2c6680', 0.04);
      ridge(246, 6, '#e2cf9f', 0.02);
      g.fillStyle = '#fff';
      g.beginPath();
      g.moveTo(200, 60);
      g.lineTo(200, 146);
      g.lineTo(248, 146);
      g.fill();
      g.fillStyle = '#8c3f34';
      g.fillRect(178, 150, 76, 10);
    } else if (kind === 'abstract') {
      g.fillStyle = '#efe6d6';
      g.fillRect(0, 0, w, h);
      ['#d1603d', '#2f5d62', '#e0a63f', '#1f2f3f', '#a7c4bc'].forEach((c) => {
        g.fillStyle = c;
        g.beginPath();
        g.arc(60 + r() * 260, 50 + r() * 190, 28 + r() * 52, r() * 6, r() * 6 + 3.4);
        g.fill();
      });
    } else {
      sky('#dfe8dc', '#c5d5c0');
      for (let i = 0; i < 9; i++) {
        const x = 40 + i * 38;
        const t = 60 + r() * 70;
        g.strokeStyle = '#4c6b45';
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(x, h);
        g.lineTo(x + 8, t);
        g.stroke();
        g.fillStyle = ['#c84f5d', '#e8b04b', '#f3efe6'][i % 3];
        for (let k = 0; k < 6; k++) {
          g.beginPath();
          g.arc(x + 8 + Math.cos(k) * 13, t + Math.sin(k) * 13, 9, 0, 7);
          g.fill();
        }
      }
    }
    grain(g, w, h, r, 14);
  }, 40), false);
}

// Soft dark patch laid under furniture to ground it.
export function blobTexture() {
  const c = canvas(128, 128, (g, w, h) => {
    const d = g.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const e = (v) => {
          const t = Math.min(1, Math.max(0, (1 - Math.abs(v / 63.5 - 1)) / 0.36));
          return t * t * (3 - 2 * t);
        };
        d.data[(y * w + x) * 4 + 3] = 255 * e(x) * e(y);
      }
    }
    g.putImageData(d, 0, 0);
  });
  return toTexture(c, false);
}
