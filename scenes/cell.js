/* Inside a fish of the pond: a cell beside a small blood vessel, then the DNA in its nucleus.
   Cell: red cells follow the flow of the vessel, fastest in the middle. Vesicles are carried
   along fixed tracks. A touch at the surface starts a signal that spreads as an excitable wave;
   when it reaches the nucleus, genes are read and messages leave through the pores.
   DNA: every free molecule moves by random kicks and drag, as in Brownian motion.
   Still parts are computed on the graphics card; moving parts are drawn from their shape.
   Both can be seen from any distance. */
(() => {
  'use strict';
  if (!window.Art) return;
  const cv = document.getElementById('inner'), g = cv.getContext('2d'), deep = document.getElementById('deep'), dg = deep.getContext('2d'), TAU = Math.PI * 2;
  const { ramp, make, grid, unit, painter, field, iris, mode } = window.Art;
  const ink = (h) => { const n = parseInt(h.slice(1), 16); return (255 << 24 | (n & 255) << 16 | (n >> 8 & 255) << 8 | n >> 16) >>> 0; }, tones = (list, n = 9) => ramp(list, n).map(ink);
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);
  const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  let seed = 3; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, kick = () => (rnd() + rnd() + rnd() - 1.5) * 1.6;
  const RED = tones(['#6b0b14', '#a8151d', '#d8262b', '#f25a50', '#ff9c86']), SEED = tones(['#2d0d33', '#5b2156', '#8f4a86'], 5), AMBER = tones(['#8f3b0c', '#c45f17', '#ee8f30', '#fbbb66', '#ffe3b0']), FOLD = tones(['#0f6b50', '#1f9a71', '#54c796', '#a3ecc9', '#e0fff0']), GOLD = tones(['#8f5c00', '#cf8d08', '#f9bf30', '#ffe07c', '#fff6cf']), WHITE = tones(['#7fa6c6', '#b7d4e8', '#e9f5fc', '#ffffff']), TEAL = tones(['#0a5a68', '#128a98', '#35b7c2', '#86e2e6', '#dcfbfb']), BACK = tones(['#17508f', '#2a70b8', '#4a94d6', '#79b7e8']), LINE = ink('#0f4a86'), MIST = ink('#eaf8fe');
  const WEAVE = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 - 0.47);
  // W and H measure the scene; PW and PH count pixels; m is pixels per unit, seen from (ox, oy).
  let W = 0, H = 0, PW = 0, PH = 0, m = 1, ox = 0, oy = 0, img, buf, sheet, sg, waves, pair, zone, time = 0, cell, red = [], mito = [], bags = [], tracks = [], messages = [], made = [], active = 0, gw, gh, u, v, next, molecules = [], ions = [], rna = [], reader = 0;
  const put = (x, y, c) => { const i = Math.round((x - ox) * m), j = Math.round((y - oy) * m); if (i >= 0 && j >= 0 && i < PW && j < PH) buf[j * PW + i] = c; };
  const away = (x, y, r) => (x - ox + r) * m < 0 || (y - oy + r) * m < 0 || (x - ox - r) * m > PW || (y - oy - r) * m > PH;
  // Fill a shape given by a function of the distance from its middle; the function returns a color or nothing.
  function fill(x, y, r, pick) { if (away(x, y, r)) return; const X = (x - ox) * m, Y = (y - oy) * m, i0 = Math.max(0, Math.ceil(X - r * m)), i1 = Math.min(PW - 1, X + r * m), j0 = Math.max(0, Math.ceil(Y - r * m)), j1 = Math.min(PH - 1, Y + r * m); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = pick((i - X) / m, (j - Y) / m, WEAVE[(j & 3) * 4 + (i & 3)]); if (c) buf[j * PW + i] = c; } }
  // A round body: lit from the upper left, a little light returned from below, a dark edge one pixel wide.
  const ball = (x, y, r, t, edge = null) => fill(x, y, r, (i, j, w) => { const a = i / r, b = j / r, d = a * a + b * b; if (d > 1) return 0; if (edge !== null && (1 - Math.sqrt(d)) * r * m < 0.9) return edge; const l = 0.5 - 0.36 * a - 0.46 * b + 0.26 * Math.sqrt(1 - d) + 0.2 * Math.max(0, d - 0.55) * (a + b) - (d > 0.8 ? 0.08 : 0); return t[clamp(Math.floor(l * t.length + w), 0, t.length - 1)]; });
  const line = (x0, y0, x1, y1, w, pick) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * m * 1.2) + 1, k = Math.max(0, Math.round(w * m - 0.5)), d = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / d, ny = (x1 - x0) / d; for (let i = 0; i <= n; i++) for (let q = 0; q <= k * 1.5; q++) { const s = k ? q / (k * 1.5) : 0.5; put(mix(x0, x1, i / n) + nx * (s - 0.5) * w, mix(y0, y1, i / n) + ny * (s - 0.5) * w, pick(s, i / n)); } };

  // ─── The cell ─────────────────────────────────────────────────────
  const rim = (a) => 1 + 0.07 * Math.sin(a * 3 + 0.7) + 0.045 * Math.sin(a * 5 + 2.1) + 0.03 * Math.sin(a * 2 - 1);
  const vessel = (x) => H * 0.115 + H * 0.045 * Math.sin((x / W) * 4.2 + 0.6);
  const into = (x, y) => { const dx = (x - cell.x) / cell.a, dy = (y - cell.y) / cell.b; return Math.hypot(dx, dy) / rim(Math.atan2(dy, dx)); };       // below 1: inside the cell
  const core = (x, y) => { const dx = (x - cell.nx) / cell.n, dy = (y - cell.ny) / (cell.n * 0.88); return Math.hypot(dx, dy) / (1 + 0.04 * Math.sin(Math.atan2(dy, dx) * 3 + 1)); };
  function buildCell() {
    const tall = H > W, a = tall ? W * 0.66 : Math.min(H * 0.82, W * 0.46), b = tall ? a * 0.82 : Math.min(H * 0.39, a * 0.95), R = H * 0.085; cell = { x: W * (tall ? 0.5 : 0.53), y: H * (tall ? 0.37 : 0.6), a, b, n: b * 0.5 }; cell.nx = cell.x - a * 0.02; cell.ny = cell.y - b * 0.02;
    zone = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) zone[y * W + x] = Math.abs(y - vessel(x)) < R + 5 ? 1 : into(x, y) < 1 ? (core(x, y) < 1 ? 3 : 2) : 0;
    seed = 12; red = Array.from({ length: Math.round(W / 21) }, (_, i) => ({ x: i * 21 + rnd() * 8, s: (rnd() - 0.5) * 1.1, a: rnd() * 3, w: (rnd() - 0.5) * 0.03, r: H * 0.029 * (0.9 + 0.2 * rnd()) }));
    mito = []; for (let n = 0; n < 400 && mito.length < (tall ? 8 : 11); n++) { const x = cell.x + (rnd() * 2 - 1) * a, y = cell.y + (rnd() * 2 - 1) * b, ang = Math.atan2(y - cell.ny, x - cell.nx); if (into(x, y) > 0.74 || Math.abs(y - vessel(x)) < H * 0.085 + Math.min(H, W) * 0.1 || core(x, y) < 1.42 || (core(x, y) < 1.9 && ang > -0.7 && ang < 1.7) || mito.some((m) => Math.hypot(m.x - x, m.y - y) < Math.min(H, W) * (tall ? 0.2 : 0.165))) continue; mito.push({ x, y, hx: x, hy: y, a: rnd() * 3, l: Math.min(H, W) * (0.042 + 0.018 * rnd()), p: rnd() * 9 }); }
    tracks = Array.from({ length: 15 }, (_, i) => { const t = (i / 15) * TAU + 0.2, k = 0.9 * rim(t), x0 = cell.nx + Math.cos(t) * cell.n * 1.04, y0 = cell.ny + Math.sin(t) * cell.n * 0.92, x2 = cell.x + Math.cos(t) * a * k, y2 = cell.y + Math.sin(t) * b * k, s = (rnd() - 0.5) * 0.5; return [x0, y0, (x0 + x2) / 2 - (y2 - y0) * s, (y0 + y2) / 2 + (x2 - x0) * s, x2, y2]; });
    bags = Array.from({ length: 24 }, (_, i) => ({ t: i % 15, s: rnd(), d: i % 3 ? 1 : -1, v: 0.05 + 0.05 * rnd(), k: i % 4 }));
    gw = W >> 1; gh = H >> 1; [u, v, next] = [0, 1, 2].map(() => new Float32Array(gw * gh)); if (waves) waves.free(); waves = field(gw, gh, 2); pair = new Float32Array(gw * gh * 2); messages = []; made = []; active = 0; ahead = null;
  }
  const CELL = painter(`
  uniform vec3 view; uniform vec2 world; uniform vec4 body; uniform vec4 heart; uniform sampler2D waves;
  float rim(float a) { return 1.0 + 0.07 * sin(a * 3.0 + 0.7) + 0.045 * sin(a * 5.0 + 2.1) + 0.03 * sin(a * 2.0 - 1.0); }
  float vessel(float x) { return world.y * 0.115 + world.y * 0.045 * sin((x / world.x) * 4.2 + 0.6); }
  void main() {
    vec2 px = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y), p = view.xy + (px - 0.5 * size) / view.z; float foot = 1.0 / view.z, H = world.y, R = H * 0.085, n = fbm(p / vec2(30.0, 24.0)), f = noise(p / 2.8), fine = (noise(p / 1.1) - 0.5) * seen(1.1, foot);
    vec2 to = (p - body.xy) / body.zw, k = (p - heart.xy) / (heart.z * vec2(1.0, 0.88)); float e = length(to) / rim(atan(to.y, to.x)), ang = atan(p.y - heart.y, p.x - heart.x), q = length(k) / (1.0 + 0.04 * sin(atan(k.y, k.x) * 3.0 + 1.0)), off = abs(p.y - vessel(p.x)); vec3 c;
    // The tissue around: other cells, each with its membrane and nucleus.
    { vec2 g = p / (H * 0.5) + 0.22 * (vec2(noise(p / 60.0), noise(p / 60.0 + 20.0)) - 0.5) + vec2(0.35, 0.6), o = floor(g); float a = 9.0, b = 9.0, id = 0.0; vec2 d0 = vec2(0.0); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 w = o + vec2(i, j), d = g - (w + 0.5 + 0.55 * (vec2(hash(w + 3.0), hash(w + 9.0)) - 0.5)); float z = dot(d, d); if (z < a) { b = a; a = z; d0 = d; id = hash(w); } else if (z < b) b = z; }
      float gap = (sqrt(b) - sqrt(a)) * H * 0.5; c = grade(0.2 + 0.75 * n + 0.16 * (id - 0.5) + 0.12 * (f - 0.5) + 0.2 * fine, hex(0x2d83c4), hex(0x3f97d3), hex(0x58ade0), hex(0x78c4ec), hex(0x9cd9f5));
      float nuc = length(d0 * vec2(1.0, 1.15)) / 0.15; if (nuc < 1.0) c = grade(0.62 - 0.5 * (d0.x + d0.y) / 0.3 + 0.5 * (fbm(p / 7.0 + id * 9.0) - 0.5), hex(0x154a8e), hex(0x1f5fab), hex(0x2f78c6), hex(0x4c94da), hex(0x78b7ec)); c = mix(c, hex(0xe2f5fd), smoothstep(0.1, 0.03, abs(nuc - 1.0)) * 0.85);
      c = mix(c, hex(0xe2f5fd), smoothstep(1.5, 0.7, abs(gap - 5.5)) * 0.9); c = mix(c, hex(0x1b62a6), smoothstep(4.4, 2.6, gap)); }
    c *= 1.0 - 0.3 * smoothstep(1.2, 1.02, e) * step(1.0, e);
    if (e < 1.035) c = hex(0x17599e);
    if (e < 1.0) {
      c = grade(0.34 + 0.75 * n + 0.1 * (f - 0.5) + 0.32 * fine - 0.22 * smoothstep(0.7, 1.0, e) - 0.1 * (to.x + to.y) * 0.5, hex(0x79c3e8), hex(0x97d6f2), hex(0xb4e5f8), hex(0xd0f1fc), hex(0xeefbff));
      float fil = abs(fbm(p / vec2(26.0, 19.0) + 31.0) - 0.5); c = mix(c, hex(0x86c8ea), smoothstep(0.016, 0.004, fil) * 0.55);                // fibers that hold the shape
      float from = (q - 1.0) * heart.z, zoneE = smoothstep(2.0, 4.0, from) * smoothstep(0.72, 0.66, from / heart.z) * smoothstep(-0.56, -0.44, ang) * smoothstep(1.56, 1.44, ang);
      float w = sin(from * 0.78 + 3.4 * noise(p / vec2(13.0, 11.0)) + ang * 2.0); if (w > 0.05 && zoneE > 0.4) { float t = (w - 0.05) / 0.95; c = grade(0.15 + 0.85 * pow(t, 0.7) + 0.12 * fine, hex(0x0f7a5a), hex(0x1f9d74), hex(0x55c998), hex(0x9feac6), hex(0xdcfff0)); if (t < 0.42 && hash(floor(p / 1.5)) > 0.62) c = mix(c, hex(0xd8262b), seen(1.4, foot)); }
      float skin = e; float bead = 0.5 + 0.5 * sin(atan(to.y, to.x) * 420.0);                                                                                // the membrane: two rows of heads with their tails between
      if (skin > 0.922) { c = skin > 0.978 || skin < 0.934 ? mix(hex(0x1b62a6), hex(0x4c94da), bead * seen(1.2, foot)) : grade(0.6 + 0.3 * sin(atan(to.y, to.x) * 210.0) * seen(2.4, foot) - 0.5 * abs(skin - 0.956) / 0.022, hex(0x8cc6e6), hex(0xb4def3), hex(0xd6f0fb), hex(0xeffaff), hex(0xffffff)); }
      else if (q >= 1.0) { vec2 s = texture(waves, p / world).rg; float front = smoothstep(0.08, 0.8, s.r), tail = clamp(s.g * 1.3, 0.0, 1.0) * (1.0 - front); c = mix(c, hex(0xffe9a6), tail * 0.5); c = mix(c, hex(0xffd04a), front * 0.5); c = mix(c, hex(0xfffbe6), front * (1.0 - smoothstep(0.0, 0.5, s.g)) * 0.85); }
      if (q < 1.0) {
        // The nucleus: long threads of DNA, loose in the light places and packed in the dark ones.
        float th = abs(fbm(p / vec2(11.0, 9.0) + 3.0) - 0.5), t2 = abs(noise(p / 2.6 + 3.0 * noise(p / 7.0)) - 0.5), t3 = abs(noise(p / 0.8 + 2.0 * noise(p / 2.0)) - 0.5);
        float l = 0.5 - 0.32 * (k.x * 0.55 + k.y * 0.7) + 0.16 * sqrt(max(0.0, 1.0 - q * q)) + 0.5 * (fbm(p / 17.0 + 8.0) - 0.5) + 0.3 * smoothstep(0.06, 0.0, th) + 0.16 * smoothstep(0.09, 0.0, t2) * seen(2.6, foot) + 0.16 * smoothstep(0.12, 0.0, t3) * seen(0.9, foot) - 0.24 * smoothstep(0.86, 0.97, q);
        c = grade(l, hex(0x103a78), hex(0x1a529a), hex(0x2a70c0), hex(0x4b94dc), hex(0x8cc6f2)); c = mix(c, hex(0xffd871), heart.w * 0.9 * smoothstep(0.045, 0.0, th) * (0.55 + 0.45 * sin(time * 2.4 + p.x * 0.14 + p.y * 0.1)));
        vec2 core = (p - heart.xy - heart.z * vec2(0.2, 0.14)) * vec2(1.0, 1.1); float r = length(core) / (heart.z * 0.27) + 0.12 * (noise(p / 4.0) - 0.5); if (r < 1.0) c = grade(0.35 + 0.8 * (fbm(p / 4.6) - 0.5) - 0.3 * (core.x + core.y) / (heart.z * 0.5) + 0.2 * fine, hex(0x0a2554), hex(0x10336c), hex(0x184588), hex(0x245ca6), hex(0x3c7cc4));
        if (q > 0.95) { float pore = smoothstep(0.1, 0.22, abs(fract((ang + 4.0) * 6.2) - 0.5)); c = mix(hex(0xf9bf30), q > 0.985 || q < 0.965 ? hex(0xe2f5fd) : hex(0x9ecdea), pore); }
      }
    }
    // The vessel lies above the cell and casts a shadow on it.
    if (off >= R + 5.0) c *= 1.0 - 0.22 * smoothstep(R + 17.0, R + 5.0, off) * step(vessel(p.x), p.y);
    else if (off >= R - 1.5) { float s = p.x + 9.0 * noise(vec2(p.x / 40.0, 3.0)) + (p.y > vessel(p.x) ? 17.0 : 0.0), at = fract(s / 46.0), t = (off - R + 1.5) / 6.5; c = grade(0.75 - 0.75 * abs(t - 0.4) + 0.16 * (f - 0.5) + 0.2 * fine, hex(0xb0554c), hex(0xcf7266), hex(0xe89184), hex(0xf5b3a6), hex(0xffd9cf)); if (at < 0.02 || at > 0.98) c = hex(0xa84a42); float nucleus = length(vec2((at - 0.5) * 46.0 / 8.0, (t - 0.42) / 0.34)); if (nucleus < 1.0) c = mix(hex(0x8a3350), hex(0xb0587a), smoothstep(0.8, 0.1, nucleus)); if (off > R + 4.0) c = hex(0x9c4640); }
    else { float t = off / R; c = grade(0.92 - 0.75 * t * t + 0.14 * (noise(vec2(p.x / 9.0 - time * 1.4, p.y / 3.0)) - 0.5) + 0.1 * fine, hex(0xeeb0a2), hex(0xf6c8bc), hex(0xfbdcd3), hex(0xfeece6), hex(0xfffaf7)); }
    ink = vec4(snap(c, 0.05), 1.0);
  }`, [...ramp(['#79c3e8', '#b4e5f8', '#eefbff', '#ffffff'], 12), ...ramp(['#17599e', '#2d83c4', '#58ade0', '#9cd9f5'], 12), ...ramp(['#0a2554', '#103a78', '#2a70c0', '#4b94dc', '#8cc6f2'], 16), ...ramp(['#0f7a5a', '#55c998', '#dcfff0'], 10), ...ramp(['#9c4640', '#cf7266', '#f5b3a6', '#fbdcd3', '#fffaf7'], 16), ...ramp(['#f9bf30', '#ffe9a6', '#fffbe6'], 7), '#8a3350', '#b0587a', '#d8262b', ...ramp(['#5f9fc4', '#8cc2de', '#b4d8ea'], 6), ...ramp(['#d6f0fb', '#eff2d2', '#ffefb8'], 5)]);
  const along = ([a, b, c, d, e, f], t) => { const s = 1 - t; return [s * s * a + 2 * s * t * c + t * t * e, s * s * b + 2 * s * t * d + t * t * f]; };
  function signal(x, y) { const cx = x >> 1, cy = y >> 1; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const px = cx + i, py = cy + j; if (i * i + j * j < 18 && px > 0 && py > 0 && px < gw && py < gh && zone[py * 2 * W + px * 2] === 2) u[py * gw + px] = 1; } }
  function liveCell(dt) {
    for (let n = 0; n < 2; n++) { for (let j = 1; j < gh - 1; j++) for (let i = 1; i < gw - 1; i++) { const k = j * gw + i; if (zone[j * 2 * W + i * 2] !== 2) { next[k] = 0; continue; } const c = u[k], L = (q) => (zone[(((q / gw) | 0) * 2) * W + (q % gw) * 2] === 2 ? u[q] : c), lap = L(k - 1) + L(k + 1) + L(k - gw) + L(k + gw) - 4 * c, gate = (v[k] + 0.03) / 0.75, q = c * (c - gate); next[k] = (c < gate ? c / (1 - (1 - c) * (c - gate)) : (q + c) / (q + 1)) + 0.1 * lap; v[k] += 0.03 * (c - v[k]); } [u, next] = [next, u]; }
    let near = 0; for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, x = cell.nx + Math.cos(a) * cell.n * 1.1, y = cell.ny + Math.sin(a) * cell.n * 0.97; near += u[(y >> 1) * gw + (x >> 1)] || 0; }
    active = clamp(active + (near > 2 ? 0.12 : -0.004), 0, 1);
    if (rnd() < 0.02 + 0.4 * active && messages.length < 60) { const a = rnd() * TAU; messages.push({ x: cell.nx + Math.cos(a) * cell.n, y: cell.ny + Math.sin(a) * cell.n * 0.88, vx: Math.cos(a) * 0.9, vy: Math.sin(a) * 0.8, age: 0 }); }
    for (const m of messages) { m.age++; m.vx = m.vx * 0.96 + kick() * 0.12; m.vy = m.vy * 0.96 + kick() * 0.12; const x = m.x + m.vx, y = m.y + m.vy; if (into(x, y) < 0.9 && core(x, y) > 1.03) { m.x = x; m.y = y; } else { m.vx *= -0.7; m.vy *= -0.7; } if (m.age === 70) made.push({ x: m.x, y: m.y, vx: 0, vy: 0, age: 0 }); }
    for (const m of made) { m.age++; m.vx = m.vx * 0.9 + kick() * 0.16; m.vy = m.vy * 0.9 + kick() * 0.16; const x = m.x + m.vx, y = m.y + m.vy; if (into(x, y) < 0.9 && core(x, y) > 1.05) { m.x = x; m.y = y; } }
    messages = messages.filter((m) => m.age < 150); made = made.filter((m) => m.age < 420).slice(-80);
    for (const r of red) { r.x += (1 - r.s * r.s * 0.75) * 34 * dt; r.a += r.w + r.s * 0.012; if (r.x > W + 16) r.x -= W + 32; }
    for (const b of bags) { b.s += b.d * b.v * dt * (0.5 + 1.1 * h2(Math.floor(time * 3 + b.t), b.k)); if (b.s > 1 || b.s < 0) { b.d *= -1; b.s = clamp(b.s); b.t = Math.floor(rnd() * 15); } }
    for (const m of mito) { m.x += (m.hx - m.x) * 0.01 + kick() * 0.09; m.y += (m.hy - m.y) * 0.01 + kick() * 0.09; m.a += kick() * 0.006; }
  }
  // Prediction: the same rule for the signal is run forward on a copy that starts at rest.
  // It records when the signal would arrive at each place, before any signal is sent.
  let ahead = null; const gate = () => (H > W ? [cell.x - cell.a * 0.5, cell.y - cell.b * 0.5] : [cell.x + cell.a * 0.8, cell.y + cell.b * 0.12]);   // where a signal enters
  function foresee() {
    if (!ahead) { ahead = { u: new Float32Array(gw * gh), v: new Float32Array(gw * gh), n: new Float32Array(gw * gh), when: new Uint16Array(gw * gh), step: 0 }; const [sx, sy] = gate(), cx = sx >> 1, cy = sy >> 1; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (i * i + j * j < 18 && zone[(cy + j) * 2 * W + (cx + i) * 2] === 2) ahead.u[(cy + j) * gw + cx + i] = 1; }
    const A = ahead; for (let n = 0; n < 12 && A.step < 620; n++, A.step++) {
      for (let j = 1; j < gh - 1; j++) for (let i = 1; i < gw - 1; i++) { const k = j * gw + i; if (zone[j * 2 * W + i * 2] !== 2) continue; const c = A.u[k], L = (q, z) => (z === 2 ? A.u[q] : c), r = j * 2 * W + i * 2, lap = L(k - 1, zone[r - 2]) + L(k + 1, zone[r + 2]) + L(k - gw, zone[r - 2 * W]) + L(k + gw, zone[r + 2 * W]) - 4 * c, gate = (A.v[k] + 0.03) / 0.75, q = c * (c - gate); A.n[k] = (c < gate ? c / (1 - (1 - c) * (c - gate)) : (q + c) / (q + 1)) + 0.1 * lap; A.v[k] += 0.03 * (c - A.v[k]); if (!A.when[k] && A.n[k] > 0.5) A.when[k] = A.step + 1; }
      [A.u, A.n] = [A.n, A.u];
    }
  }
  const DOT = ink('#0f4a86'), LATE = ink('#d8262b');
  function drawAhead() {
    const beat = (time * 60) % 640; for (let j = 1; j < gh - 1; j++) for (let i = 1; i < gw - 1; i++) { const k = j * gw + i, w = ahead.when[k]; if (!w) continue; const now = Math.abs(w - beat) < 3, ring = (q) => ahead.when[q] && Math.floor(ahead.when[q] / 34) !== Math.floor(w / 34); if ((!now && !ring(k + 1) && !ring(k + gw)) || (i + j) % 2) continue; const c = now ? LATE : DOT, x = i * 2, y = j * 2; put(x, y, c); put(x + 1 / m, y, c); put(x, y + 1 / m, c); put(x + 1 / m, y + 1 / m, c); }
  }
  function drawCell() {
    for (let k = 0; k < gw * gh; k++) { pair[k * 2] = u[k]; pair[k * 2 + 1] = v[k]; }
    g.imageSmoothingEnabled = false; g.drawImage(CELL(PW, PH, { view: [ox + PW / 2 / m, oy + PH / 2 / m, m], world: [W, H], body: [cell.x, cell.y, cell.a, cell.b], heart: [cell.nx, cell.ny, cell.n, active], waves: waves.load(pair), time, grain: 1 }), 0, 0); buf.fill(0);
    for (const t of tracks) { const n = 40; for (let i = 0; i < n; i++) if (i % 4 < 3) { const [x, y] = along(t, i / n), [x2, y2] = along(t, (i + 1) / n); if (zone[clamp(Math.round(y), 0, H - 1) * W + clamp(Math.round(x), 0, W - 1)] === 2 && into(x, y) < 0.9 && !away(x, y, 12)) line(x, y, x2, y2, 0.8, (s) => (s < 0.5 ? ink('#8fcdec') : ink('#5aa9d8'))); } }
    // Red cells: thick at the rim, thin in the middle, and in fish each carries a nucleus.
    for (const r of red) { const y = vessel(r.x) + r.s * H * 0.058, sq = 0.5 + 0.42 * Math.abs(Math.cos(r.a)), c = Math.cos(0.25 * Math.sin(r.a)), s = Math.sin(0.25 * Math.sin(r.a)); fill(r.x, y, r.r * 1.2, (i, j, w) => { const p = (i * c + j * s) / (r.r * 1.15), q = (-i * s + j * c) / (r.r * sq), d = p * p + q * q; if (d > 1) return 0; const e = (p * p) / 0.2 + (q * q) / 0.17; if (e < 1) return SEED[clamp(Math.floor((0.6 - 0.3 * p / 0.45 - 0.5 * q / 0.4) * 5 + w), 0, 4)]; const l = 0.46 - 0.12 * p - 0.3 * q + 0.22 * Math.sin(Math.PI * clamp((d - 0.25) / 0.7)) - (d > 0.86 ? 0.22 : 0) + (q < -0.5 && d < 0.8 ? 0.14 : 0); return RED[clamp(Math.floor(l * 9 + w), 0, 8)]; }); }
    // Mitochondria: a smooth outer skin around an inner one that is folded many times.
    for (const k of mito) { const c = Math.cos(k.a), s = Math.sin(k.a), w = k.l * 0.5; fill(k.x, k.y, k.l + w, (i, j, t) => { const p = i * c + j * s, q = -i * s + j * c + (0.12 * p * p) / k.l, d = Math.hypot(Math.max(0, Math.abs(p) - k.l + w * 0.2), q) / w; if (d > 1) return 0; if (d > 0.87) return AMBER[d > 0.94 ? 0 : 1]; if (d > 0.74) return AMBER[clamp(Math.floor((0.62 - 0.22 * (q / w) * (c > 0 ? 1 : -1)) * 9 + t), 0, 8)]; const a = p / (k.l * 0.27) + 20, up = Math.floor(a) % 2, fold = Math.abs((a % 1) - 0.5 + 0.07 * Math.sin(q * 1.3 + k.p)), reach = up ? q < w * 0.42 : q > -w * 0.42, lit = -0.16 * (i * 0.5 + j * 0.8) / w; return AMBER[clamp(Math.floor((fold < 0.2 && reach ? 0.82 + lit : fold < 0.29 && reach ? 0.5 + lit : 0.3 + lit) * 9 + t), 0, 8)]; }); }
    // Stacked sacs that sort and pack what the cell makes.
    for (let n = 0; n < 5; n++) { let last = null; for (let t = -1; t <= 1.001; t += 0.08) { const L = cell.n * (0.5 - 0.05 * Math.abs(n - 2)), x = cell.nx - cell.n * 1.72 + n * H * 0.0165 + t * t * H * 0.035, y = cell.ny + cell.n * 0.35 + t * L; if (last) line(last[0], last[1], x, y, 3.1 * (1 + 0.35 * Math.abs(t) ** 6), (s) => GOLD[clamp(Math.floor((s < 0.14 || s > 0.9 ? 0.06 : 0.92 - 0.75 * s) * 9), 0, 8)]); last = [x, y]; } }
    for (const q of bags) { const [x, y] = along(tracks[q.t], q.s), r = Math.max(2.4, H * 0.0125), at = (i, j) => zone[clamp(Math.round(y + j), 0, H - 1) * W + clamp(Math.round(x + i), 0, W - 1)]; if (at(0, -r - 1) < 2 || at(0, 0) < 2) continue; ball(x, y, r, q.k === 0 ? FOLD : q.k === 1 ? GOLD : WHITE, q.k === 0 ? FOLD[0] : q.k === 1 ? GOLD[0] : LINE); }
    for (const k of messages) for (let i = 0; i < 5; i += 0.6 / m) { const x = k.x + i - 2, y = k.y + Math.sin(i * 1.4 + k.age * 0.2) * 1.4; put(x, y, RED[5]); put(x, y + 0.7, RED[2]); }
    for (const k of made) ball(k.x, k.y, 1.35, FOLD, FOLD[0]);
    if (mode.now === 'predict' && ahead) drawAhead();
    sg.putImageData(img, 0, 0); g.drawImage(sheet, 0, 0);
  }

  // ─── DNA ──────────────────────────────────────────────────────────
  const PAIRS = [[RED, GOLD], [GOLD, RED], [FOLD, AMBER], [AMBER, FOLD]], SEA = painter(`
  uniform vec3 view; uniform vec2 world;
  // The crowded inside of the nucleus: more threads of DNA, out of focus, and light from above.
  float thread(vec2 p, float wide) { return smoothstep(wide, 0.0, abs(fbm(p) - 0.5)); }
  void main() {
    vec2 px = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y), p = view.xy + (px - 0.5 * size) / view.z; float H = world.y, l = 0.62 - 0.5 * (p.y / H) + 0.5 * (fbm(p / vec2(70.0, 44.0) + time * 0.006) - 0.5);
    l += 0.2 * thread(p / vec2(120.0, 84.0) + vec2(time * 0.004, 5.0), 0.07) + 0.13 * thread(p / vec2(58.0, 42.0) + vec2(9.0, -time * 0.005), 0.05) + 0.07 * (noise(p / 2.3) - 0.5);
    l += 0.12 * smoothstep(0.55, 0.8, fbm(vec2((p.x + p.y * 0.5) / 46.0, 2.0 + time * 0.02))) * smoothstep(H * 0.75, 0.0, p.y);
    ink = vec4(snap(grade(l, hex(0x0b3a7c), hex(0x1050a0), hex(0x1a6ac0), hex(0x3189db), hex(0x64b2f0)), 0.04), 1.0);
  }`, ramp(['#0b3a7c', '#1050a0', '#1a6ac0', '#3189db', '#64b2f0'], 22));
  const axis = (s) => [s, H * (H > W ? 0.3 : 0.42) + H * 0.075 * Math.sin(s / W * 3.4 + 0.5)];
  function buildDna() {
    seed = 31; const R = H * 0.016, lump = (n, size, spread) => Array.from({ length: n }, () => { const a = rnd() * TAU, b = Math.acos(rnd() * 2 - 1), r = spread * Math.cbrt(rnd()); return [r * Math.sin(b) * Math.cos(a), r * Math.sin(b) * Math.sin(a), r * Math.cos(b), size * (0.75 + 0.5 * rnd())]; }).sort((p, q) => p[2] - q[2]);
    molecules = Array.from({ length: 9 }, (_, i) => ({ x: rnd() * W, y: rnd() < 0.5 ? H * (0.08 + 0.16 * rnd()) : H * (0.74 + 0.2 * rnd()), vx: 0, vy: 0, a: rnd() * TAU, parts: lump(26, R * 0.95, R * 2.8), kind: [FOLD, GOLD, WHITE][i % 3], bound: 0 }));
    ions = Array.from({ length: Math.round(W * H / 800) }, () => ({ x: rnd() * W, y: rnd() * H, k: Math.floor(rnd() * 3) })); reader = { s: W * 0.3, parts: lump(92, R * 1.45, R * 6.3) }; rna = [];
  }
  function liveDna(dt) {
    reader.s += dt * 6.5; if (reader.s > W * 1.12) { reader.s = -W * 0.08; rna = []; }
    const [x, y] = axis(reader.s); if (!rna.length || Math.hypot(rna[0].x - x, rna[0].y - y - H * 0.06) > H * 0.017) { rna.unshift({ x, y: y + H * 0.06, vx: 0, vy: 0 }); rna.length = Math.min(rna.length, 64); }
    const gap = H * 0.017; rna.forEach((p, i) => { if (i) { p.vx = p.vx * 0.82 + kick() * 0.1; p.vy = p.vy * 0.82 + kick() * 0.1 + 0.018; p.x += p.vx; p.y += p.vy; } });
    for (let n = 0; n < 3; n++) for (let i = 1; i < rna.length; i++) { const p = rna[i - 1], q = rna[i], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, e = (d - gap) / d; if (i > 1) { p.x += dx * e * 0.5; p.y += dy * e * 0.5; } q.x -= dx * e * (i > 1 ? 0.5 : 1); q.y -= dy * e * (i > 1 ? 0.5 : 1); if (q.y > H * 0.96) q.y = H * 0.96; }
    for (const m of molecules) {
      const [, ay] = axis(m.x), off = m.y - ay;
      if (m.bound > 0) { m.bound -= dt; m.x += kick() * 0.08; m.y += (ay + Math.sign(off || 1) * H * 0.125 - m.y) * 0.1; m.vx = m.vy = 0; if (m.bound <= 0) m.vy = Math.sign(off) * 1.6; continue; }
      m.vx = m.vx * 0.95 + kick() * 0.16; m.vy = m.vy * 0.95 + kick() * 0.16 - Math.sign(off) * 0.012; m.x += m.vx; m.y += m.vy; m.a += kick() * 0.02;
      if (Math.abs(off) < H * 0.135 && Math.abs(m.x - reader.s) > H * 0.2) m.bound = 3 + rnd() * 6;                                    // it settles on the DNA for a while
      if (m.x < -10) m.x = W + 8; if (m.x > W + 10) m.x = -8; m.y = clamp(m.y, 6, H - 6);
    }
    for (const i of ions) { i.x = (i.x + kick() * 0.5 + W) % W; i.y = (i.y + kick() * 0.5 + H) % H; }
  }
  // Prediction: each free molecule is moved ahead many times by the same random rule.
  // The dots are where it could be after one, two and three seconds.
  const LEAD = [ink('#ffffff'), ink('#ffe07c'), ink('#ff9c5a')]; let futures = [], told = -9;
  function imagine() {
    told = time; futures = []; for (const k of molecules) { if (k.bound > 0 || k.x < 0 || k.x > W) continue; for (let n = 0; n < 34; n++) { let { x, y, vx, vy } = k; for (let i = 1; i <= 90; i++) { vx = vx * 0.95 + kick() * 0.16; vy = vy * 0.95 + kick() * 0.16; x += vx; y += vy; if (i % 30 === 0) futures.push([x, y, i / 30 - 1]); } } }
  }
  function drawDna() {
    dg.imageSmoothingEnabled = false; dg.drawImage(SEA(PW, PH, { view: [ox + PW / 2 / m, oy + PH / 2 / m, m], world: [W, H], time, grain: 1 }), 0, 0); buf.fill(0);
    for (const i of ions) if (i.k) put(i.x, i.y, ink('#5fb0ec')); else ball(i.x, i.y, 0.9, WHITE);
    const R = H * 0.112, turn = H * 0.62, r = H * 0.0235, items = [], open = (s) => Math.exp(-(((s - reader.s) / (H * 0.075)) ** 2)), gap = H * 0.0285, x0 = Math.floor((ox - 20) / gap), x1 = Math.ceil((ox + PW / m + 20) / gap); let last = null;
    for (let n = x0; n <= x1; n++) {
      const s = n * gap, [x, y] = axis(s), wide = 1 + 0.25 * open(s), f = (s / turn) * TAU - time * 0.42, ends = [0, 2.35].map((o) => [x, y + Math.sin(f + o) * R * wide, Math.cos(f + o)]);
      ends.forEach((e, i) => { const back = e[2] < -0.2, set = back ? BACK : WHITE, edge = back ? ink('#0f3f7c') : LINE, was = last && last[i]; if (was) items.push([Math.min(e[2], was[2]) - 0.06, () => line(was[0], was[1], e[0], e[1], r * 0.7, (w) => set[clamp(Math.floor((0.75 - 0.6 * w) * 9), 0, 8)])]); items.push([e[2], () => ball(e[0], e[1], r * (0.86 + 0.16 * e[2]), set, edge)]); });
      if (((n % 2) + 2) % 2 === 0) { const [a, b] = ends, apart = open(s), two = PAIRS[Math.floor(h2(n, 7) * 4)], parts = 16; for (let k = 1; k < parts; k++) { const t = k / parts, t2 = (k + 1) / parts, half = t < 0.5; if (apart > 0.25 && Math.abs(t - 0.5) < apart * 0.46) continue; const z = mix(a[2], b[2], t), set = two[half ? 0 : 1]; items.push([z - 0.05, () => { const y0 = mix(a[1], b[1], t), y1 = mix(a[1], b[1], t2); line(x, y0, x, y1 + 0.01, r * 1.35, (q) => (Math.abs(t - 0.5) < 0.035 ? set[7] : set[clamp(Math.floor((0.7 - 0.5 * Math.abs(q - 0.36) * 2 + 0.16 * z) * 9), 0, 8)])); }]); } }
      last = ends;
    }
    const [px, py] = axis(reader.s), back = reader.parts; for (const [x, y, z, s] of back) items.push([z > 0 ? 1.4 + z : -1.4 + z, () => ball(px + x, py + y * 0.95, s, TEAL, TEAL[0])]);
    items.sort((a, c) => a[0] - c[0]).forEach((i) => i[1]());
    rna.forEach((p, i) => { if (i) line(rna[i - 1].x, rna[i - 1].y, p.x, p.y, H * 0.009, () => RED[2]); }); rna.forEach((p) => ball(p.x, p.y, H * 0.0125, RED, RED[0]));
    for (const k of molecules) { const c = Math.cos(k.a), s = Math.sin(k.a); for (const [x, y, , q] of k.parts) ball(k.x + x * c - y * s, k.y + x * s + y * c, q, k.kind, k.kind === WHITE ? LINE : k.kind[0]); }
    if (mode.now === 'predict') { if (time - told > 2.4 || time < told) imagine(); for (const [x, y, l] of futures) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(x + i / m, y + j / m, LEAD[l]); }
    sg.putImageData(img, 0, 0); dg.drawImage(sheet, 0, 0);
  }

  // ─── Entered from the fish, then through the nucleus ──────────────
  // z enlarges the view; its middle moves from the center of the scene toward (x, y) by pull.
  function look(z, x = W / 2, y = H / 2, pull = 0) { m = (PW / W) * z; ox = mix(W / 2, x, pull) - PW / 2 / m; oy = mix(H / 2, y, pull) - PH / 2 / m; }
  window.Inner = {
    resize(r) {
      const s = grid(r.width), one = unit(r.width); W = Math.ceil(r.width / one); H = Math.ceil(r.height / one); PW = Math.ceil(r.width / s); PH = Math.ceil(r.height / s);
      for (const c of [cv, deep]) { c.width = PW; c.height = PH; c.style.width = `${PW * s}px`; c.style.height = `${PH * s}px`; }
      sheet = make(PW, PH); sg = sheet.getContext('2d'); img = sg.createImageData(PW, PH); buf = new Uint32Array(img.data.buffer); look(1);
      buildCell(); buildDna(); for (let i = 0; i < 60; i++) { liveCell(0.05); liveDna(0.05); }
    },
    // q runs from 0 at the pond to 1 at the cell and 2 at the DNA. dt is zero between two steps of life.
    show(q, dt) {
      const one = clamp((q - 0.36) / 0.5), two = clamp((q - 1.36) / 0.5), on = one > 0 && two < 1, under = two > 0; cv.style.visibility = on ? 'visible' : 'hidden'; deep.style.visibility = under ? 'visible' : 'hidden'; time += dt;
      if (on) { if (dt) { liveCell(dt); if (mode.now === 'predict') foresee(); else if (mode.now === 'observe' && Math.random() < dt * 0.1) signal(...gate()); } if (q < 1) look(mix(0.34, 1, ease(clamp((q - 0.34) / 0.62)))); else { const d = ease(clamp((q - 1.05) / 0.72)); look(9 ** d, cell.nx, cell.ny, ease(clamp((q - 1.05) / 0.45))); } iris(cv, ease(one)); drawCell(); }
      if (under) { if (dt) liveDna(dt); look(mix(0.34, 1, ease(clamp((q - 1.34) / 0.62)))); iris(deep, ease(two)); drawDna(); }
    },
    touch(x, y, q) { mode.set('act'); if (q < 1.5) signal(x, y); else for (const k of molecules) { const dx = k.x - x, dy = k.y - y, d = Math.hypot(dx, dy); if (d < H * 0.35) { k.bound = 0; k.vx += (dx / (d + 4)) * 3; k.vy += (dy / (d + 4)) * 3; } } },
  };
})();
