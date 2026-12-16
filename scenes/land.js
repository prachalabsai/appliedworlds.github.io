/* One world and one camera. Scrolling lowers the camera from the clouds
   to the fields, to a person reading beside a pond, and into the water.
   The land is drawn per pixel on a real ground plane; clouds, trees and people
   stand at real positions in it, so everything grows as the camera comes down. */
(() => {
  'use strict';
  if (!window.Art) return;
  const cv = document.getElementById('air'), g = cv.getContext('2d'), stage = document.getElementById('scene'), story = document.getElementById('story');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, k = y - j, a = f * f * (3 - 2 * f), b = k * k * (3 - 2 * k); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; };
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

  const { dog, mode, probe, tree, palm, bush, cloud, reader, small: enlarge, grid, unit, painter, iris, tuft, daisy, sedge, lily: flame, lotus, ramp } = window.Art, pile = window.Art.heap;
  function heap(w, h, puffs, tones, { rough = 0.16, outline = null, lift = 0.3 } = {}) {
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d'), im = x.createImageData(w, h), z = new Float32Array(w * h).fill(-1e9), t = new Float32Array(w * h);
    for (const [cx, cy, r, cz] of puffs) for (let py = Math.max(0, Math.floor(cy - r)); py <= Math.min(h - 1, cy + r); py++) for (let px = Math.max(0, Math.floor(cx - r)); px <= Math.min(w - 1, cx + r); px++) {
      const dx = (px - cx) / r, dy = (py - cy) / r, d = dx * dx + dy * dy; if (d > 1) continue;
      const n = Math.sqrt(1 - d), depth = cz + n * r, k = py * w + px;
      if (depth > z[k]) { z[k] = depth; t[k] = -0.42 * dx - 0.72 * dy + 0.5 * n; }
    }
    for (let k = 0; k < w * h; k++) if (z[k] > -1e8) {
      const px = k % w, py = (k / w) | 0, v = 0.46 + 0.42 * t[k] + lift * (0.5 - py / h) + rough * (vn(px / 3.2, py / 2.6) - 0.5) * 2 + rough * 0.8 * (vn(px / 11, py / 9) - 0.5);
      let col = tones[clamp(Math.floor(v * tones.length), 0, tones.length - 1)];
      if (outline && (px === 0 || py === 0 || px === w - 1 || py === h - 1 || z[k - 1] < -1e8 || z[k + 1] < -1e8 || z[k - w] < -1e8 || z[k + w] < -1e8)) col = outline;
      im.data.set([col[0], col[1], col[2], 255], k * 4);
    }
    x.putImageData(im, 0, 0);
    return c;
  }
  // ─── Houses ───────────────────────────────────────────────────────
  // A house is a solid standing on the ground: for each pixel, the first wall or roof that the line of
  // sight meets. So it has the right shape from every height, and its shadow falls where it should.
  const SUN = [-0.62, 0.66, -0.42], tint = (c, k) => c.map((v) => clamp(v * k, 0, 255)), CREAM = rgb('#fff6e4'), TILE = rgb('#d9653c'), STONE = rgb('#b7a88f'), WOOD = rgb('#2a6cab'), GLASS = rgb('#4f93c4'), LEAFY = rgb('#4b9c4d');
  class House {
    constructor(x, z, turn, wide, deep, { wall = 3, rise = 3.1, door = 0.2, windows = [-4.1, -2, 2.4, 4.4] } = {}) { Object.assign(this, { x, z, wide, deep, wall, rise, door, windows, ca: Math.cos(turn), sa: Math.sin(turn), home: true, h: wall + rise, over: 0.65, slope: rise / (deep / 2), top: wall + rise }); this.view = ''; }
    // Where a line from o along d first meets the house: the distance, the part, and the place on it.
    meet(o, d) {
      const { wide: w, deep: e, over: v, slope: s, top } = this, W2 = w / 2, E2 = e / 2; let t = 1e9, hit = null;
      const test = (k, part, ok) => { if (k > 1e-3 && k < t) { const u = o[0] + d[0] * k, y = o[1] + d[1] * k, q = o[2] + d[2] * k; if (ok(u, y, q)) { t = k; hit = [k, part, u, y, q]; } } };
      test(-(o[1] - top - s * o[2]) / (d[1] - s * d[2]), 'front roof', (u, y, q) => q <= 0 && q >= -E2 - v && Math.abs(u) <= W2 + v);
      test(-(o[1] - top + s * o[2]) / (d[1] + s * d[2]), 'back roof', (u, y, q) => q >= 0 && q <= E2 + v && Math.abs(u) <= W2 + v);
      for (const a of [-1, 1]) { test((a * (W2 + v) - o[0]) / d[0], 'board', (u, y, q) => { const r = top - s * Math.abs(q); return Math.abs(q) <= E2 + v && y <= r && y >= r - 0.3; }); test((a * W2 - o[0]) / d[0], a < 0 ? 'left' : 'right', (u, y, q) => y >= 0 && Math.abs(q) <= E2 && y <= top - s * Math.abs(q)); }
      test((-E2 - v - o[2]) / d[2], 'edge', (u, y) => Math.abs(u) <= W2 + v && y <= this.wall - s * v && y >= this.wall - s * v - 0.22);
      test((-E2 - o[2]) / d[2], 'front', (u, y) => Math.abs(u) <= W2 && y >= 0 && y <= this.wall); test((E2 - o[2]) / d[2], 'back', (u, y) => Math.abs(u) <= W2 && y >= 0 && y <= this.wall);
      return hit;
    }
    paint([, part, u, y, q]) {
      if (part === 'front roof' || part === 'back roof') { const down = Math.abs(q) * Math.hypot(1, this.slope), row = down / 0.42, col = u / 0.36 + (Math.floor(row) & 1) * 0.5, f = row - Math.floor(row), n = h2(Math.floor(row), Math.floor(col)); if (down < 0.22) return tint(TILE, 1.22); return tint(TILE, (part === 'front roof' ? 1 : 0.78) * (0.9 + 0.2 * n) * (f > 0.78 ? 0.7 : 1.04 - 0.1 * f) * (Math.abs(col - Math.floor(col) - 0.5) > 0.42 ? 0.9 : 1.03) * (1.1 - 0.035 * down)); }
      if (part === 'board' || part === 'edge') return part === 'edge' ? rgb('#8d4a30') : rgb('#fffaf0');
      const front = part === 'front', at = front ? u : q, light = part === 'left' ? 1 : front ? 0.9 : 0.72, under = front ? this.wall - this.slope * this.over - y : this.top - this.slope * Math.abs(q) - 0.3 - y, base = y < 0.45;
      if (base && !(front && Math.abs(at - this.door) < 0.75)) return tint(STONE, light * (0.86 + 0.26 * h2(Math.floor(at / 0.6 + (Math.floor(y / 0.22) & 1) * 0.5), Math.floor(y / 0.22))));
      const shade = light * (under < 0.5 ? 0.76 + 0.3 * Math.max(0, under) : 1);
      if (front) {
        const a = Math.abs(at - this.door); if (a < 0.8 && y < 2.45) return a > 0.62 || y > 2.28 ? tint(CREAM, 1) : y < 0.2 ? tint(STONE, 1.05) : tint(WOOD, shade * (a < 0.05 || Math.abs(y - 1.25) < 0.06 ? 0.7 : at > this.door ? 1.02 : 1.14));
        for (const k of this.windows) { const b = Math.abs(at - k); if (y > 0.78 && y < 1.04 && b < 0.85) return h2(Math.floor(at * 5), Math.floor(y * 8)) > 0.6 ? rgb('#e0362f') : LEAFY; if (b < 0.98 && y > 1.04 && y < 2.3) return b > 0.58 ? tint(WOOD, shade * (Math.floor(y / 0.16) % 2 ? 1.16 : 0.92)) : b > 0.48 || y < 1.14 || y > 2.18 || b < 0.05 || Math.abs(y - 1.66) < 0.05 ? tint(CREAM, 1) : tint(GLASS, 0.78 + 0.5 * clamp((y - 1) * 0.5 - (at - k) * 0.4, 0, 1)); }
      } else if (part === 'left') { const b = Math.abs(at); if (b < 0.62 && y > 1.15 && y < 2.3) return b > 0.5 || y < 1.25 || y > 2.18 || b < 0.05 ? tint(CREAM, 0.92) : tint(GLASS, 0.95); if (Math.hypot(b, y - this.wall - 1) < 0.42) return Math.hypot(b, y - this.wall - 1) > 0.3 ? tint(STONE, 1.05) : tint(WOOD, 0.8); }
      return tint(CREAM, shade * (0.985 + 0.03 * h2(Math.floor(at * 3), Math.floor(y * 3))) * (light === 1 ? 1 : 1) );
    }
    // The house as a small picture for this position of the camera, kept until the camera moves.
    at(c, W, H, F, line, quick) {
      const key = [c.x, c.y, c.z, line, W, H, quick ? 1 : 0].map((v) => v.toFixed(3)).join(), rays = quick ? [[0.5, 0.5]] : [[0.25, 0.12], [0.75, 0.38], [0.25, 0.62], [0.75, 0.88]], most = quick ? 1 : 2; if (key === this.view) return this.kept; this.view = key; this.kept = null;
      const reach = Math.hypot(this.wide, this.deep) / 2 + 1, d = this.z - c.z; if (d - reach < 3) return null;
      const k = F / (d - reach), x0 = Math.max(0, Math.floor(W / 2 + (this.x - c.x - reach) * (this.x - c.x - reach < 0 ? k : F / (d + reach)))), x1 = Math.min(W, Math.ceil(W / 2 + (this.x - c.x + reach + 6) * k)), y0 = Math.max(0, Math.floor(line + (c.y - this.top) * (c.y > this.top ? F / (d + reach) : k)) - 1), y1 = Math.min(H, Math.ceil(line + c.y * k) + 1); if (x1 <= x0 || y1 <= y0 || (x1 - x0) * (y1 - y0) > 160000) return null;
      const g = document.createElement('canvas'); g.width = x1 - x0; g.height = y1 - y0; const q = g.getContext('2d'), im = q.createImageData(g.width, g.height), D = im.data, into = (x, z) => [x * this.ca + z * this.sa, -x * this.sa + z * this.ca], [ou, ov] = into(c.x - this.x, c.z - this.z), o = [ou, c.y, ov], [su, sv] = into(SUN[0], SUN[2]), sun = [su, SUN[1], sv];
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
        let r = 0, gg = 0, b = 0, n = 0, dark = 0;
        for (const [a, e] of rays) { const [du, dv] = into((i + a - W / 2) / F, 1), ray = [du, (line - j - e) / F, dv], hit = this.meet(o, ray); if (hit) { const p = this.paint(hit); r += p[0]; gg += p[1]; b += p[2]; n++; } else if (ray[1] < 0) { const t = -c.y / ray[1]; if (this.meet([ou + du * t, 0, ov + dv * t], sun)) dark++; } }
        const m = ((j - y0) * g.width + i - x0) * 4; if (n >= most) { D[m] = r / n; D[m + 1] = gg / n; D[m + 2] = b / n; D[m + 3] = 255; } else if (dark + n >= most) { D[m] = 26; D[m + 1] = 84; D[m + 2] = 52; D[m + 3] = 112; }
      }
      q.putImageData(im, 0, 0); return (this.kept = [g, x0, y0]);
    }
  }

  // ─── The land ─────────────────────────────────────────────────────
  const FRAG = `
  uniform vec3 eye; uniform float horizon, focal, sight, guess, probing; uniform vec4 cuts[6];
  const float ORBIT = 9.0;                                              // seconds between two passes of the satellite
  float gWild, gLast; vec2 gOwn;
  // One wind for the whole scene, in gusts that travel. The trees and reeds use the same rule.
  float gust(vec2 p) { return 0.5 + 0.2 * sin(p.x * 0.11 + p.y * 0.05 - time * 1.1) + 0.2 * sin(p.x * 0.047 - p.y * 0.09 - time * 0.7 + 1.7 * sin(p.y * 0.03 + time * 0.2)) + 0.1 * sin(p.x * 0.42 + p.y * 0.17 - time * 2.6); }
  float river(float z) { return 300.0 + 270.0 * sin(z / 760.0 + 0.9) + 90.0 * sin(z / 270.0); }
  float lane(float z) { return 10.2 - 4.2 * sin((z - 12.0) / 13.0); }
  float crest(float x, float s) { return fbm(vec2(x * 1.6 + s, s)) + 0.35 * noise(vec2(x * 6.0, s)); }

  float roll(float x, float s) { return 0.78 * noise(vec2(x * 1.7 + s, s)) + 0.22 * noise(vec2(x * 4.1 + s, s + 4.0)); }
  vec3 sky(vec2 px, float up) {
    px *= grain; float v = up + 0.05 * (fbm(vec2(px.x / 60.0, px.y / 22.0)) - 0.5);
    vec3 c = mix(hex(0xd9f0fc), hex(0xbfe4f8), smoothstep(0.0, 0.07, v)); c = mix(c, hex(0x86c8f1), smoothstep(0.05, 0.15, v)); c = mix(c, hex(0x4ba5e6), smoothstep(0.13, 0.28, v)); c = mix(c, hex(0x2586dc), smoothstep(0.26, 0.44, v)); c = mix(c, hex(0x146ecb), smoothstep(0.42, 0.62, v)); c = mix(c, hex(0x0c5ab4), smoothstep(0.6, 0.9, v));
    float wisp = fbm(vec2(px.x / 70.0 - time * 0.006, px.y / 7.0 + 2.0)); return mix(c, vec3(1.0), 0.34 * smoothstep(0.56, 0.74, wisp) * smoothstep(0.66, 0.4, up) * smoothstep(0.02, 0.08, up));
  }
  // Tree tops from above: each crown has a lit side and a shaded side.
  vec3 wood(vec2 p, float foot) {
    vec2 q = p / 10.5 + 0.5 * (vec2(noise(p / 40.0), noise(p / 40.0 + 9.0)) - 0.5), o = floor(q), to = vec2(0.0); float a = 9.0, id = 0.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 n = o + vec2(i, j), d = q - n - 0.5 - 0.5 * (vec2(hash(n), hash(n + 21.0)) - 0.5); float m = dot(d, d); if (m < a) { a = m; to = d; id = hash(n + 7.0); } }
    float r = sqrt(a) / 0.6, k = seen(9.0, foot), l = 0.5 + k * (0.3 * (to.y * 0.8 - to.x) + 0.2 * (id - 0.5) + 0.12 - 0.55 * smoothstep(0.55, 1.1, r)) + 0.3 * (fbm(p / 110.0) - 0.5) * seen(110.0, foot);
    return grade(l, hex(0x245c3c), hex(0x337a46), hex(0x4b964b), hex(0x6bb053), hex(0x9bd05f));
  }
  vec3 field(float id, vec2 p, float foot) {
    float n = floor(id * 9.0); vec3 a, b;
    if (n < 2.0) { a = hex(0xa4cf47); b = hex(0x8fbf3d); } else if (n < 4.0) { a = hex(0x7eb440); b = hex(0x6ca23a); } else if (n < 5.0) { a = hex(0xf2d63c); b = hex(0xe0c030); }
    else if (n < 6.0) { a = hex(0xcadb52); b = hex(0xb5cb46); } else if (n < 7.0) { a = hex(0xcda25c); b = hex(0xbb8e4e); } else { a = hex(0x68a33e); b = hex(0x59933a); }
    float turn = id * 40.0, at = dot(p, vec2(cos(turn), sin(turn))) + 46.0 * noise(p / 150.0 + id * 5.0), row = sin(at * 0.5), lines = smoothstep(0.2, 0.75, row) * seen(12.5, foot), soft = smoothstep(0.3, 0.7, fbm(p / 170.0 + id * 9.0));
    float blow = gust(p / 3.4 + id * 20.0); vec3 c = mix(mix(a, b, 0.15), b, soft); c *= 1.0 + 0.2 * smoothstep(0.5, 0.82, blow) - 0.07 * smoothstep(0.5, 0.2, blow); return mix(c, c * vec3(0.8, 0.86, 0.8), 0.75 * lines);
  }

  // Grass: broad patches of light, then single blades, narrow across and long away from the eye.
  vec3 grass(vec2 p, vec2 f) {
    float fine = max(f.x, f.y), air = gust(p); p.x += 0.1 * (air - 0.5) * (1.0 + sin(time * 3.1 + p.x * 2.0)) * seen(0.3, fine); float l = 0.54 + 0.34 * smoothstep(0.42, 0.85, air) + 0.95 * (fbm(p / 17.0) - 0.5) + 0.3 * (fbm(p / 3.4 + 8.0) - 0.5) * seen(3.4, fine);
    float a = noise(vec2(p.x * 22.0 + 4.0 * noise(p * 2.0), p.y * 4.4)), b = noise(vec2(p.x * 10.0 + 7.0, p.y * 2.3 + 4.0)), c = noise(vec2(p.x * 41.0, p.y * 9.0 + 3.0));
    l += 0.34 * (a - 0.5) * seen(0.09, f.x) * seen(0.4, f.y) + 0.22 * (b - 0.5) * seen(0.2, f.x) * seen(0.8, f.y) + 0.22 * (c - 0.5) * seen(0.05, f.x) * seen(0.2, f.y);
    return grade(l, hex(0x3f8a37), hex(0x58a53c), hex(0x78bf45), hex(0x9ad653), hex(0xc6ec70));
  }
  // Still water shows what stands behind it at the mirrored angle: the trees on the far side,
  // then the sky. The lower the view, the stronger the reflection; looking down, one sees into it.
  vec3 lake(vec2 p, float depth, float foot, float d) {
    float slope = eye.y / d, X = (p.x - eye.x) / d;
    float air = gust(p), n = noise(vec2(p.x * 1.1 + 1.6 * noise(p * 0.4) - time * 0.25, p.y * 3.4 + time * 0.5)), m = noise(vec2(p.x * 2.7 + 3.0 - time * 0.4, p.y * 8.0 - time * 0.75)), wob = (0.35 + 1.5 * air) * (n - 0.5) * 0.75 * seen(0.4, foot) + (m - 0.5) * 0.35 * seen(0.16, foot);
    float up = slope + wob * 0.17, x = X + wob * 0.06; vec3 r = sky(vec2(size.x * 0.5 + x * focal, 40.0), up * focal / size.y * 0.95);
    float puff = fbm(vec2(x * 4.4 + 2.6, up * 9.0 + 1.0)); r = mix(r, mix(hex(0xdcf0fb), vec3(1.0), smoothstep(0.58, 0.7, puff)), 0.9 * smoothstep(0.52, 0.6, puff) * smoothstep(0.2, 0.3, up));
    float line = 0.15 + 0.14 * crest(x * 1.7, 5.0); if (up < line) r = grade(0.2 + 1.1 * (noise(vec2(x * 46.0, up * 34.0)) - 0.35) + 0.6 * up / line, hex(0x1d5a3c), hex(0x2b7047), hex(0x3d8a50), hex(0x5aa658), hex(0x86c15a));
    vec3 body = mix(hex(0x5cc8e6), hex(0x1a7fc0), depth), c = mix(body, r, mix(0.42, 0.86, smoothstep(0.5, 0.13, slope)) * smoothstep(-0.1, 0.3, depth));
    c = mix(c, hex(0x8fd8f2), 0.5 * smoothstep(0.62, 0.7, n) * seen(0.4, foot)); return mix(c, vec3(1.0), 0.9 * smoothstep(0.86 - 0.14 * air, 0.93 - 0.14 * air, m) * smoothstep(0.4, 0.6, n) * seen(0.16, foot));
  }

  vec3 land(vec2 p, float d, vec2 f) {
    float foot = max(f.x, 0.55 * f.y), fine = max(f.x, f.y);
    vec2 q = p / 270.0 + 1.2 * (vec2(fbm(p / 250.0 + 2.0), fbm(p / 250.0 + 31.0)) - 0.5), c = floor(q); float a = 9.0, b = 9.0, id = 0.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = c + vec2(i, j), s = o + 0.5 + 0.8 * (vec2(hash(o), hash(o + 17.0)) - 0.5); float m = length(q - s); if (m < a) { b = a; a = m; id = hash(o + 5.0); gOwn = o; } else if (m < b) b = m; }
    vec3 col = field(id, p, fine); float due = 0.0;
    for (int k = 0; k < 6; k++) if (cuts[k].w > 0.5 && distance(cuts[k].xy, gOwn) < 0.5) { if (sight < 0.5 || gLast > cuts[k].z) { float row = sin(dot(p, vec2(0.8, 0.6)) * 0.5 + 3.0 * noise(p / 90.0)); col = mix(hex(0xeed6a2), hex(0xcda468), 0.35 + 0.35 * smoothstep(0.1, 0.7, row) * seen(12.5, foot) + 0.5 * (fbm(p / 60.0) - 0.5)); } else due = 1.0; }
    float rise = fbm(p / 600.0 + 8.0) - fbm((p + vec2(40.0, -30.0)) / 600.0 + 8.0); col *= 1.0 + clamp(rise * 4.2, -0.17, 0.12) * seen(120.0, foot);
    // Hedgerows: thick in places, broken in others.
    float edge = (b - a) * 270.0; if (due > 0.5) col = mix(col, vec3(1.0), smoothstep(26.0, 20.0, edge) * step(0.5, fract(atan(p.y - gOwn.y * 270.0, p.x - gOwn.x * 270.0) * 9.0 + time * 0.8)));
    float hedge = 3.5 + 6.0 * smoothstep(0.45, 0.8, noise(p / 70.0 + 3.0)) + 2.0 * noise(p / 12.0);
    col = mix(col, wood(p * 1.5, foot * 1.5), (1.0 - smoothstep(hedge - 0.5 * foot, hedge + 0.5 * foot, edge)) * min(1.0, hedge / max(foot, 1.0)));
    float cover = fbm(p / 430.0 + 4.0) + 0.05 * (noise(p / 26.0) - 0.5); col = mix(col, wood(p, foot), smoothstep(0.645, 0.66, cover)); gWild = smoothstep(0.645, 0.66, cover);
    float r = abs(p.x - river(p.y)); gWild = max(gWild, step(r, 70.0)); float wide = 34.0 + 12.0 * noise(vec2(p.y / 160.0, 2.0)), bank = wide + 20.0 + 16.0 * noise(p / 26.0), soft = 0.6 * f.x + 0.5;
    col = mix(col, wood(p, foot), 1.0 - smoothstep(bank - soft, bank + soft, r)); col = mix(col, hex(0xe6dcab), 1.0 - smoothstep(wide + 5.0 - soft, wide + 5.0 + soft, r));
    if (r < wide + soft) {
      float n = noise(vec2(p.x / 17.0 + noise(p / 30.0), p.y / 9.0 + time * 0.35)), m = noise(vec2(p.x / 6.0, p.y / 2.6 + time * 0.5)); vec3 w = mix(hex(0x5cc4e8), hex(0x2c9fd6), smoothstep(wide, wide - 12.0, r));
      w = mix(w, hex(0x7bd3f0), smoothstep(0.6, 0.66, n) * seen(12.0, fine) * 0.8); w = mix(w, vec3(1.0), smoothstep(0.83, 0.87, m) * seen(4.0, fine)); col = mix(w, col, smoothstep(wide - soft, wide + soft, r));
    }
    // The meadow: a closed pond of still water, and a footpath from the houses down to it.
    float home = length(p - vec2(0.0, 25.0)) + 30.0 * (noise(p / 26.0) - 0.5);
    if (home < 108.0 && d < 1500.0) { gWild = 1.0;
      vec3 m = grass(p, f);
      float drift = smoothstep(0.54, 0.62, fbm(p / 9.0 + 20.0)), speck = noise(p * vec2(2.4, 1.3)); if (d > 24.0) m = mix(m, fbm(p / 19.0 + 3.0) > 0.5 ? hex(0xf6fbe8) : hex(0xffe063), drift * mix(0.16, 0.85 * smoothstep(0.7, 0.76, speck), seen(0.6, fine)));
      vec2 w = (p - vec2(-4.6, 14.0)) / vec2(9.2, 5.0); float s = length(w) + 0.3 * (noise(p * 0.24 + 4.0) - 0.5) + 0.09 * (noise(p * 0.9) - 0.5);
      if (p.y < 72.0 && s > 1.1) {
        vec2 k = p - vec2(12.6, 58.5), g = vec2(-14.6, 11.2); float o = min(p.y < 62.6 ? abs(p.x - lane(p.y)) : 9.0, length(k - g * clamp(dot(k, g) / dot(g, g), 0.0, 1.0)) * 0.6) + 0.5 * (noise(p * 1.7) - 0.5) + 0.2 * (noise(p * 6.0) - 0.5) * seen(0.17, fine), e = 0.6 * f.x + 0.06, worn = 0.5 + 0.9 * (fbm(p * vec2(2.6, 1.5)) - 0.5) + 0.35 * (noise(p * 17.0) - 0.5) * seen(0.08, fine);
        m = mix(m * 0.82, m, smoothstep(0.95 - e, 0.95 + e, o)); m = mix(grade(worn, hex(0xb08b54), hex(0xcda468), hex(0xe0bf84), hex(0xeed6a2), hex(0xf8ebc6)), m, smoothstep(0.62 - e, 0.62 + e, o));
      }
      if (s < 1.25) m = mix(m, m * vec3(0.78, 0.86, 0.8), smoothstep(1.25, 1.08, s));
      if (s < 1.07) { float g = 0.5 + 0.8 * (fbm(p * 2.2) - 0.5) + 0.45 * (noise(p * 9.0) - 0.5) * seen(0.15, fine) - 0.45 * smoothstep(1.035, 1.0, s); m = grade(g, hex(0x9c7f52), hex(0xc2a470), hex(0xddc48e), hex(0xeddcb0), hex(0xfaf1d4)); }
      if (s < 1.0) m = lake(p, smoothstep(0.02, 0.24, 1.0 - s), fine, d);
      col = mix(m, col, smoothstep(102.0, 108.0, home));
    }
    return col;
  }

  vec3 look(vec2 px) {
    float line = horizon * size.y, below = px.y - line, side = px.x - size.x * 0.5, near = smoothstep(240.0, 30.0, eye.y), X = side / focal;
    if (below < 0.0) {
      vec3 c = sky(px, -below / size.y * 1.15); float u = size.y / 210.0, q = below * grain;
      if (near > 0.03) {
        float a = near * u * (6.0 + 50.0 * roll(X * 2.3 + 0.6, 3.0)), b = near * u * (5.0 + 30.0 * roll(X * 1.5, 8.0)), g = near * u * (3.0 + 21.0 * roll(X * 2.0, 14.0));
        if (-below < a) c = mix(hex(0x93c4e2), hex(0xcbe7f5), smoothstep(-0.05, 0.06, roll(X * 2.3 + 0.6, 3.0) - roll(X * 2.3 + 0.69, 3.0)) * 0.8 + 0.2 * (-below / a));
        if (-below < b) { float h = -below / b; c = grade(0.35 + 5.0 * (roll(X * 1.5, 8.0) - roll(X * 1.5 + 0.05, 8.0)) + 0.35 * h, hex(0x5fa583), hex(0x78ba93), hex(0x93cca0), hex(0xaedcae), hex(0xcbebc0)); }
        if (-below < g) {
          float h = -below / g, row = fract(h * 6.0 + 1.3 * noise(vec2(X * 4.0, 2.0)) - X * 1.6), l = 0.5 + 5.0 * (roll(X * 2.0, 14.0) - roll(X * 2.0 + 0.06, 14.0)) + 0.3 * (h - 0.5);
          l += 0.16 * smoothstep(0.75, 1.0, row) - 0.3 * smoothstep(0.3, 0.06, row); c = grade(l, hex(0x3f9148), hex(0x5cab4c), hex(0x7dc250), hex(0xa1d75b), hex(0xcdee7c));                                                              // terraces that follow the slope
        }
      }
      return c;
    }
    float d = eye.y * focal / max(below, 0.3); vec2 foot = vec2(d / focal, d * d / (focal * eye.y)), p = vec2(eye.x + side * d / focal, eye.z + d);
    // The satellite scans across the land. age counts passes since a place was last seen; cloud can hide it.
    float turn = time / ORBIT - (p.x * 0.96 + p.y * 0.28) / 2600.0, age = fract(turn), hid = smoothstep(0.55, 0.6, fbm(p / 300.0 + floor(turn) * 13.7)); gLast = time - (age + step(0.5, hid)) * ORBIT;
    vec3 c = land(p, d, foot);
    // Shadows of the passing clouds: wide over the fields, small over the meadow.
    if (eye.y > 12.0) c *= mix(vec3(1.0), vec3(0.62, 0.74, 0.86), smoothstep(0.52, 0.6, fbm(vec2(p.x / 620.0 - time * 0.02, p.y / 500.0 - time * 0.006))));
    else if (d < 400.0) c *= mix(vec3(1.0), vec3(0.8, 0.84, 0.87), smoothstep(0.54, 0.66, fbm(vec2(p.x / 46.0 - time * 0.06, p.y / 40.0 - time * 0.022))));
    if (sight > 0.0) {
      float old = smoothstep(0.3, 1.15, age + hid), tone = dot(c, vec3(0.3, 0.55, 0.15)); ivec2 w = ivec2(gl_FragCoord.xy) & 3;
      vec3 seenNow = mix(c, mix(vec3(tone), hex(0xeef8fd), 0.7), 0.8 * old), filled = WEAVE[w.y * 4 + w.x] / 16.0 < 0.3 * old - 0.06 ? mix(c, vec3(1.0), 0.62) : c;
      c = mix(c, mix(seenNow, filled, guess), sight); c = mix(c, hex(0xffffff), sight * 0.9 * smoothstep(0.012, 0.0, age)); c = mix(c, hex(0xffd24a), sight * 0.9 * smoothstep(0.006, 0.0, abs(age - 0.016)));
    }
    return mix(c, hex(0xd9f0fc), clamp(1.0 - exp(-pow(d / 8200.0, 1.05)), 0.0, 1.0));
  }
  void main() {
    vec2 px = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y); if (probing > 0.5) { look(px); ink = vec4((gOwn + 128.0) / 255.0, gWild, 1.0); return; }
    ink = vec4(snap(0.25 * (look(px + vec2(-0.25, -0.12)) + look(px + vec2(0.25, 0.12)) + look(px + vec2(0.12, -0.36)) + look(px + vec2(-0.12, 0.36))), px.y < horizon * size.y ? 0.014 : 0.032), 1.0);
  }`;
  const SHADES = ['1f5234 2f6f3f 3a8446 458d48 4b9548 5fa650 6cad40 78b845 8ac64d 9bd157 b1dc6a 59933a 68a33e 86c15a a4cf47 cadb52 e0c030 f2d63c ffe887 c9a62c 8a6436 a97c42 bb8e4e cda25c dcb878 d8ca94 e6dcab 1a82bd 2592cb 36a3d8 5cc4e8 7bd3f0 a9e3f7 ffffff 6fb58a 7fbf9f 8fc7b8 9ccfc8 a9d6d6 b4dcc0 a5cf8e 8fc08f c3d98f 3f7a4e 2f6496 1c6a9c 86b56a 6f9f6a f6fbe8 3f8a37 58a53c 78bf45 9ad653 c6ec70 88cb4c b0e162 f8ebc6 eed6a2 e0bf84 cda468 b08b54 9c7f52 5cc8e6 1a7fc0 8fd8f2 1d5a3c 2b7047 3d8a50 93c4e2 c4e2f2 74b493 a9d8ac 3d8a45 2f8fca'.split(' ').map((h) => '#' + h), ramp(['#0c5ab4', '#146ecb', '#2586dc', '#4ba5e6', '#86c8f1', '#bfe4f8', '#d9f0fc', '#ffffff'], 28), '#87704a', '#9d855a', '#b19a70', '#c2ae86', '#cdbd9c'].flat(), paint = painter(FRAG, SHADES);
  const river = (z) => 300 + 270 * Math.sin(z / 760 + 0.9) + 90 * Math.sin(z / 270);

  // ─── Things standing in the world (meters) ────────────────────────
  window.Art.seed(9);
  const clouds = [cloud(2.3, pile(7, 2.3, [[-0.12, 0.66], [0.32, 0.48], [-0.5, 0.4]])), cloud(1.95, pile(6, 1.95, [[0.04, 0.72], [0.32, 0.52], [-0.32, 0.5]])), cloud(2.6, pile(8, 2.6, [[-0.45, 0.42], [0.12, 0.54], [0.56, 0.38]])), cloud(2.15, pile(7, 2.15, [[0.16, 0.66], [-0.26, 0.54], [0.44, 0.42]])), cloud(2.7, pile(8, 2.7, [[-0.1, 0.36], [0.45, 0.3]]))], sky = [];
  // The first group surrounds the camera at the start and is behind it once it has come down.
  // The second stands far off along the skyline, spaced so that each cloud is seen whole.
  for (const [x, y, z, w, k] of [[-690, 700, -1830, 900, 0], [800, 690, -1780, 1000, 3], [-230, 560, -1420, 460, 4], [390, 540, -1300, 430, 2], [-1500, 740, -1340, 1150, 1], [1750, 740, -1310, 1250, 0],
    [640, 420, 3100, 1500, 1], [-1500, 620, 3600, 1500, 3], [-420, 420, 6200, 1350, 2], [2900, 620, 6800, 1900, 0], [-3700, 640, 6400, 2000, 4], [1500, 640, 9400, 2100, 3], [-2200, 660, 9800, 2100, 1], [4700, 700, 9000, 2400, 2]]) sky.push({ x, y, z, w, img: clouds[k], drift: 4 + 2.5 * rnd(), range: z < 0 ? 2300 : z * 0.95 + 2600 });
  window.Art.seed(9);
  const crowns = [tree(), tree({ leaves: 'dark', width: 1.1, spread: 0.85 }), tree({ leaves: 'bright', width: 1.45, spread: 1.15, trunk: 0.2 }), tree({ leaves: 'gold', width: 1.25 }), tree({ leaves: 'dark', width: 0.7, spread: 0.5, trunk: 0.18, reach: 0.16 }), palm(), palm(), bush(), bush('bright'), tree({ leaves: 'broad', width: 1.3, spread: 1 }), tree({ leaves: 'bright', width: 1.2, spread: 0.9 })], things = [];
  const grow = (x, z, h, k = [0, 1, 2, 9, 10, 4][Math.floor(rnd() * 5.6)]) => things.push({ x, z, h, kind: k });
  [[-18, 29, 10, 0], [15.5, 25, 9.4, 9], [27, 37, 12, 1], [-33, 42, 12.5, 2], [39, 50, 13, 10], [-14, 62, 11, 1], [24, 72, 10.5, 3], [-48, 62, 13, 9], [55, 72, 13, 0], [-25, 80, 12, 3], [22, 56, 13.5, 5], [24.5, 58, 11.5, 6], [-30, 68, 13, 6], [-41, 70, 12, 5], [33, 70, 2.6, 7], [-20, 40, 2.2, 8], [12.4, 46, 2.1, 7], [-38, 52, 2.6, 7], [44, 60, 2.6, 8], [12.6, 30, 1.5, 8]].forEach((t) => grow(...t));
  while (things.length < 900) { const close = things.length > 420, z = close ? -330 + rnd() * 900 : -2300 + rnd() * 3700, x = (rnd() - 0.5) * (close ? 820 : 1900), off = Math.abs(x - river(z)); if (off > 52 && Math.hypot(x, z - 25) > 112 && !(z > 60 && Math.abs(x + 14) < z * 0.42 && rnd() < 0.9)) { for (let i = 0, n = 1 + rnd() * 3; i < n; i++) grow(x + (rnd() - 0.5) * 26, z + (rnd() - 0.5) * 20, 8 + rnd() * 6, rnd() < 0.07 ? 3 : rnd() < 0.06 ? 5 : undefined); } }
  things.push(new House(11.5, 66, 0.35, 12, 7.5), new House(-4.2, 73, 0.35, 7, 5.6, { wall: 2.7, rise: 2.5, door: 0.9, windows: [-1.9] }));
  for (const [x, z] of [[-150, 190], [-128, 196], [-106, 202], [-144, 218], [-122, 224], [120, 240], [142, 234], [128, 264], [-240, 62], [-222, 84], [196, 92], [214, 110]]) things.push(new House(x, z, 0.25, 10, 7));
  const sitter = reader(), lilies = [flame(), flame()];
  const small = (w, h, fn) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d'), dot = (i, j, col) => { x.fillStyle = col; x.fillRect(Math.round(i), Math.round(j), 1, 1); }; fn(dot); return c; };
  const tufts = Array.from({ length: 6 }, tuft), daisies = [daisy(), daisy('#ffe05a', '#eda91a'), daisy()], sedges = Array.from({ length: 3 }, sedge), LOTUS = [lotus(), lotus()];
  const stone = [[16, 9], [11, 7], [22, 13]].map(([w, h]) => [w * 7, h * 7]).map(([w, h]) => heap(w, h, [[w * 0.5, h * 0.66, w * 0.42, 0], [w * 0.36, h * 0.5, w * 0.28, 14], [w * 0.68, h * 0.62, w * 0.28, 7]], ramp(['#51637c', '#7288a0', '#9aaec2', '#c6d5e2', '#eef5fa'], 11).map(rgb), { rough: 0.12 }));
  const PAD = ramp(['#1c7046', '#2f9a52', '#55bb5c', '#8ad768', '#c0ec86'], 9), pad = [0, 1, 2].map((n) => small(150, 54, (dot) => { for (let j = 0; j < 54; j++) for (let i = 0; i < 150; i++) { const u = (i + 0.5 - 75) / 75, v = (j + 0.5 - 27) / 27, d = u * u + v * v, t = Math.atan2(v, u) - 0.5 - n; if (d > 1 || (Math.abs(((t + Math.PI * 3) % TAU) - Math.PI) < 0.2 && d > 0.06)) continue; const vein = d > 0.04 && Math.abs(Math.sin(t * 6)) < 0.1, l = 0.48 - 0.16 * u - 0.2 * v + (vein ? 0.14 : 0) + (d > 0.8 ? (v > 0 ? -0.2 : 0.16) : 0) + 0.2 * (vn(i / 9, j / 4) - 0.5); dot(i, j, PAD[clamp(Math.floor(l * 9), 0, 8)]); } }));
  const inPond = (x, z) => Math.hypot((x + 4.6) / 9.2, (z - 14) / 5), laneX = (z) => 10.2 - 4.2 * Math.sin((z - 12) / 13);
  const figures = new Map(), place = (img, x, z, h, flat = false) => { if (!figures.has(img)) figures.set(img, img.at ? img : enlarge(img, 1, 0.5)); things.push({ x, z, h, img: figures.get(img), flat }); };
  for (let n = 0; n < 420; n++) { const z = 3.4 + 62 * rnd() ** 1.5, x = (rnd() - 0.5) * (14 + z * 1.5); if (inPond(x, z) < 1.2 || Math.abs(x - laneX(z)) < 1.1 || Math.hypot(x - 4.4, z - 10.4) < 1.5) continue; place(rnd() < 0.7 ? tufts[Math.floor(rnd() * 6)] : daisies[Math.floor(rnd() * 3)], x, z, 0.36 + rnd() * 0.2); }
  for (let n = 0; n < 60; n++) { const a = rnd() * TAU, r = 0.25 + 0.55 * rnd(); place(pad[Math.floor(rnd() * 3)], -4.6 + Math.cos(a) * 9.2 * r, 14 + Math.sin(a) * 5 * r, 0.24, true); if (n % 6 === 0) place(LOTUS[n % 2], -4.6 + Math.cos(a) * 9.2 * r, 13.97 + Math.sin(a) * 5 * r, 0.34); }
  for (const [x, z, k] of [[-12.5, 17.4, 0], [-11, 18.4, 1], [-14, 15.6, 2], [-9.2, 18.9, 0], [2.6, 18, 1], [4, 17, 2], [-13.4, 16.6, 1]]) place(sedges[k], x, z, 2.2);
  for (const [x, z, k, h] of [[1.2, 9.6, 2, 0.5], [0.2, 9.2, 1, 0.3], [-11.6, 9.8, 2, 0.6], [-12.8, 10.6, 0, 0.4], [5.1, 15.6, 2, 0.6], [-1.4, 19.4, 0, 0.5], [0.4, 19.8, 1, 0.4]]) { place(stone[k], x, z, h); things[things.length - 1].firm = true; }
  things.push({ x: 4.5, z: 10.5, h: 1.3, person: true });
  for (const [x, z] of [[5.6, 10.6], [6.3, 11.5], [7.4, 10.3], [-0.2, 17.6], [7.9, 13.1], [-13.4, 12.2], [-12.4, 17.2], [1.4, 18.6], [6.9, 14.2], [-14.6, 14.6]]) things.push({ x, z, h: 0.95, img: lilies[things.length % 2] });
  things.sort((a, b) => b.z - a.z);

  // ─── The camera's path ────────────────────────────────────────────
  const PATH = [[0, 900, -2950, 0.66], [0.2, 760, -2500, 0.5], [0.42, 330, -1250, 0.2], [0.6, 60, -230, 0.26], [0.74, 3.1, 0, 0.4], [0.87, 3.1, 0.4, 0.4], [1, 5.2, 7.2, -0.55]];
  let W = 0, H = 0, S = 4, F = 300, phone = false, time = 0, p = 0, want = 0, speed = 0;
  // One smooth curve through every height, distance and tilt, so the camera never jolts.
  const curve = (pick) => {
    const x = PATH.map((k) => k[0]), y = PATH.map(pick), n = x.length, d = x.slice(1).map((v, i) => (y[i + 1] - y[i]) / (v - x[i]));
    const m = x.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
    return (v) => { let i = 0; while (i < n - 2 && v > x[i + 1]) i++; const h = x[i + 1] - x[i], t = clamp((v - x[i]) / h), u = t * t, w = u * t; return (2 * w - 3 * u + 1) * y[i] + (w - 2 * u + t) * h * m[i] + (3 * u - 2 * w) * y[i + 1] + (w - u) * h * m[i + 1]; };
  };
  const height = curve((k) => Math.log(k[1])), ahead = curve((k) => k[2]), LOW = [0, 0.1, 0.04, 0.06, 0.15, 0.15, 0], tilts = [curve((k) => k[3]), curve((k) => k[3] - LOW[PATH.indexOf(k)])], tilt = (v) => tilts[phone ? 1 : 0](v);
  const camera = () => ({ x: mix(phone ? 1.9 : 0, -4.6, ease(clamp((p - 0.84) / 0.16))), y: Math.exp(height(p)), z: ahead(p), line: tilt(p) });
  // ─── One wind ─────────────────────────────────────────────────────
  const gust = (x, z) => 0.5 + 0.2 * Math.sin(x * 0.11 + z * 0.05 - time * 1.1) + 0.2 * Math.sin(x * 0.047 - z * 0.09 - time * 0.7 + 1.7 * Math.sin(z * 0.03 + time * 0.2)) + 0.1 * Math.sin(x * 0.42 + z * 0.17 - time * 2.6);
  // A plant bends more toward its top. It is drawn in level strips, each moved by whole pixels.
  function bend(im, X, Y, top) { const h = im.height, n = Math.min(16, Math.ceil(h / 4)); if (Math.abs(top) < 0.6 || n < 3) { g.drawImage(im, X, Y); return; } for (let i = 0; i < n; i++) { const a = Math.round((i * h) / n), b = Math.round(((i + 1) * h) / n); g.drawImage(im, 0, a, im.width, b - a, X + Math.round(top * (1 - (a + b) / 2 / h) ** 1.4), Y + a, im.width, b - a); } }
  function butterflies(spot) { for (let i = 0; i < 7; i++) { const t = time * 0.35 + i * 7, x = [6, -1, 8, 2, 11, 5, 14][i] + 2.6 * Math.sin(t * 1.3 + i) + 1.2 * Math.sin(t * 3.1), z = [11, 18, 13, 8, 20, 24, 17][i] + 2 * Math.cos(t * 1.1), y = 0.7 + 0.5 * Math.sin(t * 2.7) + 0.15 * Math.sin(time * 9 + i), [X, Y, k, d] = spot({ x, z }, y); if (d < 5) continue; const r = Math.max(1, Math.min(3, Math.round(k * 0.06))), open = Math.sin(time * 15 + i * 2) > 0, c = ['#ffffff', '#ffd84a', '#ff9a3c', '#ffffff', '#8fd0ff', '#ffd84a', '#ffffff'][i]; g.fillStyle = c; const a = Math.round(X), b = Math.round(Y); if (open) { g.fillRect(a - r, b - r, r, r + 1); g.fillRect(a + 1, b - r, r, r + 1); } else g.fillRect(a, b - r - 1, 1, r + 1); g.fillStyle = '#3a2a20'; g.fillRect(a, b - 1, 1, r + 1); } }

  // ─── Sky: balloons in a moving flow ───────────────────────────────
  // Two large eddies that sway from side to side, a standard example of a simple flow in which
  // paths that start together separate. x runs from 0 to 2 and y from 0 to 1.
  const flow = (x, y, t) => { const a = 0.25 * Math.sin((TAU * t) / 10), b = 1 - 2 * a, f = a * x * x + b * x, A = Math.PI * 0.1; return [-A * Math.sin(Math.PI * f) * Math.cos(Math.PI * y), A * Math.cos(Math.PI * f) * Math.sin(Math.PI * y) * (2 * a * x + b)]; };
  const ride = (q, t, dt) => { const [a, b] = flow(q.x, q.y, t), [c, d] = flow(q.x + (a * dt) / 2, q.y + (b * dt) / 2, t + dt / 2); q.x += c * dt; q.y += d * dt; };
  const AIR = 0.8, box = () => (phone ? [W * 0.05, H * 0.07, W * 0.9, H * 0.36] : [W * 0.43, H * 0.06, W * 0.54, H * 0.5]), skyAt = (q) => { const [x, y, w, h] = box(); return [x + (q.x / 2) * w, y + (1 - q.y) * h]; };
  const sonde = ['#ffffff', '#e0362f'].map((c, i) => small(11, 22, (dot) => { const T = ramp(i ? ['#9c1620', '#e0362f', '#ff8f7c'] : ['#8fb4d0', '#e6f3fb', '#ffffff'], 6); for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (x * x + y * y < 27) dot(5 + x, 5 + y, T[clamp(Math.floor(3.2 - x * 0.35 - y * 0.42), 0, 5)]); for (let y = 11; y < 18; y++) dot(5, y, '#dcebf5'); for (let y = 18; y < 22; y++) for (let x = 3; x < 8; x++) dot(x, y, y === 18 ? '#ffffff' : '#c9d8e4'); }));
  let probes = [], marks = [], flights = [], guessed = null, airTime = 0, mood = '';
  function blow(dt) {                                                                   // one step of the sky
    if (mood !== mode.now) { mood = mode.now; marks = []; flights = []; guessed = null; }
    airTime += dt * AIR; if (!probes.length) probes = [[0.3, 0.3], [0.7, 0.75], [1.2, 0.35], [1.65, 0.7], [1.45, 0.15], [0.95, 0.55]].map(([x, y], i) => ({ x, y, i }));
    if (mood === 'observe') { for (const q of probes) { ride(q, airTime, dt * AIR); if (Math.floor((time + q.i * 0.31) / 1.3) !== Math.floor((time - dt + q.i * 0.31) / 1.3)) marks.push({ x: q.x, y: q.y, age: 0 }); } for (const k of marks) k.age += dt; marks = marks.filter((k) => k.age < 9); }
    if (mood === 'act') { if (!flights.length) release(...tender(0.03)); for (const q of flights) ride(q, airTime, dt * AIR); }
    if (mood === 'predict' && (!guessed || time - guessed.born > 15)) {
      const s = tender(0.02), paths = Array.from({ length: 15 }, (_, i) => { const q = { x: s[0] + (i ? (Math.random() - 0.5) * 0.05 : 0), y: s[1] + (i ? (Math.random() - 0.5) * 0.05 : 0) }, line = [[q.x, q.y]]; let t = airTime; for (let n = 1; n <= 320; n++) { ride(q, t, 0.04); t += 0.04; if (n % 4 === 0) line.push([q.x, q.y]); } return line; }); guessed = { born: time, paths };
    }
  }
  // The start, among many, whose close neighbors end farthest apart: there a forecast is hardest.
  function tender(off) { let best = [0.62, 0.34], far = 0; for (let i = 0; i < 60; i++) { const x = 0.25 + 1.5 * Math.random(), y = 0.2 + 0.6 * Math.random(), set = [[0, 0], [off, 0], [-off, 0], [0, off], [0, -off]].map(([a, b]) => ({ x: x + a, y: y + b })); let t = airTime, near = 0; for (let n = 0; n < 128; n++) { set.forEach((q) => ride(q, t, 0.1)); t += 0.1; if (n === 40) near = Math.max(...set.map((q) => Math.hypot(q.x - set[0].x, q.y - set[0].y))); } const d = Math.max(...set.map((q) => Math.hypot(q.x - set[0].x, q.y - set[0].y))) - 2 * near; if (d > far) { far = d; best = [x, y]; } } return best; }
  const release = (x, y) => { for (let i = 0; i < 11; i++) flights.push({ x: x + (Math.random() - 0.5) * 0.07, y: y + (Math.random() - 0.5) * 0.07 }); flights = flights.slice(-33); };
  function weather() {
    const show = clamp((p - 0.1) / 0.07) * clamp((0.3 - p) / 0.06); if (show <= 0) return; g.globalAlpha = show;
    const hang = (q, k) => { const [x, y] = skyAt(q); g.drawImage(sonde[k], Math.round(x) - 5, Math.round(y) - 5); };
    if (mood === 'observe') { for (const k of marks) { const [x, y] = skyAt(k).map(Math.round); g.globalAlpha = show * clamp((9 - k.age) / 4); g.fillStyle = '#ffffff'; g.fillRect(x - 2, y, 5, 1); g.fillRect(x, y - 2, 1, 5); } g.globalAlpha = show; probes.forEach((q) => hang(q, 0)); }
    if (mood === 'act') flights.forEach((q) => hang(q, 1));
    if (mood === 'predict' && guessed) {
      const t = time - guessed.born, upto = Math.min(80, t * 22), C = ramp(['#ffffff', '#fff0a8', '#ffc53a', '#ff7d2e'], 12); g.globalAlpha = show * clamp((15 - t) / 1.2);
      for (const line of guessed.paths) for (let n = 1; n < upto; n++) { const [x, y] = skyAt({ x: line[n][0], y: line[n][1] }); g.fillStyle = C[Math.min(11, Math.floor(n / 6.8))]; g.fillRect(Math.round(x), Math.round(y), n > 76 ? 3 : 2, n > 76 ? 3 : 2); }
      const at = clamp((t - 2.5) * 7.4, 0, 79.9), i = Math.floor(at), [a, b] = [guessed.paths[0][i], guessed.paths[0][Math.min(80, i + 1)]]; hang({ x: mix(a[0], b[0], at - i), y: mix(a[1], b[1], at - i) }, 1);          // what then happens
    }
    g.globalAlpha = 1;
  }

  // ─── Land: what the satellite has seen ────────────────────────────
  const cuts = new Float32Array(24); let cut = 0;
  const orbit = () => ({ sight: smooth((p - 0.3) / 0.08) * smooth((0.54 - p) / 0.07), guess: mode.now === 'predict' ? 1 : 0, cuts: { list: cuts } }), smooth = (t) => ease(clamp(t));
  function harvest(X, Y) {
    const c = camera(); paint(W, H, { eye: [c.x, c.y, c.z], horizon: c.line, focal: F, time, grain: 1, ...orbit(), probing: 1 });
    for (const [a, b] of [[0, 0], [14, 0], [-14, 0], [0, 10], [0, -10], [30, 0], [-30, 0], [0, 24]]) { const x = Math.round(X + a), y = Math.round(Y + b); if (x < 0 || y <= c.line * H + 4 || x >= W || y >= H) continue; const d = probe(x, y); if (d[2] < 128) { cuts.set([d[0] - 128, d[1] - 128, time, 1], (cut++ % 6) * 4); break; } }
    draw();
  }

  // ─── Meadow: a dog that looks, plans and goes ─────────────────────
  window.Art.seed(21);
  const WALK = Array.from({ length: 8 }, (_, i) => dog(i / 8)), SIT = dog(0, true), pet = { x: 3.4, z: 23, face: 1, a: 2.4, path: null, at: 0, wait: 1, gone: 0, tries: [], goal: null };
  const solid = [...things.filter((o) => o.kind !== undefined && o.z < 70 && o.z > 3 && Math.abs(o.x) < 45).map((o) => [o.x, o.z, o.h > 4 ? 1.2 : 1.6]), ...things.filter((o) => o.firm).map((o) => [o.x, o.z, 0.9]), [4.5, 10.5, 1.3], [11.5, 66, 8], [-4.2, 73, 5], [-11, 17.5, 3], [3.3, 17.5, 1.5]];
  const closed = (x, z, more = 0) => inPond(x, z) < 1.22 + more * 0.1 || solid.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + more);
  // Plan by imagination: try many curved paths, keep the best few, and try again near those.
  function plan(gx, gz) {
    const s = [pet.x, pet.z], dx = gx - s[0], dz = gz - s[1], len = Math.hypot(dx, dz) || 1, nx = -dz / len, nz = dx / len, line = (a, b) => { const c1 = [s[0] + dx * 0.3 + nx * a, s[1] + dz * 0.3 + nz * a], c2 = [s[0] + dx * 0.7 + nx * b, s[1] + dz * 0.7 + nz * b], n = Math.max(24, Math.round(len * 2.2)), out = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; out.push([u * u * u * s[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * gx, u * u * u * s[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * gz]); } return out; };
    const cost = (q) => { let c = 0; for (let i = 1; i < q.length; i++) { c += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); if (closed(q[i][0], q[i][1], 0.25)) c += 40; if (q[i][1] < 4.6) c += 20; } return c; };
    let ma = 0, mb = 0, sd = 5 + len * 0.6, all = [], tries = null; const bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(TAU * Math.random());
    for (let k = 0; k < 6; k++) { const set = Array.from({ length: 46 }, () => { const a = ma + sd * bell(), b = mb + sd * bell(), q = line(a, b); return { a, b, q, c: cost(q) }; }).sort((x, y) => x.c - y.c); if (!tries) tries = set.slice(0, 26); all.push(set[0]); const top = set.slice(0, 8); ma = top.reduce((v, e) => v + e.a, 0) / 8; mb = top.reduce((v, e) => v + e.b, 0) / 8; sd *= 0.6; }
    const best = all.sort((x, y) => x.c - y.c)[0]; pet.path = best.q; pet.tries = tries.map((e) => e.q); pet.goal = [gx, gz]; pet.at = 0; pet.wait = mode.now === 'observe' ? 0.2 : mode.now === 'act' ? 1.6 : 3.4; pet.full = pet.wait;
  }
  function live(dt) {                                                                    // one step of the dog
    if (pet.path) {
      if (pet.wait > 0) { pet.wait -= dt; return; }
      let go = 2.7 * dt; while (go > 0 && pet.at < pet.path.length - 1) { const [x, z] = pet.path[pet.at + 1], d = Math.hypot(x - pet.x, z - pet.z); if (d <= go) { pet.x = x; pet.z = z; pet.at++; go -= d; } else { const ax = (x - pet.x) / d, az = (z - pet.z) / d; pet.x += ax * go; pet.z += az * go; go = 0; let turn = Math.atan2(az, ax) - pet.a; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); pet.a += turn * Math.min(1, dt * 7); if (Math.abs(ax) > 0.15) pet.face = ax > 0 ? 1 : -1; } }
      pet.gone += dt; if (pet.at >= pet.path.length - 1) { pet.path = null; pet.wait = mode.now === 'act' ? 1e9 : mode.now === 'predict' ? 0.7 : 2.2; }
    } else { pet.wait -= dt; pet.a += 0.35 * Math.sin(time * 0.8) * dt; if (mode.now !== 'act' && pet.wait > 5) pet.wait = 0.5; if (pet.wait <= 0) for (let i = 0; i < 40; i++) { const z = 20 + 10 * Math.random(), x = phone ? 1.9 + z * 0.26 * (2 * Math.random() - 1) : mix(-0.02 * z, 0.5 * z, Math.random()); if (!closed(x, z, 0.5) && Math.hypot(x - pet.x, z - pet.z) > 6) { plan(x, z); break; } } }
  }
  function send(x, z) { if (z < 5 || z > 60 || Math.abs(x) > 30) return; for (let i = 0; i < 40 && closed(x, z, 0.4); i++) { x += (x + 4.6) * 0.04 + 0.05; z += (z - 14) * 0.06 + 0.05; } plan(x, z); }
  const dotted = (spot, x, z, col, big = 1) => { const [X, Y, k, d] = spot({ x, z }, 0); if (d < 1.5) return; const r = Math.max(1, Math.min(4, Math.round(k * 0.05 * big))); g.fillStyle = col; g.fillRect(Math.round(X), Math.round(Y), r + (big > 1 ? 1 : 0), r); };
  function ground(spot) {                                                                // what the dog sees or imagines, drawn on the grass
    const show = clamp((p - 0.68) / 0.06) * clamp((0.9 - p) / 0.05); if (show <= 0) return; g.globalAlpha = show;
    if (mode.now === 'observe') for (let i = 0; i <= 26; i++) { const a = pet.a + (i / 26 - 0.5) * 1.35; let r = 0.9, hit = false; while (r < 11 && !hit) { r += 0.3; hit = closed(pet.x + Math.cos(a) * r, pet.z + Math.sin(a) * r); } for (let q = 1.4; q < r; q += 0.9) dotted(spot, pet.x + Math.cos(a) * q, pet.z + Math.sin(a) * q, '#ffffff'); if (hit) dotted(spot, pet.x + Math.cos(a) * r, pet.z + Math.sin(a) * r, '#ffd24a', 2); }
    else if (pet.path) {
      const t = pet.wait > 0 ? 1 - pet.wait / pet.full : 1; if (pet.wait > 0) pet.tries.slice(0, Math.ceil(t * 1.6 * pet.tries.length)).forEach((q) => { for (let i = 1; i < q.length; i++) dotted(spot, q[i][0], q[i][1], closed(q[i][0], q[i][1], 0.25) ? '#ff8f7c' : '#ffffff'); });
      if (t > 0.6) for (let i = pet.at + 1; i < pet.path.length; i++) dotted(spot, pet.path[i][0], pet.path[i][1], '#ffd24a', 2);
      for (let i = 0; i < 14; i++) dotted(spot, pet.goal[0] + 0.55 * Math.cos((i / 14) * TAU), pet.goal[1] + 0.55 * Math.sin((i / 14) * TAU), '#ffd24a', 1.4);
    }
    g.globalAlpha = 1;
  }
  function drawDog(spot) {
    const [x, y, k, d] = spot(pet, 0); if (d < 2) return; const going = pet.path && pet.wait <= 0, im = (going ? WALK[Math.floor(pet.gone * 11) % 8] : pet.path || Math.sin(time * 0.3) > 0.2 ? WALK[0] : SIT).at(1.1 * k), X = Math.round(x), Y = Math.round(y), w = Math.round(im.width * 0.36); g.fillStyle = 'rgba(26,84,52,0.42)'; g.fillRect(X - w, Y - 1, w * 2, Math.max(1, Math.round(k * 0.05))); g.fillRect(X - w + 2, Y - 2, w * 2 - 4, Math.max(2, Math.round(k * 0.1)));
    if (pet.face > 0) g.drawImage(im, X - (im.width >> 1), Y - im.height + 1); else { g.save(); g.translate(X + (im.width >> 1), Y - im.height + 1); g.scale(-1, 1); g.drawImage(im, 0, 0); g.restore(); }
  }
  function draw() {
    if (!W) return;
    const c = camera(), line = c.line * H;
    g.imageSmoothingEnabled = false; g.drawImage(paint(W, H, { eye: [c.x, c.y, c.z], horizon: c.line, focal: F, time, grain: S / unit(W * S), ...orbit(), probing: 0 }), 0, 0);
    const spot = (o, y) => { const d = o.z - c.z; return [W / 2 + ((o.x - c.x) * F) / d, line + ((c.y - y) * F) / d, F / d, d]; };
    for (const s of sky.sort((a, b) => b.z - a.z)) {
      const [x, y, k, d] = spot({ x: ((((s.x + time * s.drift + s.range) % (2 * s.range)) + 2 * s.range) % (2 * s.range)) - s.range, z: s.z }, s.y); if (d < 160) continue;
      const h = (s.w * k) / s.img.ratio; if (h < 3 || x + s.w * k * 0.5 < 0 || x - s.w * k * 0.5 > W || y < -4 || y - h > H) continue;
      const im = s.img.at(h); g.globalAlpha = clamp((d - 160) / 300); g.drawImage(im, Math.round(x - im.width / 2), Math.round(y) - im.height); g.globalAlpha = 1;
    }
    weather();
    if (c.y < 14) for (let i = 0; i < 6; i++) {
      const a = time * (0.09 + 0.02 * (i % 3)) * (i % 2 ? 1 : -1) + i * 1.9, r = 0.3 + 0.08 * (i % 4), fx = -4.6 + Math.cos(a) * 9.2 * r + 0.5 * Math.sin(time * 0.6 + i), fz = 14 + Math.sin(a) * 5 * r, [x, y, k] = spot({ x: fx, z: fz }, 0), long = Math.round(0.78 * k), dir = -Math.sin(a) * (i % 2 ? 1 : -1) > 0 ? 1 : -1, [skin, mark] = [['#f4f6ee', '#d0202a'], ['#f2a900', '#b9740f'], ['#f4f6ee', '#f2a900'], ['#d0202a', '#8f1119'], ['#f4f6ee', '#d0202a'], ['#f2a900', '#f4f6ee']][i];
      for (let n = 0; n < long; n++) {
        const u = n / long, body = u < 0.8 ? Math.sin(Math.PI * Math.min(1, 0.1 + u * 1.06)) ** 0.7 : 0.22 + 3.1 * (u - 0.8), fat = Math.max(1, Math.round(long * 0.24 * body)), wag = Math.sin(time * 5 - u * 4 + i) * u * u * long * 0.06, X0 = Math.round(x - dir * (n - long / 2)), Y0 = Math.round(y - fat / 2 + wag);
        for (let j = 0; j < fat; j++) { const v = (j + 0.5) / fat, on = vn(u * 5 + i * 9, v * 1.4) > 0.52 && u < 0.82, c = rgb(on ? mark : skin), l = v < 0.3 ? 1.12 : v > 0.72 ? 0.74 : 1; if (u > 0.9 && Math.abs(v - 0.5) < (u - 0.9) * 2.6) continue; g.fillStyle = `rgb(${c.map((q) => Math.min(255, Math.round(q * l))).join(',')})`; g.fillRect(X0, Y0 + j, 1, 1); }
        if (n % 3) { g.fillStyle = 'rgba(16,86,140,0.45)'; g.fillRect(X0 + 1, Y0 + fat, 1, Math.max(1, Math.round(fat * 0.25))); }
      }
      if (long > 12) { g.fillStyle = '#14202e'; g.fillRect(Math.round(x + dir * long * 0.4), Math.round(y - 1), Math.max(1, Math.round(long / 22)), Math.max(1, Math.round(long / 22))); }
    }
    if (c.y < 14) for (let i = 0; i < 3; i++) { const q = ((time * 0.32 + i / 3) % 1), [x, y, k] = spot({ x: -4.6 + [2.6, -4.4, 0.4][i], z: 14 + [-1.6, 0.8, 2][i] }, 0), R = q * 1.5 * k; g.fillStyle = q < 0.6 ? '#ffffff' : '#a9e3f7'; for (let a = 0; a < TAU; a += 0.7 / Math.max(2, R)) if (vn(a * 3, i) > 0.35) g.fillRect(Math.round(x + Math.cos(a) * R), Math.round(y + Math.sin(a) * R * 0.3), 1, 1); }
    if (c.y < 14) ground(spot); let led = c.y >= 14;
    if (c.y < 420) for (const o of things) {
      if (!led && o.z < pet.z) { led = true; drawDog(spot); }
      if (o.img && !o.tall && c.y > 26) continue;
      const [x, y, k, d] = spot(o, 0); if (d < 1.2) continue;
      if (o.home) { if (o.h * k < 1.2 || x < -40 - 12 * k || x > W + 40 + 12 * k) continue; const im = o.at(c, W, H, F, line, Math.abs(p - want) > 1e-3); if (im) g.drawImage(im[0], im[1], im[2]); continue; }
      const h = o.h * k; if (h < 2.2 || x < -h * 1.6 || x > W + h * 1.6 || y - h > H) continue;
      const im = (o.person ? sitter : o.img || crowns[o.kind]).at(h), X0 = Math.round(x - im.width / 2), Y0 = Math.round(y);
      if (o.flat) { g.drawImage(im, X0, Y0 - (im.height >> 1)); continue; }
      if (h > 9) { const w = im.width * (o.person || !o.img ? 0.42 : 0.36), t = Math.max(1, Math.round(h * 0.035)); g.fillStyle = 'rgba(34,92,52,0.42)'; for (let j = -t; j <= t; j++) { const u = Math.round(w * Math.sqrt(1 - (j / (t + 0.5)) ** 2)); g.fillRect(Math.round(x + w * 0.16) - u, Y0 + j, u * 2, 1); } }
      bend(im, X0, Y0 - im.height + 1, o.person || o.firm ? 0 : k * o.h * (o.img ? 0.3 : 0.036) * (gust(o.x, o.z) - 0.4 + 0.12 * Math.sin(time * 2.3 + o.x * 3 + o.z)));
    }
    if (c.y < 14) { if (!led) drawDog(spot); butterflies(spot); }
    // White birds cross at mid height.
    if (p < 0.7) for (let i = 0; i < 5; i++) { const bx = ((time * (9 + i) + i * 61) % (W + 60)) - 30, by = H * (0.3 + 0.05 * i + 0.21 * clamp(1 - p / 0.15)) + 5 * Math.sin(time * 0.7 + i), f = Math.floor(time * 5 + i) % 2; g.fillStyle = '#fff'; g.fillRect(Math.round(bx), Math.round(by), 2, 1); g.fillRect(Math.round(bx) - 2, Math.round(by) - (f ? 1 : -1), 2, 1); g.fillRect(Math.round(bx) + 2, Math.round(by) - (f ? 1 : -1), 2, 1); }
  }
  // ─── One continuous descent ───────────────────────────────────────
  // Every scene is drawn again at each step of the approach, so going closer shows more, not larger dots.
  // The next scene opens from the middle of the last: the water in the meadow, a fish in the water,
  // the nucleus in the cell.
  const pond = document.getElementById('pond'), shown = (e, on) => { e.style.visibility = on ? 'visible' : 'hidden'; };
  function show(tick, dt) {
    const q = p - 1, u = clamp((p - 0.885) / 0.11), wet = u > 0 && q < 0.8;
    shown(cv, u < 1); iris(cv, ease(u), true); shown(pond, wet);
    if (wet) { if (tick && q < 0.2) window.pond.step(); window.pond.paint(q <= 0 ? mix(0.55, 1, ease(clamp((p - 0.885) / 0.115))) : 11 ** ease(clamp((q - 0.05) / 0.72)), q > 0.04 ? ease(clamp((q - 0.05) / 0.5)) : -1); }
    window.Inner.show(q, tick ? dt : 0);
  }
  const parts = [...document.querySelectorAll('.part')], STAY = [0, 0.2, 0.41, 0.8, 1, 2, 3];
  const read = () => {
    const mid = innerHeight / 2, at = parts.map((e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2 - mid; });
    let i = at.findIndex((d) => d > 0); if (i < 0) i = at.length; const a = Math.max(0, i - 1), b = Math.min(i, at.length - 1);
    want = mix(STAY[a], STAY[b], a === b ? 0 : ease(clamp((-at[a] / (at[b] - at[a]) - 0.16) / 0.68)));
  };
  new ResizeObserver(() => {
    const r = stage.getBoundingClientRect(); S = grid(r.width); phone = r.width < 620;
    W = Math.ceil(r.width / S); H = Math.ceil(r.height / S); F = 0.8 * Math.max(W, H * 1.1); cv.width = W; cv.height = H; cv.style.width = `${W * S}px`; cv.style.height = `${H * S}px`; window.pond.resize(r); window.Inner.resize(r); read(); p = want; speed = 0; draw(); show(false, 0);
  }).observe(stage);
  addEventListener('scroll', () => { read(); if (still) { p = want; if (p < 1) draw(); show(false, 0); } }, { passive: true });
  // Click a place to go there. The pond itself can be clicked too.
  const STOPS = { sky: 0, air: 1, land: 2, meadow: 3, pond: 4, cell: 5, dna: 6 }, places = [...document.querySelectorAll('[data-go]')];
  const go = (k) => scrollTo({ top: scrollY + (() => { const r = parts[STOPS[k]].getBoundingClientRect(); return r.top + r.height / 2 - innerHeight / 2; })(), behavior: still ? 'auto' : 'smooth' });
  places.forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
  const mark = () => { const k = want < 0.3 ? 'sky' : want < 0.62 ? 'land' : want < 0.92 ? 'meadow' : want < 1.5 ? 'pond' : want < 2.5 ? 'cell' : 'dna'; places.forEach((b) => b.setAttribute('aria-current', String(b.dataset.go === k))); };
  const onPond = (e) => { if (want < 0.6 || want > 0.94) return false; const r = stage.getBoundingClientRect(), c = camera(), y = (e.clientY - r.top) / S - c.line * H; if (y <= 0) return false; const d = (c.y * F) / y; return inPond(c.x + (((e.clientX - r.left) / S - W / 2) * d) / F, c.z + d) < 1; };
  // Touching a scene is an intervention in it. Touching the pond from the meadow goes into the pond.
  stage.addEventListener('click', (e) => {
    if (e.target.closest('button')) return; const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, c = camera(), below = y / S - c.line * H;
    if (onPond(e)) go('pond'); else if (p < 0.12) go('air');
    else if (p < 0.3) { mode.set('act'); mood = 'act'; const [a, b, w, h] = box(); release(clamp(((x / S - a) / w) * 2, 0.04, 1.96), clamp(1 - (y / S - b) / h, 0.05, 0.95)); }
    else if (p < 0.56) { mode.set('act'); harvest(x / S, y / S); }
    else if (p < 0.94) { if (below > 2) { const d = (c.y * F) / below; mode.set('act'); send(c.x + ((x / S - W / 2) * d) / F, c.z + d); } }
    else if (p > 1.6) window.Inner.touch(x / unit(r.width), y / unit(r.width), p - 1);
  });
  stage.addEventListener('pointermove', (e) => { stage.style.cursor = onPond(e) ? 'pointer' : ''; });
  addEventListener('scroll', mark, { passive: true }); mark(); addEventListener('view', () => { pet.path = null; if (mode.now !== 'act') pet.wait = Math.min(pet.wait, 0.3); if (still && W) { blow(0.01); if (p < 1) draw(); show(false, 0); } });
  // The view follows the scroll like a damped spring: it starts and stops without a jerk.
  // Movement is drawn on every frame; the life inside the scenes runs at a fixed 30 steps a second.
  function follow(dt) { const o = 2 / 0.3, x = o * dt, k = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), d = p - want, t = (speed + o * d) * dt; speed = (speed - o * t) * k; p = want + (d + t) * k; if (Math.abs(p - want) < 2e-5 && Math.abs(speed) < 1e-4) { p = want; speed = 0; } }
  let last = 0, beat = 0;
  if (!still) { const loop = (now) => {
    const dt = Math.min(0.1, (now - (last || now)) / 1000), moving = p !== want; last = now; time += dt; follow(dt);
    const tick = now - beat > 30, step = Math.min(0.1, (now - beat) / 1000); if (tick) beat = now;
    if (tick && W) { if (p < 0.36) blow(step); if (p > 0.6 && p < 0.96) live(step); }
    if (W && (moving || tick) && story.getBoundingClientRect().bottom > 0) { if (p < 0.999) draw(); show(tick, step); }
    requestAnimationFrame(loop);
  }; requestAnimationFrame(loop); }
})();
