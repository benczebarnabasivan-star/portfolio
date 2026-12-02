/* ABYSS DIVER - bosses.js
 * Bosses guard a sealed arena every 1000 m (see world.js arenas + game.js startBoss/bossDefeated):
 *   1000 m ANGLER QUEEN - swims the arena, lunges, spits orb fans, calls lanternfish
 *   2000 m THE KRAKEN   - six arms that aim + slam, rings of ink bullets
 *   3000 m THE HUM      - pulsing heart-eye, spiral streams, gapped rings, wisp minions
 * Then they repeat with a higher level (more HP from game.js, faster + more bullets here).
 * Every boss enrages below 50% HP. Bosses move freely inside their arena (no tile collision).
 */
(function (AD) {
  'use strict';

  var K = AD.EK;
  if (!K) return;
  var Grid = K.Grid, TAU = K.TAU, U = AD.util;

  AD.BOSS_INFO = {
    angler_queen: { name: 'ANGLER QUEEN', hp: 70 },
    kraken: { name: 'THE KRAKEN', hp: 100 },
    hum: { name: 'THE HUM', hp: 120 }
  };
  var ORDER = ['angler_queen', 'kraken', 'hum'];
  AD.bossForLevel = function (k) { return ORDER[(Math.max(1, k) - 1) % ORDER.length]; };

  // ------------------------------------------------------------------ helpers
  function bossInit(e) {
    var ex = e.extra || {};
    e.level = ex.level || 1;
    var top = typeof ex.arenaTop === 'number' ? ex.arenaTop : e.y - 120;
    var bot = typeof ex.arenaBottom === 'number' ? ex.arenaBottom : e.y + 180;
    e.arena = { l: 14, r: 226, t: top + 6, b: bot - 6, cx: 120 };
    e.arena.h = e.arena.b - e.arena.t;
    e.spd = 1 + 0.08 * (e.level - 1);
    e.rate = 1 + 0.12 * (e.level - 1);
    e.introT = 1.3;
    e.enraged = false;
  }
  function clampArena(e, pad) {
    var A = e.arena, hit = false;
    if (e.x < A.l + pad) { e.x = A.l + pad; hit = true; }
    if (e.x > A.r - pad) { e.x = A.r - pad; hit = true; }
    if (e.y < A.t + pad) { e.y = A.t + pad; hit = true; }
    if (e.y > A.b - pad) { e.y = A.b - pad; hit = true; }
    return hit;
  }
  function fan(game, x, y, ang, n, spread, speed, color) {
    for (var i = 0; i < n; i++) {
      var a = ang + (n === 1 ? 0 : (i / (n - 1) - 0.5) * spread);
      K.shoot(game, x, y, Math.cos(a) * speed, Math.sin(a) * speed, { r: 2, color: color, life: 5 });
    }
  }
  function ring(game, x, y, n, speed, color, rot, gapStart, gapLen) {
    for (var i = 0; i < n; i++) {
      if (gapLen && ((i - gapStart + n) % n) < gapLen) continue;
      var a = rot + i * TAU / n;
      K.shoot(game, x + Math.cos(a) * 10, y + Math.sin(a) * 10, Math.cos(a) * speed, Math.sin(a) * speed, { r: 2, color: color, life: 6 });
    }
  }
  function countType(game, type) {
    var n = 0, list = (game && game.enemies) || [];
    for (var i = 0; i < list.length; i++) if (!list[i].dead && list[i].type === type) n++;
    return n;
  }
  var disc = K.disc || function (ctx, x, y, r, color) {
    ctx.fillStyle = color;
    var R = Math.round(r);
    for (var yy = -R; yy <= R; yy++) {
      var hw = Math.round(Math.sqrt(Math.max(0, r * r - yy * yy)));
      ctx.fillRect(Math.round(x) - hw, Math.round(y) + yy, hw * 2 + 1, 1);
    }
  };

  // ------------------------------------------------------------------ sprites
  function queenFrames() {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var g = new Grid(52, 40), open = f === 1, x, y;
      g.ball(23, 21, 19, 15, 'Ddbl');
      for (y = 10; y <= 32; y++) { var w = Math.round(4 - Math.abs(y - 21) * 0.25); for (x = 1; x <= 1 + w; x++) g.set(x, y, 'd'); }
      for (var sx = 10; sx <= 30; sx += 5) g.line(sx, 8, sx - 2, 3, 'b');
      g.ball(17, 30, 6, 3, 'bl');
      if (open) {
        for (x = 28; x <= 46; x++) { var hh = (x - 28) * 0.55; for (y = Math.round(21 - hh); y <= Math.round(24 + hh); y++) g.set(x, y, 'm'); }
      } else g.line(27, 24, 43, 23, 'm');
      g.outline('o');
      if (open) {
        for (x = 30; x <= 45; x += 3) {
          var h2 = (x - 28) * 0.55;
          g.set(x, Math.round(21 - h2), 'w'); g.set(x, Math.round(21 - h2) + 1, 'w');
          g.set(x + 1, Math.round(24 + h2), 'w'); g.set(x + 1, Math.round(24 + h2) - 1, 'w');
        }
      } else for (x = 29; x <= 41; x += 3) { g.set(x, 23, 'w'); g.set(x + 1, 25, 'w'); }
      g.ball(36, 13, 3.2, 3.2, 'Yy'); g.set(37, 13, 'k'); g.set(37, 14, 'k'); g.set(35, 12, 'w');
      frames.push(g.rows());
    }
    return frames;
  }
  function krakenFrames() {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var g = new Grid(46, 40);
      g.ball(23, 17, 18, 15, 'DdRrl');
      g.map(function (x, y, c) { if ((c === 'R' || c === 'r') && K.noise(x, y, 9) < 0.07) return 'd'; });
      for (var i = 0; i < 6; i++) g.ball(8 + i * 6, 31, 3.2, 3, 'DdR');
      g.outline('o');
      if (f === 0) {
        g.ball(15, 21, 4.5, 4, 'Yy'); g.ball(31, 21, 4.5, 4, 'Yy');
        g.rect(15, 18, 1, 7, 'k'); g.rect(31, 18, 1, 7, 'k');
        g.set(13, 19, 'w'); g.set(29, 19, 'w');
      } else { g.line(11, 21, 19, 21, 'o'); g.line(27, 21, 35, 21, 'o'); }
      frames.push(g.rows());
    }
    return frames;
  }
  function humFrames() {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var g = new Grid(42, 42);
      g.ball(21, 21, 16, 16, 'DdMml');
      g.map(function (x, y, c) { if (c !== '.' && Math.abs(Math.sin(x * 0.45 + Math.sin(y * 0.35) * 2)) < 0.1) return 'd'; });
      g.outline('o');
      g.ball(21, 21, 8, 8, 'IiJ');
      var pw = f ? 2 : 1;
      g.rect(21 - pw, 15, pw * 2 + 1, 13, 'k');
      g.set(17, 16, 'w'); g.set(18, 16, 'w'); g.set(17, 17, 'w');
      frames.push(g.rows());
    }
    return frames;
  }

  function defineSprites() {
    if (!AD.sprites) return;
    K.defPix('boss_angler_queen', 52, 40, { o: '#000000', D: '#0e0a1c', d: '#221a38', b: '#3a2e5a', l: '#5e4e88', m: '#06030a', w: '#f0e8d8', Y: '#c8a000', y: '#ffe066', k: '#101010' }, queenFrames(), 24, 21);
    K.defPix('boss_kraken', 46, 40, { o: '#0a0208', D: '#2a0616', d: '#4a0c26', R: '#7a1a3a', r: '#a8305a', l: '#d8608a', Y: '#d0a000', y: '#ffe066', k: '#100008', w: '#ffffff' }, krakenFrames(), 23, 18);
    K.defPix('boss_hum', 42, 42, { o: '#12020e', D: '#2a0420', d: '#5a0a44', M: '#a01a78', m: '#e04aa8', l: '#ff9ae0', I: '#c86a00', i: '#ffb000', J: '#ffe68a', k: '#1a0010', w: '#ffffff' }, humFrames());
  }
  defineSprites();

  // ------------------------------------------------------------------ ANGLER QUEEN
  function waypoint(e) {
    var A = e.arena;
    e.wx = A.l + 34 + K.rnd(e) * (A.r - A.l - 68);
    e.wy = A.t + 34 + K.rnd(e) * Math.max(10, A.h - 68);
  }

  K.defineB('angler_queen', {
    hp: 70, w: 36, h: 24, place: 'swim', pearls: [40, 55], color: '#fff6a8', boss: true, heavy: true, drawPad: 90,
    init: function (e) { bossInit(e); e.state = 'swim'; e.stT = 2; e.mouth = 0; e.lure = 0; e.facing = -1; waypoint(e); },
    update: function (e, dt, game) {
      var p = K.ptr(game), A = e.arena;
      e.enraged = e.hp < e.maxHp * 0.5;
      var rate = e.rate * (e.enraged ? 1.35 : 1), spd = e.spd;
      e.mouth = Math.max(0, e.mouth - dt * 2);
      e.lure = Math.max(0, e.lure - dt);
      if (e.introT > 0) {
        e.introT -= dt;
        e.y += (A.t + A.h * 0.35 - e.y) * Math.min(1, dt * 2);
      } else if (e.state === 'swim') {
        var dx = e.wx - e.x, dy = e.wy - e.y, d = Math.sqrt(dx * dx + dy * dy);
        if (d < 10) waypoint(e);
        else { e.x += dx / d * 46 * spd * dt; e.y += dy / d * 46 * spd * dt; }
        if (Math.abs(dx) > 3) e.facing = dx > 0 ? 1 : -1;
        e.stT -= dt * rate;
        if (e.stT <= 0 && p) {
          var r = K.rnd(e);
          if (r < 0.42) { e.state = 'aim'; e.stT = 0.75; }
          else if (r < 0.8) { e.state = 'spit'; e.stT = 0.45; e.shots = (e.level > 1 || e.enraged) ? 3 : 2; }
          else { e.state = 'summon'; e.stT = 0.8; }
        }
      } else if (e.state === 'aim') {
        if (p) e.facing = p.x > e.x ? 1 : -1;
        e.mouth = 1; e.stT -= dt;
        if (e.stT <= 0) {
          var a = p ? Math.atan2(p.y - e.y, p.x - e.x) : 0;
          e.vx = Math.cos(a) * 215 * spd; e.vy = Math.sin(a) * 215 * spd;
          e.state = 'lunge'; e.stT = 0.8;
          K.sfx('charge', 0.9, 0.5);
        }
      } else if (e.state === 'lunge') {
        e.x += e.vx * dt; e.y += e.vy * dt; e.mouth = 1; e.stT -= dt;
        var hitWall = clampArena(e, 18);
        if (hitWall || e.stT <= 0) {
          if (hitWall) { K.shake(4, 0.3); K.bubbles(e.x, e.y, 10, 12); }
          e.state = 'swim'; e.stT = 2.2; waypoint(e);
        }
      } else if (e.state === 'spit') {
        e.mouth = 1; e.stT -= dt;
        if (p) e.facing = p.x > e.x ? 1 : -1;
        if (e.stT <= 0) {
          var ang = p ? Math.atan2(p.y - e.y, p.x - e.x) : Math.PI / 2;
          fan(game, e.x + e.facing * 16, e.y + 2, ang, (e.level > 1 || e.enraged) ? 7 : 5, 0.95, 72 * spd, '#ffe066');
          K.sfx('enemyshoot', 0.7, 0.8);
          e.shots--; e.stT = 0.5;
          if (e.shots <= 0) { e.state = 'swim'; e.stT = 2.4; }
        }
      } else if (e.state === 'summon') {
        e.lure = 1; e.stT -= dt;
        if (e.stT <= 0) {
          if (countType(game, 'lanternfish') < 8 && game.spawnEnemy) {
            for (var i = 0; i < 2 + Math.min(3, e.level); i++) {
              game.spawnEnemy('lanternfish', e.x + e.facing * 22 + (K.rnd(e) - 0.5) * 24, e.y - 22 + (K.rnd(e) - 0.5) * 12, { solo: true, tier: 0 });
            }
          }
          e.state = 'swim'; e.stT = 2.6;
        }
      }
      clampArena(e, 18);
      K.contactCircle(e, game, e.x + e.facing * 3, e.y + 2, 15);
    },
    draw: function (ctx, e) {
      var f = e.facing, bob = Math.round(Math.sin(e.at * 2) * 1);
      K.spr(ctx, e, 'boss_angler_queen', e.mouth > 0.3 ? 1 : 0, e.x, e.y + bob, f < 0);
      var bx = e.x + f * 6, by = e.y - 14, lx = e.x + f * 27, ly = e.y - 27 + Math.round(Math.sin(e.at * 2.2) * 2);
      for (var i = 0; i <= 10; i++) {
        var t = i / 10;
        K.px(ctx, bx + (lx - bx) * t, by + (ly - by) * t - Math.sin(t * Math.PI) * 6, 1, 1, '#5e4e88');
      }
      var hot = e.lure > 0 ? Math.floor(e.at * 16) % 2 : Math.sin(e.at * 3) > 0;
      K.px(ctx, lx - 2, ly - 2, 5, 5, '#000000');
      K.px(ctx, lx - 1, ly - 1, 3, 3, hot ? '#ffffff' : '#fff6a8');
    },
    light: function (e) {
      var lx = e.x + e.facing * 27, ly = e.y - 27;
      K.glow(lx, ly, e.lure > 0 ? 34 : 24, '#fff6a8', 0.85);
      K.lightAt(lx, ly, 46, 0.8);
      K.lightAt(e.x, e.y, 40, 0.35);
    }
  });

  // ------------------------------------------------------------------ THE KRAKEN
  function armPts(a, t) {
    var n = 12, pts = [], x = a.bx, y = a.by, seg = a.len / n, curl = a.st === 'idle' ? 1 : 0.3;
    for (var i = 0; i <= n; i++) {
      pts.push([x, y, 4.5 - 3 * i / n]);
      var ang = a.ang + Math.sin(t * 2 + i * 0.5 + a.i) * 0.08 * i * curl;
      x += Math.cos(ang) * seg; y += Math.sin(ang) * seg;
    }
    return pts;
  }

  K.defineB('kraken', {
    hp: 100, w: 32, h: 26, place: 'swim', pearls: [45, 60], color: '#d8608a', boss: true, heavy: true, drawPad: 140,
    init: function (e) {
      bossInit(e);
      e.arms = [];
      for (var i = 0; i < 6; i++) e.arms.push({ i: i, ang: Math.PI / 2, len: 24, st: 'idle', t: 0, glow: 0, max: 95, bx: e.x, by: e.y, pts: null });
      e.slamT = 2; e.ringT = 3; e.ringRot = 0; e.blinkT = 3;
    },
    update: function (e, dt, game) {
      var p = K.ptr(game), A = e.arena, i;
      e.enraged = e.hp < e.maxHp * 0.5;
      var rate = e.rate * (e.enraged ? 1.4 : 1), spd = e.spd;
      var tx = A.cx + Math.sin(e.at * 0.45 * spd) * (A.r - A.l) * 0.28, ty = A.t + 64 + Math.sin(e.at * 0.9) * 10;
      if (e.introT > 0) e.introT -= dt;
      e.x += (tx - e.x) * Math.min(1, dt * 2);
      e.y += (ty - e.y) * Math.min(1, dt * 2);
      e.blinkT -= dt;
      if (e.blinkT < -0.15) e.blinkT = 2 + K.rnd(e) * 3;
      for (i = 0; i < e.arms.length; i++) {
        var a = e.arms[i];
        a.bx = e.x - 15 + a.i * 6; a.by = e.y + 14;
        if (a.st === 'idle') {
          a.len += (26 + Math.sin(e.at * 2 + a.i) * 5 - a.len) * Math.min(1, dt * 3);
          a.ang = Math.PI / 2 + (a.i - 2.5) * 0.3 + Math.sin(e.at * 1.5 + a.i) * 0.25;
        } else if (a.st === 'aim') {
          a.t -= dt; a.glow = 1;
          if (p) a.ang += K.clamp(U.wrapAngle(Math.atan2(p.y - a.by, p.x - a.bx) - a.ang), -3 * dt, 3 * dt);
          if (a.t <= 0) { a.st = 'slam'; K.sfx('charge', 0.8, 0.5); }
        } else if (a.st === 'slam') {
          a.len += 280 * spd * dt;
          if (a.len >= a.max) { a.len = a.max; a.st = 'hold'; a.t = 0.35; K.shake(2, 0.15); }
        } else if (a.st === 'hold') {
          a.t -= dt;
          if (a.t <= 0) a.st = 'back';
        } else {
          a.len -= 110 * dt; a.glow = 0;
          if (a.len <= 26) { a.len = 26; a.st = 'idle'; }
        }
        a.pts = armPts(a, e.at);
      }
      if (e.introT <= 0) {
        e.slamT -= dt * rate;
        if (e.slamT <= 0) {
          e.slamT = 1.7;
          var want = (e.level > 2 || e.enraged) ? 2 : 1;
          for (var tries = 0; tries < 10 && want > 0; tries++) {
            var arm = e.arms[Math.floor(K.rnd(e) * e.arms.length)];
            if (arm.st !== 'idle') continue;
            arm.st = 'aim'; arm.t = 0.6; arm.max = 95 + 10 * Math.min(3, e.level);
            want--;
          }
        }
        e.ringT -= dt * rate;
        if (e.ringT <= 0) {
          e.ringT = 3.4; e.ringRot += 0.3;
          var n = 10 + 2 * Math.min(4, e.level);
          ring(game, e.x, e.y + 4, n, 56 * spd, '#b04aff', e.ringRot, Math.floor(K.rnd(e) * n), e.enraged ? 2 : 3);
          K.sfx('enemyshoot', 0.8, 0.6);
        }
      }
      if (!K.contactCircle(e, game, e.x, e.y, 15)) {
        outer: for (i = 0; i < e.arms.length; i++) {
          var pts = e.arms[i].pts;
          for (var k = 3; k < pts.length; k += 2) if (K.contactCircle(e, game, pts[k][0], pts[k][1], pts[k][2])) break outer;
        }
      }
    },
    draw: function (ctx, e) {
      var i, k;
      for (i = 0; i < e.arms.length; i++) {
        var a = e.arms[i], pts = a.pts || armPts(a, e.at);
        for (k = 0; k < pts.length; k++) disc(ctx, pts[k][0], pts[k][1], pts[k][2] + 1, '#0a0208');
        for (k = 0; k < pts.length; k++) {
          var tip = k === pts.length - 1 && a.glow > 0 && Math.floor(e.at * 14) % 2;
          disc(ctx, pts[k][0], pts[k][1], pts[k][2], tip ? '#ffe066' : (k % 2 ? '#7a1a3a' : '#a8305a'));
          if (k % 3 === 1 && pts[k][2] > 2) K.px(ctx, pts[k][0], pts[k][1] + 1, 1, 1, '#d8608a');
        }
      }
      K.spr(ctx, e, 'boss_kraken', e.blinkT < 0 ? 1 : 0, e.x, e.y + Math.round(Math.sin(e.at * 1.8)));
    },
    light: function (e) {
      K.glow(e.x - 8, e.y + 3, 10, '#ffe066', 0.5); K.glow(e.x + 8, e.y + 3, 10, '#ffe066', 0.5);
      K.lightAt(e.x, e.y, 60, 0.45);
    }
  });

  // ------------------------------------------------------------------ THE HUM
  K.defineB('hum', {
    hp: 120, w: 28, h: 28, place: 'swim', pearls: [50, 70], color: '#ff9ae0', boss: true, heavy: true, drawPad: 90,
    init: function (e) { bossInit(e); e.state = 'idle'; e.stT = 2; e.spin = 0; e.pat = 0; e.emitT = 0; e.waves = 0; e.beat = 0; },
    update: function (e, dt, game) {
      var p = K.ptr(game), A = e.arena, i;
      e.enraged = e.hp < e.maxHp * 0.5;
      var rate = e.rate * (e.enraged ? 1.35 : 1), spd = e.spd;
      var tx = A.cx + Math.sin(e.at * 0.6) * 34, ty = A.t + A.h * 0.36 + Math.sin(e.at * 1.1) * 12;
      e.x += (tx - e.x) * Math.min(1, dt * 2);
      e.y += (ty - e.y) * Math.min(1, dt * 2);
      e.spin += dt * (e.enraged ? 1.5 : 1) * spd;
      e.beat = Math.max(0, e.beat - dt * 3);
      if (e.introT > 0) e.introT -= dt;
      else if (e.state === 'idle') {
        e.stT -= dt * rate;
        if (e.stT <= 0) {
          var pats = ['spiral', 'rings', 'wisps'];
          e.state = pats[e.pat++ % 3];
          e.stT = e.state === 'spiral' ? 3.0 : (e.state === 'rings' ? 0 : 0.6);
          e.waves = 3; e.emitT = 0; e.beat = 1;
        }
      } else if (e.state === 'spiral') {
        e.stT -= dt; e.emitT -= dt;
        if (e.emitT <= 0) {
          e.emitT = e.level > 1 ? 0.09 : 0.12;
          var arms = e.enraged ? 3 : 2;
          for (i = 0; i < arms; i++) {
            var a = e.spin * 2.4 + i * TAU / arms;
            K.shoot(game, e.x + Math.cos(a) * 14, e.y + Math.sin(a) * 14, Math.cos(a) * 60 * spd, Math.sin(a) * 60 * spd, { r: 2, color: '#ff9ae0', life: 5 });
          }
        }
        if (e.stT <= 0) { e.state = 'idle'; e.stT = 1.6; }
      } else if (e.state === 'rings') {
        e.stT -= dt;
        if (e.stT <= 0) {
          var n = 14 + 2 * Math.min(4, e.level);
          ring(game, e.x, e.y, n, 52 * spd, '#ffb000', K.rnd(e) * TAU, Math.floor(K.rnd(e) * n), 3);
          e.beat = 1;
          K.sfx('enemyshoot', 0.8, 0.7);
          e.waves--; e.stT = 0.75;
          if (e.waves <= 0) { e.state = 'idle'; e.stT = 1.8; }
        }
      } else if (e.state === 'wisps') {
        e.stT -= dt;
        if (e.stT <= 0) {
          if (countType(game, 'hum_wisp') < 4 && game.spawnEnemy) {
            for (i = -1; i <= 1; i += 2) game.spawnEnemy('hum_wisp', e.x + i * 40, e.y + 10, { tier: 0 });
          }
          e.state = 'idle'; e.stT = 1.5;
        }
      }
      if (!K.contactCircle(e, game, e.x, e.y, 16)) {
        for (i = 0; i < 8; i++) {
          var pa = e.spin + i * TAU / 8;
          if (K.contactCircle(e, game, e.x + Math.cos(pa) * 26, e.y + Math.sin(pa) * 23, 3)) break;
        }
      }
    },
    draw: function (ctx, e) {
      var i;
      for (i = 0; i < 8; i++) {
        var pa = e.spin + i * TAU / 8, px = Math.round(e.x + Math.cos(pa) * 26), py = Math.round(e.y + Math.sin(pa) * 23);
        K.px(ctx, px - 3, py - 3, 7, 7, '#12020e');
        K.px(ctx, px - 2, py - 2, 5, 5, e.flash > 0 ? '#ffffff' : '#d8c8b0');
        K.px(ctx, px - 2, py - 2, 5, 1, '#fff4e0');
      }
      K.spr(ctx, e, 'boss_hum', e.beat > 0.3 ? 1 : 0, e.x, e.y, false, false, 0, 1, 1 + e.beat * 0.08);
    },
    light: function (e) {
      K.glow(e.x, e.y, 40 + e.beat * 16, e.enraged ? '#ff4a6a' : '#ff9ae0', 0.6);
      K.lightAt(e.x, e.y, 56, 0.6);
    }
  });
})(window.AD = window.AD || {});
