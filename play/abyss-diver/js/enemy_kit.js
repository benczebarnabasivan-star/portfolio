/* ABYSS DIVER - enemy_kit.js
 * Shared creature toolkit (extracted from the enemies_b.js framework):
 *  - pixel Grid painter (shaded balls, lines, auto-outline, rotation) -> pixel-string sprites (palette swaps work)
 *  - defineB(type, def): registration wrapper. Creatures move themselves (selfMove), handle their own contact
 *    damage (customContact), scale HP +50%/endless tier in init, flash on hit, and can BLOCK hits
 *    (e.intangible / e.armored -> onHit returns false and restores hp).
 *  - world helpers (attach to floor/wall/ceiling, moveBy, probe, rayClear), player contact helpers, fx/sfx/light shims.
 * Exported as AD.EK for enemies_a.js / enemies_b.js.
 */
(function (AD) {
  'use strict';

  AD.ENEMIES = AD.ENEMIES || {};
  if (!AD.defineEnemy) AD.defineEnemy = function (t, d) { d.type = t; AD.ENEMIES[t] = d; };

  var U = AD.util;
  var TAU = Math.PI * 2;
  var TILE = 8;
  var NOHIT = { hitX: false, hitY: false };

  // ================================================================== generic helpers
  function num(v, d) { return (typeof v === 'number' && isFinite(v)) ? v : d; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function frac(v) { return v - Math.floor(v); }

  function tierOf(e, game) {
    if (typeof e.tier !== 'number' || !isFinite(e.tier)) e.tier = Math.max(0, num(game && game.tier, 0));
    return e.tier;
  }
  // global speed multiplier (1 + 0.12 * tier)
  function sm(e, game) {
    var s = game && game.speedMult;
    return (typeof s === 'number' && isFinite(s) && s > 0) ? s : 1 + 0.12 * tierOf(e, game);
  }
  function ptr(game) {
    var p = game && game.player;
    return (p && p.alive !== false && isFinite(p.x) && isFinite(p.y)) ? p : null;
  }
  function dist(ax, ay, bx, by) { var dx = bx - ax, dy = by - ay; return Math.sqrt(dx * dx + dy * dy); }

  // per-enemy deterministic random (LCG seeded from spawn position + type)
  function rnd(e) {
    e.seed = (Math.imul(e.seed >>> 0, 1664525) + 1013904223) >>> 0;
    return e.seed / 4294967296;
  }

  // ---- world access (all guarded; enemies still behave without a world)
  function world(game) { return game && game.world ? game.world : null; }
  function solid(game, x, y) {
    var w = world(game);
    return !!(w && w.isSolidAt && w.isSolidAt(x, y));
  }
  function moveBy(e, dx, dy, game) {
    if (!isFinite(dx)) dx = 0;
    if (!isFinite(dy)) dy = 0;
    var w = world(game);
    if (w && w.moveRect) {
      var r = w.moveRect(e, dx, dy);
      return r || NOHIT;
    }
    e.x += dx; e.y += dy;
    return NOHIT;
  }
  function rayClear(game, x0, y0, x1, y1) {
    var w = world(game);
    if (!w || !w.rayClear) return true;
    return !!w.rayClear(x0, y0, x1, y1);
  }
  function rectSolid(game, x, y, w, h) {
    var wd = world(game);
    if (!wd) return false;
    if (wd.rectHitsSolid) return !!wd.rectHitsSolid(x, y, w, h);
    return solid(game, x - w / 2, y - h / 2) || solid(game, x + w / 2 - 1, y - h / 2) ||
      solid(game, x - w / 2, y + h / 2 - 1) || solid(game, x + w / 2 - 1, y + h / 2 - 1);
  }
  // distance (px) to the first solid pixel along a direction, or -1
  function probe(game, x, y, dx, dy, max) {
    for (var d = 0; d <= max; d++) if (solid(game, x + dx * d, y + dy * d)) return d;
    return -1;
  }
  // push a spawn that overlaps rock out into water (prefers up, then sideways)
  var UNSTICK = [[0, -2], [0, -4], [-3, 0], [3, 0], [0, -6], [-5, -2], [5, -2], [0, 3], [-7, 0], [7, 0], [0, -9], [0, 6], [-9, -4], [9, -4], [0, -12]];
  function unstick(e, game) {
    if (!world(game) || !rectSolid(game, e.x, e.y, e.w, e.h)) return;
    for (var i = 0; i < UNSTICK.length; i++) {
      var nx = e.x + UNSTICK[i][0], ny = e.y + UNSTICK[i][1];
      if (!rectSolid(game, nx, ny, e.w, e.h)) { e.x = nx; e.y = ny; return; }
    }
  }
  // Find the surface the enemy sits on and snap to it. pref: 'floor' | 'wall' | 'ceiling'
  // Sets e.surf ('floor'|'wall'|'ceiling'|'none') and e.side (-1 wall on the left, 1 wall on the right).
  function attach(e, game, pref, reach) {
    e.surf = 'none';
    e.side = 0;
    if (!world(game)) return;
    reach = reach || 18;
    unstick(e, game);
    var hw = e.w / 2, hh = e.h / 2;
    var dDown = probe(game, e.x, e.y + hh, 0, 1, reach);
    var dUp = probe(game, e.x, e.y - hh, 0, -1, reach);
    var dL = probe(game, e.x - hw, e.y, -1, 0, reach);
    var dR = probe(game, e.x + hw, e.y, 1, 0, reach);
    var order = pref === 'wall' ? ['wall', 'floor', 'ceiling'] : (pref === 'ceiling' ? ['ceiling', 'wall', 'floor'] : ['floor', 'wall', 'ceiling']);
    for (var i = 0; i < order.length; i++) {
      var k = order[i];
      if (k === 'floor' && dDown >= 0) {
        var fy = e.y + hh + dDown;
        e.y = Math.floor(fy / TILE) * TILE - hh;
        e.surf = 'floor';
        return;
      }
      if (k === 'ceiling' && dUp >= 0) {
        var cy = e.y - hh - dUp;
        e.y = (Math.floor(cy / TILE) + 1) * TILE + hh;
        e.surf = 'ceiling';
        return;
      }
      if (k === 'wall' && (dL >= 0 || dR >= 0)) {
        if (dL >= 0 && (dR < 0 || dL <= dR)) {
          var lx = e.x - hw - dL;
          e.x = (Math.floor(lx / TILE) + 1) * TILE + hw;
          e.side = -1;
        } else {
          var rx = e.x + hw + dR;
          e.x = Math.floor(rx / TILE) * TILE - hw;
          e.side = 1;
        }
        e.surf = 'wall';
        return;
      }
    }
  }

  // ---- player interaction
  function overlapP(p, x, y, w, h) {
    return Math.abs(p.x - x) * 2 < (w + num(p.w, 14)) && Math.abs(p.y - y) * 2 < (h + num(p.h, 9));
  }
  function circleHitsP(p, x, y, r) {
    var hw = num(p.w, 14) / 2, hh = num(p.h, 9) / 2;
    var dx = Math.max(Math.abs(x - p.x) - hw, 0), dy = Math.max(Math.abs(y - p.y) - hh, 0);
    return dx * dx + dy * dy < r * r;
  }
  // deal damage to the player (returns true if the hit went through)
  function hurtP(game, amount, fx, fy) {
    var p = ptr(game);
    if (!p || !game.damagePlayer) return false;
    if (p.iframes > 0) return false;
    if (game.state && game.state !== 'play') return false;
    game.damagePlayer(amount || 1, fx, fy);
    return true;
  }
  function contactRect(e, game, x, y, w, h) {
    var p = ptr(game);
    if (p && overlapP(p, x, y, w, h)) return hurtP(game, e.def ? (e.def.dmg || 1) : 1, x, y);
    return false;
  }
  function contactCircle(e, game, x, y, r) {
    var p = ptr(game);
    if (p && circleHitsP(p, x, y, r)) return hurtP(game, e.def ? (e.def.dmg || 1) : 1, x, y);
    return false;
  }
  function shoot(game, x, y, vx, vy, o) {
    if (game && typeof game.spawnEnemyShot === 'function') return game.spawnEnemyShot(x, y, vx, vy, o);
    return null;
  }

  // ---- presentation helpers (all optional modules guarded)
  function onScreen(x, y, pad) {
    var cy = AD.cam ? num(AD.cam.y, 0) : 0;
    var vh = AD.view ? num(AD.view.h, 400) : 400;
    return y > cy - pad && y < cy + vh + pad;
  }
  var sfxLast = {};
  function sfx(name, vol, pitch, x, y, minGap) {
    if (!AD.audio || typeof AD.audio.sfx !== 'function') return;
    if (x !== undefined && !onScreen(x, y, 8)) return;
    var now = num(AD.time, 0);
    var last = sfxLast[name];
    if (last !== undefined && now >= last && now - last < (minGap || 0.06)) return;
    sfxLast[name] = now;
    AD.audio.sfx(name, { vol: vol === undefined ? 1 : vol, pitch: pitch === undefined ? 1 : pitch });
  }
  function burst(x, y, count, colors, speed, life, size, gravity, glow) {
    if (!AD.fx || typeof AD.fx.burst !== 'function') return;
    AD.fx.burst(x, y, { count: count, colors: colors, color: colors[0], speed: speed, life: life, size: size, gravity: gravity || 0, glow: !!glow });
  }
  function spark(x, y, vx, vy, life, color, size, shape, glow, gravity, drag) {
    if (!AD.fx || typeof AD.fx.spawn !== 'function') return;
    AD.fx.spawn({ x: x, y: y, vx: vx, vy: vy, life: life, color: color, size: size || 1, gravity: gravity || 0,
      drag: drag === undefined ? 1.5 : drag, glow: !!glow, shape: shape || 'dot' });
  }
  function bubbles(x, y, n, spread) {
    if (AD.fx && typeof AD.fx.bubbles === 'function') AD.fx.bubbles(x, y, n, spread);
  }
  function debris(x, y, color, n) {
    if (AD.fx && typeof AD.fx.debris === 'function') AD.fx.debris(x, y, color, n);
  }
  function shake(a, t) {
    if (AD.fx && typeof AD.fx.shake === 'function') {
      if (AD.save && AD.save.data && AD.save.data.settings && AD.save.data.settings.shake === false) return;
      AD.fx.shake(a, t);
    }
  }
  function glow(x, y, r, color, a) {
    if (AD.light && typeof AD.light.glow === 'function' && r > 0 && a > 0) AD.light.glow(x, y, r, color, Math.min(1, a));
  }
  function lightAt(x, y, r, i) {
    if (AD.light && typeof AD.light.add === 'function' && r > 0 && i > 0) AD.light.add(x, y, r, Math.min(1, i));
  }

  // ---- sprite drawing with hit flash + endless-tier hue shift
  var PAL = {};        // sprite name -> base palette (for tier variants)
  var tierCache = {};
  var TIER_HUE = [0, 34, -40, 70, -80, 120, 180, -150];
  function tierPal(name, tier) {
    var base = PAL[name];
    if (!base || !(tier > 0)) return null;
    var t = Math.floor(tier) % TIER_HUE.length;
    if (t === 0) return null;
    var k = name + '|' + t;
    var c = tierCache[k];
    if (c) return c;
    c = {};
    for (var ch in base) {
      if (!Object.prototype.hasOwnProperty.call(base, ch)) continue;
      c[ch] = (ch === 'o' || ch === 'W' || ch === 'k') ? base[ch] : U.hueShift(base[ch], TIER_HUE[t]);
    }
    tierCache[k] = c;
    return c;
  }
  var DOPT = { flipX: false, flipY: false, alpha: 1, rot: 0, scale: 1, palette: null, key: null, white: false, tint: null };
  function spr(ctx, e, name, frame, x, y, flipX, flipY, rot, alpha, scale) {
    var o = DOPT;
    o.flipX = !!flipX;
    o.flipY = !!flipY;
    o.rot = rot || 0;
    o.alpha = alpha === undefined ? 1 : alpha;
    o.scale = scale || 1;
    o.white = !!(e && e.flash > 0);
    o.tint = null;
    o.palette = null;
    o.key = null;
    if (!o.white && e && e.tier > 0) {
      var p = tierPal(name, e.tier);
      if (p) { o.palette = p; o.key = 'tier' + (Math.floor(e.tier) % TIER_HUE.length); }
    }
    AD.sprites.draw(ctx, name, frame, x, y, o);
  }
  function px(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }

  // ================================================================== pixel grid painter
  // Sprites are painted into a char grid, auto-outlined, then registered as pixel-string sprites.
  function Grid(w, h) {
    this.w = w; this.h = h;
    this.p = new Array(w * h);
    for (var i = 0; i < w * h; i++) this.p[i] = '.';
  }
  Grid.prototype.set = function (x, y, c) {
    x = Math.floor(x); y = Math.floor(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.p[y * this.w + x] = c;
    return this;
  };
  Grid.prototype.get = function (x, y) {
    x = Math.floor(x); y = Math.floor(y);
    return (x >= 0 && y >= 0 && x < this.w && y < this.h) ? this.p[y * this.w + x] : '.';
  };
  Grid.prototype.filled = function (x, y) { return this.get(x, y) !== '.'; };
  Grid.prototype.rect = function (x, y, w, h, c) {
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) this.set(x + i, y + j, c);
    return this;
  };
  Grid.prototype.line = function (x0, y0, x1, y1, c) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx + dy;
    for (var guard = 0; guard < 200; guard++) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      var e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
    return this;
  };
  Grid.prototype.ell = function (cx, cy, rx, ry, c, clip) {
    for (var y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
      for (var x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        var dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1 && (!clip || clip(x, y))) this.set(x, y, c);
      }
    }
    return this;
  };
  // shaded ellipsoid lit from the top-left. ramp = string of palette chars dark -> light
  var LX = -0.49, LY = -0.69, LZ = 0.53;
  Grid.prototype.ball = function (cx, cy, rx, ry, ramp, clip, bias) {
    var n = ramp.length;
    bias = bias || 0;
    for (var y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
      for (var x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        var dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        var d = dx * dx + dy * dy;
        if (d > 1 || (clip && !clip(x, y))) continue;
        var nz = Math.sqrt(1 - d);
        var dot = dx * LX + dy * LY + nz * LZ;
        var t = (dot + 0.25 + bias) / 1.2;
        var idx = clamp(Math.floor(t * n), 0, n - 1);
        this.set(x, y, ramp.charAt(idx));
      }
    }
    return this;
  };
  // outline every empty pixel that touches a body pixel (4-neighbourhood)
  Grid.prototype.outline = function (c, diag) {
    var w = this.w, h = this.h, src = this.p.slice();
    function body(x, y) {
      if (x < 0 || y < 0 || x >= w || y >= h) return false;
      var v = src[y * w + x];
      return v !== '.' && v !== c;
    }
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        if (src[y * w + x] !== '.') continue;
        if (body(x - 1, y) || body(x + 1, y) || body(x, y - 1) || body(x, y + 1) ||
          (diag && (body(x - 1, y - 1) || body(x + 1, y - 1) || body(x - 1, y + 1) || body(x + 1, y + 1)))) {
          this.p[y * w + x] = c;
        }
      }
    }
    return this;
  };
  // recolor pixels: fn(x, y, ch) -> new char (or undefined to keep)
  Grid.prototype.map = function (fn) {
    for (var y = 0; y < this.h; y++) {
      for (var x = 0; x < this.w; x++) {
        var i = y * this.w + x;
        var r = fn(x, y, this.p[i]);
        if (r !== undefined) this.p[i] = r;
      }
    }
    return this;
  };
  Grid.prototype.clone = function () { var g = new Grid(this.w, this.h); g.p = this.p.slice(); return g; };
  Grid.prototype.mirrorX = function () { // copy left half onto the right half
    for (var y = 0; y < this.h; y++) {
      for (var x = 0; x < Math.floor(this.w / 2); x++) this.p[y * this.w + (this.w - 1 - x)] = this.p[y * this.w + x];
    }
    return this;
  };
  // nearest-neighbour rotation around (cx, cy) of this grid into a W x H grid (pivot = its centre).
  // flipV mirrors the source vertically first (keeps bellies down when facing left).
  Grid.prototype.rotate = function (a, W, H, cx, cy, flipV) {
    var out = new Grid(W, H), ca = Math.cos(a), sa = Math.sin(a);
    for (var y = 0; y < H; y++) {
      for (var x = 0; x < W; x++) {
        var qx = x + 0.5 - W / 2, qy = y + 0.5 - H / 2;
        var sx = qx * ca + qy * sa, sy = -qx * sa + qy * ca;
        if (flipV) sy = -sy;
        var v = this.get(Math.floor(sx + cx), Math.floor(sy + cy));
        if (v !== '.') out.p[y * W + x] = v;
      }
    }
    return out;
  };
  Grid.prototype.rows = function () {
    var out = [];
    for (var y = 0; y < this.h; y++) out.push(this.p.slice(y * this.w, (y + 1) * this.w).join(''));
    return out;
  };
  // shift a char along a ramp string by k steps (keeps chars not in the ramp)
  function rampStep(ramp, ch, k) {
    var i = ramp.indexOf(ch);
    if (i < 0) return ch;
    return ramp.charAt(clamp(i + k, 0, ramp.length - 1));
  }
  function noise(x, y, s) { return AD.hash(x | 0, y | 0, s | 0) / 4294967296; }

  function defPix(name, w, h, palette, frames, ox, oy) {
    PAL[name] = palette;
    var spec = { w: w, h: h, palette: palette, frames: frames };
    if (ox !== undefined) spec.ox = ox;
    if (oy !== undefined) spec.oy = oy;
    AD.sprites.define(name, spec);
  }

  var DIRS = 16;
  function dirIndex(a) {
    var i = Math.round(a / (TAU / DIRS));
    return ((i % DIRS) + DIRS) % DIRS;
  }
  // 16-direction rotation set: frames laid out as dir * anim + animFrame
  function rotFrames(srcGrids, size, cx, cy, outlineCh) {
    var frames = [];
    for (var d = 0; d < DIRS; d++) {
      var a = d * TAU / DIRS;
      var flip = Math.cos(a) < -0.01;
      for (var f = 0; f < srcGrids.length; f++) {
        frames.push(srcGrids[f].rotate(a, size, size, cx, cy, flip).outline(outlineCh).rows());
      }
    }
    return frames;
  }

  // ================================================================== enemy registration wrapper
  var TYPE_CODE = 0;
  function defineB(type, d) {
    var userInit = d.init, userUpdate = d.update, userDraw = d.draw, userLight = d.light;
    var code = ++TYPE_CODE;
    var baseHp = d.hp || 1;
    d.sprite = d.sprite || ('enemy_' + type);
    d.dmg = d.dmg || 1;
    d.place = d.place || 'swim';
    d.pearls = d.pearls || [1, 2];
    d.stompable = false;
    d.contact = false;           // contact handled inside update (see header)
    d.customContact = true;
    d.selfMove = true;
    var drawPad = d.drawPad || 48;

    function init(e, game) {
      e._ib = true;
      e.type = e.type || type;
      e.def = e.def || d;
      e.w = num(e.w, d.w);
      e.h = num(e.h, d.h);
      e.x = num(e.x, 120);
      e.y = num(e.y, 0);
      e.vx = num(e.vx, 0);
      e.vy = num(e.vy, 0);
      e.at = 0;
      e.flash = num(e.flash, 0);
      e.facing = e.facing === -1 ? -1 : 1;
      e.seed = AD.hash(Math.round(e.x * 4), Math.round(e.y * 4), code) || 1;
      var tier = tierOf(e, game);
      var want = Math.max(1, Math.round(baseHp * (1 + 0.5 * tier)));
      if (!(num(e.maxHp, 0) >= want)) { e.maxHp = want; e.hp = want; }
      if (!(e.hp > 0)) e.hp = e.maxHp;
      e.intangible = false;
      e.armored = false;
      e.homeX = e.x;
      e.homeY = e.y;
      if (userInit) userInit(e, game);
      e.homeX = num(e.homeX, e.x);
      e.homeY = num(e.homeY, e.y);
      post(e);
    }
    function post(e) {
      if (!isFinite(e.x) || !isFinite(e.y)) { e.x = e.homeX; e.y = e.homeY; }
      if (!isFinite(e.vx)) e.vx = 0;
      if (!isFinite(e.vy)) e.vy = 0;
      e._fl = e.flash;
      if (typeof e.hp === 'number' && e.hp > 0) e._hpSafe = e.hp;
    }
    d.init = init;
    d.update = function (e, dt, game) {
      if (!e._ib) init(e, game);
      if (e.dead) return;
      if (!(dt > 0)) return;
      if (dt > 0.1) dt = 0.1;
      e.at += dt;
      // flash fallback: decay only if nobody else touched the timer since last frame
      if (e.flash > 0 && e._fl === e.flash) e.flash = Math.max(0, e.flash - dt);
      if (e.clink > 0) e.clink -= dt;
      userUpdate(e, dt, game);
      post(e);
    };
    d.draw = function (ctx, e, game) {
      if (!e._ib || !AD.sprites) return;
      if (!onScreen(e.y, e.y, drawPad) && !(e.drawY !== undefined && onScreen(e.drawY, e.drawY, drawPad))) return;
      userDraw(ctx, e, game);
    };
    d.light = function (e, game) {
      if (!e._ib || e.dead || !userLight) return;
      if (!onScreen(e.y, e.y, drawPad + 24)) return;
      userLight(e, game);
    };
    var userHit = d.onHit;
    d.onHit = function (e, dmg, game) {
      if (!e._ib) init(e, game);
      if (e.intangible || e.armored) return blockHit(e, game);
      if (!(e.flash > 0.02)) e.flash = 0.1;
      if (userHit) return userHit(e, dmg, game);
      return true;
    };
    var userDeath = d.onDeath;
    d.onDeath = function (e, game) {
      if (e._deathDone) return;
      e._deathDone = true;
      if (userDeath) userDeath(e, game);
    };
    AD.defineEnemy(type, d);
    return d;
  }

  // a blocked hit: undo damage that may already have been applied, show a clink / ghost puff
  function blockHit(e, game) {
    if (typeof e._hpSafe === 'number' && e.hp < e._hpSafe) e.hp = e._hpSafe;
    e.flash = 0;
    if (e.armored) {
      e.clink = 0.12;
      for (var i = 0; i < 4; i++) {
        var a = -Math.PI / 2 + (i - 1.5) * 0.7;
        spark(e.x, e.y - 2, Math.cos(a) * 60, Math.sin(a) * 60, 0.25, i % 2 ? '#fff6c8' : '#ffd27a', 1, 'square', true, 60);
      }
      sfx('hit', 0.5, 1.9, e.x, e.y, 0.09);
    } else {
      spark(e.x, e.y, 0, -12, 0.45, '#9fd8ff', 2, 'ring', true, 0, 2);
    }
    return false;
  }

  AD.EK = {
    TAU: TAU, TILE: TILE, DIRS: DIRS,
    num: num,
    clamp: clamp,
    lerp: lerp,
    frac: frac,
    tierOf: tierOf,
    sm: sm,
    ptr: ptr,
    dist: dist,
    rnd: rnd,
    world: world,
    solid: solid,
    moveBy: moveBy,
    rayClear: rayClear,
    rectSolid: rectSolid,
    probe: probe,
    unstick: unstick,
    attach: attach,
    overlapP: overlapP,
    circleHitsP: circleHitsP,
    hurtP: hurtP,
    contactRect: contactRect,
    contactCircle: contactCircle,
    shoot: shoot,
    onScreen: onScreen,
    sfx: sfx,
    burst: burst,
    spark: spark,
    bubbles: bubbles,
    debris: debris,
    shake: shake,
    glow: glow,
    lightAt: lightAt,
    tierPal: tierPal,
    spr: spr,
    px: px,
    Grid: Grid,
    rampStep: rampStep,
    noise: noise,
    defPix: defPix,
    dirIndex: dirIndex,
    rotFrames: rotFrames,
    defineB: defineB,
    blockHit: blockHit
  };
})(window.AD = window.AD || {});
