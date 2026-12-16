/* Applied Worlds: one object that runs through the home page.
   A line (1D) -> a surface (2D) -> a volume (3D), made of the same lines all the way.
   The waves on it are simulated, not drawn: an excitable medium for the living
   world, the wave equation for the physical one. WebGL2, no libraries. */
(() => {
  'use strict';

  const TAU = Math.PI * 2;
  const NU = 144, NV = 72, LINES = 61;

  // ─── Two rules on the same grid (it wraps around in u) ───────────

  // Living: Barkley's model of an excitable medium. A cell that fired must rest.
  function livingField(w = NU, h = NV) {
    const n = w * h, a = 0.75, b = 0.03, dt = 0.034, spread = 0.1;
    let u = new Float32Array(n), next = new Float32Array(n);
    const v = new Float32Array(n);
    return {
      at: (k) => u[k] - 0.55 * v[k] * (1 - u[k]),
      pulse(x, y, r = 3.6) {
        each(w, h, x, y, (k, d) => { if (d < r && v[k] < 0.12) u[k] = 1; });
      },
      step() {
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
          const k = j * w + i, c = u[k];
          const lap = u[i ? k - 1 : k + w - 1] + u[i < w - 1 ? k + 1 : k - w + 1] + u[j ? k - w : k] + u[j < h - 1 ? k + w : k] - 4 * c;
          const gate = (v[k] + b) / a, q = c * (c - gate);
          next[k] = (c < gate ? c / (1 - (1 - c) * (c - gate)) : (q + c) / (q + 1)) + spread * lap;
          v[k] += dt * (c - v[k]);
        }
        [u, next] = [next, u];
      },
    };
  }

  // Physical: the linear wave equation with light damping.
  function physicalField(w = NU, h = NV) {
    const n = w * h, pace = 0.2, keep = 0.992;
    let now = new Float32Array(n), old = new Float32Array(n), next = new Float32Array(n);
    return {
      at: (k) => now[k] * 2.2,
      pulse(x, y) {
        each(w, h, x, y, (k, d) => { const q = (d * d) / 12, lift = 2.4 * (1 - q) * Math.exp(-q); now[k] += lift; old[k] += lift; });
      },
      step() {
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
          const k = j * w + i, c = now[k];
          const lap = now[i ? k - 1 : k + w - 1] + now[i < w - 1 ? k + 1 : k - w + 1] + now[j ? k - w : k] + now[j < h - 1 ? k + w : k] - 4 * c;
          next[k] = c + (c - old[k]) * keep + pace * lap;
        }
        [old, now, next] = [now, next, old];
      },
    };
  }

  function each(w, h, x, y, fn) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const dx = Math.abs(i - x);
      fn(j * w + i, Math.hypot(Math.min(dx, w - dx), j - y));
    }
  }

  if (typeof document === 'undefined') {
    module.exports = { livingField, physicalField, NU, NV };
    return;
  }

  // ─── The object at each chapter ───────────────────────────────────
  // reveal: how many lines are shown. curl: flat to closed. inplane/lift:
  // how far the waves move each line. width is in pixels, size in pixels per unit,
  // x/y the center.

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SHAPES = {
    open:   { reveal: 1.2,  curl: 0.3,  sway: 0.34, fine: 0,    inplane: 0.25, normal: 1,   lift: 0.16, yaw: -0.55, pitch: -0.5,  roll: 0.08, size: 1.42, x: 0.88, y: 0.58, mx: 0.7,  my: 0.86, msize: 1.1,  width: 1.25 },
    line:    { reveal: 0,    curl: 0,    sway: 0.3,  fine: 0.2,  inplane: 1,    normal: 0,   lift: 0.3,  yaw: 0,     pitch: 0,     roll: 0,    size: 1.45, x: 0.5,  y: 0.3, mx: 0.5, my: 0.3,  msize: 1.6,  width: 2.75 },
    surface: { reveal: 1.2,  curl: 0.14, sway: 0.2,  fine: 0,    inplane: 0.4,  normal: 1,   lift: 0.16, yaw: -0.38, pitch: 0.3,   roll: -0.1, size: 0.58, x: 0.68, y: 0.5, mx: 0.5, my: 0.25, msize: 0.5, width: 1.1 },
    volume:  { reveal: 1.2,  curl: 1,    sway: 0.06, fine: 0,    inplane: 0,    normal: 1,   lift: 0.09, yaw: 0.2,   pitch: 0.42,  roll: 0.42, size: 1.5,  x: 0.69, y: 0.5, mx: 0.5, my: 0.245, msize: 1.02,  width: 1.15 },
    rules:  { reveal: 1.2,  curl: 1,    sway: 0.03, fine: 0,    inplane: 0,    normal: 1,   lift: 0.1,  yaw: 0,     pitch: 0.2,   roll: 0.3,  size: 1.5,  x: 0.69, y: 0.52, mx: 0.5, my: 0.245, msize: 1.02, width: 1.15 },
    one:     { reveal: 0,    curl: 0,    sway: 0.25,  fine: 0.2,  inplane: 1,    normal: 0,   lift: 0.3,  yaw: 0,     pitch: 0,     roll: 0,    size: 1.45, x: 0.5,  y: 0.25, mx: 0.5, my: 0.2,  msize: 1.6,  width: 2.75 },
    act:    { reveal: 1.2,  curl: 1,    sway: 0.06, fine: 0,    inplane: 0,    normal: 1,   lift: 0.14, yaw: 0,     pitch: 0.3,   roll: 0.36, size: 1.56, x: 0.69, y: 0.52, mx: 0.5, my: 0.245, msize: 1.02, width: 1.15 },
  };

  const story = document.querySelector('.story'), cv = document.getElementById('world');
  if (!story || !cv) return;
  const gl = cv.getContext('webgl2', { antialias: true, alpha: false });
  if (!gl) { cv.remove(); return; }

  const token = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const color = (n) => { const h = token(n); return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); };
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = (t) => t * t * (3 - 2 * t);

  // ─── Shaders ──────────────────────────────────────────────────────

  const VERT = `#version 300 es
  in vec3 pos; in vec2 uv; in float field;
  uniform vec4 view;   // scale x, scale y, offset x, offset y (clip units)
  uniform vec3 turn;   // yaw, pitch, roll
  uniform float hull;  // outline pass: how far to grow the shape
  out vec2 vUv; out float vF;
  vec3 spin(vec3 p) {
    float c = cos(turn.x), s = sin(turn.x), d = cos(turn.y), e = sin(turn.y);
    p = vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s);
    p = vec3(p.x, p.y * d - p.z * e, p.z * d + p.y * e);
    float f = cos(turn.z), g = sin(turn.z);
    return vec3(p.x * f - p.y * g, p.x * g + p.y * f, p.z);
  }
  void main() {
    vec3 p = spin(pos * (1.0 + hull));
    float w = (7.0 - p.z) / 7.0;
    vUv = uv; vF = field;
    gl_Position = vec4(p.x * view.x + view.z * w, p.y * view.y + view.w * w, -p.z / 9.0 * w, w);
  }`;

  // Flat line drawing: every line has a fixed width in pixels, and the surface
  // between lines hides whatever is behind it. No light, no gradient.
  const FRAG = `#version 300 es
  precision highp float;
  in vec2 vUv; in float vF;
  uniform vec3 ground, stroke, wave, rest;
  uniform float reveal, width, count, hull;
  out vec4 ink;
  void main() {
    if (hull > 0.0) { ink = vec4(stroke, 1.0); return; }
    float q = vUv.y * count, id = min(floor(q), count - 1.0), mid = (count - 1.0) / 2.0, d = abs(id - mid) / mid;
    float on = smoothstep(0.0, 0.16, reveal - d);
    float gap = max(length(vec2(dFdx(q), dFdy(q))), 1e-5);
    float g = max(fwidth(vF), 0.01);
    float fired = smoothstep(0.34 - g, 0.34 + g, vF), tired = smoothstep(0.2 - g, 0.2 + g, -vF);
    float w = min(width * on * (1.0 + 1.2 * fired) * 0.5, 0.36 / gap);
    float cover = (1.0 - smoothstep(w - 0.5, w + 0.5, abs(q - id - 0.5) / gap)) * min(1.0, w * 2.0);
    vec3 c = mix(mix(stroke, rest, tired), wave, fired);
    if (!gl_FrontFacing) c = mix(c, ground, 0.55);
    if (on < 0.999) {
      if (cover * on < 0.02) discard;
      ink = vec4(c, cover * on);
    } else ink = vec4(mix(ground, c, cover), 1.0);
  }`;

  function link(vert, frag) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p); gl.useProgram(p);
    return p;
  }
  const prog = link(VERT, FRAG);
  const U = (n) => gl.getUniformLocation(prog, n);
  const uni = { view: U('view'), turn: U('turn'), reveal: U('reveal'), width: U('width'), hull: U('hull') };
  gl.uniform1f(U('count'), LINES);
  let ground = [1, 1, 1];
  const FIGURE = [['ground', '--bg'], ['stroke', '--figure-line'], ['wave', '--figure-wave'], ['rest', '--figure-rest']];
  function dye() {
    ground = color('--bg');
    for (const p of [pen, prog]) {
      gl.useProgram(p);
      FIGURE.forEach(([n, t]) => { const at = gl.getUniformLocation(p, n); if (at) gl.uniform3fv(at, color(t)); });
    }
  }

  // ─── The single line, drawn as one stroke of constant width ───────

  const STROKE_VERT = `#version 300 es
  in vec4 spot;   // clip x, clip y, side, field
  out float vS; out float vF;
  void main() { vS = spot.z; vF = spot.w; gl_Position = vec4(spot.xy, 0.0, 1.0); }`;
  const STROKE_FRAG = `#version 300 es
  precision highp float;
  in float vS; in float vF;
  uniform vec3 stroke, wave, rest; uniform float strength;
  out vec4 ink;
  void main() {
    float g = max(fwidth(vF), 0.01), e = fwidth(vS);
    vec3 c = mix(mix(stroke, rest, smoothstep(0.2 - g, 0.2 + g, -vF)), wave, smoothstep(0.34 - g, 0.34 + g, vF));
    float a = strength * (1.0 - smoothstep(1.0 - e, 1.0, abs(vS)));
    ink = vec4(c, a);
  }`;
  const pen = link(STROKE_VERT, STROKE_FRAG), FINE = 900;
  const spots = new Float32Array((FINE + 1) * 8), penVao = gl.createVertexArray(), penBuffer = gl.createBuffer();
  gl.bindVertexArray(penVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, penBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, spots, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(gl.getAttribLocation(pen, 'spot'));
  gl.vertexAttribPointer(gl.getAttribLocation(pen, 'spot'), 4, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  const strength = gl.getUniformLocation(pen, 'strength');
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  // ─── Mesh ─────────────────────────────────────────────────────────

  gl.useProgram(prog);
  const meshVao = gl.createVertexArray();
  gl.bindVertexArray(meshVao);
  const COLS = NU + 1, COUNT = COLS * NV;
  const pos = new Float32Array(COUNT * 3), fld = new Float32Array(COUNT), uv = new Float32Array(COUNT * 2);
  const index = new Uint16Array(NU * (NV - 1) * 6);
  for (let j = 0, q = 0; j < NV; j++) for (let i = 0; i < COLS; i++) {
    const k = j * COLS + i;
    uv[k * 2] = i / NU; uv[k * 2 + 1] = j / (NV - 1);
    if (i < NU && j < NV - 1) { index.set([k, k + 1, k + COLS, k + 1, k + COLS + 1, k + COLS], q); q += 6; }
  }
  const attach = (name, data, size, usage) => {
    const b = gl.createBuffer(), loc = gl.getAttribLocation(prog, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    return () => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); };
  };
  attach('uv', uv, 2, gl.STATIC_DRAW);
  const upload = [attach('pos', pos, 3, gl.DYNAMIC_DRAW), attach('field', fld, 1, gl.DYNAMIC_DRAW)];
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);

  dye();

  // ─── State ────────────────────────────────────────────────────────

  const life = livingField(), matter = physicalField(), smooth = new Float32Array(NU * NV);
  let time = 4, tick = 0, blend = 0, rule = 0, W = 0, H = 0, lean = [0, 0], aim = [0, 0], now = { ...SHAPES.open }, last = 0, owed = 0, chapter = 'open';
  const CENTER = NU / 2, MIDDLE = (NV - 1) / 2, PAIR = 12;

  function step() {
    time += 0.0165;
    // Two pulses, side by side, always the same for both worlds.
    if (tick++ % 150 === 0) [-PAIR, PAIR].forEach((d) => { life.pulse(CENTER + d, MIDDLE + d * 0.75); matter.pulse(CENTER + d, MIDDLE + d * 0.75); });
    life.step(); life.step(); if (tick % 2) life.step();
    matter.step();
    blend += (rule - blend) * 0.06;
    for (let k = 0; k < smooth.length; k++) smooth[k] += ((1 - blend) * life.at(k) + blend * matter.at(k) - smooth[k]) * 0.45;
    lean[0] += (aim[0] - lean[0]) * 0.06; lean[1] += (aim[1] - lean[1]) * 0.06;
  }

  const swayAt = (s, v) => 0.55 * Math.sin(2 * s + time * 0.9 + v * 2.4) + 0.4 * Math.sin(3 * s - time * 0.7 + v * 4.2) + 0.35 * Math.sin(s + time * 0.5 - v * 3.4);
  const fineAt = (s) => Math.sin(9 * s - time * 2.6) * (0.55 + 0.45 * Math.sin(2 * s + time * 0.8));

  function build(k) {
    const c = Math.max(k.curl, 1e-4), pinch = ease(clamp((k.curl - 0.45) / 0.55));
    for (let j = 0; j < NV; j++) {
      const v = j / (NV - 1), phi = (v - 0.5) * Math.PI, cp = Math.cos(phi), sp = Math.sin(phi);
      const calm = 1 - pinch * (1 - ease(clamp((cp - 0.22) / 0.4)));
      const ring = 1 + (Math.max(cp, 0.02) - 1) * pinch, high = phi + (sp - phi) * pinch;
      for (let i = 0; i < COLS; i++) {
        const u = i / NU, s = (u - 0.5) * TAU, m = i % NU, at = j * NU, f = (smooth[at + (m ? m - 1 : NU - 1)] + 2 * smooth[at + m] + smooth[at + (m < NU - 1 ? m + 1 : 0)]) * 0.25 * calm, q = j * COLS + i;
        const h = swayAt(s, v) * k.sway * calm + fineAt(s) * k.fine + f * k.lift;
        const cs = Math.cos(c * s), sn = Math.sin(c * s);
        const nx = sn * (1 + (cp - 1) * pinch), ny = sp * pinch, nz = cs * (1 + (cp - 1) * pinch);
        pos[q * 3] = (ring * sn) / c + nx * h * k.normal;
        pos[q * 3 + 1] = high + h * k.inplane + ny * h * k.normal;
        pos[q * 3 + 2] = (ring * cs - 1) / c + k.curl + nz * h * k.normal;
        fld[q] = f;
      }
    }
    upload.forEach((f) => f());
  }

  // Where we are in the story decides the shape.
  const chapters = [...story.querySelectorAll('[data-shape]')], marks = [...document.querySelectorAll('[data-goto]')];
  function pose() {
    const mid = innerHeight / 2, at = chapters.map((c) => { const r = c.getBoundingClientRect(); return r.top + r.height / 2 - mid; });
    let i = at.findIndex((d) => d > 0);
    if (i < 0) i = at.length;
    const a = Math.max(i - 1, 0), b = Math.min(i, at.length - 1);
    const t = a === b ? 0 : ease(clamp((-at[a] / (at[b] - at[a]) - 0.18) / 0.64));
    const A = SHAPES[chapters[a].dataset.shape], B = SHAPES[chapters[b].dataset.shape];
    for (const n in A) now[n] = A[n] + (B[n] - A[n]) * t;
    const here = chapters[t > 0.5 ? b : a].dataset.shape;
    if (here !== chapter) {
      chapter = here;
      marks.forEach((m) => m.toggleAttribute('data-on', m.dataset.goto === chapter || (m.dataset.goto === 'volume' && (chapter === 'rules' || chapter === 'act'))));
    }
  }

  function place() {
    const narrow = W < 820, base = narrow ? Math.min(W * 0.27, H * 0.17) : Math.min(W * 0.14, H * 0.235);
    const size = base * (narrow ? now.msize : now.size), x = narrow ? now.mx : now.x, y = narrow ? now.my : now.y;
    // The volume turns on its own; the flat shapes only sway.
    const own = ease(clamp((now.curl - 0.5) / 0.5)) * 0.32 * Math.sin(time * 0.22);
    return { sx: (size * 2) / W, sy: (size * 2) / H, ox: x * 2 - 1, oy: 1 - y * 2, yaw: now.yaw + own + lean[0] * (0.25 + now.curl * 0.35), pitch: now.pitch + lean[1] * 0.2 * Math.min(1, now.reveal) };
  }

  function draw() {
    if (!W) return;
    pose();
    build(now);
    const p = place();
    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(...ground, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(prog);
    gl.bindVertexArray(meshVao);
    gl.uniform4f(uni.view, p.sx, p.sy, p.ox, p.oy);
    gl.uniform3f(uni.turn, p.yaw, p.pitch, now.roll);
    gl.uniform1f(uni.reveal, now.reveal);
    gl.uniform1f(uni.width, now.width * (cv.width / W));
    const closed = ease(clamp((now.curl - 0.94) / 0.06));
    if (closed > 0) {
      // Outline: the far half of a slightly larger copy shows only at the rim.
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT);
      gl.uniform1f(uni.hull, (closed * 1.3) / ((p.sx * W) / 2));
      gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0);
      gl.disable(gl.CULL_FACE);
    }
    gl.uniform1f(uni.hull, 0);
    if (now.reveal > 0.001) gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0);
    if (now.reveal < 0.6) single(p);
  }

  function single(p) {
    const row = Math.floor(NV / 2) * NU, pts = [], half = (2.5 / 2) + 0.5;
    for (let n = 0; n <= FINE; n++) {
      const u = n / FINE, s = (u - 0.5) * TAU, x = u * NU, i = Math.floor(x), t = x - i;
      // Cubic B-spline through the simulated values keeps steep fronts smooth.
      const g = (o) => smooth[row + ((((i + o) % NU) + NU) % NU)];
      const f = ((1 - t) ** 3 * g(-1) + (3 * t ** 3 - 6 * t ** 2 + 4) * g(0) + (-3 * t ** 3 + 3 * t ** 2 + 3 * t + 1) * g(1) + t ** 3 * g(2)) / 6;
      const c = Math.max(now.curl, 1e-4), h = swayAt(s, 0.5) * now.sway + fineAt(s) * now.fine + f * now.lift;
      const X = Math.sin(c * s) / c, Z = (Math.cos(c * s) - 1) / c + now.curl + h * now.normal, Y = h * now.inplane;
      const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw), cp = Math.cos(p.pitch), sp = Math.sin(p.pitch), cr = Math.cos(now.roll), sr = Math.sin(now.roll);
      const x0 = X * cy + Z * sy, z0 = Z * cy - X * sy, y0 = Y * cp - z0 * sp, z1 = z0 * cp + Y * sp, w = (7 - z1) / 7;
      pts.push([(((x0 * cr - y0 * sr) * p.sx) / w + p.ox) * W * 0.5, (((x0 * sr + y0 * cr) * p.sy) / w + p.oy) * H * 0.5, f]);
    }
    pts.forEach((q, n) => {
      const a = pts[Math.max(n - 1, 0)], b = pts[Math.min(n + 1, FINE)], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1;
      [-1, 1].forEach((side, e) => spots.set([((q[0] - (dy / m) * half * side) * 2) / W, ((q[1] + (dx / m) * half * side) * 2) / H, side, q[2]], n * 8 + e * 4));
    });
    gl.useProgram(pen);
    gl.bindVertexArray(penVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, penBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, spots);
    gl.uniform1f(strength, 1 - ease(clamp((now.reveal - 0.1) / 0.5)));
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.enable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, (FINE + 1) * 2);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.disable(gl.BLEND);
  }

  // ─── Touch it ─────────────────────────────────────────────────────

  function touch(cx, cy) {
    const r = cv.getBoundingClientRect(), p = place(), X = ((cx - r.left) / r.width) * 2 - 1, Y = 1 - ((cy - r.top) / r.height) * 2;
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw), d = Math.cos(p.pitch), e = Math.sin(p.pitch), f = Math.cos(now.roll), g = Math.sin(now.roll);
    let best = -1, score = 1e9;
    for (let q = 0; q < COUNT; q++) {
      const x = pos[q * 3], y = pos[q * 3 + 1], z = pos[q * 3 + 2], x0 = x * c + z * s, z1 = z * c - x * s, y0 = y * d - z1 * e, z2 = z1 * d + y * e, w = (7 - z2) / 7;
      const x1 = x0 * f - y0 * g, y1 = x0 * g + y0 * f;
      const far = Math.hypot((((x1 * p.sx) / w + p.ox - X) * W) / 2, (((y1 * p.sy) / w + p.oy - Y) * H) / 2);
      if (far > 34) continue;
      if (far - z2 * 40 < score) { score = far - z2 * 40; best = q; }
    }
    if (best < 0) return;
    const i = (best % COLS) % NU, j = Math.floor(best / COLS);
    life.pulse(i, j, 4.5); matter.pulse(i, j);
    if (still) { for (let n = 0; n < 24; n++) step(); draw(); }
  }
  story.addEventListener('pointerdown', (e) => { if (!e.target.closest('a, button')) touch(e.clientX, e.clientY); });
  addEventListener('pointermove', (e) => { aim = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1]; }, { passive: true });

  const rules = [...document.querySelectorAll('[data-rule]')];
  rules.forEach((b) => b.addEventListener('click', () => {
    rule = +b.dataset.rule;
    rules.forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
    document.querySelectorAll('[data-for]').forEach((p) => { p.hidden = p.dataset.for !== b.dataset.rule; });
    tick = 0;
    if (still) { blend = rule; for (let n = 0; n < 60; n++) step(); draw(); }
  }));

  marks.forEach((m) => m.addEventListener('click', (e) => {
    const r = document.getElementById(m.dataset.goto).getBoundingClientRect();
    e.preventDefault();
    scrollTo({ top: scrollY + r.top + r.height / 2 - innerHeight / 2, behavior: still ? 'auto' : 'smooth' });
  }));

  // ─── Run ──────────────────────────────────────────────────────────

  new ResizeObserver(() => {
    const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    cv.width = Math.round(W * d); cv.height = Math.round(H * d);
    draw();
  }).observe(cv);

  for (let i = 0; i < 46; i++) step();
  if (still) { addEventListener('scroll', draw, { passive: true }); return; }
  let on = false;
  const loop = (t) => {
    if (!on) return;
    owed = Math.min(owed + (t - (last || t)), 60);
    last = t;
    while (owed >= 16.6) { step(); owed -= 16.6; }
    draw();
    requestAnimationFrame(loop);
  };
  new IntersectionObserver(([e]) => {
    const was = on;
    on = e.isIntersecting;
    if (on && !was) { last = 0; requestAnimationFrame(loop); }
  }).observe(story);
})();
