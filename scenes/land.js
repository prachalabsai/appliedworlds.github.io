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

  const { tree, palm, bush, cloud, reader, small: enlarge, grid, unit, painter, iris, tuft, daisy, sedge, lily: flame, lotus, ramp } = window.Art, pile = window.Art.heap;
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
    at(c, W, H, F, line) {
      const key = [c.x, c.y, c.z, line, W, H].map((v) => v.toFixed(3)).join(); if (key === this.view) return this.kept; this.view = key; this.kept = null;
      const reach = Math.hypot(this.wide, this.deep) / 2 + 1, d = this.z - c.z; if (d - reach < 3) return null;
      const k = F / (d - reach), x0 = Math.max(0, Math.floor(W / 2 + (this.x - c.x - reach) * (this.x - c.x - reach < 0 ? k : F / (d + reach)))), x1 = Math.min(W, Math.ceil(W / 2 + (this.x - c.x + reach + 6) * k)), y0 = Math.max(0, Math.floor(line + (c.y - this.top) * (c.y > this.top ? F / (d + reach) : k)) - 1), y1 = Math.min(H, Math.ceil(line + c.y * k) + 1); if (x1 <= x0 || y1 <= y0 || (x1 - x0) * (y1 - y0) > 160000) return null;
      const g = document.createElement('canvas'); g.width = x1 - x0; g.height = y1 - y0; const q = g.getContext('2d'), im = q.createImageData(g.width, g.height), D = im.data, into = (x, z) => [x * this.ca + z * this.sa, -x * this.sa + z * this.ca], [ou, ov] = into(c.x - this.x, c.z - this.z), o = [ou, c.y, ov], [su, sv] = into(SUN[0], SUN[2]), sun = [su, SUN[1], sv];
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
        let r = 0, gg = 0, b = 0, n = 0, dark = 0;
        for (const [a, e] of [[0.25, 0.12], [0.75, 0.38], [0.25, 0.62], [0.75, 0.88]]) { const [du, dv] = into((i + a - W / 2) / F, 1), ray = [du, (line - j - e) / F, dv], hit = this.meet(o, ray); if (hit) { const p = this.paint(hit); r += p[0]; gg += p[1]; b += p[2]; n++; } else if (ray[1] < 0) { const t = -c.y / ray[1]; if (this.meet([ou + du * t, 0, ov + dv * t], sun)) dark++; } }
        const m = ((j - y0) * g.width + i - x0) * 4; if (n >= 2) { D[m] = r / n; D[m + 1] = gg / n; D[m + 2] = b / n; D[m + 3] = 255; } else if (dark + n >= 2) { D[m] = 26; D[m + 1] = 84; D[m + 2] = 52; D[m + 3] = 112; }
      }
      q.putImageData(im, 0, 0); return (this.kept = [g, x0, y0]);
    }
  }

  // ─── The land ─────────────────────────────────────────────────────
  const FRAG = `
  uniform vec3 eye; uniform float horizon, focal;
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
    vec3 c = mix(mix(a, b, 0.15), b, soft); return mix(c, c * vec3(0.8, 0.86, 0.8), 0.75 * lines);
  }

  // Grass: broad patches of light, then single blades, narrow across and long away from the eye.
  vec3 grass(vec2 p, vec2 f) {
    float fine = max(f.x, f.y), l = 0.58 + 0.95 * (fbm(p / 17.0) - 0.5) + 0.3 * (fbm(p / 3.4 + 8.0) - 0.5) * seen(3.4, fine);
    float a = noise(vec2(p.x * 22.0 + 4.0 * noise(p * 2.0), p.y * 4.4)), b = noise(vec2(p.x * 10.0 + 7.0, p.y * 2.3 + 4.0)), c = noise(vec2(p.x * 41.0, p.y * 9.0 + 3.0));
    l += 0.34 * (a - 0.5) * seen(0.09, f.x) * seen(0.4, f.y) + 0.22 * (b - 0.5) * seen(0.2, f.x) * seen(0.8, f.y) + 0.22 * (c - 0.5) * seen(0.05, f.x) * seen(0.2, f.y);
    return grade(l, hex(0x3f8a37), hex(0x58a53c), hex(0x78bf45), hex(0x9ad653), hex(0xc6ec70));
  }
  // Still water shows what stands behind it at the mirrored angle: the trees on the far side,
  // then the sky. The lower the view, the stronger the reflection; looking down, one sees into it.
  vec3 lake(vec2 p, float depth, float foot, float d) {
    float slope = eye.y / d, X = (p.x - eye.x) / d;
    float n = noise(vec2(p.x * 1.1 + 1.6 * noise(p * 0.4), p.y * 3.4 + time * 0.5)), m = noise(vec2(p.x * 2.7 + 3.0, p.y * 8.0 - time * 0.75)), wob = (n - 0.5) * 0.75 * seen(0.4, foot) + (m - 0.5) * 0.35 * seen(0.16, foot);
    float up = slope + wob * 0.17, x = X + wob * 0.06; vec3 r = sky(vec2(size.x * 0.5 + x * focal, 40.0), up * focal / size.y * 0.95);
    float puff = fbm(vec2(x * 4.4 + 2.6, up * 9.0 + 1.0)); r = mix(r, mix(hex(0xdcf0fb), vec3(1.0), smoothstep(0.58, 0.7, puff)), 0.9 * smoothstep(0.52, 0.6, puff) * smoothstep(0.2, 0.3, up));
    float line = 0.15 + 0.14 * crest(x * 1.7, 5.0); if (up < line) r = grade(0.2 + 1.1 * (noise(vec2(x * 46.0, up * 34.0)) - 0.35) + 0.6 * up / line, hex(0x1d5a3c), hex(0x2b7047), hex(0x3d8a50), hex(0x5aa658), hex(0x86c15a));
    vec3 body = mix(hex(0x5cc8e6), hex(0x1a7fc0), depth), c = mix(body, r, mix(0.42, 0.86, smoothstep(0.5, 0.13, slope)) * smoothstep(-0.1, 0.3, depth));
    c = mix(c, hex(0x8fd8f2), 0.5 * smoothstep(0.62, 0.7, n) * seen(0.4, foot)); return mix(c, vec3(1.0), 0.85 * smoothstep(0.8, 0.86, m) * smoothstep(0.4, 0.6, n) * seen(0.16, foot));
  }

  vec3 land(vec2 p, float d, vec2 f) {
    float foot = max(f.x, 0.55 * f.y), fine = max(f.x, f.y);
    vec2 q = p / 270.0 + 1.2 * (vec2(fbm(p / 250.0 + 2.0), fbm(p / 250.0 + 31.0)) - 0.5), c = floor(q); float a = 9.0, b = 9.0, id = 0.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = c + vec2(i, j), s = o + 0.5 + 0.8 * (vec2(hash(o), hash(o + 17.0)) - 0.5); float m = length(q - s); if (m < a) { b = a; a = m; id = hash(o + 5.0); } else if (m < b) b = m; }
    vec3 col = field(id, p, fine);
    float rise = fbm(p / 600.0 + 8.0) - fbm((p + vec2(40.0, -30.0)) / 600.0 + 8.0); col *= 1.0 + clamp(rise * 4.2, -0.17, 0.12) * seen(120.0, foot);
    // Hedgerows: thick in places, broken in others.
    float edge = (b - a) * 270.0, hedge = 3.5 + 6.0 * smoothstep(0.45, 0.8, noise(p / 70.0 + 3.0)) + 2.0 * noise(p / 12.0);
    col = mix(col, wood(p * 1.5, foot * 1.5), (1.0 - smoothstep(hedge - 0.5 * foot, hedge + 0.5 * foot, edge)) * min(1.0, hedge / max(foot, 1.0)));
    float cover = fbm(p / 430.0 + 4.0) + 0.05 * (noise(p / 26.0) - 0.5); col = mix(col, wood(p, foot), smoothstep(0.645, 0.66, cover));
    float r = abs(p.x - river(p.y)), wide = 34.0 + 12.0 * noise(vec2(p.y / 160.0, 2.0)), bank = wide + 20.0 + 16.0 * noise(p / 26.0), soft = 0.6 * f.x + 0.5;
    col = mix(col, wood(p, foot), 1.0 - smoothstep(bank - soft, bank + soft, r)); col = mix(col, hex(0xe6dcab), 1.0 - smoothstep(wide + 5.0 - soft, wide + 5.0 + soft, r));
    if (r < wide + soft) {
      float n = noise(vec2(p.x / 17.0 + noise(p / 30.0), p.y / 9.0 + time * 0.35)), m = noise(vec2(p.x / 6.0, p.y / 2.6 + time * 0.5)); vec3 w = mix(hex(0x5cc4e8), hex(0x2c9fd6), smoothstep(wide, wide - 12.0, r));
      w = mix(w, hex(0x7bd3f0), smoothstep(0.6, 0.66, n) * seen(12.0, fine) * 0.8); w = mix(w, vec3(1.0), smoothstep(0.83, 0.87, m) * seen(4.0, fine)); col = mix(w, col, smoothstep(wide - soft, wide + soft, r));
    }
    // The meadow: a closed pond of still water, and a footpath from the houses down to it.
    float home = length(p - vec2(0.0, 25.0)) + 30.0 * (noise(p / 26.0) - 0.5);
    if (home < 108.0 && d < 1500.0) {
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
    vec3 c = land(p, d, foot);
    if (eye.y > 12.0) c *= mix(vec3(1.0), vec3(0.66, 0.76, 0.86), smoothstep(0.53, 0.61, fbm(vec2(p.x / 700.0 + time * 0.004, p.y / 560.0))));
    return mix(c, hex(0xd9f0fc), clamp(1.0 - exp(-pow(d / 8200.0, 1.05)), 0.0, 1.0));
  }
  void main() {
    vec2 px = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
    ink = vec4(snap(0.25 * (look(px + vec2(-0.25, -0.12)) + look(px + vec2(0.25, 0.12)) + look(px + vec2(0.12, -0.36)) + look(px + vec2(-0.12, 0.36))), px.y < horizon * size.y ? 0.014 : 0.032), 1.0);
  }`;
  const SHADES = ['1f5234 2f6f3f 3a8446 458d48 4b9548 5fa650 6cad40 78b845 8ac64d 9bd157 b1dc6a 59933a 68a33e 86c15a a4cf47 cadb52 e0c030 f2d63c ffe887 c9a62c 8a6436 a97c42 bb8e4e cda25c dcb878 d8ca94 e6dcab 1a82bd 2592cb 36a3d8 5cc4e8 7bd3f0 a9e3f7 ffffff 6fb58a 7fbf9f 8fc7b8 9ccfc8 a9d6d6 b4dcc0 a5cf8e 8fc08f c3d98f 3f7a4e 2f6496 1c6a9c 86b56a 6f9f6a f6fbe8 3f8a37 58a53c 78bf45 9ad653 c6ec70 88cb4c b0e162 f8ebc6 eed6a2 e0bf84 cda468 b08b54 9c7f52 5cc8e6 1a7fc0 8fd8f2 1d5a3c 2b7047 3d8a50 93c4e2 c4e2f2 74b493 a9d8ac 3d8a45 2f8fca'.split(' ').map((h) => '#' + h), ramp(['#0c5ab4', '#146ecb', '#2586dc', '#4ba5e6', '#86c8f1', '#bfe4f8', '#d9f0fc', '#ffffff'], 32)].flat(), paint = painter(FRAG, SHADES);
  const river = (z) => 300 + 270 * Math.sin(z / 760 + 0.9) + 90 * Math.sin(z / 270);

  // ─── Things standing in the world (meters) ────────────────────────
  window.Art.seed(9);
  const clouds = [cloud(2.3, pile(7, 2.3, [[-0.12, 0.66], [0.32, 0.48], [-0.5, 0.4]])), cloud(1.95, pile(6, 1.95, [[0.04, 0.72], [0.32, 0.52], [-0.32, 0.5]])), cloud(2.6, pile(8, 2.6, [[-0.45, 0.42], [0.12, 0.54], [0.56, 0.38]])), cloud(2.15, pile(7, 2.15, [[0.16, 0.66], [-0.26, 0.54], [0.44, 0.42]])), cloud(2.7, pile(8, 2.7, [[-0.1, 0.36], [0.45, 0.3]]))], sky = [];
  // The first group surrounds the camera at the start and is behind it once it has come down.
  // The second stands far off along the skyline, spaced so that each cloud is seen whole.
  for (const [x, y, z, w, k] of [[-690, 700, -1830, 900, 0], [800, 690, -1780, 1000, 3], [-230, 560, -1420, 460, 4], [390, 540, -1300, 430, 2], [-1500, 740, -1340, 1150, 1], [1750, 740, -1310, 1250, 0],
    [640, 420, 3100, 1500, 1], [-1500, 620, 3600, 1500, 3], [-420, 420, 6200, 1350, 2], [2900, 620, 6800, 1900, 0], [-3700, 640, 6400, 2000, 4], [1500, 640, 9400, 2100, 3], [-2200, 660, 9800, 2100, 1], [4700, 700, 9000, 2400, 2]]) sky.push({ x, y, z, w, img: clouds[k], drift: 1.2 + 1.6 * rnd() });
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
  for (const [x, z, k, h] of [[1.2, 9.6, 2, 0.5], [0.2, 9.2, 1, 0.3], [-11.6, 9.8, 2, 0.6], [-12.8, 10.6, 0, 0.4], [5.1, 15.6, 2, 0.6], [-1.4, 19.4, 0, 0.5], [0.4, 19.8, 1, 0.4]]) place(stone[k], x, z, h);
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
  const height = curve((k) => Math.log(k[1])), ahead = curve((k) => k[2]), tilt = curve((k) => k[3]);
  const camera = () => ({ x: mix(phone ? 1.9 : 0, -4.6, ease(clamp((p - 0.84) / 0.16))), y: Math.exp(height(p)), z: ahead(p), line: tilt(p) });
  function draw() {
    if (!W) return;
    const c = camera(), line = c.line * H;
    g.imageSmoothingEnabled = false; g.drawImage(paint(W, H, { eye: [c.x, c.y, c.z], horizon: c.line, focal: F, time, grain: S / unit(W * S) }), 0, 0);
    const spot = (o, y) => { const d = o.z - c.z; return [W / 2 + ((o.x - c.x) * F) / d, line + ((c.y - y) * F) / d, F / d, d]; };
    for (const s of sky.sort((a, b) => b.z - a.z)) {
      const [x, y, k, d] = spot({ x: s.x + time * s.drift, z: s.z }, s.y); if (d < 160) continue;
      const h = (s.w * k) / s.img.ratio; if (h < 3 || x + s.w * k * 0.5 < 0 || x - s.w * k * 0.5 > W || y < -4 || y - h > H) continue;
      const im = s.img.at(h); g.globalAlpha = clamp((d - 160) / 300); g.drawImage(im, Math.round(x - im.width / 2), Math.round(y) - im.height); g.globalAlpha = 1;
    }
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
    if (c.y < 420) for (const o of things) {
      if (o.img && !o.tall && c.y > 26) continue;
      const [x, y, k, d] = spot(o, 0); if (d < 1.2) continue;
      if (o.home) { if (o.h * k < 1.2 || x < -40 - 12 * k || x > W + 40 + 12 * k) continue; const im = o.at(c, W, H, F, line); if (im) g.drawImage(im[0], im[1], im[2]); continue; }
      const h = o.h * k; if (h < 2.2 || x < -h * 1.6 || x > W + h * 1.6 || y - h > H) continue;
      const im = (o.person ? sitter : o.img || crowns[o.kind]).at(h), X0 = Math.round(x - im.width / 2), Y0 = Math.round(y);
      if (o.flat) { g.drawImage(im, X0, Y0 - (im.height >> 1)); continue; }
      if (h > 9) { const w = im.width * (o.person || !o.img ? 0.42 : 0.36), t = Math.max(1, Math.round(h * 0.035)); g.fillStyle = 'rgba(34,92,52,0.42)'; for (let j = -t; j <= t; j++) { const u = Math.round(w * Math.sqrt(1 - (j / (t + 0.5)) ** 2)); g.fillRect(Math.round(x + w * 0.16) - u, Y0 + j, u * 2, 1); } }
      g.drawImage(im, X0, Y0 - im.height + 1);
    }
    // White birds cross at mid height.
    if (p < 0.7) for (let i = 0; i < 5; i++) { const bx = ((time * (9 + i) + i * 61) % (W + 60)) - 30, by = H * (0.3 + 0.05 * i) + 5 * Math.sin(time * 0.7 + i), f = Math.floor(time * 5 + i) % 2; g.fillStyle = '#fff'; g.fillRect(Math.round(bx), Math.round(by), 2, 1); g.fillRect(Math.round(bx) - 2, Math.round(by) - (f ? 1 : -1), 2, 1); g.fillRect(Math.round(bx) + 2, Math.round(by) - (f ? 1 : -1), 2, 1); }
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
  const STOPS = { sky: 0, land: 2, meadow: 3, pond: 4, cell: 5, dna: 6 }, places = [...document.querySelectorAll('[data-go]')];
  const go = (k) => scrollTo({ top: scrollY + (() => { const r = parts[STOPS[k]].getBoundingClientRect(); return r.top + r.height / 2 - innerHeight / 2; })(), behavior: still ? 'auto' : 'smooth' });
  places.forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
  const mark = () => { const k = want < 0.3 ? 'sky' : want < 0.62 ? 'land' : want < 0.92 ? 'meadow' : want < 1.5 ? 'pond' : want < 2.5 ? 'cell' : 'dna'; places.forEach((b) => b.setAttribute('aria-current', String(b.dataset.go === k))); };
  const onPond = (e) => { if (want < 0.6 || want > 0.94) return false; const r = stage.getBoundingClientRect(), c = camera(), y = (e.clientY - r.top) / S - c.line * H; if (y <= 0) return false; const d = (c.y * F) / y; return inPond(c.x + (((e.clientX - r.left) / S - W / 2) * d) / F, c.z + d) < 1; };
  stage.addEventListener('click', (e) => { if (onPond(e)) go('pond'); else if (p > 1.6 && !e.target.closest('button')) { const r = stage.getBoundingClientRect(); window.Inner.touch((e.clientX - r.left) / unit(r.width), (e.clientY - r.top) / unit(r.width), p - 1); } });
  stage.addEventListener('pointermove', (e) => { stage.style.cursor = onPond(e) ? 'pointer' : ''; });
  addEventListener('scroll', mark, { passive: true }); mark();
  // The view follows the scroll like a damped spring: it starts and stops without a jerk.
  // Movement is drawn on every frame; the life inside the scenes runs at a fixed 30 steps a second.
  function follow(dt) { const o = 2 / 0.3, x = o * dt, k = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), d = p - want, t = (speed + o * d) * dt; speed = (speed - o * t) * k; p = want + (d + t) * k; if (Math.abs(p - want) < 2e-5 && Math.abs(speed) < 1e-4) { p = want; speed = 0; } }
  let last = 0, beat = 0;
  if (!still) { const loop = (now) => {
    const dt = Math.min(0.1, (now - (last || now)) / 1000), moving = p !== want; last = now; time += dt; follow(dt);
    const tick = now - beat > 30, step = Math.min(0.1, (now - beat) / 1000); if (tick) beat = now;
    if (W && (moving || tick) && story.getBoundingClientRect().bottom > 0) { if (p < 0.999) draw(); show(tick, step); }
    requestAnimationFrame(loop);
  }; requestAnimationFrame(loop); }
})();
