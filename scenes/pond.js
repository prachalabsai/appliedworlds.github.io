/* A pond in pixels. Everything moves by a rule:
   water   the wave equation, so a touch spreads and reflects
   light   bends at the surface, gathers in bright lines and fades with depth
   leaves  ride the water under them
   fish    wander, keep apart, avoid the edges, and turn away from a disturbance
   model   sees a fish only in open water. Under a leaf it keeps its own estimate.
   The scene is drawn from these shapes at any distance, down to the scales of a fish. */
(() => {
  'use strict';
  if (!window.Art) return;
  const cv = document.getElementById('pond'), g = cv.getContext('2d'), say = document.getElementById('say');
  const { ramp, make, grid, unit, painter, field, lotus: flower, lily } = window.Art;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, TAU = Math.PI * 2, D = 14 / 30;   // the share of one old step that passes in a step
  const ink = (h) => { const n = parseInt(h.slice(1), 16); return (255 << 24 | (n & 255) << 16 | (n >> 8 & 255) << 8 | n >> 16) >>> 0; }, tones = (list, n) => ramp(list, n).map(ink);
  const COAT = { white: tones(['#93abb8', '#c9dade', '#f3f7f1', '#ffffff'], 9), red: tones(['#7a0d17', '#b5161f', '#dc2b2c', '#f7644f'], 9), gold: tones(['#a8650a', '#dc930c', '#fbb91f', '#ffdf6e'], 9), amber: tones(['#8a4c08', '#b9740f', '#dd9620', '#f4bb4c'], 9), deep: tones(['#560a13', '#86101a', '#ab1b24', '#cf3a39'], 9) };
  const LEAF = tones(['#12523a', '#1c7046', '#2f9a52', '#55bb5c', '#8ad768', '#c0ec86', '#e6fabc'], 15), STEM = tones(['#1c5f55', '#2c7f66', '#4ba070'], 3), EYE = ink('#14202e'), GHOST = ink('#ffffff'), GOLD = ink('#ffc93a');
  const shade = (c, a) => ((c & 0xffffff) | (a << 24)) >>> 0, NIGHT = shade(ink('#073f6b'), 104), WEAVE = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 - 0.47);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, k = y - j, a = f * f * (3 - 2 * f), b = k * k * (3 - 2 * k); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;

  // L is the height of the open water: on a phone the text lies below it, and life stays above the text.
  // W and H measure the pond; PW and PH count pixels on the screen; m is pixels per unit of the pond.
  let W = 0, H = 0, L = 0, K = 1, PW = 0, PH = 0, m = 1, ox = 0, oy = 0, phone = false, cover, mode = 'observe', tick = 0, img, buf, sheet, sg, heights;
  let gw = 0, gh = 0, now, old, next;                              // water, on a grid of half the resolution
  let leaves = [], roots = [], fish = [], reeds = [], lotus = [];
  const far = (y) => 0.72 + 0.5 * (y / H);                         // things lower in the picture are nearer

  // ─── Layout ───────────────────────────────────────────────────────
  function plant() {
    seed = 7; leaves = []; roots = []; lotus = []; reeds = [];
    const narrow = phone, groups = narrow
      ? [[0.9, 0.86, 0.2, 0.09, 10], [0.08, 0.2, 0.13, 0.09, 7], [0.12, 0.93, 0.2, 0.08, 9], [0.5, 1.5, 0.5, 0.3, 14]]
      : [[0.6, 0.1, 0.14, 0.07, 13], [0.93, 0.12, 0.08, 0.06, 7], [0.1, 0.63, 0.12, 0.1, 17], [0.36, 0.83, 0.1, 0.06, 9], [0.8, 0.66, 0.17, 0.13, 30], [0.53, 0.5, 0.07, 0.05, 6]];
    for (const [x, y, rx, ry, n] of groups) {
      for (let i = 0; i < n; i++) {
        const a = rnd() * TAU, r = Math.sqrt(rnd()), px = (x + Math.cos(a) * r * rx) * W, py = (y + Math.sin(a) * r * ry) * L, big = (5.5 + rnd() * 8) * K * far(py) * (1.1 - 0.35 * r);
        leaves.push({ x: px, y: py, r: big, notch: rnd() * TAU, tone: rnd() < 0.3 ? 0 : rnd() < 0.62 ? 1 : 2, up: 0 });
        if (rnd() < 0.5) { const l = (18 + rnd() * 34) * K, b = rnd() * TAU; roots.push({ x: px, y: py, dx: Math.cos(b) * l, dy: Math.abs(Math.sin(b)) * l * 0.7 + 4, bend: (rnd() - 0.5) * 34 * K, c: Math.floor(rnd() * 3), p: rnd() * 9 }); }
      }
    }
    leaves.sort((a, b) => a.y - b.y);
    leaves.forEach((l, i) => { if (l.r > 7 * K && i % 6 === 2 && lotus.length < 11) lotus.push({ leaf: l, dx: (rnd() - 0.5) * l.r, big: 0.85 + 0.4 * rnd(), k: lotus.length % 3 }); });
    const bx = narrow ? 0.9 : 0.9, by = narrow ? 0.56 : 0.47, span = narrow ? 0.14 : 0.1, count = narrow ? 26 : 74;
    for (let i = 0; i < count; i++) { const u = rnd() * 2 - 1; reeds.push({ x: (bx + u * span) * W, y: (by + rnd() * 0.05) * L, l: (26 + rnd() * 36) * K * (narrow ? 0.72 : 1) * (1 - 0.35 * Math.abs(u)), lean: ((rnd() - 0.5) * 13 + u * 7) * K, c: 1 + Math.floor(rnd() * 3), flower: i % 8 === 3, p: rnd() * 9 }); }
    reeds.sort((a, b) => a.y - b.y);
    // Which pixels are hidden from above by leaves.
    cover = new Uint8Array(W * H);
    for (const l of leaves) for (let y = -Math.ceil(l.r * 0.52); y <= l.r * 0.52; y++) for (let x = -Math.ceil(l.r); x <= l.r; x++) { const px = Math.round(l.x + x), py = Math.round(l.y + y); if ((x * x) / (l.r * l.r) + (y * y) / (l.r * l.r * 0.27) <= 1 && px >= 0 && py >= 0 && px < W && py < H) cover[py * W + px] = 1; }
  }
  const KINDS = [['white', 'red', 0.5], ['gold', 'amber', 0.35], ['white', 'red', 0.62], ['white', 'gold', 0.5], ['red', 'deep', 0.4], ['white', 'red', 0.4], ['gold', 'white', 0.45], ['white', 'deep', 0.5]];
  function stock() {
    fish = KINDS.slice(0, phone ? 5 : 8).map((k, i) => {
      const a = rnd() * TAU, f = { x: W * (0.2 + 0.6 * rnd()), y: L * (0.35 + 0.45 * rnd()), a, v: 0.6, want: a, long: (25 + rnd() * 10) * K * (phone ? 0.86 : 1), k, id: i * 17 + 3, beat: rnd() * 9, fear: 0, spine: [] };
      for (let j = 0; j < 14; j++) f.spine.push([f.x - Math.cos(a) * j * 2.4 * K, f.y - Math.sin(a) * j * 1.5 * K]);
      f.est = null; return f;
    });
  }

  // ─── Water ────────────────────────────────────────────────────────
  function touch(x, y, power = 3.2) {
    const cx = x / 2, cy = y / 2;
    for (let j = -4; j <= 4; j++) for (let i = -5; i <= 5; i++) { const px = Math.round(cx + i), py = Math.round(cy + j); if (px > 0 && py > 0 && px < gw - 1 && py < gh - 1) { const d = (i * i) / 9 + (j * j) / 4; now[py * gw + px] += power * (1 - d) * Math.exp(-d); } }
  }
  function flow() {
    for (let y = 1; y < gh - 1; y++) for (let x = 1; x < gw - 1; x++) { const k = y * gw + x, c = now[k]; next[k] = (c + (c - old[k]) * 0.985 + 0.2 * (now[k - 1] + now[k + 1] - 2 * c) + 0.12 * (now[k - gw] + now[k + gw] - 2 * c)) * 0.996; }
    [old, now, next] = [now, next, old];
  }
  const level = (x, y) => now[clamp(y >> 1, 0, gh - 1) * gw + clamp(x >> 1, 0, gw - 1)];
  const WATER = painter(`
  uniform vec3 view; uniform vec2 world; uniform float unit; uniform sampler2D wave;
  float height(vec2 p) { return texture(wave, p / world).r; }
  // Distances to the nearest and second nearest of many slowly moving points.
  vec2 cells(vec2 q, float t) { vec2 c = floor(q); float a = 9.0, b = 9.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = c + vec2(i, j), d = o + 0.5 + 0.42 * vec2(sin(t + 6.283 * hash(o)), cos(t * 0.8 + 6.283 * hash(o + 40.0))) - q; float m = dot(d, d); if (m < a) { b = a; a = m; } else if (m < b) b = m; } return sqrt(vec2(a, b)); }
  void main() {
    vec2 px = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y), p = view.xy + (px - 0.5 * size) / view.z; float foot = 1.0 / view.z, t = time;
    vec2 e = vec2(1.6, 0.0), s = vec2(height(p + e) - height(p - e), (height(p + e.yx) - height(p - e.yx)) * 1.2) * 1.25; float slope = s.x + s.y;
    s += 0.1 * (vec2(noise(p / (7.0 * unit) + t * 0.5), noise(p / (7.0 * unit) + 30.0 - t * 0.45)) - 0.5);
    vec2 r = p + s * 6.0, g = r / unit;                                                                      // the bed, displaced by the bending of light
    float deep = 0.56 * noise(g / vec2(46.0, 25.0)) + 0.29 * noise(g / vec2(19.0, 11.0) + 9.0) + 0.15 * noise(g / vec2(8.0, 5.0) + 4.0), clear = smoothstep(0.36, 0.66, deep);
    vec3 c = grade(0.1 + 0.95 * smoothstep(0.22, 0.78, deep), hex(0x0c64a6), hex(0x147dbf), hex(0x1f98d5), hex(0x3eb3e4), hex(0x74d0ee));
    // Pebbles on the bed, clearer where the water is shallow.
    for (int k = 0; k < 2; k++) { vec2 q = g / (k == 0 ? vec2(8.5, 5.2) : vec2(3.4, 2.1)) + 3.0 * vec2(noise(g / 30.0), noise(g / 30.0 + 9.0)), o = floor(q); float a = 9.0, b = 9.0, id = 0.0; vec2 to = vec2(0.0); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 n = o + vec2(i, j), d = n + 0.5 + 0.7 * (vec2(hash(n), hash(n + 11.0)) - 0.5) - q; float z = dot(d, d); if (z < a) { b = a; a = z; id = hash(n + 5.0); to = d; } else if (z < b) b = z; }
      float gap = sqrt(b) - sqrt(a), round = smoothstep(0.03, 0.22, gap), lit = (id - 0.5) * 0.5 + 0.42 * (to.x * 0.5 + to.y * 0.85) - 0.3 * (1.0 - round), on = k == 0 ? 0.36 : 0.24; c *= 1.0 + lit * on * (0.18 + 0.42 * clear) * seen(k == 0 ? 6.0 * unit : 2.6 * unit, foot); }
    // Light gathered by the moving surface: thin bright lines between wide dim cells.
    vec2 bend = 0.95 * (vec2(noise(g / vec2(24.0, 14.0)), noise(g / vec2(22.0, 15.0) + 40.0)) - 0.5) + 0.42 * (vec2(noise(g / vec2(9.0, 6.0) + 5.0), noise(g / vec2(8.0, 6.0) + 70.0)) - 0.5);
    vec2 a = cells(vec2(g.x, g.y * 1.75) / 30.0 + bend + s * 0.4, t), b = cells(vec2(g.x, g.y * 1.75) / 17.0 + bend * 1.6 + 7.0, t * 1.25); float e1 = a.y - a.x, e2 = b.y - b.x;
    float lines = smoothstep(0.075, 0.0, e1) * 0.85 + smoothstep(0.1, 0.0, e2) * 0.2, glow = smoothstep(0.34, 0.0, e1) * 0.2 + smoothstep(0.3, 0.0, e2) * 0.08; c = mix(c, hex(0xc4f1fc), clamp(lines * (0.07 + 0.74 * clear) + glow * (0.3 + 0.7 * clear), 0.0, 0.88));
    // The surface itself: the pale reflection of passing clouds, and the faces of each wave.
    float puff = fbm(p / unit / vec2(120.0, 46.0) + vec2(t * 0.02, 2.0)); c = mix(c, hex(0x9fe2f8), 0.3 * smoothstep(0.54, 0.74, puff + 0.05 * slope));
    c *= 1.0 + clamp(slope, -0.8, 0.8) * 0.34; c = mix(c, hex(0xb6e9fa), smoothstep(0.24, 0.5, slope) * 0.8); c = mix(c, vec3(1.0), smoothstep(0.5, 0.95, slope));
    ink = vec4(snap(c, 0.028), 1.0);
  }`, [...ramp(['#0a4d88', '#0c64a6', '#147dbf', '#1f98d5', '#3eb3e4', '#74d0ee', '#b6e9fa', '#ffffff'], 40)]);

  // ─── Fish, and the model's estimate of each fish ──────────────────
  function steer(f, others, jitter) {
    f.want += (jitter() - 0.5) * 0.5 * Math.sqrt(D);
    const mx = W * 0.07, my = phone ? 16 * K : H * 0.2, low = phone ? L - 12 * K : H * 0.84;
    if (f.x < mx) f.want = 0; if (f.x > W - mx) f.want = Math.PI;
    if (f.y < my) f.want = Math.PI / 2; if (f.y > low) f.want = -Math.PI / 2;
    for (const o of others) if (o !== f) { const dx = f.x - o.x, dy = (f.y - o.y) * 1.6, d = Math.hypot(dx, dy); if (d < 24 * K && d > 0) f.want += 0.18 * D * Math.sign(Math.sin(Math.atan2(dy, dx) - f.a)); }
    let turn = (f.want - f.a) % TAU; if (turn > Math.PI) turn -= TAU; if (turn < -Math.PI) turn += TAU;
    f.a += clamp(turn * 0.12, -0.16, 0.16) * (1 + f.fear) * D;
    f.v += ((0.55 + 1.9 * f.fear) * K - f.v) * 0.12 * D; f.fear *= 0.95 ** D;
    f.x += Math.cos(f.a) * f.v * D; f.y += Math.sin(f.a) * f.v * 0.62 * D;
  }
  function swim() {
    for (const f of fish) {
      steer(f, fish, rnd); f.beat += (0.25 + f.v * 0.3) * D;
      f.spine[0] = [f.x, f.y];
      const gap = f.long / 13;
      for (let j = 1; j < 14; j++) { const p = f.spine[j - 1], q = f.spine[j]; let dx = q[0] - p[0], dy = (q[1] - p[1]) / 0.62; const d = Math.hypot(dx, dy) || 1; f.spine[j] = [p[0] + (dx / d) * gap, p[1] + (dy / d) * gap * 0.62]; }
      // Seen only when enough of the body is in open water.
      let hid = 0; for (let j = 0; j < 12; j += 2) { const [x, y] = f.spine[j].map(Math.round); if (x >= 0 && y >= 0 && x < W && y < H && cover[y * W + x]) hid++; }
      f.hidden = hid >= 3;
      if (!f.hidden) f.est = null;
      else {
        if (!f.est) f.est = { x: f.x, y: f.y, a: f.a, v: f.v, want: f.a, fear: f.fear, age: 0, trail: f.spine.flatMap((p, i) => { const n = f.spine[i + 1]; return n ? [0, 1, 2, 3].map((k) => [p[0] + ((n[0] - p[0]) * k) / 4, p[1] + ((n[1] - p[1]) * k) / 4]) : [[...p]]; }) };
        const e = f.est; e.age++; e.x += Math.cos(e.a) * e.v * D; e.y += Math.sin(e.a) * e.v * 0.62 * D; e.v += (0.55 * K - e.v) * 0.05 * D;
        e.trail.unshift([e.x, e.y]); e.trail.length = Math.min(e.trail.length, 130);
      }
    }
  }
  const girth = (u) => (u < 0.18 ? 0.62 + 2.1 * u : u < 0.45 ? 1 - 0.1 * (u - 0.18) : Math.max(0.16, 0.97 - 1.5 * (u - 0.45)));
  function at(f, u) { const t = clamp(u, 0, 1) * 13, i = Math.min(12, Math.floor(t)), a = f.spine[i], b = f.spine[i + 1], k = t - i; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, b[0] - a[0], (b[1] - a[1]) / 0.62]; }

  // ─── Painting, at m pixels per unit ───────────────────────────────
  const put = (x, y, c) => { const i = Math.round((x - ox) * m), j = Math.round((y - oy) * m); if (i >= 0 && j >= 0 && i < PW && j < PH) buf[j * PW + i] = c; };
  const weave = (x, y) => WEAVE[(Math.round((y - oy) * m) & 3) * 4 + (Math.round((x - ox) * m) & 3)];
  const far_ = (x, y, r) => (x - ox + r) * m < 0 || (y - oy + r) * m < 0 || (x - ox - r) * m > PW || (y - oy - r) * m > PH;
  // A shadow darkens what is already there, or the water under it.
  const dim = (x, y) => { const i = Math.round((x - ox) * m), j = Math.round((y - oy) * m); if (i < 0 || j < 0 || i >= PW || j >= PH) return; const k = j * PW + i, c = buf[k]; buf[k] = c >>> 24 < 160 ? NIGHT : ((c & 0xff000000) | (((c >> 16 & 255) * 0.74) << 16) | (((c >> 8 & 255) * 0.66) << 8) | ((c & 255) * 0.5)) >>> 0; };
  const curve = (x0, y0, x1, y1, x2, y2, w0, w1, pick) => { const n = Math.ceil(Math.hypot(x2 - x0, y2 - y0) * 1.3 * m) + 2; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, x = u * u * x0 + 2 * u * t * x1 + t * t * x2, y = u * u * y0 + 2 * u * t * y1 + t * t * y2, w = mix(w0, w1, t), k = Math.max(0, Math.round(w * m - 0.5)); for (let q = 0; q <= k; q++) put(x + (q - k / 2) / m, y, pick(k ? q / k : 0.5, t)); } };

  function paintFish(f, shadow) {
    if (far_(f.x, f.y, f.long * 1.5)) return;
    const fat = f.long * 0.135, step = 0.62 / m, [base, patch, share] = f.k;
    const side = (u, v) => { const [x, y, dx, dy] = at(f, u), d = Math.hypot(dx, dy) || 1, sway = Math.sin(f.beat - u * 4.6) * u * u * 2.6 * K, q = v + sway; return [x - (dy / d) * q, y + (dx / d) * q * 0.62, -dy / d, dx / d]; };
    const set = (x, y, c) => put(x + clamp((level(x + 1, y) - level(x - 1, y)) * 1.4, -2, 2), y, c);
    if (shadow) { const du = 0.9 / (f.long * m); for (let u = 0; u <= 1; u += du) { const w = fat * girth(u); for (let v = -w; v <= w; v += 0.8 / m) { const [x, y] = side(u, v); dim(x + 3 * K, y + 6 * K); } } return; }
    const tone = (c, l, x, y, a = 255) => { const r = COAT[c], k = r[clamp(Math.floor(l * 9 + weave(x, y) * 1.1), 0, 8)]; return a === 255 ? k : shade(k, a); };
    // Fins first: thin, with rays, and the water shows through.
    for (const [u0, size, back] of [[0.24, 1.12, 0.2], [0.56, 0.6, 0.12]]) for (const s of [-1, 1]) { const fan = 0.16 * Math.sin(f.beat * 0.5 + s); for (let i = 0; i <= 1; i += step / (fat * size * 1.5)) for (let j = 0; j <= 1; j += step / (fat * size * 1.1 * (0.15 + i))) { const u = u0 + i * back + j * 0.07 * (0.3 + i) + fan * 0.1 * i, [x, y] = side(u, s * (fat * girth(u0) * 0.8 + i * fat * size * (1.1 - 0.35 * j))), ray = Math.abs(((j * 6) % 1) - 0.5) < 0.2; set(x, y, tone(base, 0.46 + 0.3 * i + (ray ? 0.2 : 0), x, y, ray ? 235 : 190)); } }
    { const [tx, ty] = side(1, 0), [, , dx, dy] = at(f, 1), d = Math.hypot(dx, dy) || 1, L = fat * 2.5; for (let i = 0; i <= 1; i += step / L) for (let j = -1; j <= 1; j += step / (L * (0.1 + 0.5 * i))) { if (i > 0.58 + 0.42 * Math.abs(j)) continue; const l = i * L, w = j * L * (0.07 + 0.43 * i) + Math.sin(f.beat - 5 - i) * i * 2.4 * K, x = tx + (dx / d) * l - (dy / d) * w, y = ty + ((dy / d) * l + (dx / d) * w) * 0.62, ray = Math.abs(((Math.abs(j) * 5) % 1) - 0.5) < 0.2; set(x, y, tone(i < 0.3 && share > 0.45 ? patch : base, 0.82 - 0.3 * i + (ray ? 0.14 : 0), x, y, ray ? 240 : 200)); } }
    // The body: lit from the upper left, with patches, rows of scales and a line of fin along the back.
    const scale = 1.55 * K;
    for (let u = 0; u <= 1; u += step / f.long) { const w = fat * girth(u) * (u < 0.05 ? Math.sqrt(u / 0.05) * 0.5 + 0.5 : 1), row = (u * f.long) / scale, odd = Math.floor(row) & 1; for (let v = -w; v <= w; v += step) {
      const a = v / w, [x, y, nx, ny] = side(u, v), n = noise(u * 6.5 + f.id, a * 1.3 + f.id * 2) + 0.1 * (noise(u * 34 + f.id, a * 7) - 0.5), c = n > 1 - share && u < 0.92 ? patch : base;
      let l = 0.74 - 0.34 * a * (nx * 0.5 + ny * 0.86) - 0.3 * a * a + 0.16 * Math.exp(-(((a + 0.25 * Math.sign(nx * 0.5 + ny * 0.86)) * 3.4) ** 2));
      if (u > 0.17 && u < 0.9) { const fx = row - Math.floor(row), fy = (((v / scale + odd * 0.5) % 1) + 1) % 1 - 0.5, edge = Math.hypot(fx, fy * 1.3); l += edge > 0.86 ? -0.15 : edge < 0.5 ? 0.04 : 0; } else if (u < 0.17) l += 0.05 - (Math.abs(u - 0.165) < 0.012 ? 0.2 : 0);
      if (u > 0.3 && u < 0.66 && Math.abs(v - Math.sin(f.beat * 0.6 + u * 8) * fat * 0.08) < fat * 0.1 * (1 - Math.abs(u - 0.46) * 2.4)) l += Math.floor(u * f.long / (0.7 * K)) % 2 ? 0.14 : -0.16;
      set(x, y, tone(c, l, x, y));
    } }
    for (const s of [-1, 1]) { const [x, y] = side(0.085, s * fat * 0.5), r = 0.62 * K; for (let j = -r; j <= r; j += 0.8 / m) for (let i = -r; i <= r; i += 0.8 / m) if (i * i + j * j <= r * r) put(x + i, y + j * 0.8, i + j < -r * 0.75 && m > 4 ? GHOST : EYE); if (m > 3) { const [bx, by] = side(0.02, s * fat * 0.34), [cx, cy] = side(-0.0, s * fat * 0.9); curve(bx, by, (bx + cx) / 2 + (bx - f.spine[3][0]) * 0.1, (by + cy) / 2 + (by - f.spine[3][1]) * 0.1, cx, cy, 0.22 * K, 0.1 * K, () => COAT[base][6]); } }
  }

  function paintLeaf(l) {
    const lift = clamp(level(Math.round(l.x), Math.round(l.y)) * 1.6, -2, 2), a = l.r, b = l.r * 0.52, y0 = l.y - lift; l.up = lift; if (far_(l.x, l.y, a + 8 * K)) return;
    const u0 = Math.max(Math.ceil((-a) * m), Math.ceil((ox - l.x) * m) - 4 * K * m), u1 = Math.min(a * m, (ox - l.x) * m + PW + 2), v0 = Math.max(-b * m, (oy - y0) * m - 8 * K * m), v1 = Math.min(b * m, (oy - y0) * m + PH + 2), id = l.x * 3.1 + l.y, veins = 7 + (Math.round(id) % 3);
    for (let j = Math.ceil(v0); j <= v1; j++) for (let i = Math.ceil(u0); i <= u1; i++) { const x = i / m, y = j / m; if ((x * x) / (a * a) + (y * y) / (b * b) <= 1) dim(l.x + x + K * 1.6, y0 + y + 4.4 * K); }
    for (let j = Math.ceil(v0); j <= v1; j++) for (let i = Math.ceil(u0); i <= u1; i++) {
      const x = i / m, y = j / m, X = x / a, Y = y / b, d2 = X * X + Y * Y; if (d2 > 1) continue;
      let turn = Math.atan2(Y, X) - l.notch; turn = Math.abs(((turn + Math.PI * 3) % TAU) - Math.PI); const d = Math.sqrt(d2); if (turn < 0.22 - 0.05 * d && d > 0.1) continue;
      const wave = 0.02 * Math.sin(turn * 9 + id); if (d > 0.975 + wave) continue;
      const apart = Math.abs(((turn * veins) / Math.PI + 0.5) % 1 - 0.5) * (Math.PI / veins) * d * a * m, vein = d > 0.06 && d < 0.93 && apart < 0.62 + 0.03 * m * K * (1 - d), twig = m * K > 2.4 && d > 0.45 && d < 0.95 && Math.abs(((d * 9 + apart / (a * m) * 16) % 1) - 0.5) < 0.09;
      let t = 0.38 + 0.06 * l.tone - 0.17 * X - 0.17 * Y + 0.16 * (noise(x / (3.1 * K) + id, y / (1.7 * K)) - 0.5) + 0.1 * (noise(x / (0.9 * K) + id, y / (0.55 * K)) - 0.5) + (vein ? 0.17 : twig ? 0.07 : 0) + 0.03 * lift;
      if (d > 0.86) t += Y > 0.1 ? -0.17 : 0.2 * (d - 0.86) / 0.12; if (d < 0.09) t += 0.16; if (turn < 0.3 && d > 0.1) t -= 0.12;
      const X0 = l.x + x, Y0 = y0 + y; put(X0, Y0, LEAF[clamp(Math.floor(t * 15 + weave(X0, Y0) * 1.1), 0, 14)]);
    }
    // Drops of water that stay on the leaf.
    for (let n = 0; n < 3; n++) { const q = h2(id, n) * TAU, r = (0.3 + 0.45 * h2(n, id)) * a, x = l.x + Math.cos(q) * r, y = y0 + Math.sin(q) * r * 0.5, s = (0.35 + 0.4 * h2(id + 3, n)) * K; if (h2(id, n + 7) < 0.45) continue; for (let j = -s; j <= s; j += 0.8 / m) for (let i = -s; i <= s; i += 0.8 / m) if (i * i + j * j < s * s) put(x + i, y + j * 0.8, i + j < -s * 0.5 ? GHOST : i + j > s * 0.6 ? LEAF[3] : LEAF[13]); }
  }

  const FLOWERS = [flower(true), flower(true), flower(true)], LILY = [lily(false), lily(false)];
  // z enlarges the view; pull moves its middle from the center of the pond to the chosen fish.
  function paint(z = 1, pull = -1) {
    if (!W) return; m = (PW / W) * z; let cx = W / 2, cy = H / 2; if (pull >= 0) { const [x, y] = focus(true); cx = mix(cx, x, pull); cy = mix(cy, y, pull); } else chosen = null;
    ox = cx - PW / 2 / m; oy = cy - PH / 2 / m; if (z >= 1) { ox = clamp(ox, 0, W - PW / m); oy = clamp(oy, 0, H - PH / m); }
    heights.load(now); g.imageSmoothingEnabled = false; g.drawImage(WATER(PW, PH, { view: [ox + PW / 2 / m, oy + PH / 2 / m, m], world: [W, H], unit: K, wave: heights, time: tick * 0.022, grain: 1 }), 0, 0);
    buf.fill(0);
    for (const r of roots) if (!far_(r.x, r.y, 60 * K)) { const s = 2 * Math.sin(tick * 0.04 + r.p); curve(r.x, r.y, r.x + r.dx * 0.5 - r.bend * 0.4 + s, r.y + r.dy * 0.5 + r.bend * 0.3, r.x + r.dx + s, r.y + r.dy, 1.1 * K, 0.5 * K, (q, t) => shade(STEM[q < 0.5 ? 2 : r.c % 2], Math.round(170 - 120 * t))); }
    fish.forEach((f) => paintFish(f, true)); fish.forEach((f) => paintFish(f, false)); leaves.forEach(paintLeaf);
    if (mode === 'predict') for (const f of fish) if (f.est) {
      const e = f.est, fat = f.long * 0.15, dot = (x, y, c) => { const r = m > 1.2 ? 1 : 0; for (let j = 0; j <= r; j++) for (let i = 0; i <= r; i++) put(x + i / m, y + j / m, c); };
      for (let u = 0; u <= 1; u += 0.04) { const i = Math.min(e.trail.length - 2, Math.round((u * f.long) / Math.max(0.5, e.v * D))), a = e.trail[i], b = e.trail[i + 1], d = Math.atan2((b[1] - a[1]) / 0.62, b[0] - a[0]), w = fat * girth(u); for (const s of [-1, 1]) if (Math.round(u * 25) % 2 === 0) dot(a[0] - Math.sin(d) * w * s, a[1] + Math.cos(d) * w * s * 0.62, GHOST); }
      for (let n = 0; n < 7; n++) { let x = e.x, y = e.y, a = e.a; const bias = ((n - 3) / 3) * (0.02 + Math.min(0.05, e.age * D * 0.0012)); for (let i = 1; i < 34; i++) { a += bias; x += Math.cos(a) * 0.95 * K; y += Math.sin(a) * 0.95 * K * 0.62; if (i % 5 === 0) dot(x, y, i < 20 ? GHOST : GOLD); } }
    }
    sg.putImageData(img, 0, 0); g.drawImage(sheet, 0, 0);
    const stand = (fig, x, y, h) => { if (far_(x, y, h)) return; const im = fig.at(h * m); g.drawImage(im, Math.round((x - ox) * m - im.width / 2), Math.round((y - oy) * m - im.height)); };
    for (const l of lotus) stand(FLOWERS[l.k], l.leaf.x + l.dx, l.leaf.y - l.leaf.up + 3 * K, 11.5 * K * l.big * far(l.leaf.y));
    buf.fill(0); let any = false;
    for (const r of reeds) if (!far_(r.x, r.y - r.l / 2, r.l)) { any = true; const w = 2.6 * Math.sin(tick * 0.05 + r.p * 0.35 + r.x * 0.03), x = r.x + r.lean + w, y = r.y - r.l; r.tip = [x, y]; curve(r.x, r.y, r.x + r.lean * 0.15, r.y - r.l * 0.6, x, y, 2.1 * K, 0.5 * K, (q, t) => LEAF[clamp(Math.floor((q < 0.4 ? 5 : q < 0.75 ? 3 : 1) + r.c + 3.5 * t), 0, 14)]); }
    if (any) { sg.putImageData(img, 0, 0); g.drawImage(sheet, 0, 0); } for (const r of reeds) if (r.flower && r.tip) stand(LILY[r.c % 2], r.tip[0], r.tip[1] + 6 * K, 12 * K);
  }

  // ─── Run ──────────────────────────────────────────────────────────
  function step() {
    tick += D;
    if (rnd() < 0.03 * D) touch(rnd() * W, L * (0.25 + 0.6 * rnd()), 0.9);          // an insect, a drop
    for (const f of fish) if (f.v > 1.2 * K && !f.hidden && rnd() < D / 3) touch(f.x, f.y, 0.35);
    flow(); swim();
  }
  function resize(r) {
    const s = grid(r.width), one = unit(r.width); phone = r.width < 620; W = Math.ceil(r.width / one); H = Math.ceil(r.height / one); K = phone ? 1.3 : Math.max(1, W / 360); const card = document.querySelector('#hidden .card'); L = phone && card ? clamp((r.height - 90 - card.offsetHeight) / one - 4, H * 0.28, H) : H; PW = Math.ceil(r.width / s); PH = Math.ceil(r.height / s);
    cv.width = PW; cv.height = PH; cv.style.width = `${PW * s}px`; cv.style.height = `${PH * s}px`; sheet = make(PW, PH); sg = sheet.getContext('2d'); img = sg.createImageData(PW, PH); buf = new Uint32Array(img.data.buffer);
    gw = W >> 1; gh = H >> 1; [now, old, next] = [0, 1, 2].map(() => new Float32Array(gw * gh)); if (heights) heights.free(); heights = field(gw, gh);
    plant(); stock(); chosen = null; for (let i = 0; i < 120; i++) step();
  }
  const WORDS = {
    observe: 'Only part of a system is observed at any moment. The water, leaves and fish of this pond are simulated, and a fish that passes under a leaf is no longer seen.',
    predict: 'While a fish is hidden, a simple motion model continues from its last observed heading and speed. The dotted outline is its estimated position; the dotted lines are possible future paths.',
    act: 'Select a point on the water. The wave propagates, the leaves rise and nearby fish turn away. Because you chose the action, these changes can be attributed to it.',
  };
  const buttons = [...document.querySelectorAll('[data-mode]')];
  const set = (k) => { mode = k; say.textContent = WORDS[k]; buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === k))); if (still) paint(); };
  buttons.forEach((b) => b.addEventListener('click', () => set(b.dataset.mode)));
  cv.addEventListener('pointerdown', (e) => {
    const r = cv.getBoundingClientRect(), x = ox + ((e.clientX - r.left) / r.width) * (PW / m), y = oy + ((e.clientY - r.top) / r.height) * (PH / m);
    touch(x, y, 5);
    for (const f of fish) { const dx = f.x - x, dy = (f.y - y) / 0.62, d = Math.hypot(dx, dy); if (d < 70 * K) { f.fear = Math.max(f.fear, 1 - d / (85 * K)); f.want = Math.atan2(dy, dx); } }
    if (still) { for (let i = 0; i < 24; i++) step(); paint(); }
  });
  // The fish that the view moves into: one in open water, near the middle.
  let chosen = null;
  const focus = (hold) => { if (!hold || !chosen) chosen = fish.filter((f) => !f.hidden).sort((a, b) => Math.hypot(a.x - W / 2, a.y - L / 2) - Math.hypot(b.x - W / 2, b.y - L / 2))[0] || fish[0]; const [x, y] = at(chosen, 0.36); return [x, y]; };
  window.pond = { resize, step, paint, touch, size: () => [W, H], estimates: () => fish.filter((f) => f.est).length, fish: () => fish.map((f) => ({ x: (f.x * cv.clientWidth) / W, y: (f.y * cv.clientHeight) / H, hidden: f.hidden })) };
  set('observe');
})();
