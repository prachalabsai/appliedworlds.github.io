/* The things that stand in the world, each made the way it forms:
   clouds are volumes of vapor lit by the sun, trees grow from a branching skeleton.
   Every one is made large, then reduced to clean pixels at fixed sizes, so nothing
   is stretched on screen and nothing shimmers. */
(() => {
  'use strict';
  const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const make = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
  let seed = 5;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const span = (a, b) => a + (b - a) * rnd();
  const toHex = (c) => '#' + c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  // More steps between the same end colors.
  const ramp = (list, n) => Array.from({ length: n }, (_, i) => { const t = (i / (n - 1)) * (list.length - 1), k = Math.min(list.length - 2, Math.floor(t)), a = rgb(list[k]), b = rgb(list[k + 1]); return toHex(a.map((v, j) => v + (b[j] - v) * (t - k))); });

  // ─── The pixel grid ───────────────────────────────────────────────
  // About 720 pixels across a desktop screen, each a whole number of screen dots, so every edge is sharp.
  // Positions inside the scenes are kept in units of `unit` CSS pixels, whatever the grid is.
  const grid = (w) => { const d = devicePixelRatio || 1; return Math.max(1, Math.round((w < 620 ? 1.34 : Math.max(1.5, w / 720)) * d)) / d; }, unit = (w) => (w < 620 ? 2 : Math.max(2, Math.round(w / 480)));

  // ─── One drawing surface on the graphics card, shared by every scene ──
  // A scene is computed in full color with real light, then reduced to a palette.
  // Between two shades a fixed 4 by 4 pattern mixes the pixels of both.
  const glass = make(4, 4), gl = glass.getContext('webgl2', { antialias: false, alpha: false, premultipliedAlpha: false });
  // Without this kind of graphics the page keeps its text on a plain sky.
  if (!gl) { document.body.classList.add('plain'); return; }
  glass.addEventListener('webglcontextlost', (e) => e.preventDefault()); glass.addEventListener('webglcontextrestored', () => location.reload());
  const HEAD = `#version 300 es
  precision highp float;
  uniform vec2 size; uniform float time, grain; uniform vec3 shades[110]; uniform int count; out vec4 ink;
  const float WEAVE[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { return 0.5 * noise(p) + 0.27 * noise(p * 2.1 + 3.0) + 0.15 * noise(p * 4.3 + 7.0) + 0.08 * noise(p * 8.7); }
  vec3 hex(int c) { return vec3(float((c >> 16) & 255), float((c >> 8) & 255), float(c & 255)) / 255.0; }
  vec3 grade(float t, vec3 a, vec3 b, vec3 c, vec3 d, vec3 e) { t = clamp(t, 0.0, 1.0) * 4.0; return t < 1.0 ? mix(a, b, t) : t < 2.0 ? mix(b, c, t - 1.0) : t < 3.0 ? mix(c, d, t - 2.0) : mix(d, e, t - 3.0); }
  // 1 where a pattern of this wavelength can be drawn, 0 where it cannot.
  float seen(float wave, float foot) { return clamp(1.7 - 1.5 * foot / wave, 0.0, 1.0); }
  vec3 snap(vec3 c, float amount) {
    ivec2 q = ivec2(gl_FragCoord.xy) & 3; c += (WEAVE[q.y * 4 + q.x] / 16.0 - 0.47) * amount;
    float gap = 9.0; vec3 best = c; for (int i = 0; i < count; i++) { vec3 d = c - shades[i]; float m = dot(d * d, vec3(0.35, 0.5, 0.25)); if (m < gap) { gap = m; best = shades[i]; } } return best;
  }
  `;
  function painter(body, palette) {
    const prog = gl.createProgram(), spots = new Map(), spot = (n) => { if (!spots.has(n)) spots.set(n, gl.getUniformLocation(prog, n)); return spots.get(n); };
    for (const [t, src] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }'], [gl.FRAGMENT_SHADER, HEAD + body]]) { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); gl.attachShader(prog, o); }
    gl.linkProgram(prog); gl.useProgram(prog); if (!painter.vao) gl.bindVertexArray(painter.vao = gl.createVertexArray());
    gl.uniform3fv(spot('shades'), new Float32Array(palette.slice(0, 110).flatMap((h) => rgb(h).map((v) => v / 255)))); gl.uniform1i(spot('count'), Math.min(110, palette.length));
    return (w, h, values) => {
      if (glass.width !== w || glass.height !== h) { glass.width = w; glass.height = h; } gl.viewport(0, 0, w, h); gl.useProgram(prog); gl.uniform2f(spot('size'), w, h); let slot = 0;
      for (const [n, v] of Object.entries(values)) { const at = spot(n); if (typeof v === 'number') gl.uniform1f(at, v); else if (v.list) gl.uniform4fv(at, v.list); else if (v.texture) { gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, v.texture); gl.uniform1i(at, slot++); } else gl[`uniform${v.length}fv`](at, v); }
      gl.drawArrays(gl.TRIANGLES, 0, 3); return glass;
    };
  }
  // A field of numbers that a scene can read between its points, such as the height of the water.
  function field(w, h, parts = 1) {
    const texture = gl.createTexture(), set = () => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texture); }; set();
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return { texture, free: () => gl.deleteTexture(texture), load(data) { set(); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, parts === 2 ? gl.RG16F : gl.R16F, w, h, 0, parts === 2 ? gl.RG : gl.RED, gl.FLOAT, data); return this; } };
  }

  // ─── From a large drawing to clean pixels ─────────────────────────
  const RATIO = 1.13;
  class Figure {
    constructor(master, palette, { cut = 0.5 } = {}) { this.master = master; this.palette = palette.map(rgb); this.cut = cut; this.ratio = master.width / master.height; this.kept = new Map(); }
    // The sizes are fixed steps. The nearest one is drawn pixel for pixel.
    at(height) {
      const n = Math.round(Math.log(clamp(height, 2, this.master.height)) / Math.log(RATIO));
      if (!this.kept.has(n)) this.kept.set(n, this.reduce(Math.max(2, Math.round(RATIO ** n))));
      return this.kept.get(n);
    }
    reduce(h) {
      const w = Math.max(1, Math.round(h * this.ratio)); let from = this.master;
      while (from.height > h * 2.2) { const half = make(from.width / 2, from.height / 2), x = half.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(from, 0, 0, half.width, half.height); from = half; }
      const c = make(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(from, 0, 0, w, h);
      const im = x.getImageData(0, 0, w, h), d = im.data, P = this.palette;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 255 * this.cut) { d[i + 3] = 0; continue; }
        let best = 0, gap = 1e9; for (let k = 0; k < P.length; k++) { const a = d[i] - P[k][0], b = d[i + 1] - P[k][1], e = d[i + 2] - P[k][2], m = 0.35 * a * a + 0.5 * b * b + 0.25 * e * e; if (m < gap) { gap = m; best = k; } }
        [d[i], d[i + 1], d[i + 2]] = P[best]; d[i + 3] = 255;
      }
      if (h > 12) { const on = new Uint8Array(w * h); for (let k = 0; k < w * h; k++) on[k] = d[k * 4 + 3] ? 1 : 0; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i; if (!on[k]) continue; let n = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const q = i + a, r = j + b; if ((a || b) && q >= 0 && r >= 0 && q < w && r < h) n += on[r * w + q]; } if (n < 2) d[k * 4 + 3] = 0; } }
      x.putImageData(im, 0, 0); return c;
    }
  }

  // ─── Trees ────────────────────────────────────────────────────────
  const BARK = ['#2f211c', '#4a3329', '#6b4b39', '#8c6950'];
  const LEAVES = {
    broad: ['#173f2d', '#22593a', '#317a44', '#4b9c4d', '#74be56', '#b3e069'],
    dark: ['#143a2e', '#1d513a', '#296c47', '#3e8a4e', '#5eaa53', '#95cd62'],
    bright: ['#265632', '#37783b', '#4f9a44', '#74bb4c', '#a1d859', '#d6f07c'],
    gold: ['#6b5216', '#94751c', '#bf9822', '#e3bb2e', '#f7d748', '#fff08a'],
  };
  function tree({ leaves = 'broad', spread = 1, reach = 0.2, trunk = 0.26, width = 1.3, limbs = 4, thick = 0.06, dense = 1 } = {}) {
    const H = 300, W = Math.round(H * width), c = make(W, H), x = c.getContext('2d'), wood = [], tips = [], tone = ramp(LEAVES[leaves], 11);
    x.lineCap = 'round';
    const branch = (px, py, a, len, w, depth, z) => {
      const bend = span(-0.22, 0.22), mx = px + Math.cos(a + bend) * len * 0.55, my = py + Math.sin(a + bend) * len * 0.55, qx = px + Math.cos(a) * len, qy = py + Math.sin(a) * len;
      wood.push([px, py, mx, my, qx, qy, w, z]);
      if (depth === 0 || len < H * 0.045) { tips.push([qx, qy, z]); return; }
      if (depth < 3) tips.push([mx + span(-6, 6), my + span(-6, 6), z - 0.1]);
      const n = depth > 2 ? limbs : rnd() < 0.45 ? 3 : 2;
      for (let i = 0; i < n; i++) { const f = n === 1 ? 0 : i / (n - 1) - 0.5, up = -Math.PI / 2, na = a + f * spread * span(1.15, 1.5) + span(-0.14, 0.14); branch(qx, qy, na + (up - na) * 0.08, len * span(0.66, 0.86), w * (n > 2 ? 0.56 : 0.68), depth - 1, clamp(z + span(-0.55, 0.55), -1, 1)); }
    };
    const base = W / 2 + span(-4, 4), top = H * (1 - trunk);
    branch(base, H - 2, -Math.PI / 2 + span(-0.16, 0.16), H * trunk, H * thick, 4, 0);
    // Keep the crown inside the picture.
    const ys = tips.map((t) => t[1]), xs = tips.map((t) => t[0]), lo = Math.min(...ys) - H * reach * 0.55, l = Math.min(...xs) - H * reach * 0.6, r = Math.max(...xs) + H * reach * 0.6;
    const ky = Math.min(1.25, (top - 4) / (top - lo)), kx = Math.min(1.3, (base - 8) / (base - l), (W - 8 - base) / (r - base)), fx = (v) => base + (v - base) * kx, fy = (v) => (v > top ? v : top + (v - top) * ky);
    const pen = (s, col, grow) => { x.strokeStyle = col; x.lineWidth = Math.max(1.2, s[6] * grow); x.beginPath(); x.moveTo(fx(s[0]), fy(s[1])); x.quadraticCurveTo(fx(s[2]), fy(s[3]), fx(s[4]), fy(s[5])); x.stroke(); };
    const bark = (list) => { for (const s of list) pen(s, BARK[0], 1.12); for (const s of list) { x.save(); x.translate(-s[6] * 0.12, 0); pen(s, BARK[1], 0.86); x.translate(-s[6] * 0.14, 0); pen(s, BARK[2], 0.46); x.translate(-s[6] * 0.08, 0); if (s[6] > 5) pen(s, BARK[3], 0.16); x.restore(); } };
    // Roots widen the foot of the trunk.
    x.fillStyle = BARK[0]; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(base, H - H * 0.07); x.quadraticCurveTo(base + s * H * thick * 0.6, H - 6, base + s * H * thick * 1.7, H - 1); x.lineTo(base, H - 1); x.fill(); }
    // Leaves come in clusters around the twigs. Each cluster is lit from the upper left.
    const clump = tips.map(([a, b, z]) => ({ x: fx(a) + span(-5, 5), y: fy(b) + span(-5, 5), r: H * reach * span(0.3, 0.6), z })).sort((a, b) => a.z - b.z);
    const cy0 = Math.min(...clump.map((q) => q.y - q.r)), cy1 = Math.max(...clump.map((q) => q.y + q.r)), cx0 = Math.min(...clump.map((q) => q.x)), cx1 = Math.max(...clump.map((q) => q.x));
    const foliage = (q) => {
      const n = Math.round(q.r * q.r * 0.16 * dense), dabs = [];
      for (let i = 0; i < n; i++) { const a = rnd() * TAU, m = Math.sqrt(rnd()) * 1.04, u = Math.cos(a) * m, v = Math.sin(a) * m * 0.8; dabs.push([q.x + u * q.r, q.y + v * q.r, -0.34 * u - 0.72 * v + 0.2 * (1 - m)]); }
      dabs.sort((a, b) => a[2] - b[2]);
      for (const [dx, dy, lit] of dabs) {
        const sun = 0.42 + 0.42 * lit + 0.13 * q.z + 0.2 * (0.5 - (dy - cy0) / (cy1 - cy0)) + 0.1 * (0.5 - (dx - cx0) / (cx1 - cx0)) + span(-0.07, 0.07);
        x.fillStyle = tone[clamp(Math.floor(sun * 11), 0, 10)]; x.beginPath(); x.ellipse(dx, dy, span(2.6, 4.6), span(1.7, 2.9), rnd() * 3, 0, TAU); x.fill();
      }
    };
    clump.filter((q) => q.z < -0.15).forEach(foliage); bark(wood); clump.filter((q) => q.z >= -0.15).forEach(foliage);
    return new Figure(c, [...BARK, ...tone], { cut: 0.46 });
  }
  function palm() {
    const H = 360, W = 330, c = make(W, H), x = c.getContext('2d'), lean = span(0.5, 1) * (rnd() < 0.5 ? -1 : 1) * 46, foot = W / 2 - lean * 0.75, hx = W / 2 + lean * 0.4, hy = H * 0.31;
    const P = ['#173a2b', '#1f5234', '#2f6f3c', '#4c9145', '#78b64f', '#b0d765'], fronds = [];
    for (let i = 0; i < 19; i++) { const age = i / 18, near = i % 5 === 4 ? span(0.75, 0.95) * (i % 2 ? 1 : -1) : span(-0.62, 0.62), az = i % 2 ? Math.asin(near) : Math.PI - Math.asin(near); fronds.push({ az, up: 1.36 - 1.62 * age + span(-0.1, 0.1), len: (0.86 + 0.2 * Math.sin(age * Math.PI)) * 138 * span(0.93, 1.07), age }); }
    fronds.sort((a, b) => Math.sin(a.az) - Math.sin(b.az));
    const frond = (f) => {
      const near = Math.sin(f.az), side = Math.cos(f.az), N = 34, line = []; let r = 0, z = 0, a = f.up;
      for (let i = 0; i <= N; i++) { line.push([hx + side * r + near * 4, hy - z + near * r * 0.2]); r += Math.cos(a) * (f.len / N); z += Math.sin(a) * (f.len / N); a -= (0.022 + 0.06 * (i / N)) * (1.05 - 0.2 * f.age); }
      const lit = 2.5 + 1.15 * Math.sin(f.up) - 0.55 * side + 0.75 * near;
      for (let i = 3; i < N; i++) {
        const [px, py] = line[i], [qx, qy] = line[i + 1], d = Math.atan2(qy - py, qx - px), t = i / N, l = (19 * Math.sin(Math.PI * (0.14 + 0.78 * t)) + 3) * (0.6 + 0.4 * Math.abs(side)), s = side >= 0 ? 1 : -1;
        for (const [k, size, shade] of [[s, 1, -0.75], [-s, 0.42, 0.8]]) { const b = d + k * (k === s ? 0.98 : 0.8), ex = px + Math.cos(b) * l * size, ey = py + Math.sin(b) * l * size + l * size * (k === s ? 0.42 : 0.1); x.strokeStyle = P[clamp(Math.round(lit + shade + (i % 2 ? 0.35 : -0.25)), 0, 5)]; x.lineWidth = 2.5; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo((px + ex) / 2 + s * 2, (py + ey) / 2 - 2, ex, ey); x.stroke(); }
      }
      x.strokeStyle = P[clamp(Math.round(lit + 1.5), 2, 5)]; x.lineWidth = 2; x.beginPath(); line.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.stroke();
    };
    x.lineCap = 'round'; fronds.filter((f) => Math.sin(f.az) < 0.1).forEach(frond);
    // A slender trunk, swollen at the foot, with rings where old leaves fell.
    for (let i = 0; i <= 260; i++) { const t = i / 260, bow = t * t * (3 - 2 * t), px = foot + (hx - foot) * (0.35 * t + 0.65 * bow), py = H - 1 - (H - 1 - hy) * t, w = 12.5 - 5 * t + 9 * Math.exp(-t * 16), ring = i % 11 < 2; x.fillStyle = ring ? '#5a4738' : '#7d6652'; x.fillRect(px - w / 2, py - 1.5, w, 3); x.fillStyle = ring ? '#7d6652' : '#a68e73'; x.fillRect(px - w / 2, py - 1.5, w * 0.5, 3); x.fillStyle = ring ? '#8f785f' : '#c4ad8d'; x.fillRect(px - w / 2 + 1, py - 1.5, w * 0.2, 3); }
    for (const [i, j, col] of [[-9, 9, '#6f8f3a'], [8, 10, '#86a544'], [-2, 15, '#9c7a3c'], [4, 4, '#6f8f3a'], [-6, 2, '#86a544']]) { x.fillStyle = '#3f4f22'; x.beginPath(); x.arc(hx + i, hy + j, 7.4, 0, TAU); x.fill(); x.fillStyle = col; x.beginPath(); x.arc(hx + i - 1.2, hy + j - 1.2, 5.8, 0, TAU); x.fill(); }
    fronds.filter((f) => Math.sin(f.az) >= 0.1).forEach(frond);
    return new Figure(c, [...P, '#5a4738', '#7d6652', '#a68e73', '#c4ad8d', '#6f8f3a', '#9c7a3c'], { cut: 0.36 });
  }
  function bush(leaves = 'broad') {
    const H = 120, W = 200, c = make(W, H), x = c.getContext('2d'), tone = ramp(LEAVES[leaves], 11), q = [];
    for (let i = 0; i < 15; i++) { const u = span(-1, 1), r = span(20, 34); q.push([W / 2 + u * 68, H - 24 - (1 - u * u) * span(8, 46), r]); }
    q.sort((a, b) => a[1] - b[1]);
    for (const [px, py, r] of q) { const dabs = []; for (let i = 0; i < r * r * 0.18; i++) { const a = rnd() * TAU, m = Math.sqrt(rnd()), u = Math.cos(a) * m, v = Math.sin(a) * m * 0.85; dabs.push([px + u * r, Math.min(H - 2, py + v * r), -0.3 * u - 0.75 * v]); } dabs.sort((a, b) => a[2] - b[2]); for (const [dx, dy, l] of dabs) { x.fillStyle = tone[clamp(Math.floor((0.44 + 0.4 * l + 0.18 * (0.5 - dy / H) + span(-0.07, 0.07)) * 11), 0, 10)]; x.beginPath(); x.ellipse(dx, dy, span(2.4, 4.2), span(1.6, 2.6), rnd() * 3, 0, TAU); x.fill(); } }
    return new Figure(c, tone, { cut: 0.46 });
  }

  // ─── Clouds: a volume of vapor, marched once on the graphics card ──
  const SKY = ramp(['#ffffff', '#f6fbff', '#e6f3fc', '#cde6f6', '#aed2ec', '#8dbce0', '#739fcc'], 14);
  const VAPOR = `#version 300 es
  precision highp float;
  uniform vec2 size; uniform float wide, seed; uniform vec4 lobe[24]; out vec4 ink;
  float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  // Distance to the nearest of many scattered points: 1 at a point, falling to 0 between them.
  // Added at three sizes it gives knobs on knobs, the cauliflower surface of a growing cloud.
  float knob(vec3 p) { vec3 c = floor(p), f = fract(p); float m = 1.0; for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec3 o = vec3(i, j, k), q = c + o; vec3 d = o + 0.15 + 0.7 * vec3(hash(q), hash(q + 19.1), hash(q + 47.7)) - f; m = min(m, dot(d, d)); } return 1.0 - sqrt(m); }
  float vapor(vec3 p) {
    float m = -1.0; for (int i = 0; i < 24; i++) { if (lobe[i].w <= 0.0) break; vec3 q = p - lobe[i].xyz; m = max(m, 1.0 - length(q * vec3(0.74, 1.12, 0.8)) / lobe[i].w); }
    if (m < -0.5) return 0.0;
    float level = 0.05 + 0.1 * noise(vec3(p.xz * 2.2, seed)) + 0.05 * noise(vec3(p.xz * 7.0, seed + 3.0)), base = smoothstep(level - 0.05, level + 0.1, p.y);              // below this height the air is too warm for cloud
    if (m > 0.62) return base;
    vec3 w = p + 0.06 * (vec3(noise(p * 3.1 + seed), noise(p * 3.1 + 9.0), noise(p * 3.1 + 17.0)) - 0.5);
    float s = 0.56 * knob(w * 3.3 + seed); if (m + s + 0.44 < 0.3) return 0.0;
    s += 0.28 * knob(w * 7.4 + seed) + 0.16 * knob(w * 16.0 + seed);
    return smoothstep(0.0, 0.1, m + 1.02 * s - 0.52) * base;
  }
  void main() {
    vec2 uv = gl_FragCoord.xy / size; vec3 p = vec3((uv.x - 0.5) * wide, uv.y * 1.12 - 0.02, 0.9), sun = normalize(vec3(-0.62, 0.66, 0.42));
    float clear = 1.0, sum = 0.0, dz = 1.8 / 64.0;
    for (int i = 0; i < 64; i++) {
      float d = vapor(p);
      if (d > 0.01) { float path = 0.0; for (int k = 1; k < 8; k++) path += vapor(p + sun * 0.03 * float(k) * (0.55 + 0.22 * float(k))) * (0.4 + 0.16 * float(k)); float light = 0.74 * exp(-path * 0.85) + 0.26 * exp(-path * 0.22), sky = 0.31 + 0.2 * smoothstep(0.0, 0.8, p.y), take = 1.0 - exp(-d * dz * 46.0); sum += clear * take * (sky + 0.64 * light); clear *= 1.0 - take; if (clear < 0.02) break; }
      p.z -= dz;
    }
    float a = 1.0 - clear; ink = vec4(vec3(a > 0.01 ? sum / a : 0.0), a);
  }`;
  let lab = null;
  function cloud(wide, shape) {
    const H = 300, W = Math.round(H * wide);
    if (!lab) { const c = make(4, 4), gl = c.getContext('webgl2', { premultipliedAlpha: false, preserveDrawingBuffer: true }), p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }'], [gl.FRAGMENT_SHADER, VAPOR]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.linkProgram(p); gl.useProgram(p); gl.bindVertexArray(gl.createVertexArray()); lab = { c, gl, u: (n) => gl.getUniformLocation(p, n) }; }
    const { c, gl, u } = lab, lobes = new Float32Array(96);
    shape.forEach(([x, y, z, r], i) => lobes.set([x, y, z, r], i * 4));
    c.width = W; c.height = H; gl.viewport(0, 0, W, H); gl.uniform2f(u('size'), W, H); gl.uniform1f(u('wide'), wide); gl.uniform1f(u('seed'), span(2, 40)); gl.uniform4fv(u('lobe'), lobes); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const out = make(W, H), x = out.getContext('2d'); x.drawImage(c, 0, 0);
    const im = x.getImageData(0, 0, W, H), d = im.data, P = SKY.map(rgb);
    for (let i = 0; i < d.length; i += 4) { const v = clamp((1.03 - d[i] / 255) * 1.3, 0, 0.999), k = clamp(Math.floor(v * 14), 0, 13); [d[i], d[i + 1], d[i + 2]] = P[k]; d[i + 3] = d[i + 3] > 92 ? 255 : 0; }
    x.putImageData(im, 0, 0);
    return new Figure(out, SKY, { cut: 0.5 });
  }
  // The outline of a cumulus: many overlapping swells along the base, lowest at the
  // ends, and a few places where rising air has pushed the top higher.
  const heap = (n, wide, tall) => {
    const l = [], half = wide / 2 - 0.62;
    for (let i = 0; i < n; i++) { const f = (i / (n - 1)) * 2 - 1, r = span(0.25, 0.31) * (1 - 0.3 * f * f); l.push([f * half, r * 0.34, span(-0.14, 0.14), r]); }
    for (const [x, h] of tall) { const k = Math.max(2, Math.round(h / 0.17)); for (let i = 1; i <= k && l.length < 24; i++) { const t = i / k; l.push([x * (0.75 + 0.25 * t) + span(-0.1, 0.1) * t, 0.14 + (h - 0.3) * t, span(-0.1, 0.12), 0.35 - 0.13 * t]); } }
    return l;
  };

  // A person sitting on the bank with a book.
  function reader() {
    const c = make(330, 360), x = c.getContext('2d'), fill = (col, path) => { x.fillStyle = col; x.fill(new Path2D(path)); }, rod = (col, w, path) => { x.strokeStyle = col; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.stroke(new Path2D(path)); };
    const SKIN = '#b9774d', SHADE = '#95592f', HAIR = '#221d22', SHIRT = '#ffffff', FOLD = '#bcd6ea', BLUE = '#2a6cb0', NAVY = '#1c4f8a';
    fill(NAVY, 'M236 356Q296 354 300 326Q294 292 240 282L182 282Q112 288 52 316Q28 336 52 356Z'); fill(BLUE, 'M236 340Q284 338 286 318Q278 294 236 286L184 285Q116 292 62 316Q50 326 70 334Q150 322 236 340Z');
    fill(SKIN, 'M96 340Q120 328 150 338Q156 352 140 356L94 356Z');
    fill(FOLD, 'M166 300Q156 222 164 168Q172 138 206 136Q246 138 254 178Q264 244 252 302Z'); fill(SHIRT, 'M166 300Q156 222 164 168Q172 138 204 137Q226 140 228 178Q232 244 218 301Z');
    fill(SHADE, 'M184 146L188 112L214 112L218 146Q200 156 184 146Z');
    x.save(); x.translate(186, 84); x.rotate(-0.16); x.fillStyle = SKIN; x.beginPath(); x.ellipse(0, 4, 33, 42, 0, 0, TAU); x.fill(); x.restore();
    fill(SKIN, 'M156 82L142 100L158 106Z'); fill(SHADE, 'M164 118Q184 136 206 118Q196 128 182 128Z'); fill(HAIR, 'M152 76Q148 34 190 30Q236 32 234 82Q232 112 214 118Q206 96 206 80Q184 78 172 60Q162 62 152 76Z'); fill(SHADE, 'M200 88Q212 84 211 98Q206 106 200 100Z'); fill(HAIR, 'M160 84h9v8h-9z');
    rod(FOLD, 38, 'M212 176Q204 222 190 248'); rod(SHIRT, 30, 'M207 174Q198 220 184 246'); rod(SHIRT, 26, 'M184 246L150 254'); rod(SKIN, 18, 'M150 255L112 258');
    fill('#a3141c', 'M46 236L100 258L158 234L158 250L100 278L46 254Z'); fill('#f4efe0', 'M50 226Q78 226 100 248Q124 224 154 226L154 242Q126 244 100 266Q78 246 50 244Z'); rod('#c9bf9f', 4, 'M100 248L100 266'); fill(SKIN, 'M100 262Q112 252 126 260Q124 276 108 276Z');
    return new Figure(c, [SKIN, SHADE, HAIR, SHIRT, FOLD, BLUE, NAVY, '#a3141c', '#f4efe0'], { cut: 0.5 });
  }
  // Small plants are drawn by hand, then enlarged without blur so they share the same size steps.
  function small(img, times = 6, cut = 0.5) {
    const c = make(img.width * times, img.height * times), x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0, c.width, c.height);
    const d = img.getContext('2d').getImageData(0, 0, img.width, img.height).data, seen = new Set(); for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) seen.add('#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join(''));
    return new Figure(c, [...seen], { cut });
  }

  // ─── Small plants, drawn large so that they stay detailed up close ─
  const GRASS = ['#2c6b34', '#3f8a38', '#58a63f', '#79c04a', '#a3d95a', '#cdee84'];
  const blade = (x, x0, y0, len, lean, w, col, light) => {
    const tx = x0 + lean, ty = y0 - len, mx = x0 + lean * 0.25, my = y0 - len * 0.62;
    x.fillStyle = col; x.beginPath(); x.moveTo(x0 - w / 2, y0); x.quadraticCurveTo(mx - w / 2, my, tx, ty); x.quadraticCurveTo(mx + w / 2, my, x0 + w / 2, y0); x.fill();
    if (light) { x.fillStyle = light; x.beginPath(); x.moveTo(x0 - w / 2, y0); x.quadraticCurveTo(mx - w / 2, my, tx, ty); x.quadraticCurveTo(mx - w / 8, my, x0 - w / 8, y0); x.fill(); }
  };
  function tuft() { const c = make(170, 110), x = c.getContext('2d'); for (let i = 0; i < 26; i++) { const t = i / 25, k = clamp(Math.floor(1 + t * 3.6 + span(-0.8, 0.8)), 0, 4), u = span(-1, 1); blade(x, 85 + u * 30, 110, span(48, 106) * (1 - 0.35 * Math.abs(u)), u * 34 + span(-20, 20), span(6, 10), GRASS[k], GRASS[k + 1]); } return new Figure(c, GRASS, { cut: 0.4 }); }
  function daisy(petal = '#ffffff', shade = '#cfe0ea') {
    const c = make(150, 140), x = c.getContext('2d'); for (let i = 0; i < 9; i++) blade(x, 75 + span(-34, 34), 140, span(24, 52), span(-16, 16), 7, GRASS[1 + (i % 3)], GRASS[3]);
    for (const [px, py, r] of [[42, 62, 21], [104, 74, 18], [76, 30, 24]]) {
      blade(x, 75 + (px - 75) * 0.5, 140, 140 - py, (px - 75) * 0.5, 6, GRASS[1], GRASS[3]);
      for (let k = 0; k < 11; k++) { const a = (k / 11) * TAU + px; x.save(); x.translate(px, py); x.scale(1, 0.72); x.rotate(a); x.fillStyle = Math.sin(a) > 0.2 ? shade : petal; x.beginPath(); x.ellipse(r * 0.62, 0, r * 0.46, r * 0.2, 0, 0, TAU); x.fill(); x.restore(); }
      x.fillStyle = '#c98a10'; x.beginPath(); x.ellipse(px, py + 1, r * 0.33, r * 0.27, 0, 0, TAU); x.fill(); x.fillStyle = '#ffcb2e'; x.beginPath(); x.ellipse(px - 1, py - 1, r * 0.26, r * 0.2, 0, 0, TAU); x.fill();
    }
    return new Figure(c, [...GRASS, petal, shade, '#c98a10', '#ffcb2e'], { cut: 0.4 });
  }
  const REED = ['#1f5a3c', '#2c7546', '#3f9149', '#62af4f', '#92cf5c', '#c2e880'];
  function sedge() {
    const c = make(260, 360), x = c.getContext('2d'); for (let i = 0; i < 34; i++) { const t = i / 33, u = span(-1, 1), k = clamp(Math.floor(t * 4 + span(-0.7, 0.9)), 0, 4); blade(x, 130 + u * 52, 360, span(150, 350) * (1 - 0.25 * Math.abs(u)), u * 60 + span(-34, 34), span(8, 13), REED[k], REED[k + 1]); }
    for (const [px, py] of [[86, 58], [132, 22], [176, 74]]) { blade(x, 130 + (px - 130) * 0.6, 360, 360 - py, (px - 130) * 0.4, 6, REED[1], REED[3]); x.lineCap = 'round'; for (const [w, o, col] of [[17, 0, '#4c2c1e'], [12, -2, '#754630'], [5, -4, '#a4694a']]) { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(px + o, py); x.lineTo(px + o + (130 - px) * 0.02, py + 56); x.stroke(); } }
    return new Figure(c, [...REED, '#4c2c1e', '#754630', '#a4694a'], { cut: 0.4 });
  }
  // The flame lily: six petals swept back, scarlet with a golden foot and a waved edge.
  const FLAME = ['#7c0f17', '#b3161f', '#dc2a2c', '#f35a3c', '#f9a02c', '#ffd24a'];
  function bloom(x, cx, cy, r) {
    for (const [a, l, back] of [[-2.5, 0.86, 1], [-0.64, 0.86, 1], [-1.57, 1.06, 1], [-2.02, 1.02, 0], [-1.12, 1.02, 0], [-2.95, 0.78, 0], [-0.19, 0.78, 0]]) {
      const n = 22, left = [], right = []; for (let i = 0; i <= n; i++) { const t = i / n, b = a + 0.5 * Math.sin(a + 1.57) * t * t, w = r * 0.2 * Math.sin(Math.PI * Math.min(1, 0.12 + 0.9 * t)) * (1 + 0.28 * Math.sin(t * 17 + a * 5)), px = cx + Math.cos(b) * l * r * t, py = cy + Math.sin(b) * l * r * t; left.push([px - Math.sin(b) * w, py + Math.cos(b) * w]); right.unshift([px + Math.sin(b) * w, py - Math.cos(b) * w]); }
      x.fillStyle = back ? FLAME[1] : FLAME[2]; x.beginPath(); [...left, ...right].forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q))); x.fill();
      const tip = [cx + Math.cos(a + 0.2 * Math.sin(a + 1.57)) * l * r * 0.62, cy + Math.sin(a) * l * r * 0.62]; x.lineCap = 'round'; for (const [w, col, m] of [[r * 0.15, FLAME[3], 1], [r * 0.14, FLAME[4], 0.62], [r * 0.09, FLAME[5], 0.45]]) { x.strokeStyle = col; x.lineWidth = w * (back ? 0.7 : 1); x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + (tip[0] - cx) * m, cy + (tip[1] - cy) * m); x.stroke(); }
    }
    for (let i = 0; i < 6; i++) { const a = 0.25 + (i / 5) * 2.64; x.strokeStyle = '#a9c95a'; x.lineWidth = r * 0.035; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.34); x.stroke(); x.fillStyle = FLAME[4]; x.beginPath(); x.ellipse(cx + Math.cos(a) * r * 0.64, cy + Math.sin(a) * r * 0.36, r * 0.07, r * 0.04, a, 0, TAU); x.fill(); }
  }
  function lily(whole = true) {
    const c = whole ? make(190, 300) : make(190, 160), x = c.getContext('2d'), H = c.height;
    if (whole) { x.strokeStyle = GRASS[1]; x.lineWidth = 7; x.beginPath(); x.moveTo(92, H); x.quadraticCurveTo(104, 200, 95, 104); x.stroke(); x.strokeStyle = GRASS[3]; x.lineWidth = 2.5; x.stroke(); for (const [y, s, l] of [[270, 1, 70], [246, -1, 74], [214, 1, 62], [190, -1, 56], [164, 1, 44]]) { x.fillStyle = GRASS[s > 0 ? 2 : 1]; x.beginPath(); x.moveTo(97, y); x.quadraticCurveTo(97 + s * l * 0.5, y - 34, 97 + s * l, y - 24); x.quadraticCurveTo(97 + s * l * 0.5, y - 6, 97, y + 7); x.fill(); x.strokeStyle = GRASS[4]; x.lineWidth = 2; x.beginPath(); x.moveTo(98, y); x.quadraticCurveTo(97 + s * l * 0.5, y - 22, 97 + s * l * 0.9, y - 23); x.stroke(); } }
    bloom(x, 95, 104, 94); return new Figure(c, [...FLAME, ...GRASS, '#a9c95a'], { cut: 0.42 });
  }
  const PETAL = ['#d58fae', '#ecbccf', '#f8dde7', '#ffffff'];
  function petals(x, cx, cy, list) { for (const [a, l, w, k] of list) { x.save(); x.translate(cx, cy); x.rotate(a); for (const [col, m] of [[PETAL[Math.max(0, k - 1)], 1], [PETAL[k], 0.86]]) { x.fillStyle = col; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(l * 0.28, -w * m, l * 0.78, -w * m, l * (0.9 + 0.1 * m), 0); x.bezierCurveTo(l * 0.78, w * m, l * 0.28, w * m, 0, 0); x.fill(); } x.strokeStyle = PETAL[Math.max(1, k - 1)]; x.lineWidth = 1.6; x.beginPath(); x.moveTo(l * 0.3, 0); x.lineTo(l * 0.86, 0); x.stroke(); x.restore(); } }
  // A water lily seen from the bank, and the same flower seen from above.
  function lotus(above = false) {
    const c = above ? make(200, 160) : make(220, 130), x = c.getContext('2d');
    if (above) { x.save(); x.translate(0, 80); x.scale(1, 0.78); for (const [n, l, w, k, o] of [[9, 96, 25, 2, 0], [8, 78, 23, 3, 0.35], [7, 56, 19, 3, 0.1], [6, 36, 14, 3, 0.5]]) petals(x, 100, 0, Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + o; return [a, l, w, Math.sin(a) > 0.45 ? k - 1 : k]; })); x.restore(); }
    else { petals(x, 110, 112, [[-2.95, 104, 22, 1], [-0.19, 104, 22, 1], [-2.6, 100, 24, 2], [-0.54, 100, 24, 2], [-2.2, 98, 24, 2], [-0.94, 98, 24, 2], [-1.57, 100, 24, 2], [-1.9, 92, 23, 3], [-1.24, 92, 23, 3]]); }
    for (let i = 0; i < 30; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * (above ? 17 : 15); x.fillStyle = i % 3 ? '#ffc52a' : '#d98f0f'; x.beginPath(); x.arc((above ? 100 : 110) + Math.cos(a) * r, (above ? 78 : 76) + Math.sin(a) * r * 0.7, 3.6, 0, TAU); x.fill(); }
    if (!above) petals(x, 110, 114, [[-2.75, 92, 20, 2], [-0.39, 92, 20, 2], [-2.35, 76, 21, 3], [-0.79, 76, 21, 3], [-1.95, 58, 18, 3], [-1.19, 58, 18, 3]]);
    return new Figure(c, [...ramp(PETAL, 7), '#ffc52a', '#d98f0f'], { cut: 0.42 });
  }

  // A village dog, seen from the side. Its legs move in diagonal pairs.
  const FUR = ['#5e3717', '#8f5a28', '#c08040', '#dfa765', '#f3d3a0', '#fffaf0'];
  function dog(step = 0, sit = false) {
    const c = make(250, 180), x = c.getContext('2d'), rod = (col, w, pts) => { x.strokeStyle = col; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); pts.forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q))); x.stroke(); }, blob = (col, a, b, ra, rb, t = 0) => { x.fillStyle = col; x.beginPath(); x.ellipse(a, b, ra, rb, t, 0, TAU); x.fill(); };
    const swing = (f) => Math.sin(step * TAU + f) * 24, lift = (f) => Math.max(0, Math.cos(step * TAU + f)) * 12;
    if (sit) { rod(FUR[1], 13, [[62, 158], [34, 164], [18, 150]]); blob(FUR[2], 84, 130, 38, 42, 0.3); blob(FUR[1], 92, 150, 34, 24); rod(FUR[2], 46, [[96, 118], [140, 78]]); rod(FUR[2], 17, [[140, 108], [146, 172]]); rod(FUR[3], 15, [[126, 112], [130, 173]]); rod(FUR[5], 15, [[146, 160], [152, 173]]); rod(FUR[5], 13, [[130, 164], [136, 174]]); rod(FUR[3], 20, [[104, 100], [138, 72]]); blob(FUR[5], 146, 104, 13, 22, 0.2); }
    else {
      rod(FUR[1], 12, [[54, 84], [30, 66], [26, 40], [42, 30]]);
      for (const [a, f] of [[72, Math.PI], [164, 0]]) rod(FUR[0], 14, [[a, 108], [a + swing(f) * 0.5 - 4, 138], [a + swing(f), 172 - lift(f)]]);
      blob(FUR[2], 116, 92, 68, 30); blob(FUR[3], 112, 80, 56, 15); blob(FUR[4], 120, 112, 46, 10);
      for (const [a, f] of [[66, 0], [172, Math.PI]]) { rod(FUR[2], 17, [[a, 104], [a + swing(f) * 0.5 - 4, 138], [a + swing(f), 168 - lift(f)]]); rod(FUR[5], 14, [[a + swing(f) * 0.9, 160 - lift(f)], [a + swing(f) + 4, 172 - lift(f)]]); }
      rod(FUR[2], 34, [[164, 86], [190, 58]]); blob(FUR[5], 180, 92, 12, 18, 0.5);
    }
    const hx = sit ? 152 : 200, hy = sit ? 54 : 44; blob(FUR[2], hx, hy, 24, 20); blob(FUR[3], hx - 2, hy - 8, 18, 9); rod(FUR[4], 15, [[hx + 12, hy + 6], [hx + 34, hy + 9]]); blob('#231a18', hx + 41, hy + 5, 6, 5); blob('#231a18', hx + 10, hy - 3, 3.6, 4.2); x.fillStyle = FUR[1]; x.beginPath(); x.moveTo(hx - 18, hy - 8); x.lineTo(hx - 14, hy - 38); x.lineTo(hx + 4, hy - 15); x.fill(); x.fillStyle = FUR[0]; x.beginPath(); x.moveTo(hx - 13, hy - 12); x.lineTo(hx - 12, hy - 30); x.lineTo(hx - 2, hy - 15); x.fill(); rod('#c8252c', 7, [[hx - 24, hy + 12], [hx - 6, hy + 26]]);
    return new Figure(c, [...FUR, '#231a18', '#c8252c'], { cut: 0.45 });
  }

  // ─── One question, asked at every scale ───────────────────────────
  // Observe, predict or intervene: the choice is shared by all scenes.
  const buttons = [...document.querySelectorAll('[data-mode]')], mode = { now: 'observe', set(k) { mode.now = k; document.body.dataset.view = k; buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === k))); dispatchEvent(new Event('view')); } };
  buttons.forEach((b) => b.addEventListener('click', () => mode.set(b.dataset.mode)));
  // The color of one pixel of the last picture from the graphics card.
  const probe = (x, y) => { const d = new Uint8Array(4); gl.readPixels(x, glass.height - 1 - y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; };

  // A soft oval window around the middle: closed at 0, past the corners at 1. Cut, it opens a hole instead.
  function iris(cv, open, cut = false) {
    const r = open * 2.5, m = open >= 1 || (open <= 0 && cut) ? 'none' : `radial-gradient(ellipse 50% 50% at 50% 50%, ${cut ? 'transparent' : '#000'} ${Math.max(0, r - 0.95) * 100}%, ${cut ? '#000' : 'transparent'} ${r * 100}%)`; cv.style.webkitMaskImage = cv.style.maskImage = m;
  }
  window.Art = { reader, small, Figure, tree, palm, bush, cloud, heap, make, rgb, clamp, seed: (s) => { seed = s; }, LEAVES, iris, ramp, grid, unit, painter, field, tuft, daisy, sedge, lily, lotus, dog, mode, probe }; mode.set('observe');
})();
