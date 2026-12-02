// The cosmos: one WebGL2 canvas, one atlas texture, ONE instanced draw call for every tile.
// Every tile has three homes: a star (intro), a cell of the portrait (hero) and a spot in the tunnel of work
// (flight). The GPU blends between them from a few uniforms, so the CPU does almost nothing per frame.
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aCorner;
layout(location=1) in vec3 aStart;
layout(location=2) in vec3 aPort;
layout(location=3) in vec3 aCos;
layout(location=4) in vec4 aUvP;
layout(location=5) in vec4 aUvC;
layout(location=6) in vec4 aMisc;   // lum, seed, cosmos size, aspect
layout(location=7) in float aKind;  // 0 = portrait cell / filler, 1 = featured image of a work
uniform mat4 uProj, uView;
uniform float uIntro, uMorph, uCell, uHover, uFogNear, uFogFar;
uniform vec3 uPortPos;
uniform vec2 uPortSize;
out vec2 vUv;
out float vLum, vMix, vAlpha, vKind;
float io(float x){ return x < .5 ? 4.*x*x*x : 1. - pow(-2.*x + 2., 3.) / 2.; }
void main(){
  float seed = aMisc.y;
  vec3 port = uPortPos + vec3(aPort.x * uPortSize.x, aPort.y * uPortSize.y, aPort.z);
  float ti = io(clamp(uIntro * 1.7 - seed * .7, 0., 1.));
  vec3 p0 = mix(aStart, port, ti);
  float tm = io(clamp(uMorph * 1.55 - seed * .55, 0., 1.));
  vec3 pos = mix(p0, aCos, tm);
  float sw = sin(tm * 3.14159);
  pos.xy += sw * vec2(cos(seed * 47.), sin(seed * 47.)) * (1.2 + seed * 2.6);
  pos.z += sw * (seed - .5) * 6.;
  float sizeP = uCell * (.3 + .66 * aMisc.x) * mix(.25, 1., ti);
  float size = mix(sizeP, aMisc.z, tm);
  float asp = mix(1., aMisc.w, tm);
  vec4 uv = mix(aUvP, aUvC, tm);
  float mixv = tm;
  if (aKind > .5) {
    pos = aCos;
    size = aMisc.z * smoothstep(.25, .95, uMorph);
    asp = aMisc.w; uv = aUvC; mixv = 1.;
    if (abs(float(gl_InstanceID) - uHover) < .5) size *= 1.045;
  }
  vec3 wp = pos + vec3(aCorner.x * size * asp, aCorner.y * size, 0.);
  vec4 vp = uView * vec4(wp, 1.);
  gl_Position = uProj * vp;
  float d = -vp.z;
  // small filler tiles fade out before they get big enough to look soft
  vAlpha = (aKind > .5 ? smoothstep(.35, 2.4, d) : mix(1., smoothstep(2.2, 5., d), tm)) * (1. - smoothstep(uFogNear, uFogFar, d)) * step(.0001, size);
  vUv = vec2(mix(uv.x, uv.z, aCorner.x + .5), mix(uv.w, uv.y, aCorner.y + .5));
  vLum = aMisc.x; vMix = mixv; vKind = aKind;
}`;
const FS = `#version 300 es
precision mediump float;
uniform sampler2D uTex;
in vec2 vUv;
in float vLum, vMix, vAlpha, vKind;
out vec4 o;
void main(){
  vec3 c = texture(uTex, vUv).rgb;
  vec3 pc = c * (.3 + 1.2 * vLum);
  pc = mix(pc, vec3(vLum * 1.06), .66);
  vec3 col = mix(pc, c * mix(.72, 1., vKind), vMix);
  o = vec4(col * vAlpha, vAlpha);
}`;

// Second pass: the tiles near the camera again, each with its own sharp image (streamed in as you fly).
const VS2 = `#version 300 es
precision highp float;
layout(location=0) in vec2 aCorner;
uniform mat4 uProj, uView;
uniform vec3 uPos;
uniform vec2 uSize;
out vec2 vUv;
out float vA;
void main(){
  vec4 vp = uView * vec4(uPos + vec3(aCorner * uSize, 0.), 1.);
  gl_Position = uProj * vp;
  vA = smoothstep(.35, 2.4, -vp.z);
  vUv = vec2(aCorner.x + .5, .5 - aCorner.y);
}`;
const FS2 = `#version 300 es
precision mediump float;
uniform sampler2D uTex;
uniform float uFade;
in vec2 vUv;
in float vA;
out vec4 o;
void main(){ float a = vA * uFade; o = vec4(texture(uTex, vUv, -.5).rgb * a, a); }`;

const FLOATS = 22;

function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export const PATH = {
  S: 13,                 // distance between works
  z0: -8,                // first work
  camHero: 10,           // camera z in the hero
  view: 6.4,             // how far in front of a work the camera stops
  x: z => Math.sin(z * 0.043) * 2.4 * Math.min(1, Math.max(0, (2 - z) / 14)),
  y: z => Math.sin(z * 0.031 + 1.3) * 1.1 * Math.min(1, Math.max(0, (2 - z) / 14)),
};
export const workZ = k => PATH.z0 - k * PATH.S;
export const workS = k => PATH.camHero - (workZ(k) + PATH.view);

function perspective(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}
function lookAt(e, c, out) {
  let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2];
  let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
  let xx = zz, xy = 0, xz = -zx; // up = (0,1,0) x z
  l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  out.set([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
    -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
  return out;
}

export function createCosmos(canvas, { atlas, portrait, works, mobile, v = '', onTile = () => {} }) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance', depth: true });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const U = {}; for (const n of ['uProj', 'uView', 'uIntro', 'uMorph', 'uCell', 'uHover', 'uFogNear', 'uFogFar', 'uPortPos', 'uPortSize', 'uTex']) U[n] = gl.getUniformLocation(prog, n);

  const rand = rng(1707);
  const items = atlas.items, AW = atlas.w, AH = atlas.h;
  const squareUv = it => {
    const [u0, v0, u1, v1] = it.uv, w = (u1 - u0) * AW, h = (v1 - v0) * AH, s = Math.min(w, h) * .82;
    const cx = (u0 + u1) / 2, cy = (v0 + v1) / 2;
    return [cx - s / 2 / AW, cy - s / 2 / AH, cx + s / 2 / AW, cy + s / 2 / AH];
  };
  const nWorks = works.length;
  const zEnd = workZ(nWorks - 1) - 18;

  // ---- portrait cells (they become the filler tiles of the tunnel) ----
  let cells = portrait.cells;
  let cols = portrait.cols, rows = portrait.rows;
  if (mobile) { cells = cells.filter(([c, r]) => c % 2 === 0 && r % 2 === 0).map(([c, r, v]) => [c / 2, r / 2, v]); cols = Math.ceil(cols / 2); rows = Math.ceil(rows / 2); }
  const feats = items.map((it, idx) => ({ it, idx }));
  const N = cells.length + feats.length;
  const data = new Float32Array(N * FLOATS);
  let o = 0;
  const put = (...v) => { for (const x of v) data[o++] = x; };
  for (const [c, r, v] of cells) {
    const it = items[Math.floor(rand() * items.length)];
    const seed = rand();
    // star: a loose shell around the portrait
    const th = rand() * Math.PI * 2, rr = 5 + rand() * 16;
    const start = [Math.cos(th) * rr * 1.3, Math.sin(th) * rr * .8, -rand() * 26 + 3];
    const port = [(c + .5) / cols - .5, .5 - (r + .5) / rows, (v - .5) * .45];
    // tunnel spot
    const z = 4 - Math.pow(rand(), .92) * (4 - zEnd);
    const a = rand() * Math.PI * 2, rad = 2.3 + Math.pow(rand(), 1.6) * (mobile ? 6 : 10);
    const cos = [PATH.x(z) + Math.cos(a) * rad * (mobile ? .8 : 1.35), PATH.y(z) + Math.sin(a) * rad * .8, z];
    const size = (mobile ? .12 : .14) + Math.pow(rand(), 2.2) * (mobile ? .3 : .42);
    put(...start, ...port, ...cos, ...squareUv(it), ...it.uv, v, seed, size, it.a, 0);
  }
  // ---- featured: every image of every work, gathered around its work's stop on the path ----
  const featIndex = []; // instance id -> work index
  const featPos = [];
  const perWork = {};
  for (const { it } of feats) (perWork[it.w] ||= []).push(it);
  const firstFeat = cells.length;
  let fi = firstFeat;
  for (let k = 0; k < nWorks; k++) {
    const list = perWork[k] || [];
    const zk = workZ(k);
    list.forEach((it, j) => {
      let x, y, z, size;
      if (j === 0) { x = PATH.x(zk) + (k % 2 ? .35 : -.35) * (mobile ? .3 : 1); y = PATH.y(zk) + .15; z = zk; size = mobile ? 1.25 : 1.85; }
      else {
        const ang = j * 2.39996 + k * 1.1, rad = (mobile ? 1.45 : 2.5) + (j % 3) * (mobile ? .25 : .55);
        z = zk + 1.2 - j * (mobile ? 1.25 : 1.05);
        x = PATH.x(z) + Math.cos(ang) * rad * (mobile ? .72 : 1.45);
        y = PATH.y(z) + Math.sin(ang) * rad * .72;
        size = (mobile ? .75 : 1.05) + rand() * (mobile ? .3 : .45);
      }
      if (it.a < 1) size *= 1.12;
      const p = [x, y, z];
      put(...p, ...p, ...p, ...it.uv, ...it.uv, .7, rand(), size, it.a, 1);
      featIndex[fi] = k; featPos[fi] = { x, y, z, size, a: it.a, k, id: works[k].id, i: it.i }; fi++;
    });
  }

  // ---- buffers ----
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-.5, -.5, .5, -.5, -.5, .5, .5, .5]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  const layout = [[1, 3], [2, 3], [3, 3], [4, 4], [5, 4], [6, 4], [7, 1]];
  let off = 0;
  for (const [loc, n] of layout) {
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, FLOATS * 4, off * 4); gl.vertexAttribDivisor(loc, 1); off += n;
  }

  const tex = gl.createTexture();
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  function setTexture(img) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  }

  // ---- sharp tiles: loaded when they come near, dropped when far behind. Decoded off the main thread,
  // and at most one is uploaded per frame, so streaming never costs a frame.
  const prog2 = gl.createProgram();
  gl.attachShader(prog2, sh(gl.VERTEX_SHADER, VS2)); gl.attachShader(prog2, sh(gl.FRAGMENT_SHADER, FS2)); gl.linkProgram(prog2);
  if (!gl.getProgramParameter(prog2, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog2));
  const U2 = {}; for (const n of ['uProj', 'uView', 'uPos', 'uSize', 'uTex', 'uFade']) U2[n] = gl.getUniformLocation(prog2, n);
  const tiles = new Map(), ready = [];        // instance id -> { tex, t0 } ; decoded bitmaps waiting for upload
  let loading = 0;
  const dir = mobile ? 'tiles-sm' : 'tiles', AHEAD = mobile ? 16 : 24, MAXLOAD = mobile ? 2 : 4;
  const near = (p, s) => { const d = PATH.camHero - s - p.z; return d > -1 && d < AHEAD ? d : -1; };
  function stream(s, target) {
    const want = [];
    for (let i = firstFeat; i < N; i++) {
      const p = featPos[i], a = near(p, target), b = near(p, s), t = tiles.get(i);
      if (a < 0 && b < 0) {
        if (t && (t.tex || t.failed) && Math.abs(PATH.camHero - s - p.z) > AHEAD + 12) { if (t.tex) gl.deleteTexture(t.tex); tiles.delete(i); }
      } else if (!t) want.push([a >= 0 ? a : 100 + b, i]);   // where the flight will stop comes first
    }
    if (loading >= MAXLOAD || !want.length) return;
    want.sort((x, y) => x[0] - y[0]);
    for (const [, i] of want.slice(0, MAXLOAD - loading)) {
      const p = featPos[i]; tiles.set(i, {}); loading++;
      fetch(`${dir}/${p.id}-${p.i}.webp?v=${v}`).then(r => { if (!r.ok) throw 0; return r.blob(); })
        .then(b => createImageBitmap(b, { premultiplyAlpha: 'none' }))
        .then(bmp => { ready.push([i, bmp]); }, () => { tiles.set(i, { failed: true }); })
        .finally(() => { loading--; onTile(); });
    }
  }
  function uploadOne() {
    const r = ready.shift(); if (!r) return;
    const [i, bmp] = r, t = tiles.get(i);
    if (t) {
      t.tex = gl.createTexture(); t.t0 = performance.now();
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.floor(Math.log2(Math.max(bmp.width, bmp.height))), gl.RGBA8, bmp.width, bmp.height);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    }
    bmp.close();
  }
  function drawTiles(state) {
    const grow = Math.min(1, Math.max(0, (state.morph - .25) / .7)), g = grow * grow * (3 - 2 * grow);
    let busy = ready.length > 0;
    const list = [];
    for (const [i, t] of tiles) if (t.tex && g > 0) { const d = PATH.camHero - state.s - featPos[i].z; if (d > -2 && d < AHEAD + 6) list.push([d, i, t]); }
    if (!list.length) return busy;
    list.sort((a, b) => b[0] - a[0]);          // far to near, so the fades blend correctly
    gl.useProgram(prog2);
    gl.uniformMatrix4fv(U2.uProj, false, proj); gl.uniformMatrix4fv(U2.uView, false, view);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -4);
    const now = performance.now();
    for (const [, i, t] of list) {
      const p = featPos[i], f = Math.min(1, (now - t.t0) / 350), sz = p.size * g * (state.hover === i ? 1.045 : 1);
      if (f < 1) busy = true;
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.uniform3f(U2.uPos, p.x, p.y, p.z); gl.uniform2f(U2.uSize, sz * p.a, sz); gl.uniform1f(U2.uFade, f);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    return busy;
  }

  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);
  gl.uniform1i(U.uTex, 0);

  const FOV = 45 * Math.PI / 180;
  let W = 1, H = 1, dpr = 1, proj, aspect = 1;
  const view = new Float32Array(16), viewProj = new Float32Array(16);
  const port = { pos: [0, 0, 0], size: [1, 1], cell: .1 };

  function resize(w, h, ratio) {
    W = w; H = h; dpr = ratio;
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
    gl.useProgram(prog);
    gl.viewport(0, 0, canvas.width, canvas.height);
    aspect = w / h;
    proj = perspective(FOV, aspect, .1, 90);
    gl.uniformMatrix4fv(U.uProj, false, proj);
    // portrait: fits between the header and the name
    const Hv = 2 * PATH.camHero * Math.tan(FOV / 2), Wv = Hv * aspect;
    let ph = (mobile ? .6 : .84) * Hv;
    const ratioPR = cols / rows;
    if (ph * ratioPR > (mobile ? .98 : .7) * Wv) ph = (mobile ? .98 : .7) * Wv / ratioPR;
    const top = Hv / 2 - Hv * (mobile ? .12 : .075);
    port.size = [ph * ratioPR, ph]; port.cell = ph / rows;
    port.pos = [mobile ? 0 : Wv * .02, top - ph / 2, 0];
    gl.uniform3fv(U.uPortPos, port.pos); gl.uniform2fv(U.uPortSize, port.size); gl.uniform1f(U.uCell, port.cell);
    gl.uniform1f(U.uFogNear, mobile ? 22 : 30); gl.uniform1f(U.uFogFar, mobile ? 44 : 62);
  }

  const eye = [0, 0, 10], tgt = [0, 0, 0];
  function camera(s, morph, mx, my) {
    const z = PATH.camHero - s;
    const b = Math.min(1, morph * 1.15);
    const e = b * b * (3 - 2 * b);
    const lookZ = z - 8;
    eye[0] = mx * .55 * (1 - e) + PATH.x(z) * e + mx * .25 * e;
    eye[1] = my * .32 * (1 - e) + PATH.y(z) * e + my * .15 * e;
    eye[2] = z;
    tgt[0] = port.pos[0] * .4 * (1 - e) + PATH.x(lookZ) * e;
    tgt[1] = port.pos[1] * .5 * (1 - e) + PATH.y(lookZ) * e;
    tgt[2] = (z - PATH.camHero) * (1 - e) + lookZ * e;
    lookAt(eye, tgt, view);
  }

  function render(state) {
    camera(state.s, state.morph, state.mx, state.my);
    if (state.intro >= 1 && !state.lite) stream(state.s, state.target);
    uploadOne();
    gl.useProgram(prog); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniformMatrix4fv(U.uView, false, view);
    gl.uniform1f(U.uIntro, state.intro); gl.uniform1f(U.uMorph, state.morph); gl.uniform1f(U.uHover, state.hover);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, N);
    return drawTiles(state);   // true while something is still fading in
  }

  // picking: project the featured tiles (a few hundred) on the CPU, only when the pointer moves
  function mul(m, x, y, z) { // returns clip coords
    return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], m[3] * x + m[7] * y + m[11] * z + m[15]];
  }
  function pick(px, py, morph) {
    if (morph < .75) return -1;
    let best = -1, bestD = 1e9;
    const f = 1 / Math.tan(FOV / 2);
    for (let i = firstFeat; i < N; i++) {
      const p = featPos[i];
      const v = mul(view, p.x, p.y, p.z);
      const d = -v[2];
      if (d < 1.2 || d > 40) continue;
      const sx = (f / aspect * v[0] / d * .5 + .5) * W, sy = (.5 - f * v[1] / d * .5) * H;
      const hh = p.size * f / d * .5 * H, hw = hh * p.a;
      if (Math.abs(px - sx) < hw / 2 * 1.02 && Math.abs(py - sy) < hh / 2 * 1.02 && d < bestD) { best = i; bestD = d; }
    }
    return best;
  }

  return { gl, resize, render, setTexture, pick, featIndex, count: N, firstFeat, get dpr() { return dpr; } };
}
