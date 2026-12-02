/* ABYSS DIVER - player.js
 * PIP the rescue sub: pixel sprite (built from a char grid so skins can palette-swap it), water physics,
 * hazard contact, auto-fire targeting, torpedoes (homing / pierce / splash / crack breaking),
 * bubble shield + shock burst hooks, headlight, skin previews.
 */
(function (AD) {
  'use strict';

  var U = AD.util;

  // ---- tunables
  var T = {
    DRAG: 2.6,          // water drag (per second, exponential)
    SINK: 14,           // passive sink accel with no input (px/s^2)
    UP_MULT: 0.75,      // swimming up is weaker
    BOUNCE: 0.25,       // velocity kept (reversed) when bumping walls
    SURFACE_Y: 10,      // can't leave the water
    CRACK_RANGE: 56,    // auto-fire at crack blocks / chests within this range when no creature is around
    RECOIL: 5,
    TILT: 0.3,
    MUZZLE: 9
  };
  AD.PLAYER_TUNING = T;

  // ------------------------------------------------------------------ sprites
  // Palette chars: o outline, b body, l light, d dark, x stripe, m metal, n metal dark, w glass, g glint,
  // r porthole rim, k lamp, p prop light, P prop dark
  var SUB_PAL = {
    o: '#10141c', b: '#ffc83d', l: '#ffe98a', d: '#d18a1e', x: '#e8483b', m: '#b9c6d2', n: '#6f7f8f',
    w: '#6fd6ff', g: '#ffffff', r: '#8d9aa8', k: '#fff6b0', p: '#d7e2ec', P: '#8a98a8'
  };

  function makeGrid(w, h) {
    var g = [];
    for (var y = 0; y < h; y++) { var row = []; for (var x = 0; x < w; x++) row.push('.'); g.push(row); }
    return g;
  }
  function put(g, x, y, ch) { if (y >= 0 && y < g.length && x >= 0 && x < g[0].length) g[y][x] = ch; }
  function outline(g) {
    var h = g.length, w = g[0].length, add = [];
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        if (g[y][x] !== '.') continue;
        var nb = (y > 0 && g[y - 1][x] !== '.' && g[y - 1][x] !== 'o') || (y < h - 1 && g[y + 1][x] !== '.' && g[y + 1][x] !== 'o') ||
          (x > 0 && g[y][x - 1] !== '.' && g[y][x - 1] !== 'o') || (x < w - 1 && g[y][x + 1] !== '.' && g[y][x + 1] !== 'o');
        if (nb) add.push(x, y);
      }
    }
    for (var i = 0; i < add.length; i += 2) g[add[i + 1]][add[i]] = 'o';
  }
  function rows(g) { return g.map(function (r) { return r.join(''); }); }

  function buildSubFrame(frame) {
    var g = makeGrid(26, 18), x, y;
    var cx = 13.5, cy = 10.5, rx = 9.2, ry = 4.7;
    // hull
    for (y = 0; y < 18; y++) {
      for (x = 0; x < 26; x++) {
        var dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy > 1) continue;
        var ch = y < cy - 2.2 ? 'l' : (y > cy + 2 ? 'd' : 'b');
        if (y > cy + 3.2) ch = 'd';
        put(g, x, y, ch);
      }
    }
    // highlight streak + belly rivets
    for (x = 8; x <= 14; x++) put(g, x, 7, 'g');
    put(g, 7, 8, 'l');
    put(g, 11, 13, 'b'); put(g, 16, 13, 'b');
    // stripe band
    for (y = 6; y <= 15; y++) { if (g[y][8] !== '.') put(g, 8, y, 'x'); if (g[y][9] !== '.') put(g, 9, y, 'x'); }
    // conning tower
    for (y = 3; y <= 6; y++) for (x = 10; x <= 16; x++) put(g, x, y, y === 3 ? 'l' : (x === 16 ? 'd' : 'b'));
    put(g, 11, 4, 'g');
    // periscope
    put(g, 13, 1, 'n'); put(g, 13, 2, 'n'); put(g, 13, 0, 'm'); put(g, 14, 0, 'm'); put(g, 15, 0, 'w');
    // porthole
    for (y = 7; y <= 12; y++) {
      for (x = 14; x <= 19; x++) {
        var pdx = x + 0.5 - 17, pdy = y + 0.5 - 10, d2 = pdx * pdx + pdy * pdy;
        if (d2 <= 7.3) put(g, x, y, d2 <= 3.2 ? 'w' : 'r');
      }
    }
    put(g, 16, 9, 'g');
    // lamp on the nose
    put(g, 23, 10, 'k'); put(g, 23, 11, 'k'); put(g, 22, 10, 'm'); put(g, 22, 11, 'n');
    // fins
    put(g, 5, 5, 'm'); put(g, 5, 6, 'm'); put(g, 6, 6, 'm'); put(g, 4, 5, 'n');
    put(g, 5, 15, 'n'); put(g, 5, 16, 'n'); put(g, 6, 15, 'n'); put(g, 4, 16, 'n');
    // propeller shaft + blades (3 animation frames)
    put(g, 3, 10, 'n'); put(g, 3, 11, 'n');
    if (frame === 0) { put(g, 2, 7, 'p'); put(g, 2, 8, 'p'); put(g, 2, 9, 'P'); put(g, 2, 12, 'P'); put(g, 2, 13, 'p'); put(g, 2, 14, 'p'); }
    else if (frame === 1) { put(g, 1, 9, 'p'); put(g, 2, 9, 'P'); put(g, 2, 10, 'p'); put(g, 2, 11, 'p'); put(g, 2, 12, 'P'); put(g, 1, 12, 'p'); }
    else { for (y = 8; y <= 13; y++) put(g, 2, y, y % 2 ? 'P' : 'p'); }
    outline(g);
    return rows(g);
  }

  function defineSprites() {
    if (!AD.sprites) return;
    AD.sprites.define('sub', { w: 26, h: 18, palette: SUB_PAL, frames: [buildSubFrame(0), buildSubFrame(1), buildSubFrame(2)], ox: 13, oy: 10 });
    AD.sprites.define('torpedo', {
      w: 9, h: 4, ox: 4, oy: 2,
      palette: { o: '#0d1b2a', s: '#e8eef5', S: '#9aaabb', r: '#ff5a4a', R: '#b83028', n: '#5a6878' },
      frames: [['..ooooo..', '.oSssrro.', 'onSSSRRRo', '.ooooooo.']]
    });
  }
  defineSprites();

  // ------------------------------------------------------------------ helpers
  function fx(name, a, b, c, d, e) {
    if (AD.fx && typeof AD.fx[name] === 'function') return AD.fx[name](a, b, c, d, e);
  }
  function sfx(name, opts) { if (AD.audio && AD.audio.sfx) AD.audio.sfx(name, opts); }

  var P = {};

  P.create = function (game) {
    // game.saveData lets a mode with its own save (Story Mode) pick its own sub
    var save = (game && game.saveData) || (AD.save && AD.save.data) || {};
    var stats = (game && game.stats) || AD.computeStats(save, {});
    var skin = (save.skins && save.skins.equipped) || 'pip';
    return {
      x: AD.CONST.W / 2, y: 24, vx: 0, vy: 0, w: 14, h: 9,
      hull: stats.maxHull, o2: stats.maxO2, iframes: 0, facing: 1, fireCd: 0.6, alive: true,
      skin: skin, stats: stats, shieldCharges: stats.shield, t: 0, prop: 0, tilt: 0, flash: 0,
      bubbleT: 0, sparkleT: 0, thrust: 0
    };
  };

  // Call after stats change (upgrade picked): keeps hull/o2 inside the new limits.
  P.applyStats = function (p, stats) {
    p.stats = stats;
    p.hull = Math.min(p.hull, stats.maxHull);
    p.o2 = Math.min(p.o2, stats.maxO2);
  };

  P.onZone = function (p) { p.shieldCharges = Math.max(p.shieldCharges || 0, p.stats.shield); };

  P.hurtVisual = function (p) { p.flash = 0.12; };

  // game.damagePlayer should call this first: returns true if the bubble shield ate the hit.
  P.absorbHit = function (p, game) {
    if (p.shieldCharges > 0) {
      p.shieldCharges--;
      p.iframes = Math.max(p.iframes, 0.6);
      fx('burst', p.x, p.y, { count: 16, colors: ['#bff6ff', '#6fd6ff', '#ffffff'], speed: 70, life: 0.45, size: 1 });
      sfx('bubble', { pitch: 0.7 });
      return true;
    }
    return false;
  };

  // game.damagePlayer should call this after a real hit: shock burst zaps nearby creatures.
  P.onHurt = function (p, game) {
    P.hurtVisual(p);
    if (!p.stats.burst || !game || !game.enemies) return;
    var radius = 40 + 16 * p.stats.burst;
    fx('burst', p.x, p.y, { count: 26, colors: ['#bff6ff', '#ffffff', '#6fd6ff'], speed: 140, life: 0.35, size: 1, glow: true });
    fx('spawn', { x: p.x, y: p.y, vx: 0, vy: 0, life: 0.3, color: '#bff6ff', size: radius, shape: 'ring' });
    for (var i = 0; i < game.enemies.length; i++) {
      var e = game.enemies[i];
      if (!e.dead && U.dist2(p.x, p.y, e.x, e.y) < radius * radius && game.hurtEnemy) game.hurtEnemy(e, 2, p.x, p.y);
    }
    sfx('charge', { pitch: 1.4 });
  };

  P.update = function (p, dt, game) {
    var st = p.stats, world = game && game.world, input = AD.input;
    var j = (input && input.joy) || { x: 0, y: 0, mag: 0 };
    p.t += dt;
    if (!p.alive) return;

    var ax = j.x * st.accel, ay = j.y * st.accel;
    if (ay < 0) ay *= T.UP_MULT;
    if (j.mag < 0.05) ay += T.SINK;
    p.vx += ax * dt;
    p.vy += ay * dt;
    var drag = Math.exp(-T.DRAG * dt);
    p.vx *= drag; p.vy *= drag;
    var sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    if (sp > st.speed) { p.vx *= st.speed / sp; p.vy *= st.speed / sp; }

    if (world) {
      var hit = world.moveRect(p, p.vx * dt, p.vy * dt);
      if (hit.hitX) p.vx *= -T.BOUNCE;
      if (hit.hitY) p.vy *= -T.BOUNCE;
    } else { p.x += p.vx * dt; p.y += p.vy * dt; }
    if (p.y < T.SURFACE_Y) { p.y = T.SURFACE_Y; if (p.vy < 0) p.vy = 0; }

    if (Math.abs(j.x) > 0.2) p.facing = j.x > 0 ? 1 : -1;
    else if (Math.abs(p.vx) > 10) p.facing = p.vx > 0 ? 1 : -1;
    var tiltTarget = U.clamp(p.vy / Math.max(1, st.speed), -1, 1) * T.TILT * p.facing;
    p.tilt = U.approach(p.tilt, tiltTarget, dt * 1.5);
    p.thrust = j.mag;
    p.prop += dt * (5 + 22 * j.mag);
    if (p.iframes > 0) p.iframes -= dt;
    if (p.flash > 0) p.flash -= dt;

    // hazards
    if (world && p.iframes <= 0 && world.rectTouchesHazard(p.x, p.y, p.w, p.h) && game.damagePlayer) {
      game.damagePlayer(1, p.x - U.sign(p.vx) * 6, p.y - (U.sign(p.vy) || 1) * 6);
    }

    // bubble trail from the propeller
    p.bubbleT -= dt;
    if (p.bubbleT <= 0) {
      p.bubbleT = 0.16 - 0.1 * j.mag;
      fx('bubbles', p.x - p.facing * 12, p.y + 1, 1, 2);
    }
    var skin = AD.skinById(p.skin);
    if (skin.sparkle) {
      p.sparkleT -= dt;
      if (p.sparkleT <= 0) {
        p.sparkleT = 0.12;
        fx('spawn', { x: p.x + (Math.random() - 0.5) * 22, y: p.y + (Math.random() - 0.5) * 12, vx: 0, vy: -8, life: 0.5, color: '#fff6a8', size: 1, glow: true });
      }
    }

    // auto-fire
    p.fireCd -= dt;
    if (p.fireCd <= 0 && game) {
      var target = P.findTarget(p, game);
      if (target) { P.fireAt(p, target, game); p.fireCd = 1 / st.fireRate; }
      else p.fireCd = 0.06;
    }
  };

  P.findTarget = function (p, game) {
    var st = p.stats, world = game.world, i;
    var cands = [];
    var r2 = st.range * st.range;
    var enemies = game.enemies || [];
    for (i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      if (e.dead || e.untargetable || e.intangible) continue;
      var d2 = U.dist2(p.x, p.y, e.x, e.y);
      if (d2 < r2) cands.push({ d2: d2, e: e });
    }
    cands.sort(function (a, b) { return a.d2 - b.d2; });
    for (i = 0; i < cands.length && i < 6; i++) {
      var c = cands[i].e;
      if (!world || world.rayClear(p.x, p.y, c.x, c.y)) return { x: c.x, y: c.y, enemy: c };
    }
    var cr2 = T.CRACK_RANGE * T.CRACK_RANGE, pks = game.pickups || [];
    for (i = 0; i < pks.length; i++) {
      var pk = pks[i];
      if (pk.type === 'chest' && !pk.dead && !pk.opened && U.dist2(p.x, p.y, pk.x, pk.y) < cr2 &&
          (!world || world.rayClear(p.x, p.y, pk.x, pk.y))) return { x: pk.x, y: pk.y, chest: pk };
    }
    if (world && world.nearestCrack) {
      var ck = world.nearestCrack(p.x, p.y, T.CRACK_RANGE);
      if (ck) {
        var ang = Math.atan2(p.y - ck.y, p.x - ck.x);
        var ex = ck.x + Math.cos(ang) * 5.5, ey = ck.y + Math.sin(ang) * 5.5;
        if (world.rayClear(p.x, p.y, ex, ey)) return { x: ck.x, y: ck.y, crack: ck };
      }
    }
    return null;
  };

  function spawnTorp(p, game, ang, enemy) {
    var st = p.stats;
    game.shots.push({
      x: p.x + Math.cos(ang) * T.MUZZLE, y: p.y + Math.sin(ang) * T.MUZZLE,
      vx: Math.cos(ang) * st.torpSpeed + p.vx * 0.25, vy: Math.sin(ang) * st.torpSpeed + p.vy * 0.25,
      w: 4, h: 4, dmg: st.torpDmg, pierce: st.pierce, homing: st.homing, splash: st.splash,
      life: st.range / st.torpSpeed + 0.4, dead: false, target: enemy || null, hits: [],
      tx: [0, 0, 0, 0, 0, 0], ty: [0, 0, 0, 0, 0, 0], ti: 0, tn: 0
    });
  }

  P.fireAt = function (p, target, game) {
    var st = p.stats;
    if (!game.shots) game.shots = [];
    var ang = Math.atan2(target.y - p.y, target.x - p.x);
    var n = Math.max(1, st.multishot | 0);
    for (var i = 0; i < n; i++) spawnTorp(p, game, ang + (i - (n - 1) / 2) * st.spread, target.enemy);
    if (st.rearGun) spawnTorp(p, game, ang + Math.PI, null);
    p.vx -= Math.cos(ang) * T.RECOIL;
    p.vy -= Math.sin(ang) * T.RECOIL;
    fx('burst', p.x + Math.cos(ang) * 11, p.y + Math.sin(ang) * 11, { count: 4, colors: ['#ffffff', '#bff6ff'], speed: 40, life: 0.18, size: 1 });
    sfx('shoot', { pitch: 0.9 + Math.random() * 0.2 });
  };

  // ------------------------------------------------------------------ torpedoes
  function explode(s, game, big) {
    s.dead = true;
    var r = s.splash;
    fx('burst', s.x, s.y, { count: r ? 18 : 7, colors: ['#ffffff', '#ffd23f', '#ff8a3a'], speed: r ? 90 : 55, life: r ? 0.4 : 0.25, size: 1, glow: true });
    if (r) {
      fx('spawn', { x: s.x, y: s.y, vx: 0, vy: 0, life: 0.25, color: '#ffd23f', size: r, shape: 'ring' });
      fx('shake', 1.5, 0.12);
      sfx('explode', { vol: 0.7 });
      var enemies = game.enemies || [];
      for (var i = 0; i < enemies.length; i++) {
        var e = enemies[i];
        if (e.dead || s.hits.indexOf(e) >= 0) continue;
        if (U.dist2(s.x, s.y, e.x, e.y) < r * r && game.hurtEnemy) game.hurtEnemy(e, s.dmg, s.x, s.y);
      }
      if (game.world) {
        var c0 = Math.floor((s.x - r) / 8), c1 = Math.floor((s.x + r) / 8), r0 = Math.floor((s.y - r) / 8), r1 = Math.floor((s.y + r) / 8);
        for (var row = r0; row <= r1; row++) for (var col = c0; col <= c1; col++) {
          if (U.dist2(s.x, s.y, col * 8 + 4, row * 8 + 4) < r * r) breakCrack(game, col, row);
        }
      }
    } else if (big) {
      sfx('explode', { vol: 0.35, pitch: 1.3 });
    }
  }

  function breakCrack(game, col, row) {
    var w = game.world;
    if (w.peek(col, row) !== AD.TILE_CRACK) return false;
    if (!w.breakTile(col, row)) return false;
    var z = AD.zoneAt(row);
    fx('debris', col * 8 + 4, row * 8 + 4, z.zone.rock.base, 6);
    sfx('crack');
    return true;
  }

  P.updateShots = function (game, dt) {
    var shots = game.shots, world = game.world, enemies = game.enemies || [], i, k;
    if (!shots) return;
    for (i = 0; i < shots.length; i++) {
      var s = shots[i];
      if (s.dead) continue;
      s.life -= dt;
      if (s.life <= 0) { explode(s, game, false); continue; }

      if (s.homing) {
        var tgt = s.target && !s.target.dead ? s.target : null;
        if (!tgt) {
          var bd = 90 * 90;
          for (k = 0; k < enemies.length; k++) {
            var en = enemies[k];
            if (en.dead || en.untargetable || en.intangible || s.hits.indexOf(en) >= 0) continue;
            var dd = U.dist2(s.x, s.y, en.x, en.y);
            if (dd < bd) { bd = dd; tgt = en; }
          }
          s.target = tgt;
        }
        if (tgt) {
          var cur = Math.atan2(s.vy, s.vx), want = Math.atan2(tgt.y - s.y, tgt.x - s.x);
          var turn = U.clamp(U.wrapAngle(want - cur), -s.homing * dt, s.homing * dt);
          var spd = Math.sqrt(s.vx * s.vx + s.vy * s.vy);
          s.vx = Math.cos(cur + turn) * spd; s.vy = Math.sin(cur + turn) * spd;
        }
      }

      s.tx[s.ti] = s.x; s.ty[s.ti] = s.y; s.ti = (s.ti + 1) % s.tx.length; if (s.tn < s.tx.length) s.tn++;

      for (var step = 0; step < 2 && !s.dead; step++) {
        s.x += s.vx * dt / 2;
        s.y += s.vy * dt / 2;
        if (world && world.isSolidAt(s.x, s.y)) {
          var col = Math.floor(s.x / 8), row = Math.floor(s.y / 8);
          breakCrack(game, col, row);
          explode(s, game, true);
          break;
        }
        for (k = 0; k < enemies.length; k++) {
          var e = enemies[k];
          if (e.dead || e.untargetable || e.intangible || s.hits.indexOf(e) >= 0) continue;
          if (Math.abs(s.x - e.x) * 2 < s.w + e.w && Math.abs(s.y - e.y) * 2 < s.h + e.h) {
            s.hits.push(e);
            if (game.hurtEnemy) game.hurtEnemy(e, s.dmg, s.x - s.vx * 0.03, s.y - s.vy * 0.03);
            if (s.pierce > 0) s.pierce--;
            else { explode(s, game, true); break; }
          }
        }
        if (s.dead) break;
        var pks = game.pickups || [];
        for (k = 0; k < pks.length; k++) {
          var pk = pks[k];
          if (pk.type !== 'chest' || pk.dead || pk.opened) continue;
          if (Math.abs(s.x - pk.x) < 7 && Math.abs(s.y - pk.y) < 7) {
            if (AD.Pickups && AD.Pickups.hit) AD.Pickups.hit(pk, s.dmg, game);
            explode(s, game, true);
            break;
          }
        }
      }
    }
    // compact in place
    var n = 0;
    for (i = 0; i < shots.length; i++) if (!shots[i].dead) shots[n++] = shots[i];
    shots.length = n;
  };

  P.drawShots = function (ctx, game) {
    var shots = game.shots;
    if (!shots) return;
    for (var i = 0; i < shots.length; i++) {
      var s = shots[i];
      for (var k = 0; k < s.tn; k++) {
        var idx = (s.ti - 1 - k + s.tx.length * 2) % s.tx.length;
        ctx.globalAlpha = 0.55 * (1 - k / s.tn);
        ctx.fillStyle = k < 2 ? '#dffaff' : '#6fd6ff';
        ctx.fillRect(Math.round(s.tx[idx]), Math.round(s.ty[idx]), 1, 1);
      }
      ctx.globalAlpha = 1;
      AD.sprites.draw(ctx, 'torpedo', 0, s.x, s.y, { rot: Math.atan2(s.vy, s.vx) });
    }
  };

  // ------------------------------------------------------------------ drawing
  function drawShield(ctx, p) {
    var t = p.t, r = 14 + Math.sin(t * 5) * 0.6;
    ctx.globalAlpha = 0.55 + Math.sin(t * 3) * 0.15;
    ctx.fillStyle = '#9fe8ff';
    for (var a = 0; a < 44; a++) {
      var ang = a / 44 * Math.PI * 2;
      ctx.fillRect(Math.round(p.x + Math.cos(ang) * r), Math.round(p.y + Math.sin(ang) * r * 0.8), 1, 1);
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(p.x - r * 0.55), Math.round(p.y - r * 0.55), 2, 1);
    ctx.globalAlpha = 1;
  }

  P.draw = function (ctx, p, game) {
    if (!p.alive) return;
    var skin = AD.skinById(p.skin);
    var blinkOff = p.iframes > 0 && Math.floor(p.iframes * 14) % 2 === 0;
    if (!blinkOff) {
      var opts = {
        flipX: p.facing < 0,
        rot: Math.round(p.tilt / 0.1) * 0.1,
        palette: skin.palette, key: 'skin_' + skin.id
      };
      if (p.flash > 0) opts.white = true;
      AD.sprites.draw(ctx, 'sub', Math.floor(p.prop) % 3, p.x, p.y, opts);
    }
    if (p.shieldCharges > 0) drawShield(ctx, p);
  };

  P.addLights = function (p, game) {
    var L = AD.light;
    if (!L || !p.alive) return;
    var st = p.stats;
    if (L.cone) L.cone(p.x + p.facing * 11, p.y + 1, p.facing > 0 ? p.tilt : Math.PI + p.tilt, 0.55, st.light * 1.7, 1);
    if (L.add) {
      L.add(p.x, p.y, 22 + st.light * 0.25, 0.85);
      L.add(p.x, p.y + 8, 60 + st.light * 0.45, 0.3);     // faint wide glow so nearby creatures stay readable
    }
    if (L.glow) {
      L.glow(p.x + p.facing * 11, p.y + 1, 7, '#fff6b0', 0.6);
      var shots = (game && game.shots) || [];
      for (var i = 0; i < shots.length; i++) L.glow(shots[i].x, shots[i].y, 8, '#8ff0ff', 0.45);
    }
  };

  P.drawSkinPreview = function (ctx, skinId, x, y, frame, scale) {
    var skin = AD.skinById(skinId);
    AD.sprites.draw(ctx, 'sub', frame || 0, x, y, { palette: skin.palette, key: 'skin_' + skin.id, scale: scale || 2 });
  };

  AD.Player = P;
})(window.AD = window.AD || {});
