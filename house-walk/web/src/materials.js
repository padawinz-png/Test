// Lighting model. Each room owns its own lamp, windows and bounds as uniforms, so
// lamps never leak through walls and every pixel only pays for its own room.
import * as THREE from 'three';

export const MAX_WINDOWS = 3;
export const MAX_LAMPS = 2;

const PARS = /* glsl */ `
varying vec3 vWorld;
uniform vec3 uAmbient;
uniform vec3 uLampPos[${MAX_LAMPS}];
uniform vec3 uLampCol[${MAX_LAMPS}];
#ifdef OUTDOOR
uniform vec3 uGround;
#else
uniform vec3 uWinPos[${MAX_WINDOWS}];
uniform vec3 uWinNor[${MAX_WINDOWS}];
uniform vec2 uWinSize[${MAX_WINDOWS}];
uniform vec3 uSky;
uniform vec3 uMin;
uniform vec3 uMax;
#endif
`;

const LIGHT = /* glsl */ `
{
  vec3 N = inverseTransformDirection(normal, viewMatrix);
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 R = reflect(-V, N);
  float fres = 0.12 + 0.88 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
  vec3 irr = vec3(0.0);
  vec3 spec = vec3(0.0);
#ifdef OUTDOOR
  irr += mix(uGround, uAmbient, N.y * 0.5 + 0.5);
#else
  vec3 a = max(vWorld - uMin, 0.0);
  vec3 b = max(uMax - vWorld, 0.0);
  vec3 side = 1.0 - abs(N);
  vec3 occ = (exp(-a * 3.2) + exp(-b * 3.2)) * side;
  float ao = (1.0 - 0.42 * occ.x) * (1.0 - 0.42 * occ.y) * (1.0 - 0.42 * occ.z);
  irr += uAmbient * (0.86 + 0.14 * N.y);
  for (int i = 0; i < ${MAX_WINDOWS}; i++) {
    float area = uWinSize[i].x * uWinSize[i].y;
    if (area < 0.001) continue;
    vec3 L = uWinPos[i] - vWorld;
    float d2 = dot(L, L);
    vec3 l = L / sqrt(d2 + 0.0001);
    float facing = max(dot(uWinNor[i], -l), 0.0);
    irr += uSky * area * (0.25 + 0.75 * facing) * max(dot(N, l) * 0.8 + 0.2, 0.0) / (d2 * 0.9 + area);
  #ifdef GLOSS
    // Follow the reflected ray to the window to get a real window reflection.
    float den = dot(R, uWinNor[i]);
    if (den < -0.02) {
      float t = dot(L, uWinNor[i]) / den;
      if (t > 0.0) {
        vec3 q = vWorld + R * t - uWinPos[i];
        float u = abs(dot(q, vec3(uWinNor[i].z, 0.0, -uWinNor[i].x)));
        float soft = 0.05 + t * 0.12;
        vec2 h = uWinSize[i] * 0.5;
        spec += uSky * fres * GLOSS
          * smoothstep(h.x + soft, h.x - soft, u)
          * smoothstep(h.y + soft, h.y - soft, abs(q.y));
      }
    }
  #endif
  }
#endif
  for (int i = 0; i < ${MAX_LAMPS}; i++) {
    vec3 L = uLampPos[i] - vWorld;
    float d2 = dot(L, L);
    vec3 l = L / sqrt(d2 + 0.0001);
    irr += uLampCol[i] * max(dot(N, l) * 0.75 + 0.25, 0.0) / (1.0 + d2 * 0.32);
  #ifdef GLOSS
    spec += uLampCol[i] * pow(max(dot(R, l), 0.0), 90.0) * GLOSS * fres * 1.6;
  #endif
  }
#ifndef OUTDOOR
  irr *= ao;
#endif
  reflectedLight.indirectDiffuse += irr * diffuseColor.rgb;
  totalEmissiveRadiance += spec;
}
`;

// Material settings: texture, texture size in metres, and shine.
const DEFS = {
  paint: {},
  gloss: { gloss: 0.55 },
  metal: { gloss: 1.0 },
  oak: { map: 'oak', size: 1.0, gloss: 0.32 },
  darkOak: { map: 'darkOak', size: 1.0, gloss: 0.4 },
  wood: { map: 'wood', size: 0.6, gloss: 0.12 },
  deck: { map: 'deck', size: 1.1 },
  checker: { map: 'checker', size: 1.6, gloss: 0.45 },
  slate: { map: 'slate', size: 2.0, gloss: 0.25 },
  whiteTile: { map: 'whiteTile', size: 1.6, gloss: 0.4 },
  subway: { map: 'subway', size: 1.0, gloss: 0.3 },
  brick: { map: 'brick', size: 1.1 },
  stone: { map: 'stone', size: 1.6 },
  roof: { map: 'roof', size: 2.4 },
  siding: { map: 'siding', size: 1.3 },
  plaster: { map: 'plaster', size: 1.6 },
  wallpaper: { map: 'wallpaper', size: 0.9 },
  stars: { map: 'stars', size: 1.3 },
  fabric: { map: 'fabric', size: 0.22 },
  carpet: { map: 'carpet', size: 0.7 },
  marble: { map: 'marble', size: 1.4, gloss: 0.5 },
  grass: { map: 'grass', size: 3.2 },
  foliage: { map: 'foliage', size: 0.9 },
};

export class Materials {
  constructor(textures) {
    this.textures = textures;
    this.cache = new Map();
  }

  uvSize(name) {
    return DEFS[name]?.size ?? 0;
  }

  // `map` lets rugs and paintings use the same lighting with a one-off texture.
  get(name, room, map) {
    if (name === 'bulb') return room.bulb;
    const key = `${name}|${room.id}|${map ? map.uuid : ''}`;
    let m = this.cache.get(key);
    if (m) return m;
    const def = DEFS[name];
    m = new THREE.MeshLambertMaterial({
      vertexColors: true,
      map: map ?? (def.map ? this.textures[def.map] : null),
      side: name === 'foliage' || name === 'fabric' ? THREE.DoubleSide : THREE.FrontSide,
      shadowSide: THREE.DoubleSide,
    });
    m.userData.room = room;
    light(m, room, def.gloss);
    this.cache.set(key, m);
    return m;
  }
}

export function light(material, room, gloss = 0) {
  const defines = (room.outdoor ? '#define OUTDOOR\n' : '') + (gloss ? `#define GLOSS ${gloss.toFixed(3)}\n` : '');
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, room.uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        vWorld = (modelMatrix * wp).xyz;`);
    s.fragmentShader = defines + s.fragmentShader
      .replace('#include <common>', `#include <common>\n${PARS}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${LIGHT}`);
  };
  material.customProgramCacheKey = () => defines;
}

const vecs = (n) => Array.from({ length: n }, () => new THREE.Vector3());

export function roomUniforms(room) {
  const u = {
    uAmbient: { value: new THREE.Color(0) },
    uLampPos: { value: vecs(MAX_LAMPS) },
    uLampCol: { value: Array.from({ length: MAX_LAMPS }, () => new THREE.Color(0)) },
  };
  if (room.outdoor) {
    u.uGround = { value: new THREE.Color(0) };
  } else {
    u.uWinPos = { value: vecs(MAX_WINDOWS) };
    u.uWinNor = { value: vecs(MAX_WINDOWS) };
    u.uWinSize = { value: Array.from({ length: MAX_WINDOWS }, () => new THREE.Vector2()) };
    u.uSky = { value: new THREE.Color(0) };
    u.uMin = { value: new THREE.Vector3() };
    u.uMax = { value: new THREE.Vector3() };
  }
  return u;
}
