// Rendu photo des meubles dans le téléphone (WebGL2) : lancer de rayons, reflets du chrome, ombres douces.
// Chaque meuble est calculé une fois, puis gardé en image. Sans WebGL2, l'app garde le dessin simple.
const Rendu3D = (() => {
  const VERSION = '1', K = Core;
  const VS = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0, 1); }`;
  const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D D; uniform ivec3 N; uniform vec2 res; uniform vec3 eye, R, U, F; uniform vec4 win; uniform float ground; uniform int frame; uniform vec3 boxA, boxB;
layout(location=0) out vec4 O; layout(location=1) out vec4 G;
const float PI = 3.14159265, INF = 1e9, BALL = 1.25;
struct Hit { float t; vec3 n; int m; vec3 c; int id; };
vec4 T(int i, int k) { int n = i * 3 + k; return texelFetch(D, ivec2(n & 255, n >> 8), 0); }
vec2 Q; uint S; float seed(int d) { uint h = S + uint(d) * 0x9E3779B9u; h = (h ^ (h >> 16)) * 0x45d9f3bu; h = (h ^ (h >> 16)) * 0x45d9f3bu; h ^= h >> 16; return float(h & 0xffffffu) / 16777216.; }
int dim;
// suites régulières, indépendantes d'un rebond à l'autre ; hasard simple au-delà
const vec2 AL[6] = vec2[6](vec2(.7548776662, .5698402910), vec2(.4142135624, .7320508076), vec2(.2360679775, .6457513111), vec2(.3166247904, .6055512755), vec2(.1231056256, .3588989435), vec2(.7958315233, .3851648071));
vec2 rnd() { int k = dim / 2; vec2 r = k < 6 ? fract(vec2(seed(dim), seed(dim + 1)) + float(frame) * AL[k]) : vec2(seed(dim + 64 * frame), seed(dim + 1 + 64 * frame)); dim += 2; return r; }
vec3 sw(vec3 v, int a) { return a == 0 ? v.yzx : a == 1 ? v.zxy : v; }
vec3 un(vec3 v, int a) { return a == 0 ? v.zxy : a == 1 ? v.yzx : v; }
// vrais trous : le rayon passe au travers
bool hole(vec2 p, vec2 s, int kind) {
  if (kind == 1) { vec2 e = min(p, s - p); if (min(e.x, e.y) < 1.9) return false; vec2 q = p / 1.95; vec2 a = fract(q) - .5, b = fract(q + .5) - .5; return min(dot(a, a), dot(b, b)) < .052; }
  if (kind == 2) { vec2 e = min(p, s - p); float a = fract(p.y / 1.25) - .5, b = fract(p.x / 1.25) - .5; vec2 x = vec2(e.x - 1.7, a * 1.25), y = vec2(e.y - 1.7, b * 1.25);
    return (e.y > 1.5 && dot(x, x) < .1) || (e.x > 1.5 && dot(y, y) < .1); }
  return false; }
bool aabb(vec3 o, vec3 i) { vec3 a = (boxA - o) * i, b = (boxB - o) * i, l = min(a, b), h = max(a, b); return max(max(l.x, l.y), max(l.z, 0.)) <= min(h.x, min(h.y, h.z)); }
bool shoot(vec3 o, vec3 d, inout Hit h, bool first) {
  d += vec3(equal(d, vec3(0))) * 1e-6; if (!aabb(o, 1. / d)) return false; bool f = false;
  for (int i = 0; i < N.x; i++) {   // panneaux
    vec4 a = T(i, 0); int ax = int(a.x); vec3 p = sw(o, ax), q = sw(d, ax); float t = (a.y - p.z) / q.z; if (t < .02 || t >= h.t) continue;
    vec4 b = T(i, 1); vec2 u = p.xy + q.xy * t; if (any(lessThan(u, b.xy)) || any(greaterThan(u, b.zw))) continue;
    if (a.z > 0. && hole(u - b.xy, b.zw - b.xy, int(a.z))) continue;
    h.t = t; h.n = un(vec3(0, 0, -sign(q.z)), ax); h.m = 1; h.id = i; h.c = T(i, 2).rgb; f = true; if (first) return true; }
  for (int i = N.x; i < N.x + N.y; i++) {   // tubes, pieds, poignées
    vec4 a = T(i, 0), b = T(i, 1); int ax = int(a.x); vec3 p = sw(o, ax), q = sw(d, ax); vec2 w = p.xy - b.xy; float A = dot(q.xy, q.xy), B = dot(w, q.xy), C = dot(w, w) - a.y * a.y, s = B * B - A * C; if (s < 0.) continue;
    float t = (-B - sqrt(s)) / A, z = p.z + q.z * t; bool cap = false;
    if (t < .02 || z < a.z || z > a.w) { if (b.w < .5) continue; t = ((q.z > 0. ? a.z : a.w) - p.z) / q.z; vec2 u = w + q.xy * t; if (dot(u, u) > a.y * a.y) continue; cap = true; }
    if (t < .02 || t >= h.t) continue;
    vec3 c = T(i, 2).rgb; vec2 u = w + q.xy * t; h.t = t; h.n = un(cap ? vec3(0, 0, -sign(q.z)) : vec3(u / a.y, 0), ax); h.m = int(b.z); h.c = c; f = true;
    if (h.m == 4 && cap) { float r = length(u) / a.y; if ((r > .74 && r < .82) || (abs(u.y) < .2 && abs(u.x) < .95)) { h.m = 2; h.c = vec3(.02); } else h.n = normalize(h.n + un(vec3(u * .10, 0), ax)); }
    if (first) return true; }
  for (int i = N.x + N.y; i < N.x + N.y + N.z; i++) {   // boules
    vec4 a = T(i, 0); vec3 w = o - a.xyz; float B = dot(w, d), s = B * B - dot(w, w) + BALL * BALL; if (s < 0.) continue; float t = -B - sqrt(s); if (t < .02 || t >= h.t) continue;
    h.t = t; h.n = (w + d * t) / BALL; h.m = 0; h.c = vec3(.93); f = true; int k = int(a.w);
    vec3 g = abs(h.n); int ax = g.x > g.y && g.x > g.z ? 0 : g.y > g.z ? 1 : 2; float v = max(g.x, max(g.y, g.z)), sg = ax == 0 ? h.n.x : ax == 1 ? h.n.y : h.n.z;
    if (v > .957 && ((k >> (ax * 2 + (sg > 0. ? 1 : 0))) & 1) == 0) { h.m = 2; h.c = vec3(.025); }
    if (first) return true; }
  return f; }
float bx(float x, float a, float b, float s) { return smoothstep(a - s, a + s, x) * (1. - smoothstep(b - s, b + s, x)); }
// Studio : grande lumière douce en haut à gauche ; pour les reflets seulement, des bandes sombres qui dessinent le chrome
float bands(float az) { return (1. - .93 * bx(az, .20, .62, .05)) * (1. - .86 * bx(az, 1.25, 1.75, .06)) * (1. - .80 * bx(az, -.95, -.50, .05)) * (1. - .75 * bx(az, -2.4, -1.7, .1)); }
vec3 env(vec3 d, bool spec) {
  float key = smoothstep(.30, .92, dot(d, normalize(vec3(-.50, .72, .66))));
  float s = mix(.40, .74, smoothstep(-.2, .8, d.y)) + key * 1.55;
  if (spec) { float az = atan(d.x, d.z), el = asin(clamp(d.y, -1., 1.)); s = .62 + key * 1.1; s *= 1. - .94 * bx(el, .02, .42, .05); s *= 1. - .85 * bx(el, .95, 1.15, .04); s *= mix(bands(az), 1., smoothstep(.5, 1.2, el)); }
  return vec3(s, s * .995, s * .985); }
// sol clair ; dans le chrome, il porte aussi les ombres du studio
vec3 sol(vec3 d, bool spec) { float s = spec ? .58 * bands(atan(d.x, d.z)) * mix(.35, 1., smoothstep(-.02, -.5, d.y)) + .03 : .50; return vec3(s, s * .985, s * .95); }
void basis(vec3 n, out vec3 a, out vec3 b) { a = normalize(abs(n.y) < .9 ? cross(n, vec3(0, 1, 0)) : cross(n, vec3(1, 0, 0))); b = cross(n, a); }
vec3 cosine(vec3 n) { vec2 r = rnd(); vec3 a, b; basis(n, a, b); float q = sqrt(r.x), f = 2. * PI * r.y; return normalize(a * q * cos(f) + b * q * sin(f) + n * sqrt(1. - r.x)); }
vec4 path(vec3 o, vec3 d) {
  vec3 thr = vec3(1), L = vec3(0); bool spec = true; G = vec4(0);
  for (int b = 0; b < 5; b++) {
    Hit h; h.t = INF; bool f = shoot(o, d, h, false); float g = d.y < -1e-4 ? (ground - o.y) / d.y : INF;
    if (!f || g < h.t) {
      if (b == 0) {   // ombre au sol, sur fond transparent
        if (g >= INF) return vec4(0); G = vec4(0, 0, 0, 1); vec3 p = o + d * g, q = cosine(vec3(0, 1, 0)); Hit k; k.t = 90.; float oc = shoot(p, q, k, true) ? 1. - smoothstep(0., 90., k.t) * .8 : 0.;
        vec2 e = max(max(boxA.xz - p.xz, p.xz - boxB.xz), 0.); return vec4(0, 0, 0, oc * .78 * (1. - smoothstep(0., 45., length(e))) * smoothstep(0., .07, min(min(Q.x, 1. - Q.x), Q.y))); }
      L += thr * (g < INF && g < h.t ? sol(d, spec) : env(d, spec)); break; }
    if (b == 0 && h.m == 1) { float i = float(h.id + 1); G = vec4(.2 + .8 * fract(i * vec3(.618, .414, .732)), 1); }
    vec3 p = o + d * h.t, n = h.n; float c = max(0., -dot(n, d));
    if (h.m == 0 || h.m == 4) { vec3 r = reflect(d, n); float ro = h.m == 4 ? .22 : .035; vec3 j = cosine(r); d = normalize(mix(r, j, ro)); if (dot(d, n) < 0.) d = reflect(d, n); thr *= (h.m == 4 ? vec3(.80, .81, .82) : vec3(.90, .915, .93)); spec = true; }
    else if (h.m == 3) { L += thr * h.c * (.45 + .55 * max(0., dot(n, normalize(vec3(-.3, .8, .6))))); break; }
    else { float fr = .035 + .55 * pow(1. - c, 5.); if (h.m == 2) fr += .02;
      float pr = b == 0 ? clamp(fr, .25, .75) : fr;
      if (rnd().x < pr) { vec3 r = reflect(d, n), j = cosine(n); d = normalize(mix(r, j, .10)); spec = false; thr *= fr / pr * (h.m == 1 ? 1. : .6); }
      else { d = cosine(n); thr *= h.c * (1. - fr) / (1. - pr); spec = false; } }
    o = p + n * .02; if (max(thr.r, max(thr.g, thr.b)) < .03) break; }
  return vec4(min(L, vec3(1.7)), 1); }
void main() {
  S = uint(gl_FragCoord.x) * 1973u + uint(gl_FragCoord.y) * 9277u * 131u + 26699u; dim = 0;
  vec2 j = rnd(), q = (gl_FragCoord.xy + j - .5 + (rnd() - .5) * .3) / res; Q = q; vec2 w = mix(win.xy, win.zw, q);
  O = path(eye, normalize(F + R * w.x + U * w.y)); }`;
  const FS2 = `#version 300 es
precision highp float; uniform sampler2D A, B; uniform float n, px; out vec4 O;
vec3 curve(vec3 x) { x *= 1.02; x = mix(x, 1. - exp(-(x - .72) / .30 ) * .28 , step(.72, x)); return mix(12.92 * x, 1.055 * pow(max(x, 0.), vec3(1. / 2.4)) - .055, step(.0031308, x)); }
// Lisse le grain à l'intérieur d'une même face, sans jamais déborder sur un tube ou une arête
void main() {
  ivec2 P = ivec2(gl_FragCoord.xy), M = textureSize(A, 0) - 1; vec4 c = texelFetch(A, P, 0) / n, g = texelFetch(B, P, 0) / n;
  if (g.a > .97) { int R = int(ceil(px * 3.5)); vec4 s = vec4(0); float W = 0.;
    for (int y = -R; y <= R; y++) for (int x = -R; x <= R; x++) { ivec2 q = clamp(P + ivec2(x, y), ivec2(0), M); vec4 e = texelFetch(B, q, 0) / n - g; float w = exp(-float(x * x + y * y) / (px * px * 5.)) * step(dot(e, e), .0012); s += w * texelFetch(A, q, 0); W += w; }
    c = s / W / n; }
  vec3 k = c.a > 0. ? c.rgb / max(c.a, 1e-4) : vec3(0); O = vec4(curve(clamp(k, 0., 4.)) * c.a, c.a); }`;

  const lin = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255].map(v => { v /= 255; return Math.pow((v + .055) / 1.055, 2.4) * .90 + .002; }); };
  // Le plan devient une liste d'objets en centimètres : x vers la droite, y vers le haut, z vers nous (façade à z = 0)
  function scene(pl, { lack, feet: [nf, na] = [0, 0] } = {}) {
    const X = [0], Y = [0], D = pl.D, tr = .95; pl.cols.forEach(c => X.push(X.at(-1) + c)); pl.rows.forEach(r => Y.push(Y.at(-1) + r));
    const rects = [], cyls = [], balls = new Map(), bad = K.badEdges(pl, lack), Z = z => z ? -D : 0;
    const node = (x, l, z) => { const k = `${x}:${l}:${z}`; if (!balls.has(k)) balls.set(k, { x: X[x], y: Y[l], z: Z(z), m: 0 }); return balls.get(k); };
    for (const key of K.edges(pl).keys()) { const [t, a, b, z] = key.split(':'), A = +a, B = +b, mat = bad.has(key) ? 3 : 0, col = mat ? [.66, .045, .004] : [.9, .9, .9];
      if (t === 'w') { cyls.push([0, tr, X[A], X[A + 1], Y[B], Z(+z), mat, 0, col]); node(A, B, z).m |= 2; node(A + 1, B, z).m |= 1; }
      else if (t === 'd') { cyls.push([2, tr, -D, 0, X[A], Y[B], mat, 0, col]); node(A, B, 0).m |= 16; node(A, B, 1).m |= 32; }
      else { cyls.push([1, tr, Y[B], Y[B + 1], Z(+z), X[A], mat, 0, col]); node(A, B, z).m |= 8; node(A, B + 1, z).m |= 4; } }
    const g = .75;
    for (const key of K.usedFaces(pl)) { const [t, a, b] = key.split(':'), A = +a, B = +b, [cn, v = ''] = pl.faces[key].split('|'), col = lin((K.COLORS[cn] || ['#cccccc'])[0]), kind = /trou/.test(v) ? 1 : /^int/.test(v) ? 2 : 0;
      if (t === 'h') rects.push([1, Y[B], kind, -D + g, X[A] + g, -g, X[A + 1] - g, col]);
      else if (t === 'v') rects.push([0, X[A], kind, Y[B] + g, -D + g, Y[B + 1] - g, -g, col]);
      else { const z = t === 'b' ? -D : 0; rects.push([2, z, kind, X[A] + g, Y[B] + g, X[A + 1] - g, Y[B + 1] - g, col]);
        if (/porte/.test(v)) { const cx = (X[A] + X[A + 1]) / 2, cy = Y[B + 1] - 6; cyls.push([2, 2.15, 0, .9, cx, cy, 4, 1, [.8, .8, .8]]); } } }
    const F = nf + na, base = []; for (const [c, r] of K.cells(pl)) if (r === 0) for (const x of [c, c + 1]) for (const z of [0, 1]) if (!base.some(q => q[0] === x && q[1] === z)) base.push([x, z]);
    const n = pl.cols.length, rank = ([x, z]) => z ? 100 - x : x === 0 ? 0 : x === n ? 1 : 2 + x, blk = [.018, .018, .02];
    base.sort((p, q) => rank(p) - rank(q)).slice(0, F).forEach(([x, z], i) => { const r = i < nf ? 2.05 : 1.35, h = i < nf ? .75 : 1.15; node(x, 0, z).m |= 4;
      cyls.push([1, .82, -2.9, -1.0, Z(z), X[x], 2, 1, blk], [1, r, -3.6, -3.6 + h, Z(z), X[x], 2, 1, blk]); if (i < nf) cyls.push([1, r * .72, -2.9, -2.45, Z(z), X[x], 2, 1, blk]); });
    const bot = F ? 3.6 : 1.25, W = X.at(-1), H = Y.at(-1), px = [];
    for (const r of rects) px.push(r[0], r[1], r[2], 0, r[3], r[4], r[5], r[6], ...r[7], 0);
    for (const c of cyls) px.push(c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], ...c[8], 0);
    for (const b of balls.values()) px.push(b.x, b.y, b.z, b.m, 0, 0, 0, 0, 0, 0, 0, 0);
    return { px, N: [rects.length, cyls.length, balls.size], a: [-2.2, -bot, -D - 2.2], b: [W + 2.2, H + 1.5, 2.2], ground: -bot, W, H, D };
  }
  const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => a.map(v => v / Math.hypot(...a));
  // Prise de vue de trois quarts ; win = cadre à hauteur du meuble, en tangentes
  function camera(s, dist) {
    const c = [s.W / 2, (s.H - 2) / 2, -s.D / 2], az = .44, el = .25, dir = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], eye = c.map((v, i) => v + dir[i] * dist), F = dir.map(v => -v), R = norm(cross(F, [0, 1, 0])), U = cross(R, F);
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (let i = 0; i < 8; i++) { const p = sub([i & 1 ? s.a[0] : s.b[0], i & 2 ? s.a[1] : s.b[1], i & 4 ? s.a[2] : s.b[2]], eye), z = dot(p, F), x = dot(p, R) / z, y = dot(p, U) / z; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return { eye, F, R, U, box: [x0, y0, x1, y1], dist };
  }
  /* Cadrage : { w, h } remplit une image de cette taille ; { scale } garde la même échelle pour tous (pixels par cm). */
  function frame(pl, o) {
    const s = scene(pl, o), m = Math.max(s.W, s.H, s.D), c = camera(s, o.scale ? 620 : 4.3 * m + 60), [x0, y0, x1, y1] = c.box;
    if (o.scale) { const k = o.scale * c.dist, pad = 5; const w = Math.ceil((x1 - x0) * k) + 2 * pad, h = Math.ceil((y1 - y0) * k) + 2 * pad; return { s, c, w, h, win: [x0 - pad / k, y0 - pad / k, x0 - pad / k + w / k, y0 - pad / k + h / k] }; }
    const { w, h } = o, pad = o.pad ?? 9, k = Math.min((w - 2 * pad) / (x1 - x0), (h - 2 * pad) / (y1 - y0), (o.max || 4) * c.dist), cx = (x0 + x1) / 2, lo = y0 - pad / k;
    return { s, c, w, h, win: [cx - w / 2 / k, lo, cx + w / 2 / k, lo + h / k] };
  }
  let gl, cv, P1, P2, dead = false, lost = 0;
  function init() {
    if (gl || dead) return !dead;
    try {
      cv = document.createElement('canvas'); gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
      if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) throw 0;
      const prog = f => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; };
      P1 = prog(FS); P2 = prog(FS2); cv.addEventListener('webglcontextlost', () => { gl = null; if (++lost > 3) dead = true; });
    } catch (e) { if (e) console.warn('Rendu 3D indisponible', e); dead = true; gl = null; }
    return !dead;
  }
  const wait = () => new Promise(r => document.hidden ? setTimeout(r, 200) : requestAnimationFrame(() => setTimeout(r, 0)));
  async function render(pl, o, stop = () => false) {
    if (!init()) return null;
    const G0 = gl;
    const f = frame(pl, o), q = o.dpr || 2, w = Math.round(f.w * q), h = Math.round(f.h * q), spp = o.spp || 128, tex = (W, H, inf, fmt, type, data) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inf, W, H, 0, fmt, type, data); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); return t; };
    cv.width = w; cv.height = h; const rows = Math.ceil(f.s.px.length / 4 / 256), data = new Float32Array(rows * 256 * 4); data.set(f.s.px);
    const D = tex(256, rows, gl.RGBA32F, gl.RGBA, gl.FLOAT, data), A = tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null), B = tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, A, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, B, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    const free = () => { gl.deleteTexture(D); gl.deleteTexture(A); gl.deleteTexture(B); gl.deleteFramebuffer(fb); };
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { free(); dead = true; return null; }
    const u = n => gl.getUniformLocation(P1, n);
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(P1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, D);
    gl.uniform1i(u('D'), 0); gl.uniform3i(u('N'), ...f.s.N); gl.uniform2f(u('res'), w, h); for (const k of ['eye', 'R', 'U', 'F']) gl.uniform3f(u(k), ...f.c[k]); gl.uniform4f(u('win'), ...f.win); gl.uniform1f(u('ground'), f.s.ground); gl.uniform3f(u('boxA'), ...f.s.a); gl.uniform3f(u('boxB'), ...f.s.b);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); const one = new Float32Array(4); let per = 1;
    for (let i = 0; i < spp;) {
      const t = performance.now(); for (let k = 0; k < per && i < spp; k++, i++) { gl.uniform1i(u('frame'), i); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, one); const ms = performance.now() - t; per = ms < 9 ? Math.min(8, per + 1) : ms > 28 ? Math.max(1, per - 1) : per;   // l'app reste fluide pendant le calcul
      if (i < 5 && ms > 350 && !o.lent) { free(); dead = true; return null; }   // téléphone trop lent : on garde le dessin simple
      await wait(); if (gl !== G0) return null; if (stop()) { free(); return null; }
    }
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(P2); gl.bindTexture(gl.TEXTURE_2D, A); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(gl.getUniformLocation(P2, 'A'), 0); gl.uniform1i(gl.getUniformLocation(P2, 'B'), 1); gl.uniform1f(gl.getUniformLocation(P2, 'px'), q); gl.uniform1f(gl.getUniformLocation(P2, 'n'), spp); gl.drawArrays(gl.TRIANGLES, 0, 3); free();
    const blob = await new Promise(r => cv.toBlob(r, 'image/webp', .92)); return blob && { blob, w: f.w, h: f.h };
  }
  return { VERSION, frame, render, init, ok: () => !dead };
})();
