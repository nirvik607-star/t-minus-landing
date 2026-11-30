"use strict";(self.webpackChunk_N_E=self.webpackChunk_N_E||[]).push([[73],{7073:(e,t,o)=>{o.d(t,{c:()=>g});var a=o(5155),r=o(2115);let i=`#version 300 es
precision highp float;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`,n=`#version 300 es
precision highp float;
out vec4 o;

uniform vec2  uCellPx;      // cell size, CSS px
uniform vec2  uOriginPx;    // CSS px position of cell (0,0)'s bottom-left corner
uniform vec2  uHolePx;      // hole centre, CSS px, origin bottom-left
uniform float uFocalPx;     // focal length in CSS px
uniform vec3  uCamPos;
uniform vec3  uCamRight;
uniform vec3  uCamUp;
uniform vec3  uCamFwd;
uniform float uTime;        // seconds, scene clock
uniform float uMass;        // 0..1, scales gravity and the horizon (intro)
uniform float uDisk;        // 0..1 disk emission
uniform float uDiskIn;
uniform float uDiskOut;
uniform float uSpin;        // disk angular speed scale
uniform float uExposure;
uniform float uStar;        // 0..1 star visibility
uniform float uStarR;       // star radius (scene units)
uniform float uStarGain;
uniform float uStarPx;      // apparent star radius, CSS px
uniform float uFlood;       // 0..1 supernova light
uniform float uFloodR;      // flood front radius, CSS px
uniform float uDrainR;      // inner cleared radius, CSS px
uniform float uHand;        // 0..1 second-hand visibility
uniform float uHandAngle;   // radians, disk azimuth of the second hand
uniform float uPulse;       // 0..1 travelling brightening (typing, submit)
uniform float uPulseR;      // radius of the travelling pulse (scene units)
uniform int   uSamples;     // rays per cell (1..4)
uniform float uRingK;       // sharpness of the photon ring, set so it spans about one cell

const float TAU = 6.28318530718;
const float B_CRIT = 2.59807621135; // 3*sqrt(3)/2

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float hash31(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}

// Value noise, periodic along x with the given integer period.
float vnoiseP(vec2 p, float period) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float x0 = mod(i.x, period);
  float x1 = mod(i.x + 1.0, period);
  float a = hash21(vec2(x0, i.y));
  float b = hash21(vec2(x1, i.y));
  float c = hash21(vec2(x0, i.y + 1.0));
  float d = hash21(vec2(x1, i.y + 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float vnoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i);
  float n100 = hash31(i + vec3(1, 0, 0));
  float n010 = hash31(i + vec3(0, 1, 0));
  float n110 = hash31(i + vec3(1, 1, 0));
  float n001 = hash31(i + vec3(0, 0, 1));
  float n101 = hash31(i + vec3(1, 0, 1));
  float n011 = hash31(i + vec3(0, 1, 1));
  float n111 = hash31(i + vec3(1, 1, 1));
  return mix(
    mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
    mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
    f.z
  );
}

// Streaks that run along the orbit: few lumps around, many rings across.
float streaks(float r, float theta) {
  float u = theta / TAU;
  float lr = log(max(r, 0.001));
  float n = 0.0;
  n += 0.52 * vnoiseP(vec2(u * 6.0, lr * 7.5), 6.0);
  n += 0.30 * vnoiseP(vec2(u * 15.0, lr * 19.0 + 3.1), 15.0);
  n += 0.18 * vnoiseP(vec2(u * 37.0, lr * 43.0 + 7.7), 37.0);
  return n;
}

// Emission and opacity of the disk at a plane hit. xyz: (intensity, heat, alpha)
vec3 shadeDisk(vec3 hit, vec3 v) {
  float r = length(hit.xz);
  if (r < uDiskIn || r > uDiskOut) return vec3(0.0);
  float span = max(uDiskOut - uDiskIn, 0.001);
  float x = (r - uDiskIn) / span;
  float phi = atan(hit.z, hit.x);

  // Keplerian shear, shown as two layers that cross-fade so the texture
  // never winds itself into a solid spiral.
  float omega = uSpin * pow(r, -1.5);
  const float PERIOD = 26.0;
  float ph0 = fract(uTime / PERIOD);
  float ph1 = fract(uTime / PERIOD + 0.5);
  float base = uTime * uSpin * 0.045;
  float n0 = streaks(r, phi + base + omega * (ph0 - 0.5) * PERIOD);
  float n1 = streaks(r, phi + base + omega * (ph1 - 0.5) * PERIOD + 2.4);
  float w0 = 1.0 - abs(2.0 * ph0 - 1.0);
  float n = mix(n1, n0, w0);

  float edgeIn = smoothstep(0.0, 0.05, x);
  float edgeOut = 1.0 - smoothstep(0.7, 1.0, x);
  float prof = pow(uDiskIn / r, 1.75) * edgeIn * edgeOut;

  // Ring structure: gaps and bright lanes.
  // Lanes trail in a loose two-armed spiral, with real dark gaps between them.
  float lane = 0.5 + 0.5 * sin(log(r) * 9.5 - 2.0 * (phi + base * 5.0) + n * 3.4);
  float ripple = 0.5 + 0.5 * sin(log(r) * 31.0 - 3.0 * phi + n * 5.0);
  float lanes = (0.16 + 0.84 * lane * lane) * (0.72 + 0.28 * ripple);
  float fine = vnoiseP(vec2((phi + base * 9.0 + omega * 3.0) / TAU * 11.0, log(r) * 38.0), 11.0);
  float tex = smoothstep(0.22, 0.78, n);
  float emit = prof * (0.2 + 2.3 * tex * tex + 0.8 * smoothstep(0.55, 0.9, fine)) * lanes;
  // The innermost band runs white-hot.
  emit += 1.1 * exp(-x * 13.0) * edgeIn * (0.5 + 0.5 * tex);
  // A floor of faint matter so the outer disk thins out instead of vanishing.
  emit += 0.04 * edgeIn * edgeOut * (0.4 + tex);

  // Relativistic beaming: the side rotating toward the camera is brighter.
  float beta = sqrt(0.5 / max(r - 1.0, 0.35));
  beta = min(beta, 0.72);
  vec3 tang = vec3(-sin(phi), 0.0, cos(phi));
  float cosT = dot(tang, -normalize(v));
  float gamma = inversesqrt(1.0 - beta * beta);
  float dop = 1.0 / (gamma * (1.0 - beta * cosT));
  float grav = sqrt(max(1.0 - 1.0 / r, 0.02));
  float boost = pow(dop * grav, 3.0);
  emit *= mix(1.0, boost, 0.72);

  // Second hand: one hot cell on the inner edge, stepping once a second.
  float dAng = abs(mod(phi - uHandAngle + 3.14159265, TAU) - 3.14159265);
  float hand = uHand * smoothstep(0.022, 0.008, dAng) * (1.0 - smoothstep(0.2, 0.3, x));
  emit += hand * 4.0;

  // Travelling pulse (typing, submit).
  float pulse = uPulse * smoothstep(0.9, 0.0, abs(r - uPulseR));
  emit *= 1.0 + pulse * 1.8;

  float heat = clamp(prof * 0.9 * tex * mix(1.0, boost, 0.5) + hand, 0.0, 1.0);
  float alpha = clamp(prof * (0.5 + 1.0 * tex) * 1.5 + hand, 0.0, 0.95);
  return vec3(emit * uDisk, heat, alpha * uDisk);
}

// Light arriving along one ray. Returns (intensity, heat, absorbed).
vec3 trace(vec3 ro, vec3 rd) {
  float I = 0.0;
  float heat = 0.0;
  float absorbed = 0.0;
  float transmit = 1.0;

  // ---- the star (intro), drawn in flat space ----
  if (uStar > 0.001) {
    float b = dot(ro, rd);
    float c = dot(ro, ro) - uStarR * uStarR;
    float disc = b * b - c;
    float impact = length(cross(ro, rd));
    if (disc > 0.0) {
      float t = -b - sqrt(disc);
      vec3 n = normalize(ro + rd * t);
      float mu = max(dot(n, -rd), 0.0);
      float limb = 0.2 + 0.8 * pow(mu, 0.85);
      float ca = cos(uTime * 0.11), sa = sin(uTime * 0.11);
      vec3 q = vec3(ca * n.x + sa * n.z, n.y, -sa * n.x + ca * n.z);
      float g = 0.6 * vnoise3(q * 4.6 + vec3(0.0, uTime * 0.05, 0.0))
              + 0.4 * vnoise3(q * 10.5 - vec3(uTime * 0.07, 0.0, 0.0));
      float cells = smoothstep(0.30, 0.72, g);
      float s = limb * (0.5 + 0.85 * cells);
      I += uStar * uStarGain * s;
      heat = max(heat, uStar * limb * cells);
    } else {
      float d = (impact - uStarR) / max(uStarR, 0.001);
      float ang = atan(dot(ro + rd * (-b), uCamUp), dot(ro + rd * (-b), uCamRight));
      float ray = vnoiseP(vec2(ang / TAU * 24.0, uTime * 0.25), 24.0);
      float corona = exp(-d * (3.4 + 3.0 * ray)) * (0.55 + 0.45 * ray);
      I += uStar * uStarGain * 0.42 * corona;
    }
  }

  // ---- the hole and its disk ----
  if (uMass > 0.001 || uDisk > 0.001) {
    vec3 p = ro;
    vec3 v = rd;
    vec3 hv = cross(p, v);
    float h2 = dot(hv, hv);
    float m = uMass;
    float bound = uDiskOut + 2.5;
    // Skip the empty approach when the ray clearly misses everything.
    float impact = sqrt(h2);
    if (impact > bound) {
      return vec3(I, heat, 0.0);
    }
    // Jump to the bounding sphere.
    float bq = dot(p, v);
    float cq = dot(p, p) - bound * bound;
    float dq = bq * bq - cq;
    if (cq > 0.0 && dq > 0.0) {
      p += v * max(-bq - sqrt(dq), 0.0);
    }
    for (int i = 0; i < 150; i++) {
      float r2 = dot(p, p);
      float r = sqrt(r2);
      if (r < m) { absorbed = 1.0; break; }
      float dt = clamp(0.085 * r, 0.035, 0.9);
      // Slow down while skimming the disk plane so thin crossings aren't missed.
      dt = min(dt, max(abs(p.y) * 0.6, 0.045));
      vec3 a = -1.5 * m * h2 * p / (r2 * r2 * r);
      v += a * dt;
      vec3 pn = p + v * dt;
      if (p.y * pn.y < 0.0) {
        float t = p.y / (p.y - pn.y);
        vec3 hit = mix(p, pn, t);
        vec3 d = shadeDisk(hit, v);
        I += transmit * d.x;
        heat = max(heat, transmit * d.y);
        transmit *= 1.0 - d.z;
        if (transmit < 0.02) break;
      }
      p = pn;
      if (r2 > bound * bound * 1.05 && dot(p, v) > 0.0) break;
    }
    // Photon ring: light that skimmed the critical orbit piles up into a thin
    // bright rim just outside the shadow.
    if (absorbed < 0.5 && m > 0.02) {
      float xr = impact / (B_CRIT * m) - 1.0;
      if (xr > 0.0) {
        vec3 foot = ro + rd * (-dot(ro, rd));
        float ang = atan(dot(foot, uCamUp), dot(foot, uCamRight));
        float grain = 0.72 + 0.28 * vnoiseP(vec2(ang / TAU * 48.0, uTime * 0.6), 48.0);
        float ring = exp(-xr * uRingK) * grain;
        I += transmit * ring * 3.6 * uDisk;
        heat = max(heat, transmit * ring * uDisk);
      }
    }
  }

  return vec3(I, heat, absorbed);
}

void main() {
  vec2 cell = floor(gl_FragCoord.xy);
  float I = 0.0;
  float heat = 0.0;
  float absorbed = 0.0;
  int n = clamp(uSamples, 1, 4);
  for (int s = 0; s < 4; s++) {
    if (s >= n) break;
    // Rotated-grid offsets inside the cell.
    vec2 jit = n == 1 ? vec2(0.5) : vec2(
      0.25 + 0.5 * float(s & 1) + (float(s >> 1) - 0.5) * 0.25,
      0.25 + 0.5 * float(s >> 1) - (float(s & 1) - 0.5) * 0.25
    );
    vec2 px = uOriginPx + (cell + jit) * uCellPx;
    vec2 d = px - uHolePx;
    vec3 rd = normalize(uCamFwd * uFocalPx + uCamRight * d.x + uCamUp * d.y);
    vec3 r = trace(uCamPos, rd);
    I += r.x;
    heat += r.y;
    absorbed += r.z;
  }
  float inv = 1.0 / float(n);
  I *= inv; heat *= inv; absorbed *= inv;

  // Supernova light: floods outward from the centre across the fixed grid,
  // then drains from the middle. A density front, never a drawn ring.
  if (uFlood > 0.001) {
    vec2 c = uOriginPx + (cell + 0.5) * uCellPx - uHolePx;
    float dist = length(c);
    float ang = atan(c.y, c.x);
    float rag = vnoiseP(vec2(ang / TAU * 36.0, dist * 0.012), 36.0);
    float front = uFloodR * (0.78 + 0.34 * rag);
    float inside = smoothstep(front, front * 0.62, dist);
    float drained = smoothstep(uDrainR * 0.7, uDrainR * 1.15, dist);
    float grain = 0.55 + 0.45 * hash21(cell + floor(uTime * 14.0));
    I += uFlood * inside * drained * grain * 2.4;
    heat = max(heat, uFlood * inside * drained * 0.9);
  }

  // The star throws four thin spikes along the grid, the way a bright point
  // does through a lens. They lengthen as the core brightens.
  if (uStar > 0.001) {
    vec2 c = uOriginPx + (cell + 0.5) * uCellPx - uHolePx;
    float reach = uStarPx * (1.5 + 0.9 * uStarGain) + 40.0;
    float sx = exp(-abs(c.y) / (uCellPx.y * 0.55)) * exp(-abs(c.x) / reach);
    float sy = exp(-abs(c.x) / (uCellPx.x * 0.55)) * exp(-abs(c.y) / (reach * 0.72));
    float outside = smoothstep(uStarPx * 0.9, uStarPx * 1.25, length(c));
    I += uStar * uStarGain * 0.9 * (sx + sy) * outside;
  }

  float ink = 1.0 - exp(-uExposure * I);
  o = vec4(ink, clamp(heat, 0.0, 1.0), absorbed, 1.0);
}`,l=`#version 300 es
precision highp float;
out vec4 o;

uniform sampler2D uScene;   // one texel per cell: ink, heat, absorbed
uniform sampler2D uAtlas;   // glyphs left to right, sparse to dense
uniform vec2  uCellDev;     // cell size, device px
uniform vec2  uOriginDev;   // device px of cell (0,0)'s bottom-left corner
uniform vec2  uGrid;        // cols, rows
uniform float uGlyphs;      // glyphs in the atlas (ramp + reserved)
uniform float uRamp;        // glyphs in the density ramp
uniform vec2  uHoleDev;     // hole centre, device px, origin bottom-left
uniform float uShadowDev;   // shadow radius, device px
uniform float uVoid;        // 0..1 opacity of the black disc
uniform float uTime;
uniform float uShimmer;     // 0..1 glyph substitution activity
uniform float uStars;       // 0..1 sparse field stars
uniform float uAlpha;       // whole-scene opacity
uniform float uDpr;
uniform float uFadeLineDev; // glyphs fade out above this y (device px, origin bottom)
uniform float uFadeSoftDev;
uniform float uGlow;        // 0..1 soft light under the glyphs
uniform float uWell;        // 0..1 darkening of the ground around the hole
uniform float uWellDev;     // falloff length of the well, device px
uniform float uSignal;      // atlas index (1-based) of the large signal T
uniform float uPolar;       // 0 = seen at an angle, 1 = seen from above
uniform float uFront;       // 0..1: show the disk where it crosses in front of the shadow
uniform float uCut;         // 1 = the void is left open, so the page beneath shows through the hole
uniform float uHalo;        // 0..1 light from the hole on the ground, and the falloff at the corners
uniform float uFadeXDev;    // the field fades out to the right of this x (device px); far right = off

const vec3 C_DEEP  = vec3(0.306, 0.078, 0.549); // #4E148C
const vec3 C_ACC   = vec3(0.380, 0.239, 0.757); // #613DC1
const vec3 C_PERI  = vec3(0.522, 0.541, 0.890); // #858AE3
const vec3 C_WHITE = vec3(0.965, 0.955, 1.000);
const vec3 C_GROUND = vec3(0.17255, 0.02745, 0.20784); // #2C0735, the page ground

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

vec3 palette(float ink, float heat) {
  float t = clamp(ink + heat * 0.25, 0.0, 1.0);
  vec3 c = mix(C_ACC, C_PERI, smoothstep(0.1, 0.46, t));
  c = mix(c, C_WHITE, smoothstep(0.4, 0.88, t));
  return c;
}

void main() {
  vec2 frag = gl_FragCoord.xy - uOriginDev;
  vec2 cell = floor(frag / uCellDev);
  vec2 local = fract(frag / uCellDev);
  vec4 s = vec4(0.0);
  if (cell.x >= 0.0 && cell.y >= 0.0 && cell.x < uGrid.x && cell.y < uGrid.y) {
    s = texelFetch(uScene, ivec2(cell), 0);
  }
  float ink = s.r;
  float heat = s.g;

  // The void: a true black disc under the glyphs.
  float distHole = length(gl_FragCoord.xy - uHoleDev);
  float voidA = uVoid * (1.0 - smoothstep(uShadowDev - 1.25 * uDpr, uShadowDev + 0.25 * uDpr, distHole));

  // Ordered dither so tone falls across neighbouring glyphs instead of banding.
  float dth = fract(dot(cell, vec2(0.7548776662, 0.5698402910)));
  float levels = uRamp;
  float lvl = pow(ink, 0.8) * (levels + 0.4) + (dth - 0.5) * 0.9;
  float gi = clamp(floor(lvl), 0.0, levels);
  bool hot = lvl > levels + 0.25;

  // Substitution: now and then a lit cell swaps to its neighbour glyph.
  float rate = 1.6;
  float slot = floor(uTime * rate + hash21(cell) * 7.0);
  float sub = hash21(cell + slot * 0.731);
  if (gi >= 1.0 && sub < 0.16 * uShimmer) {
    gi = clamp(gi + (sub < 0.08 * uShimmer ? 1.0 : -1.0), 1.0, levels);
  }

  vec3 col = vec3(0.0);
  float a = 0.0;
  if (gi >= 1.0) {
    float idx = hot ? uSignal : gi;
    vec2 uv = vec2((idx - 1.0 + local.x) / uGlyphs, local.y);
    float cov = texture(uAtlas, uv).r;
    col = hot ? C_WHITE : palette(ink, heat);
    a = cov * mix(0.34, 1.0, smoothstep(0.04, 0.5, ink));
  } else if (uStars > 0.001) {
    // Sparse field stars: fixed cells that blink through two glyphs.
    float h = hash21(cell * 1.37 + 11.0);
    if (h > 0.9955 && distHole > uShadowDev * 1.02) {
      float tw = hash21(cell + floor(uTime * 0.45 + h * 40.0));
      float g = tw < 0.5 ? 1.0 : 3.0;
      vec2 uv = vec2((g - 1.0 + local.x) / uGlyphs, local.y);
      float cov = texture(uAtlas, uv).r;
      col = mix(C_DEEP, C_PERI, tw);
      a = cov * uStars * (0.35 + 0.5 * tw) * (tw < 0.12 ? 0.0 : 1.0);
    }
  }

  // Inside the shadow, light is only real where the near side of the disk
  // crosses in front of it: below centre, and only when seen at an angle.
  // Everywhere else the rim is kept clean.
  float inside = 1.0 - smoothstep(uShadowDev - 0.6 * uCellDev.x, uShadowDev + 0.3 * uCellDev.x, distHole);
  float legit = (1.0 - uPolar) * smoothstep(-0.02, 0.05, (uHoleDev.y - gl_FragCoord.y) / max(uShadowDev, 1.0));
  // Only the bright band survives there; its dim outskirts would read as stripes.
  legit *= uFront * smoothstep(0.07, 0.3, ink);
  a *= 1.0 - inside * (1.0 - legit) * uVoid;

  // Keep the field clear of the form above the horizon.
  a *= 1.0 - smoothstep(uFadeLineDev - uFadeSoftDev, uFadeLineDev, gl_FragCoord.y);
  // And clear of the copy that stands beside the ring on wide screens.
  float sideClear = 1.0 - smoothstep(uFadeXDev - 80.0 * uDpr, uFadeXDev, gl_FragCoord.x);
  a *= sideClear;

  // Soft light from the cells around this pixel, read from blurred mips of
  // the scene. It sits under the glyphs and gives the field its depth.
  vec2 suv = (gl_FragCoord.xy - uOriginDev) / (uCellDev * uGrid);
  float g1 = textureLod(uScene, suv, 1.4).r;
  float g2 = textureLod(uScene, suv, 3.0).r;
  float g3 = textureLod(uScene, suv, 4.6).r;
  float glowInk = g1 * 0.5 + g2 * 0.34 + g3 * 0.3;
  vec3 glowCol = mix(C_DEEP, C_ACC, smoothstep(0.02, 0.3, glowInk));
  glowCol = mix(glowCol, C_PERI, smoothstep(0.25, 0.7, glowInk));
  // The glow tops out at periwinkle and partial strength, so the characters
  // on top of it stay readable even where the scene is brightest.
  float glowAmt = uGlow * min(0.62, smoothstep(0.0, 0.5, glowInk) * (0.3 + 0.7 * glowInk));
  glowAmt *= 1.0 - smoothstep(uFadeLineDev - uFadeSoftDev * 1.6, uFadeLineDev + uFadeSoftDev * 0.5, gl_FragCoord.y);
  glowAmt *= sideClear;

  // The well: space darkens toward the hole, so the light has something to
  // stand against.
  float wellD = max(distHole - uShadowDev, 0.0) / max(uWellDev, 1.0);
  float wellA = uWell * exp(-wellD * wellD * 1.6) * uVoid;
  wellA *= 1.0 - 0.7 * smoothstep(uFadeLineDev - uFadeSoftDev * 4.0, uFadeLineDev + uFadeSoftDev, gl_FragCoord.y);

  // Composite, bottom to top: ground, well, void, glow, glyph.
  // The ground is not flat: the hole lights it, most just beyond the disk,
  // and the far corners of the screen fall away.
  float haloD = max(distHole - uShadowDev, 0.0) / max(uShadowDev, 1.0);
  float haloA = uHalo * 0.3 * exp(-haloD * 1.15) * (1.0 - voidA);
  vec2 q = (gl_FragCoord.xy - uOriginDev) / (uCellDev * uGrid) - 0.5;
  float vig = uHalo * 0.5 * smoothstep(0.42, 0.98, length(q * vec2(1.0, 1.12)));
  float underA = max(max(wellA, voidA), vig * (1.0 - voidA));
  // No light inside the shadow unless the disk really crosses in front of it.
  vec3 underC = glowCol * glowAmt * (1.0 - voidA * mix(1.0, 0.82, uFront));
  underC += mix(C_ACC, C_DEEP, 0.35) * haloA;
  vec3 outC = col * a + underC * (1.0 - a);
  float outA = a + underA * (1.0 - a);
  // Porthole: the field is laid on its own ground and the void is left open,
  // so the page beneath shows through the hole and is hidden everywhere else.
  if (uCut > 0.5) {
    vec3 solid = outC + C_GROUND * (1.0 - outA);
    // Content dims as it nears the rim, so text fades out instead of being sliced.
    float edge = smoothstep(uShadowDev - 84.0 * uDpr, uShadowDev - 4.0 * uDpr, distHole) * 0.96;
    float holeA = a + (1.0 - a) * edge;
    outC = mix(solid, col * a, voidA);
    outA = mix(1.0, holeA, voidA);
  }
  o = vec4(outC, outA) * uAlpha;
}`,s=[{ch:"-",weight:500,scale:1},{ch:"t",weight:400,scale:.86},{ch:"t",weight:600,scale:1},{ch:"T",weight:500,scale:.94},{ch:"T",weight:600,scale:1.04},{ch:"T",weight:700,scale:1.14}],u=s.map(e=>e.ch),f=[...u,"*","T"];var h=o(9690),d=o(7302);let c="tminus-intro-seen";function m(e,t,o){let a=e.createShader(t);if(e.shaderSource(a,o),e.compileShader(a),!e.getShaderParameter(a,e.COMPILE_STATUS)){let t=e.getShaderInfoLog(a);throw e.deleteShader(a),Error(`Shader compile failed: ${t}`)}return a}function p(e,t){let o=e.createProgram();if(e.attachShader(o,m(e,e.VERTEX_SHADER,i)),e.attachShader(o,m(e,e.FRAGMENT_SHADER,t)),e.linkProgram(o),!e.getProgramParameter(o,e.LINK_STATUS))throw Error(`Program link failed: ${e.getProgramInfoLog(o)}`);let a=new Map;return{prog:o,u:t=>(a.has(t)||a.set(t,e.getUniformLocation(o,t)),a.get(t))}}function g({runwayRef:e,closingRef:t,controlRef:o,inputsRef:i,onFrame:m,onUnavailable:v}){let x=(0,r.useRef)(null),w=(0,r.useRef)(m);w.current=m;let E=(0,r.useRef)(v);return E.current=v,(0,r.useEffect)(()=>{let a,r,m=x.current;if(!m)return;let g=new URLSearchParams(window.location.search),v=window.matchMedia("(prefers-reduced-motion: reduce)").matches,T=g.has("introAt")?Number(g.get("introAt")):null,b="1"===g.get("still"),y=Number(g.get("time")??"12.3"),D="1"===g.get("skipIntro")||g.has("shot"),R=m.getContext("webgl2",{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1,powerPreference:"high-performance"});if(!R)return void E.current?.();let S=!1,A=0;try{a=p(R,n),r=p(R,l)}catch(e){console.error(e),E.current?.();return}let C=R.createVertexArray(),P=R.createTexture(),k=R.createTexture(),M=R.createFramebuffer(),I=0,_=0,F=1,L=16,O=1,U=1,G=0,N=0,X=7,H=6,$=8,B=!1,q="ui-monospace, monospace",z=()=>{I=window.innerWidth,_=window.innerHeight,F=Math.min(Math.max(window.devicePixelRatio||1,1),I<700?3:2);let e=Math.round(I*F),t=Math.round(_*F);(m.width!==e||m.height!==t)&&(m.width=e,m.height=t);let o=Math.max(6,Math.round((I<700?6:Math.min(10,Math.max(7,Math.round(I/175))))*F)),a=o!==L;G=e/2%(L=o)-L,O=Math.ceil((e-G)/L),U=Math.ceil(t/L),N=t-U*L,R.bindTexture(R.TEXTURE_2D,P),R.texImage2D(R.TEXTURE_2D,0,R.RGBA8,O,U,0,R.RGBA,R.UNSIGNED_BYTE,null),R.texParameteri(R.TEXTURE_2D,R.TEXTURE_MIN_FILTER,R.LINEAR_MIPMAP_LINEAR),R.texParameteri(R.TEXTURE_2D,R.TEXTURE_MAG_FILTER,R.LINEAR),R.texParameteri(R.TEXTURE_2D,R.TEXTURE_WRAP_S,R.CLAMP_TO_EDGE),R.texParameteri(R.TEXTURE_2D,R.TEXTURE_WRAP_T,R.CLAMP_TO_EDGE),R.generateMipmap(R.TEXTURE_2D),R.bindFramebuffer(R.FRAMEBUFFER,M),R.framebufferTexture2D(R.FRAMEBUFFER,R.COLOR_ATTACHMENT0,R.TEXTURE_2D,P,0),R.bindFramebuffer(R.FRAMEBUFFER,null),(a||!B)&&V(),Y()},V=()=>{let e=function(e,t,o,a=600){let r=Math.max(4,Math.round(e)),i=Math.max(4,Math.round(t)),n=Math.round(1.3*i),l=`${a} ${n}px ${o}`,h=document.createElement("canvas");h.width=r,h.height=i;let d=h.getContext("2d",{willReadFrequently:!0});d.font=l;let c=Math.round(i/2+(d.measureText("T").actualBoundingBoxAscent||.7*n)/2),m=`700 ${Math.round(1.62*i)}px ${o}`,p=[...f],g=document.createElement("canvas");g.width=r*p.length,g.height=i;let v=g.getContext("2d");return v.fillStyle="#000",v.fillRect(0,0,g.width,g.height),p.forEach((e,t)=>{v.save(),v.beginPath(),v.rect(t*r,0,r,i),v.clip(),((e,t,a,s=!1,u)=>{e.font=s?m:u?`${u.weight} ${Math.round(n*u.scale)}px ${o}`:l,e.textBaseline="alphabetic",e.textAlign="center",e.fillStyle="#fff",e.fillText(t,a+r/2,s?Math.round(.97*i):c)})(v,e,t*r,t===p.length-1,s[t]),v.restore()}),{canvas:g,order:p,ramp:u.length,signal:p.length,cellW:r,cellH:i}}(L,L,q);X=e.order.length,H=e.ramp,$=e.signal,R.bindTexture(R.TEXTURE_2D,k),R.pixelStorei(R.UNPACK_FLIP_Y_WEBGL,!0),R.texImage2D(R.TEXTURE_2D,0,R.RGBA,R.RGBA,R.UNSIGNED_BYTE,e.canvas),R.pixelStorei(R.UNPACK_FLIP_Y_WEBGL,!1),R.texParameteri(R.TEXTURE_2D,R.TEXTURE_MIN_FILTER,R.NEAREST),R.texParameteri(R.TEXTURE_2D,R.TEXTURE_MAG_FILTER,R.NEAREST),R.texParameteri(R.TEXTURE_2D,R.TEXTURE_WRAP_S,R.CLAMP_TO_EDGE),R.texParameteri(R.TEXTURE_2D,R.TEXTURE_WRAP_T,R.CLAMP_TO_EDGE),B=!0},W={runwayTop:0,runwayTravel:1,closingTop:1e9,docMax:1e9},Y=()=>{let o=window.scrollY,a=e.current;if(a){let e=a.getBoundingClientRect();W.runwayTop=e.top+o,W.runwayTravel=Math.max(1,e.height-_)}let r=t.current;W.closingTop=r?r.getBoundingClientRect().top+o:1e9,W.docMax=r?Math.max(1,document.documentElement.scrollHeight-_):1e9},K={tx:0,ty:0,x:0,y:0},j=window.matchMedia("(hover: hover) and (pointer: fine)").matches,J=e=>{"touch"!==e.pointerType&&(K.tx=e.clientX/Math.max(1,I)*2-1,K.ty=e.clientY/Math.max(1,_)*2-1)},Z=h.bA,Q=1,ee=!1,et=()=>{Z<h.bA&&(Q=7)},eo=-10,ea=0;o&&(o.current={skipIntro:et,replayIntro:()=>{Z=0,Q=1,ee=!1},pulse:(e=.5)=>{eo=performance.now()/1e3,ea=e}});let er=performance.now(),ei=b?y:0,en=0,el=0,es=4,eu=16,ef=e=>{if(S)return;A=window.requestAnimationFrame(ef);let t=Math.min(.1,Math.max(0,(e-er)/1e3));if(er=e,!B)return;b||v||(ei+=t),null!==T&&Number.isFinite(T)?Z=T:Z<h.bA&&(Z=Math.min(h.bA,Z+t*Q)),el+=((i?.current.energy??0)-el)*Math.min(1,2.2*t),K.x+=(K.tx-K.x)*Math.min(1,3.2*t),K.y+=(K.ty-K.y)*Math.min(1,3.2*t);let o=window.scrollY,n=(0,h.J$)((o-W.runwayTop)/W.runwayTravel),l=Math.max(0,o-(W.runwayTop+W.runwayTravel)),s=.85*_,u=(0,h.J$)((o-(W.docMax-s))/s),f=Math.floor(Math.max(0,d.Rb-Date.now())/1e3),p=(0,h.ob)({w:I,h:_,time:ei,intro:Z,pin:n,exitPx:l,closing:u,px:j&&!v?K.x:0,py:j&&!v?K.y:0,secondsLeft:f,turn:i?.current.turn,clearY:i?.current.fadeLine,energy:el,stage:i?.current.stage,ending:i?.current.ending}),g=Z>=h.bA;if((g||p.heroReveal>.99)&&!ee){ee=!0;try{window.sessionStorage.setItem(c,"1")}catch{}}w.current?.({...p,w:I,h:_,settled:g,pin:n,exitPx:l,closing:u});let x=m.width,E=m.height;if(p.alpha<=.002){R.bindFramebuffer(R.FRAMEBUFFER,null),R.viewport(0,0,x,E),R.clearColor(0,0,0,0),R.clear(R.COLOR_BUFFER_BIT);return}let y=e/1e3-eo,D=y>=0&&y<1.2?ea*(1-y/1.2):0,q=p.diskIn+(p.diskOut-p.diskIn)*(y/1);R.bindVertexArray(C),R.bindFramebuffer(R.FRAMEBUFFER,M),R.viewport(0,0,O,U),R.useProgram(a.prog);let z=L/F;R.uniform2f(a.u("uCellPx"),z,z),R.uniform2f(a.u("uOriginPx"),G/F,N/F),R.uniform2f(a.u("uHolePx"),p.holeX,_-p.holeY),R.uniform1f(a.u("uFocalPx"),p.focalPx),R.uniform3fv(a.u("uCamPos"),p.camPos),R.uniform3fv(a.u("uCamRight"),p.camRight),R.uniform3fv(a.u("uCamUp"),p.camUp),R.uniform3fv(a.u("uCamFwd"),p.camFwd),R.uniform1f(a.u("uTime"),ei),R.uniform1f(a.u("uMass"),p.mass),R.uniform1f(a.u("uDisk"),p.disk),R.uniform1f(a.u("uDiskIn"),p.diskIn),R.uniform1f(a.u("uDiskOut"),p.diskOut),R.uniform1f(a.u("uSpin"),p.spin),R.uniform1f(a.u("uExposure"),p.exposure),R.uniform1f(a.u("uStar"),p.star),R.uniform1f(a.u("uStarR"),p.starR),R.uniform1f(a.u("uStarGain"),p.starGain),R.uniform1f(a.u("uStarPx"),p.starPx),R.uniform1f(a.u("uFlood"),p.flood),R.uniform1f(a.u("uFloodR"),p.floodR),R.uniform1f(a.u("uDrainR"),p.drainR),R.uniform1f(a.u("uHand"),p.hand),R.uniform1f(a.u("uHandAngle"),p.handAngle),R.uniform1f(a.u("uPulse"),D),R.uniform1f(a.u("uPulseR"),q),R.uniform1i(a.u("uSamples"),es),R.uniform1f(a.u("uRingK"),Math.max(8,p.shadowR/(1.4*z))),R.drawArrays(R.TRIANGLES,0,3),R.bindFramebuffer(R.FRAMEBUFFER,null),R.viewport(0,0,x,E),R.clearColor(0,0,0,0),R.clear(R.COLOR_BUFFER_BIT),R.useProgram(r.prog),R.activeTexture(R.TEXTURE0),R.bindTexture(R.TEXTURE_2D,P),R.generateMipmap(R.TEXTURE_2D),R.uniform1i(r.u("uScene"),0),R.activeTexture(R.TEXTURE1),R.bindTexture(R.TEXTURE_2D,k),R.uniform1i(r.u("uAtlas"),1),R.uniform2f(r.u("uCellDev"),L,L),R.uniform2f(r.u("uOriginDev"),G,N),R.uniform2f(r.u("uGrid"),O,U),R.uniform1f(r.u("uGlyphs"),X),R.uniform1f(r.u("uRamp"),H),R.uniform2f(r.u("uHoleDev"),p.holeX*F,(_-p.holeY)*F),R.uniform1f(r.u("uShadowDev"),p.shadowR*F),R.uniform1f(r.u("uVoid"),p.voidAlpha),R.uniform1f(r.u("uTime"),ei),R.uniform1f(r.u("uShimmer"),b||v?0:p.shimmer),R.uniform1f(r.u("uStars"),p.stars),R.uniform1f(r.u("uAlpha"),p.alpha),R.uniform1f(r.u("uCut"),p.cut),R.uniform1f(r.u("uHalo"),p.halo),R.uniform1f(r.u("uFadeXDev"),p.fadeX>0?p.fadeX*F:4*x),R.uniform1f(r.u("uDpr"),F);let V=i?.current.fadeLine??0,Y=V>0?p.fadeGuard:0;R.uniform1f(r.u("uFadeLineDev"),Y>.001?(_-V)*F+(1-Y)*E:4*E),R.uniform1f(r.u("uFadeSoftDev"),44*F),R.uniform1f(r.u("uGlow"),p.glow),R.uniform1f(r.u("uWell"),p.well),R.uniform1f(r.u("uWellDev"),p.wellPx*F),R.uniform1f(r.u("uSignal"),$),R.uniform1f(r.u("uPolar"),p.polar),R.uniform1f(r.u("uFront"),p.front),R.drawArrays(R.TRIANGLES,0,3),m.dataset.sceneReady="true",(eu+=(1e3*t-eu)*.08)>24?en+=1:en=Math.max(0,en-2),en>45&&es>1&&!b&&(es=4===es?2:1,en=0)},eh=()=>z(),ed=()=>{window.cancelAnimationFrame(A),document.hidden||(er=performance.now(),A=window.requestAnimationFrame(ef))},ec=()=>Y(),em=()=>et(),ep=async()=>{let e=getComputedStyle(document.documentElement).getPropertyValue("--font-ibm-plex-mono").trim();e&&(q=`${e}, ui-monospace, monospace`);try{await Promise.all([400,500,600,700].map(e=>document.fonts.load(`${e} 20px ${q}`)))}catch{}if(!S){z();let e=!1;try{e="1"===window.sessionStorage.getItem(c)}catch{e=!1}Z=v||D||window.scrollY>8?h.bA:e&&1?h.bA-h.G$:0,Q=1,ee=!1,er=performance.now(),A=window.requestAnimationFrame(ef)}};window.addEventListener("resize",eh,{passive:!0}),window.addEventListener("load",ec),window.addEventListener("pointermove",J,{passive:!0}),document.addEventListener("visibilitychange",ed),window.addEventListener("wheel",em,{passive:!0}),window.addEventListener("touchstart",em,{passive:!0}),window.addEventListener("keydown",em);let eg=new ResizeObserver(()=>Y());return eg.observe(document.body),ep(),()=>{S=!0,window.cancelAnimationFrame(A),eg.disconnect(),window.removeEventListener("resize",eh),window.removeEventListener("load",ec),window.removeEventListener("pointermove",J),document.removeEventListener("visibilitychange",ed),window.removeEventListener("wheel",em),window.removeEventListener("touchstart",em),window.removeEventListener("keydown",em),o&&(o.current=null),R.deleteTexture(P),R.deleteTexture(k),R.deleteFramebuffer(M),R.deleteVertexArray(C),R.deleteProgram(a.prog),R.deleteProgram(r.prog)}},[e,t,o,i]),(0,a.jsx)("canvas",{ref:x,"aria-hidden":"true",className:"pointer-events-none fixed inset-0 z-[2] h-full w-full"})}},7302:(e,t,o)=>{o.d(t,{N0:()=>r,Rb:()=>a,V1:()=>n,o$:()=>i});let a=Date.parse("2027-01-01T00:00:00-05:00");function r(e){let t=e.trim();if(!t)return null;let o=t.startsWith("+"),a=t.replace(/\D/g,"");return o?a.length<8||a.length>15||a.startsWith("0")?null:`+${a}`:10===a.length?"0"===a[0]||"1"===a[0]?null:`+1${a}`:11===a.length&&a.startsWith("1")?"0"===a[1]||"1"===a[1]?null:`+${a}`:a.length>=11&&a.length<=15&&!a.startsWith("0")?`+${a}`:null}function i(e){let t=e.trimStart();if(t.startsWith("+"))return"+"+t.slice(1).replace(/[^\d\s-]/g,"").slice(0,18);let o=e.replace(/\D/g,"").slice(0,11);if(0===o.length)return"";if(11===o.length&&o.startsWith("1")){let e=o.slice(1);return`+1 (${e.slice(0,3)}) ${e.slice(3,6)}-${e.slice(6)}`}return o.length<=3?`(${o}`:o.length<=6?`(${o.slice(0,3)}) ${o.slice(3)}`:`(${o.slice(0,3)}) ${o.slice(3,6)}-${o.slice(6,10)}`}function n(e){let t=e.replace(/[\r\n]/g,"");return`BEGIN:VCALENDAR\r
VERSION:2.0\r
PRODID:-//T^minus//Launch Reminder//EN\r
CALSCALE:GREGORIAN\r
METHOD:PUBLISH\r
BEGIN:VEVENT\r
UID:t-minus-launch-2027-01-01@t-minus.app\r
DTSTAMP:20261123T000000Z\r
DTSTART:20270101T050000Z\r
DTEND:20270101T053000Z\r
SUMMARY:T^minus launches on the App Store\r
DESCRIPTION:T^minus App Store v1.0 goes live at midnight ET. Independent clothing drops on a live clock. ${t}\r
URL:${t}\r
BEGIN:VALARM\r
ACTION:DISPLAY\r
DESCRIPTION:T^minus launches on the App Store in 15 minutes.\r
TRIGGER:-PT15M\r
END:VALARM\r
END:VEVENT\r
END:VCALENDAR`}},9690:(e,t,o)=>{o.d(t,{Cy:()=>m,G$:()=>r,J$:()=>n,Jp:()=>s,bA:()=>a,cm:()=>d,ob:()=>p,zO:()=>c});let a=5,r=1.1,i=Math.PI/180,n=e=>Math.min(1,Math.max(0,e)),l=(e,t,o)=>e+(t-e)*o,s=(e,t,o)=>{let a=n((o-e)/(t-e));return a*a*(3-2*a)},u=(e,t,o)=>{let a=n((o-e)/(t-e));return a*a*a*(a*(6*a-15)+10)},f=e=>1-Math.pow(1-e,3);function h(e,t,o){return{elev:l(e.elev,t.elev,o),cx:l(e.cx,t.cx,o),cy:l(e.cy,t.cy,o),r:l(e.r,t.r,o),diskOut:l(e.diskOut,t.diskOut,o),exposure:l(e.exposure,t.exposure,o)}}function d(e,t,o=0,a=0){let r=e<700,i=r?.95*e:Math.max(.42*e,430),n=a>0?a+Math.max(24,Math.min(60,.045*t)):(r?.42:.56)*t;return{elev:9,cx:e/2,cy:(n=Math.max(.3*t,Math.min(n,t-236)))+i,r:i,diskOut:r?3.9:3.5,exposure:2.6}}function c(e,t){let o=e<700,a=o?Math.min(.36*e,.185*t):Math.min(.3*e,.2*t);return{elev:90,cx:e/2,cy:o?.36*t:.35*t,r:a,diskOut:o?4.9:3.9,exposure:2.4}}function m(e,t){return e>=1100&&e/t>1.25}function p(e){var t;let{w:o,h:r,intro:m,pin:p,exitPx:g,closing:v,px:x,py:w}=e,E=e.clearY??0,T=n(e.energy??0),b=d(o,r,0,E),y=c(o,r),D={elev:13,cx:o/2,cy:.5*r,r:o<700?.24*o:.15*Math.min(o,1.25*r),diskOut:10.5,exposure:2.6},R=u(.04,.62,p),S=h(b,y,R);S.cx=l(b.cx,y.cx,u(.36,.72,p)),S.cy=l(b.cy,y.cy,u(.02,.5,p)),S.r=l(b.r,y.r,u(.08,.6,p));let A=R,C=function(e,t,o){if(o&&o.r>0)return{elev:90,cx:o.cx,cy:o.cy,r:o.r,diskOut:3.6,exposure:2.4};let a=Math.max(.5*t-30,Math.hypot(e/2-(e<640?20:40),t/2-150));return{elev:90,cx:e/2,cy:t/2,r:a,diskOut:4.3,exposure:2.3}}(o,r,e.stage),P=0,k=0;g>0&&(S=h(y,C,k=u(0,r*(o<700?.5:.6),g)),A=1,P=(e.turn??0)*8.6);let M=0;if(v>.001){let a,i=u(0,1,v);S=h(C,(a=(t=e.ending)&&t.r>0?t.r:Math.min(.4*o,.2*r,230),{elev:90,cx:o/2,cy:t&&t.r>0?t.cy:Math.max(a+84,.29*r),r:a,diskOut:o<700?4.2:3.7,exposure:2.45}),i),A=1,M=s(.16,.58,v)}let I=1,_=1,F=0,L=4.2,O=1,U=0,G=0,N=0,X=1,H=1,$=1,B=1,q=0,z=.95;if(m<a){let e=Math.max(0,m),t=Math.hypot(o,r),a=n((e-1.55)/.62);F=1-s(2.12,2.3,e),L=l(4.3+.12*Math.sin(2.1*e),.22,a*a*a),O=1.05+a*a*a*2.6;let i=n((e-2.12)/.62);U=s(2.1,2.2,e)*(1-s(2.45,2.95,e))*.62,G=f(i)*t*.74,N=f(n((e-2.2)/.78))*t*.7,I=s(2.42,3.05,e),_=s(2.5,3.4,e),X=s(2.45,2.8,e),B=1+2.4*(1-s(2.5,4.4,e));let d=u(3.2,4.4,e);q=0,z=l(.45,.95,s(2.2,3,e)),S=h({...D,r:1.02*D.r},b,d);let c=s(2.5,3.3,e),p=s(3.3,4.25,e);S.diskOut=l(l(3,9.5,c),b.diskOut,p),A=0,H=s(4.1,4.75,e),$=s(4.45,5,e)}let V=1-A,W=(S.elev+-1.6*w*V)*i,Y=5.5*x*i*V+P,K=Math.cos(W),j=Math.cos(Y),J=Math.sin(Y),Z=[K*J,Math.sin(W),K*j],Q=[18*Z[0],18*Z[1],18*Z[2]],ee=[-Z[0],-Z[1],-Z[2]],et=[j,0,-J],eo=[et[1]*ee[2]-et[2]*ee[1],et[2]*ee[0]-et[0]*ee[2],et[0]*ee[1]-et[1]*ee[0]],ea=S.r*Math.sqrt(317.25)/2.598076211353316,er=-Math.PI/2-(e.secondsLeft%60+60)%60/60*Math.PI*2,ei=g>0&&v<=.001?0:$*(1-s(.62,.76,A)),en=v>.001?0:s(.68,.86,A)*(1-s(.04*r,.3*r,g));return{camPos:Q,camRight:et,camUp:eo,camFwd:ee,focalPx:ea,holeX:S.cx,holeY:S.cy,shadowR:S.r*Math.max(I,1e-4),mass:I,disk:_,diskIn:2.2,diskOut:S.diskOut,spin:B*(1+2.6*T),exposure:S.exposure*(1+.28*T),star:F,starR:L,starGain:O,flood:U,floodR:G,drainR:N,hand:0,handAngle:er,voidAlpha:X,shimmer:1,stars:0,alpha:1,heroReveal:H,horizonClock:ei,dialClock:en,polar:A,fadeGuard:v>.001?0:(1-s(.05,.3,A))*s(3.4,4.1,m),glow:z,front:q,well:.9*I,wellPx:S.r*(S.diskOut/2.598076211353316)*l(.5,.92,A)*(1-.5*k),starPx:L*ea/18,dive:v>.001?1:k,cut:+(m>=a&&p>.5),world:M,halo:I,fadeX:e.stage&&e.stage.guardX&&m>=a?l(o+120,e.stage.guardX,v>.001?u(0,.5,v):g>0?1-k:s(.5,.86,A)):0}}}}]);