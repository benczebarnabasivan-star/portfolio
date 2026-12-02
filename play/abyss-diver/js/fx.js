/* ABYSS DIVER - fx.js
 * Juice: pooled particles (dot / square / ring / bubble / spark), bursts, bubbles, rock debris,
 * floating world texts, decaying screen shake, hit-stop and screen flash.
 *
 * Particles + texts live in WORLD coordinates (drawn by AD.fx.draw inside the game's world pass).
 * Screen effects (shake, flash, hit-stop) run on real time (AD.time), so they keep decaying while
 * the game skips updates (hit-stop, pause) and behave the same on 60 Hz and 120 Hz displays.
 */
(function (AD) {
  'use strict';

  var CAP = 400;            // particle pool size
  var TEXT_CAP = 32;        // floating text pool size
  var MAX_GLOWS = 90;       // glow lights requested per frame
  var TAU = Math.PI * 2;

  var DOT = 0, SQUARE = 1, RING = 2, BUBBLE = 3, SPARK = 4;
  var SHAPES = { dot: DOT, square: SQUARE, ring: RING, bubble: BUBBLE, spark: SPARK };
  var BUBBLE_COLOR = '#c4f1ff';

  function num(v, d) { return (typeof v === 'number' && isFinite(v)) ? v : d; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rnd() { return Math.random(); }
  function isColor(c) { return typeof c === 'string' && c.length > 2; }
  function makeCanvas(w, h) {
    if (AD.util && AD.util.makeCanvas) return AD.util.makeCanvas(w, h);
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
    return c;
  }
  function shade(hex, amt) {
    try { return (AD.util && AD.util.shadeColor) ? AD.util.shadeColor(hex, amt) : hex; } catch (e) { return hex; }
  }

  // ------------------------------------------------------------------ clock (real time)
  var ownClock = 0;
  function now() { return (typeof AD.time === 'number' && isFinite(AD.time)) ? AD.time : ownClock; }

  // ------------------------------------------------------------------ particle pool
  function Particle() {
    this.x = 0; this.y = 0; this.vx = 0; this.vy = 0;
    this.life = 0; this.max = 1; this.delay = 0;
    this.color = '#ffffff'; this.color2 = null;
    this.size = 1; this.gravity = 0; this.drag = 0; this.glow = 0;
    this.shape = DOT; this.grow = 0; this.shrink = true; this.bounce = 0;
    this.phase = 0; this.chk = 0; this.age = 0;
  }
  var pool = [];
  for (var pi = 0; pi < CAP; pi++) pool.push(new Particle());
  var count = 0;       // active particles are pool[0 .. count-1]
  var recycle = 0;     // round-robin victim when the pool is full

  function take() {
    if (count < CAP) return pool[count++];
    var p = pool[recycle];
    recycle = (recycle + 1) % CAP;
    return p;
  }

  // Positional emitter (no allocations) used by every helper.
  function emit(x, y, vx, vy, life, color, size, gravity, drag, glow, shape) {
    var p = take();
    p.x = x; p.y = y; p.vx = vx; p.vy = vy;
    p.life = life > 0.01 ? life : 0.01; p.max = p.life; p.delay = 0; p.age = 0;
    p.color = color; p.color2 = null;
    p.size = size; p.gravity = gravity; p.drag = drag; p.glow = glow;
    p.shape = shape; p.grow = 0; p.shrink = shape === DOT || shape === SQUARE; p.bounce = 0;
    p.phase = rnd() * TAU; p.chk = (rnd() * 4) | 0;
    return p;
  }

  function glowRadius(g, size) {
    if (!g) return 0;
    if (typeof g === 'number' && isFinite(g)) return g > 0 ? g : 0;
    return 5 + size * 3;
  }

  // ------------------------------------------------------------------ cached pixel shapes
  // ringCache[color][radius] -> canvas (2r+1 square), bubbleCache[color][r] -> canvas
  var ringCache = {}, bubbleCache = {}, cacheColors = 0;

  function plotCircle(g, cx, cy, R) {
    if (R <= 0) { g.fillRect(cx, cy, 1, 1); return; }
    var x = R, y = 0, err = 1 - R;
    while (x >= y) {
      g.fillRect(cx + x, cy + y, 1, 1); g.fillRect(cx - x, cy + y, 1, 1);
      g.fillRect(cx + x, cy - y, 1, 1); g.fillRect(cx - x, cy - y, 1, 1);
      g.fillRect(cx + y, cy + x, 1, 1); g.fillRect(cx - y, cy + x, 1, 1);
      g.fillRect(cx + y, cy - x, 1, 1); g.fillRect(cx - y, cy - x, 1, 1);
      y++;
      if (err < 0) err += 2 * y + 1;
      else { x--; err += 2 * (y - x) + 1; }
    }
  }

  function getRing(color, R) {
    var b = ringCache[color];
    if (!b) {
      if (++cacheColors > 96) { ringCache = {}; bubbleCache = {}; cacheColors = 1; }
      b = ringCache[color] = [];
    }
    var c = b[R];
    if (!c) {
      c = makeCanvas(R * 2 + 1, R * 2 + 1);
      var g = c.getContext('2d');
      g.fillStyle = color;
      plotCircle(g, R, R, R);
      if (R >= 9) { // slightly thicker for big shockwaves
        g.globalAlpha = 0.45;
        plotCircle(g, R, R, R - 1);
        g.globalAlpha = 1;
      }
      b[R] = c;
    }
    return c;
  }

  function getBubble(color, r) {
    var b = bubbleCache[color];
    if (!b) {
      if (++cacheColors > 96) { ringCache = {}; bubbleCache = {}; cacheColors = 1; }
      b = bubbleCache[color] = [];
    }
    var c = b[r];
    if (!c) {
      var S = r * 2 + 1;
      c = makeCanvas(S, S);
      var g = c.getContext('2d');
      if (r >= 2) { // faint body
        g.globalAlpha = 0.18;
        g.fillStyle = color;
        g.fillRect(r - (r - 1), r - (r - 2), (r - 1) * 2 + 1, (r - 2) * 2 + 1);
        g.fillRect(r - (r - 2), r - (r - 1), (r - 2) * 2 + 1, (r - 1) * 2 + 1);
        g.globalAlpha = 1;
      }
      g.fillStyle = color;
      if (r === 2) {
        // hand-tuned 5x5 bubble (rounder than the midpoint circle)
        g.fillRect(1, 0, 3, 1); g.fillRect(1, 4, 3, 1);
        g.fillRect(0, 1, 1, 3); g.fillRect(4, 1, 1, 3);
      } else {
        plotCircle(g, r, r, r);
      }
      if (r >= 2) { // specular highlight
        g.fillStyle = '#ffffff';
        g.fillRect(r - 1, r - 1, 1, 1);
        if (r >= 3) g.fillRect(r - 2, r - 1, 1, 1);
      }
      b[r] = c;
    }
    return c;
  }

  // ------------------------------------------------------------------ floating texts
  function FText() {
    this.active = false; this.x = 0; this.y = 0; this.str = ''; this.color = '#ffffff'; this.outline = '#000000';
    this.t = 0; this.life = 1; this.scale = 1; this.rise = 16; this.delay = 0; this.w = 0;
  }
  var texts = [];
  for (var ti = 0; ti < TEXT_CAP; ti++) texts.push(new FText());

  // ------------------------------------------------------------------ screen effects state
  var shakeAmt = 0, shakeDur = 0, shakeEnd = 0;
  var flashColor = '#ffffff', flashAlpha = 0, flashDur = 0, flashEnd = 0;
  var frozenUntil = 0;
  var lastScreenTick = -1;

  function shakeAllowed() {
    var s = AD.save && AD.save.data && AD.save.data.settings;
    return !(s && s.shake === false);
  }

  function currentShake(t) {
    if (shakeDur <= 0) return 0;
    var left = shakeEnd - t;
    if (left <= 0) return 0;
    var k = left / shakeDur;
    return shakeAmt * k * Math.sqrt(k);
  }

  function currentFlash(t) {
    if (flashDur <= 0) return 0;
    var left = flashEnd - t;
    if (left <= 0) return 0;
    var k = left / flashDur;
    return flashAlpha * k * k;
  }

  // Re-randomize shake offsets once per distinct real-time tick.
  function tickScreen() {
    var t = now();
    if (t === lastScreenTick) return;
    lastScreenTick = t;
    var m = currentShake(t);
    if (m < 0.5 || !shakeAllowed()) { FX.shakeX = 0; FX.shakeY = 0; return; }
    var a = rnd() * TAU;
    var mm = m * (0.55 + 0.45 * rnd());
    FX.shakeX = Math.round(Math.cos(a) * mm);
    FX.shakeY = Math.round(Math.sin(a) * mm);
  }

  // ------------------------------------------------------------------ public API
  var FX = {};
  FX.shakeX = 0;
  FX.shakeY = 0;
  FX.CAP = CAP;

  Object.defineProperty(FX, 'frozen', {
    enumerable: true,
    get: function () { var v = frozenUntil - now(); return v > 0 ? v : 0; },
    set: function (v) { v = num(v, 0); frozenUntil = now() + clamp(v, 0, 0.5); }
  });

  // spawn({x,y,vx,vy,life,color,size,gravity,drag,glow,shape, grow,color2,shrink,bounce,delay}) -> particle
  FX.spawn = function (o) {
    if (!o) return null;
    var shape = SHAPES[o.shape] !== undefined ? SHAPES[o.shape] : DOT;
    var size = clamp(num(o.size, shape === BUBBLE ? 1 : 1), 0.5, 48);
    var p = emit(num(o.x, 0), num(o.y, 0), num(o.vx, 0), num(o.vy, 0), num(o.life, 0.5),
      isColor(o.color) ? o.color : (shape === BUBBLE ? BUBBLE_COLOR : '#ffffff'), size,
      num(o.gravity, shape === BUBBLE ? -30 : 0), Math.max(0, num(o.drag, shape === BUBBLE ? 1.6 : 0)),
      glowRadius(o.glow, size), shape);
    if (shape === RING) { p.grow = num(o.grow, 14); p.shrink = false; }
    if (isColor(o.color2)) p.color2 = o.color2;
    if (o.shrink !== undefined) p.shrink = !!o.shrink;
    if (o.bounce) p.bounce = clamp(num(o.bounce, 0.35), 0, 1);
    if (o.delay) p.delay = Math.max(0, num(o.delay, 0));
    return p;
  };

  // burst(x, y, {count, color, colors:[..], speed, life, size, gravity, glow, shape, drag, angle, arc, color2, ring})
  FX.burst = function (x, y, o) {
    o = o || {};
    x = num(x, 0); y = num(y, 0);
    var n = clamp(Math.round(num(o.count, 10)), 0, 160);
    var speed = Math.max(0, num(o.speed, 60));
    var life = Math.max(0.02, num(o.life, 0.5));
    var size = clamp(num(o.size, 2), 0.5, 32);
    var gravity = num(o.gravity, 0);
    var drag = Math.max(0, num(o.drag, 2.5));
    var shape = SHAPES[o.shape] !== undefined ? SHAPES[o.shape] : DOT;
    var colors = (o.colors && o.colors.length) ? o.colors : null;
    var color = isColor(o.color) ? o.color : (colors ? colors[0] : '#ffffff');
    var arc = num(o.arc, TAU), ang0 = num(o.angle, 0);
    var full = arc >= TAU - 0.001;
    var glow = o.glow;
    var color2 = isColor(o.color2) ? o.color2 : null;
    for (var i = 0; i < n; i++) {
      var a = full ? rnd() * TAU : ang0 + (rnd() - 0.5) * arc;
      var sp = speed * (0.3 + 0.7 * Math.sqrt(rnd()));
      var s = size * (0.6 + 0.4 * rnd());
      if (shape !== RING && shape !== BUBBLE) s = Math.max(1, Math.round(s));
      var ca = Math.cos(a), sa = Math.sin(a);
      var col = colors ? colors[(rnd() * colors.length) | 0] : color;
      if (!isColor(col)) col = color;
      var p = emit(x + ca * rnd() * 2, y + sa * rnd() * 2, ca * sp, sa * sp, life * (0.55 + 0.45 * rnd()),
        col, s, gravity, drag, glowRadius(glow, s), shape);
      if (color2) p.color2 = color2;
      if (shape === RING) { p.grow = num(o.grow, speed * life * 0.5); p.shrink = false; }
      if (shape === BUBBLE) { p.gravity = num(o.gravity, -30); }
    }
    if (o.ring) {
      var rp = emit(x, y, 0, 0, Math.max(0.18, life * 0.6), isColor(o.ringColor) ? o.ringColor : color, 2, 0, 0, 0, RING);
      rp.grow = num(o.ringSize, speed * 0.28 + 4);
    }
    return n;
  };

  // bubbles(x, y, n, spread) - tiny wobbling bubbles that rise and pop
  FX.bubbles = function (x, y, n, spread) {
    x = num(x, 0); y = num(y, 0);
    n = clamp(Math.round(num(n, 4)), 0, 48);
    spread = Math.max(0, num(spread, 4));
    for (var i = 0; i < n; i++) {
      var q = rnd();
      var r = q < 0.62 ? 1 : (q < 0.9 ? 2 : 3);
      emit(x + (rnd() * 2 - 1) * spread, y + (rnd() * 2 - 1) * spread,
        (rnd() - 0.5) * 14, -(6 + rnd() * 20), 0.7 + rnd() * 1.2,
        rnd() < 0.2 ? '#eafcff' : BUBBLE_COLOR, r, -26 - rnd() * 22, 1.4, 0, BUBBLE);
    }
  };

  // debris(x, y, rockColor, n) - rock chips flung out, falling with gravity, bouncing off tiles
  var debrisShades = {};
  FX.debris = function (x, y, rockColor, n) {
    x = num(x, 0); y = num(y, 0);
    n = clamp(Math.round(num(n, 6)), 0, 48);
    var base = isColor(rockColor) ? rockColor : '#7a6a58';
    var sh = debrisShades[base];
    if (!sh) {
      sh = debrisShades[base] = [base, shade(base, -0.38), shade(base, 0.28), shade(base, -0.6)];
    }
    for (var i = 0; i < n; i++) {
      var a = -Math.PI / 2 + (rnd() - 0.5) * Math.PI * 1.5;
      var sp = 35 + rnd() * 95;
      var big = rnd() < 0.35;
      var p = emit(x + (rnd() - 0.5) * 7, y + (rnd() - 0.5) * 7, Math.cos(a) * sp, Math.sin(a) * sp,
        0.55 + rnd() * 0.65, sh[(rnd() * 3) | 0], big ? 2 : 1, 340, 0.6, 0, SQUARE);
      p.shrink = false;
      p.bounce = 0.38;
      if (big && rnd() < 0.5) p.color2 = sh[3];
    }
    // dust puff
    var puffs = Math.min(4, 1 + (n >> 2));
    for (var j = 0; j < puffs; j++) {
      var pa = rnd() * TAU, ps = 6 + rnd() * 14;
      var dp = emit(x + (rnd() - 0.5) * 6, y + (rnd() - 0.5) * 6, Math.cos(pa) * ps, Math.sin(pa) * ps - 4,
        0.35 + rnd() * 0.25, sh[2], 3 + ((rnd() * 2) | 0), -6, 4, 0, DOT);
      dp.color2 = sh[0];
    }
  };

  // text(x, y, str, color, opts) - floating world text ("+5", "x4 CHAIN!")
  // opts: { scale (1), big (scale 2 + longer), life (0.9 s), rise (px), outline (hex | null), delay (s) }
  FX.text = function (x, y, str, color, opts) {
    opts = opts || {};
    if (str === undefined || str === null) return null;
    str = String(str);
    if (!str.length) return null;
    x = num(x, 0); y = num(y, 0);
    var slot = null, oldest = null, oldK = -1;
    for (var i = 0; i < TEXT_CAP; i++) {
      var t = texts[i];
      if (!t.active) { slot = t; break; }
      var k = t.t / t.life;
      if (k > oldK) { oldK = k; oldest = t; }
    }
    if (!slot) slot = oldest;
    var big = !!opts.big;
    var scale = clamp(Math.round(num(opts.scale, big ? 2 : 1)), 1, 4);
    color = isColor(color) ? color : '#ffffff';
    // avoid stacking on a fresh text at the same spot
    for (var guard = 0; guard < 4; guard++) {
      var moved = false;
      for (var j = 0; j < TEXT_CAP; j++) {
        var u = texts[j];
        if (!u.active || u === slot || u.t > 0.35) continue;
        if (Math.abs(u.x - x) < 18 && Math.abs(u.y - y) < 9 * u.scale) { y = u.y - 9 * Math.max(scale, u.scale); moved = true; }
      }
      if (!moved) break;
    }
    slot.active = true;
    slot.x = x; slot.y = y; slot.str = str; slot.color = color;
    slot.outline = opts.outline === null ? null : (isColor(opts.outline) ? opts.outline : shade(color, -0.82));
    slot.scale = scale;
    slot.life = Math.max(0.2, num(opts.life, big ? 1.3 : 0.9));
    slot.rise = num(opts.rise, big ? 22 : 16);
    slot.delay = Math.max(0, num(opts.delay, 0));
    slot.t = 0;
    slot.w = AD.font ? AD.font.measure(str, scale) : str.length * 6 * scale;
    return slot;
  };

  // shake(amount px, time s) - decaying; the strongest active shake wins
  FX.shake = function (amount, time) {
    amount = clamp(num(amount, 2), 0, 24);
    time = clamp(num(time, 0.25), 0.02, 3);
    var t = now();
    if (amount >= currentShake(t)) {
      shakeAmt = amount; shakeDur = time; shakeEnd = t + time;
    }
  };

  // flash(color, time, alpha?) - full-screen flash, fades out
  FX.flash = function (color, time, alpha) {
    time = clamp(num(time, 0.15), 0.02, 3);
    alpha = clamp(num(alpha, 0.55), 0, 1);
    var t = now();
    if (alpha >= currentFlash(t)) {
      flashColor = isColor(color) ? color : '#ffffff';
      flashAlpha = alpha; flashDur = time; flashEnd = t + time;
    }
  };

  // hitstop(sec) - game skips updates while AD.fx.frozen > 0 (decays on real time)
  FX.hitstop = function (sec) {
    sec = clamp(num(sec, 0.06), 0, 0.3);
    var t = now();
    if (t + sec > frozenUntil) frozenUntil = t + sec;
  };

  // ------------------------------------------------------------------ extras (optional helpers)
  // ring(x, y, color, radius, life) - expanding pixel shockwave ring
  FX.ring = function (x, y, color, radius, life) {
    var p = emit(num(x, 0), num(y, 0), 0, 0, Math.max(0.05, num(life, 0.3)), isColor(color) ? color : '#ffffff', 1, 0, 0, 0, RING);
    p.grow = Math.max(1, num(radius, 16));
    p.shrink = false;
    return p;
  };

  // trail(x, y, color) - one tiny trail puff (torpedo wakes etc.)
  FX.trail = function (x, y, color) {
    x = num(x, 0); y = num(y, 0);
    if (rnd() < 0.6) {
      emit(x + (rnd() - 0.5) * 2, y + (rnd() - 0.5) * 2, (rnd() - 0.5) * 6, -4 - rnd() * 8, 0.35 + rnd() * 0.4,
        BUBBLE_COLOR, 1, -20, 2, 0, BUBBLE);
    } else {
      var p = emit(x, y, (rnd() - 0.5) * 4, (rnd() - 0.5) * 4, 0.18 + rnd() * 0.12, isColor(color) ? color : '#fff3b0', 2, 0, 3, 0, DOT);
      p.color2 = '#ffffff';
    }
  };

  // explosion(x, y, size (1..3), color) - layered torpedo/enemy pop
  FX.explosion = function (x, y, size, color) {
    x = num(x, 0); y = num(y, 0);
    size = clamp(num(size, 1), 0.5, 4);
    var c = isColor(color) ? color : '#ffb347';
    FX.burst(x, y, { count: Math.round(5 * size), colors: ['#ffffff', '#fff6c2'], speed: 70 * size, life: 0.22, size: 1, shape: 'spark', drag: 5, glow: 6 });
    FX.burst(x, y, { count: Math.round(9 * size), colors: [c, shade(c, 0.35), '#fff1a8'], speed: 45 * size, life: 0.42, size: 2 + size, drag: 4.5, color2: shade(c, -0.35), glow: true });
    FX.ring(x, y, shade(c, 0.5), 7 + 7 * size, 0.28);
    FX.bubbles(x, y, Math.round(3 * size), 3 * size);
    if (AD.light && AD.light.glow) AD.light.glow(x, y, 20 + 14 * size, c, 0.7);
  };

  FX.count = function () { return count; };

  FX.clear = function () {
    count = 0;
    recycle = 0;
    for (var i = 0; i < TEXT_CAP; i++) texts[i].active = false;
    shakeAmt = 0; shakeDur = 0; shakeEnd = 0;
    flashAlpha = 0; flashDur = 0; flashEnd = 0;
    frozenUntil = 0;
    FX.shakeX = 0; FX.shakeY = 0;
  };

  // ------------------------------------------------------------------ update
  var worldBroken = false;
  function solidAt(W, x, y) {
    if (worldBroken) return false;
    try { return !!W.isSolidAt(x, y); } catch (e) { worldBroken = true; return false; }
  }

  function kill(i) {
    var last = count - 1;
    if (i !== last) { var tmp = pool[i]; pool[i] = pool[last]; pool[last] = tmp; }
    count = last;
  }

  FX.update = function (dt) {
    dt = num(dt, 0);
    if (dt <= 0) { tickScreen(); return; }
    if (dt > 0.1) dt = 0.1;
    ownClock += dt;
    tickScreen();
    if (FX.frozen > 0) return;           // hit-stop: the impact frame holds still

    var W = AD.game && AD.game.world;
    var hasWorld = !!(W && typeof W.isSolidAt === 'function') && !worldBroken;
    var camY = (AD.cam && isFinite(AD.cam.y)) ? AD.cam.y : 0;
    var vh = (AD.view && AD.view.h) || 400;
    var killTop = camY - 320, killBot = camY + vh + 320;

    var i = 0;
    while (i < count) {
      var p = pool[i];
      if (p.delay > 0) { p.delay -= dt; i++; continue; }
      p.life -= dt;
      p.age += dt;
      if (p.life <= 0) {
        if (p.shape === BUBBLE && p.size >= 2 && count < CAP - 6) {
          var bx = p.x, by = p.y, bc = p.color, br = p.size;
          kill(i);
          popBubble(bx, by, bc, br);
          continue;
        }
        kill(i);
        continue;
      }
      if (p.drag > 0) { var k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; }
      p.vy += p.gravity * dt;
      var nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;

      if (hasWorld) {
        if (p.shape === BUBBLE) {
          if (--p.chk <= 0) {
            p.chk = 4;
            if (solidAt(W, nx, ny - p.size - 1)) {
              var qx = p.x, qy = p.y, qc = p.color, qr = p.size;
              kill(i);
              popBubble(qx, qy, qc, qr);
              continue;
            }
          }
        } else if (p.bounce > 0 && solidAt(W, nx, ny)) {
          if (!solidAt(W, p.x, ny)) { p.vx = -p.vx * p.bounce; nx = p.x; }
          else if (!solidAt(W, nx, p.y)) { p.vy = -p.vy * p.bounce; p.vx *= 0.7; ny = p.y; }
          else { p.vx = -p.vx * p.bounce; p.vy = -p.vy * p.bounce; nx = p.x; ny = p.y; }
          if (Math.abs(p.vy) < 12 && p.gravity > 0) p.life = Math.min(p.life, 0.25);
        }
      }
      p.x = nx; p.y = ny;
      if (ny < killTop || ny > killBot || !(ny === ny)) { kill(i); continue; }
      i++;
    }

    for (var t = 0; t < TEXT_CAP; t++) {
      var tx = texts[t];
      if (!tx.active) continue;
      if (tx.delay > 0) { tx.delay -= dt; continue; }
      tx.t += dt;
      if (tx.t >= tx.life) tx.active = false;
    }
  };

  function popBubble(x, y, color, r) {
    // 4 tiny droplets + a 1-frame ring
    var s = 18 + r * 6;
    emit(x - r, y, -s, 0, 0.1, color, 1, 0, 6, 0, DOT);
    emit(x + r, y, s, 0, 0.1, color, 1, 0, 6, 0, DOT);
    emit(x, y - r, 0, -s, 0.1, color, 1, 0, 6, 0, DOT);
    emit(x, y + r, 0, s, 0.1, color, 1, 0, 6, 0, DOT);
    if (r >= 2) { var p = emit(x, y, 0, 0, 0.09, color, r, 0, 0, 0, RING); p.grow = 2; p.shrink = false; }
  }

  // ------------------------------------------------------------------ draw (world coords)
  function smoothstep(a, b, v) {
    var t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function easeOutBack(t) {
    t = clamp(t, 0, 1);
    var c1 = 1.70158, c3 = c1 + 1, u = t - 1;
    return 1 + c3 * u * u * u + c1 * u * u;
  }

  FX.draw = function (ctx) {
    if (!ctx) return;
    tickScreen();
    var camY = (AD.cam && isFinite(AD.cam.y)) ? AD.cam.y : 0;
    var vh = (AD.view && AD.view.h) || 400;
    var top = camY - 48, bot = camY + vh + 48;
    var L = AD.light;
    var dark = (L && typeof L.darkness === 'number') ? L.darkness : 0;
    var glowK = smoothstep(0.12, 0.6, dark);
    var canGlow = glowK > 0.02 && L && typeof L.glow === 'function';
    var glows = 0;
    var baseAlpha = ctx.globalAlpha;
    var lastFill = null;

    for (var i = 0; i < count; i++) {
      var p = pool[i];
      if (p.delay > 0 || p.y < top || p.y > bot) continue;
      var lf = p.life / p.max;                      // 1 -> 0 over the particle's life
      var sh = p.shape;
      var a;
      if (sh === RING) a = lf;
      else if (sh === BUBBLE) a = lf < 0.15 ? lf / 0.15 : 1;
      else a = lf < 0.35 ? lf / 0.35 : 1;
      if (a <= 0.02) continue;
      var col = (p.color2 && lf < 0.65) ? p.color2 : p.color;
      var ix = Math.round(p.x), iy = Math.round(p.y);
      ctx.globalAlpha = baseAlpha * a;

      if (sh === DOT || sh === SQUARE) {
        var s = p.shrink ? Math.round(p.size * (0.35 + 0.65 * Math.sqrt(lf))) : Math.round(p.size);
        if (s < 1) s = 1;
        if (col !== lastFill) { ctx.fillStyle = col; lastFill = col; }
        if (s === 1) ctx.fillRect(ix, iy, 1, 1);
        else if (sh === SQUARE || s === 2) { var hs = s >> 1; ctx.fillRect(ix - hs, iy - hs, s, s); }
        else { // rounded blob
          var h2 = s >> 1;
          ctx.fillRect(ix - h2, iy - h2 + 1, s, s - 2);
          ctx.fillRect(ix - h2 + 1, iy - h2, s - 2, s);
        }
      } else if (sh === SPARK) {
        if (col !== lastFill) { ctx.fillStyle = col; lastFill = col; }
        var spd = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
        var len = spd > 1 ? Math.min(5, 1 + spd * 0.035) : 1;
        var dx = spd > 1 ? p.vx / spd : 0, dy = spd > 1 ? p.vy / spd : 0;
        for (var k = 0; k < len; k++) ctx.fillRect(Math.round(p.x - dx * k), Math.round(p.y - dy * k), 1, 1);
      } else if (sh === RING) {
        var prog = 1 - lf;
        var inv = 1 - prog;
        var R = Math.round(p.size + p.grow * (1 - inv * inv * inv));
        if (R > 64) R = 64;
        if (R < 0) R = 0;
        ctx.drawImage(getRing(col, R), ix - R, iy - R);
      } else if (sh === BUBBLE) {
        var r = p.size < 1.5 ? 1 : (p.size < 2.5 ? 2 : 3);
        var wob = Math.sin(p.phase + p.age * (8 - r * 1.5)) * (0.45 + r * 0.45);
        ctx.drawImage(getBubble(col, r), Math.round(p.x + wob) - r, iy - r);
      }

      if (canGlow && p.glow > 0 && glows < MAX_GLOWS) {
        glows++;
        L.glow(p.x, p.y, p.glow * (0.55 + 0.45 * lf), col, 0.55 * a * glowK);
      }
    }
    ctx.globalAlpha = baseAlpha;
    drawTexts(ctx, camY, vh, baseAlpha);
  };

  function drawTexts(ctx, camY, vh, baseAlpha) {
    if (!AD.font || typeof AD.font.draw !== 'function') return;
    var PW = (AD.CONST && AD.CONST.W) || 240;
    for (var i = 0; i < TEXT_CAP; i++) {
      var tx = texts[i];
      if (!tx.active || tx.delay > 0) continue;
      var k = tx.t / tx.life;
      var up = tx.rise * easeOutBack(tx.t / 0.32);
      if (tx.t > 0.32) up += (tx.t - 0.32) * 7;
      var y = tx.y - up;
      if (y < camY - 40 || y > camY + vh + 40) continue;
      var alpha = k > 0.68 ? (1 - k) / 0.32 : 1;
      if (alpha <= 0.02) continue;
      var half = tx.w / 2;
      var x = tx.x;
      if (half * 2 + 4 >= PW) x = PW / 2;
      else x = clamp(x, half + 2, PW - 2 - half);
      var col = tx.t < 0.05 ? '#ffffff' : tx.color;
      AD.font.draw(ctx, tx.str, Math.round(x), Math.round(y - 4 * tx.scale), {
        color: col, align: 'center', outline: tx.outline, scale: tx.scale, alpha: alpha * baseAlpha
      });
    }
  }

  // drawScreen(ctx) - canvas coords: screen flash
  FX.drawScreen = function (ctx) {
    if (!ctx) return;
    tickScreen();
    var a = currentFlash(now());
    if (a <= 0.01) return;
    var v = AD.view || { w: 240, h: 400 };
    var pa = ctx.globalAlpha;
    ctx.globalAlpha = a;
    ctx.fillStyle = flashColor;
    ctx.fillRect(0, 0, v.w, v.h);
    ctx.globalAlpha = pa;
  };

  AD.fx = FX;
})(window.AD = window.AD || {});
