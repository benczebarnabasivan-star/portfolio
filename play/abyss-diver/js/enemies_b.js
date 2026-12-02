/* ABYSS DIVER - enemies_b.js
 * Creatures of zones 4-7, built with the shared toolkit AD.EK (enemy_kit.js + helpers from enemies_a.js):
 *   4 The Abyss:     isopod (curls + rolls, armored), mine (chain explosions), ghostjelly (fades, intangible)
 *   5 Hadal Trench:  vent (lava bubble turret), frilled_shark (segmented weaver), blobfish (splits in two)
 *   6 Sunken City:   guardian (stone head turret), crystalcrab (shards), sentinel_eel (circles + dashes)
 *   7 The Heart:     tentacle (wall sweep), spore (homes + pops), hum_wisp (figure-8)
 */
(function (AD) {
  'use strict';

  var K = AD.EK;
  if (!K) return;
  var Grid = K.Grid, TAU = K.TAU, U = AD.util;
  AD.ENEMIES = AD.ENEMIES || {};

  // ------------------------------------------------------------------ sprite painting
  function isopodFrames() {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var g = new Grid(18, 10);
      g.ball(8.5, 5, 7.5, 3.6, 'Ggl');
      g.map(function (x, y, c) { if (c !== '.' && x % 3 === 0) return 'G'; });
      g.set(16, 3, 'G'); g.set(17, 2, 'G'); g.set(16, 6, 'G'); g.set(17, 7, 'G');
      var legs = f ? [3, 7, 11] : [4, 8, 12];
      for (var i = 0; i < legs.length; i++) { g.set(legs[i], 9, 'G'); g.set(legs[i] + 1, 9, 'G'); }
      g.outline('o');
      g.set(14, 4, 'k');
      frames.push(g.rows());
    }
    return frames;
  }
  function isopodBallFrames() {
    var g = new Grid(13, 13);
    g.ball(6.5, 6.5, 5.2, 5.2, 'Ggl');
    g.map(function (x, y, c) { if (c !== '.' && (x + y) % 4 === 0) return 'G'; });
    g.outline('o');
    return [g.rows()];
  }
  function mineFrames() {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var g = new Grid(15, 15);
      g.ball(7.5, 7.5, 4.6, 4.6, 'Mml');
      for (var k = 0; k < 8; k++) {
        var a = k * TAU / 8;
        g.set(7.5 + Math.cos(a) * 5.6, 7.5 + Math.sin(a) * 5.6, 'm');
        g.set(7.5 + Math.cos(a) * 6.6, 7.5 + Math.sin(a) * 6.6, 'l');
      }
      g.outline('o');
      g.set(7, 4, f ? 'r' : 'R'); g.set(8, 4, f ? 'r' : 'R');
      frames.push(g.rows());
    }
    return frames;
  }
  function ventFrames() {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var g = new Grid(14, 13), hot = f ? 'y' : 'r';
      for (var y = 3; y < 13; y++) {
        var half = 3 + (y - 3) * 0.35;
        for (var x = Math.round(7 - half); x < Math.round(7 + half); x++) g.set(x, y, x < 7 - half + 2 ? 'l' : (x > 7 + half - 3 ? 'D' : 'd'));
      }
      g.rect(4, 2, 6, 2, 'D'); g.rect(5, 2, 4, 1, hot);
      g.outline('o');
      g.set(6, 7, hot); g.set(8, 10, hot); g.set(5, 11, hot);
      frames.push(g.rows());
    }
    return frames;
  }
  function sharkHeadFrames() {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var g = new Grid(15, 11), open = f === 1;
      g.ball(7, 5.5, 6.5, 3.6, 'Bbl');
      for (var y = 2; y <= 8; y++) g.set(y % 2 ? 1 : 2, y, 'f');
      if (open) { g.rect(10, 5, 5, 2, 'm'); g.set(11, 5, 'w'); g.set(13, 5, 'w'); g.set(12, 6, 'w'); }
      else { g.line(9, 7, 13, 6, 'B'); g.set(10, 6, 'w'); g.set(12, 6, 'w'); }
      g.outline('o');
      g.set(10, 3, 'y');
      frames.push(g.rows());
    }
    return frames;
  }
  function sharkSegFrames() {
    var g = new Grid(9, 8);
    g.ball(4.5, 4, 4.2, 3.2, 'Bbl');
    g.set(3, 3, 'f');
    g.outline('o');
    return [g.rows()];
  }
  function blobFrames() {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var g = new Grid(19, 15), sq = f === 1;
      g.ball(9.5, sq ? 9 : 8, sq ? 8.5 : 7.5, sq ? 5 : 6, 'Ppl');
      g.ball(12.5, sq ? 10 : 9.5, 2.8, 2.1, 'Ppl');
      g.set(1, 8, 'p'); g.set(17, 8, 'p');
      g.outline('o');
      g.set(7, sq ? 7 : 6, 'k'); g.set(11, sq ? 7 : 6, 'k'); g.set(7, sq ? 6 : 5, 'w'); g.set(11, sq ? 6 : 5, 'w');
      g.set(9, 12, 'P'); g.set(10, 12, 'P'); g.set(8, 13, 'P'); g.set(11, 13, 'P');
      frames.push(g.rows());
    }
    return frames;
  }
  function guardianFrames() {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var g = new Grid(17, 17), eye = f ? 'e' : 'E';
      g.rect(2, 2, 13, 13, 'd');
      g.rect(2, 2, 13, 1, 'l'); g.rect(2, 2, 1, 13, 'l'); g.rect(14, 3, 1, 12, 'D'); g.rect(3, 14, 12, 1, 'D');
      g.set(3, 1, 'l'); g.set(8, 0, 'l'); g.set(8, 1, 'l'); g.set(13, 1, 'l');
      g.rect(4, 6, 9, 1, 'D');
      g.rect(5, 7, 2, 2, eye); g.rect(10, 7, 2, 2, eye);
      g.rect(8, 9, 1, 3, 'D');
      g.rect(5, 12, 7, 1, 'D');
      g.map(function (x, y, c) { if (c === 'd' && K.noise(x, y, 5) < 0.08) return 'D'; });
      g.outline('o');
      frames.push(g.rows());
    }
    return frames;
  }
  function sentinelFrames() {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var g = new Grid(18, 8);
      g.ball(9, 4, 8, 2.8, 'Ttl');
      for (var x = 4; x <= 14; x += 3) { g.set(x, 1, 'g'); g.set(x + 1, 2, 'g'); }
      g.set(1, f ? 2 : 3, 't'); g.set(1, f ? 6 : 5, 't'); g.set(0, f ? 1 : 2, 't'); g.set(0, f ? 7 : 6, 't');
      g.outline('o');
      g.set(14, 3, 'y');
      frames.push(g.rows());
    }
    return frames;
  }
  function sporeFrames() {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var g = new Grid(13, 13), r = f ? 4.4 : 3.6;
      g.ball(6.5, 6.5, r, r, 'Ggl');
      for (var k = 0; k < 6; k++) { var a = k * TAU / 6 + f * 0.5; g.set(6.5 + Math.cos(a) * (r + 1), 6.5 + Math.sin(a) * (r + 1), 'g'); }
      g.outline('o');
      g.set(5, 5, 'p'); g.set(8, 7, 'p'); g.set(6, 9, 'p');
      frames.push(g.rows());
    }
    return frames;
  }
  function wispFrames() {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var g = new Grid(11, 11), r = f ? 3.8 : 3.2;
      g.ball(5.5, 5.5, r, r, 'Mml');
      g.outline('o');
      g.set(4, 4, 'w');
      frames.push(g.rows());
    }
    return frames;
  }

  function defineSprites() {
    if (!AD.sprites) return;
    var ISO = { o: '#0e0a14', G: '#4a4258', g: '#8a7fa0', l: '#c8bfe0', k: '#ff5a5a' };
    K.defPix('enemy_isopod', 18, 10, ISO, isopodFrames(), 9, 6);
    K.defPix('enemy_isopod_ball', 13, 13, ISO, isopodBallFrames());
    K.defPix('enemy_mine', 15, 15, { o: '#05070a', M: '#1e2630', m: '#3e4c5c', l: '#7e8ea0', r: '#ff3030', R: '#601010' }, mineFrames());
    if (K.paint) K.defPix('enemy_ghostjelly', 15, 19, { o: '#2a2a4a', P: '#8a8ac8', p: '#c8c8ff', l: '#f0f0ff', w: '#ffffff', t: '#d8d8ff' }, K.paint.jelly(), 7.5, 6);
    K.defPix('enemy_vent', 14, 13, { o: '#0a0404', D: '#221414', d: '#3a2626', l: '#5a3a34', r: '#ff6a00', y: '#ffe28a' }, ventFrames(), 7, 9);
    var SHK = { o: '#0a0806', B: '#3a3028', b: '#6a5a48', l: '#9a8a70', f: '#8a2a2a', m: '#140808', w: '#f0e8d8', y: '#ffe066' };
    K.defPix('enemy_frilled_shark', 15, 11, SHK, sharkHeadFrames());
    K.defPix('enemy_shark_seg', 9, 8, SHK, sharkSegFrames());
    K.defPix('enemy_blobfish', 19, 15, { o: '#3a1420', P: '#c86a80', p: '#f0a0b0', l: '#ffd0d8', k: '#2a0a14', w: '#ffffff' }, blobFrames());
    K.defPix('enemy_guardian', 17, 17, { o: '#0d1614', D: '#33433f', d: '#4d6360', l: '#78908a', e: '#9dffe0', E: '#1fae84' }, guardianFrames());
    if (K.paint) K.defPix('enemy_crystalcrab', 19, 12, { o: '#06201a', R: '#1a6a5a', r: '#3ac8a8', l: '#9dffe0', w: '#ffffff', k: '#101010', c: '#e0fff8' }, K.paint.crab(true), 9.5, 8);
    K.defPix('enemy_sentinel_eel', 18, 8, { o: '#041614', T: '#14544a', t: '#2a9a84', l: '#7ae0c8', g: '#ffcc33', y: '#ff5a5a' }, sentinelFrames());
    K.defPix('enemy_spore', 13, 13, { o: '#0a1a04', G: '#3a7a1a', g: '#8ad83a', l: '#d8ff8a', p: '#ff6ab4' }, sporeFrames());
    K.defPix('enemy_hum_wisp', 11, 11, { o: '#3a0a30', M: '#c83aa0', m: '#ff9af0', l: '#ffe8ff', w: '#ffffff' }, wispFrames());
  }
  defineSprites();

  // ------------------------------------------------------------------ 4 The Abyss
  K.defineB('isopod', {
    hp: 4, w: 13, h: 7, place: 'floor', pearls: [2, 3], color: '#8a7fa0',
    init: function (e, game) {
      K.attach(e, game, 'floor', 20);
      e.dir = e.facing; e.state = 'walk'; e.stT = 0; e.cool = 1 + K.rnd(e) * 2; e.rollA = 0;
    },
    update: function (e, dt, game) {
      var p = K.ptr(game), s = K.sm(e, game);
      if (e.state === 'walk') {
        if (e.surf === 'floor') {
          var fx = e.x + e.dir * (e.w / 2 + 1);
          if (!K.solid(game, fx, e.y + e.h / 2 + 2) || K.solid(game, fx, e.y)) e.dir = -e.dir;
          else e.x += e.dir * 11 * s * dt;
        } else {
          var fall = K.moveBy(e, 0, 40 * dt, game);
          if (fall.hitY) K.attach(e, game, 'floor', 4);
        }
        e.cool -= dt * (game.rateMult || 1);
        if (p && e.cool <= 0 && Math.abs(p.y - e.y) < 34 && Math.abs(p.x - e.x) < 80) { e.state = 'curl'; e.stT = 0.35; e.dir = p.x < e.x ? -1 : 1; }
      } else if (e.state === 'curl') {
        e.stT -= dt;
        if (e.stT <= 0) {
          e.state = 'roll'; e.stT = 1.8; e.armored = true; e.w = 10; e.h = 10;
          e.vx = e.dir * 110 * s; e.vy = 0;
          K.unstick(e, game);
        }
      } else if (e.state === 'roll') {
        e.vy += 260 * dt;
        var r = K.moveBy(e, e.vx * dt, e.vy * dt, game);
        if (r.hitX) { e.vx = -e.vx * 0.85; e.dir = -e.dir; K.shake(1, 0.08); }
        if (r.hitY) e.vy = e.vy > 0 ? -e.vy * 0.3 : 0;
        e.rollA += e.vx * dt / 5;
        e.stT -= dt;
        if (e.stT <= 0) {
          e.state = 'dizzy'; e.stT = 1.2; e.armored = false; e.w = 13; e.h = 7;
          K.unstick(e, game); K.attach(e, game, 'floor', 14);
        }
      } else {
        e.stT -= dt;
        if (e.stT <= 0) { e.state = 'walk'; e.cool = 1.5; }
      }
      e.facing = e.dir;
      if (e.state === 'roll') K.contactCircle(e, game, e.x, e.y, 5);
      else K.contactRect(e, game, e.x, e.y, e.w - 2, e.h - 1);
    },
    draw: function (ctx, e) {
      if (e.state === 'roll') K.spr(ctx, e, 'enemy_isopod_ball', 0, e.x, e.y, false, false, e.rollA);
      else if (e.state === 'curl') K.spr(ctx, e, 'enemy_isopod_ball', 0, e.x, e.y + 1);
      else {
        var dz = e.state === 'dizzy' && Math.floor(e.at * 6) % 2 ? 1 : 0;
        K.spr(ctx, e, 'enemy_isopod', e.state === 'dizzy' ? 0 : Math.floor(e.at * 7) % 2, e.x + dz, e.y, e.facing < 0);
      }
    }
  });

  function mineExplode(e, game) {
    var R = 30;
    K.shake(4, 0.3);
    if (AD.fx && AD.fx.explosion) AD.fx.explosion(e.x, e.y, 2.3, '#ff8a3a');
    K.sfx('explode', 1, 0.8, e.x, e.y, 0.03);
    var p = K.ptr(game);
    if (p && K.dist(p.x, p.y, e.x, e.y) < R) K.hurtP(game, 1, e.x, e.y);
    var list = (game && game.enemies) || [];
    for (var i = 0; i < list.length; i++) {
      var o = list[i];
      if (o !== e && !o.dead && K.dist(o.x, o.y, e.x, e.y) < R && game.hurtEnemy) game.hurtEnemy(o, 3, e.x, e.y);
    }
  }

  K.defineB('mine', {
    hp: 1, w: 10, h: 10, place: 'swim', pearls: [1, 2], color: '#ff8a3a', heavy: true,
    init: function (e) { e.blink = 0; e.hy = e.y; },
    update: function (e, dt, game) {
      var p = K.ptr(game), d = p ? K.dist(p.x, p.y, e.x, e.y) : 999;
      e.y = e.hy + Math.sin(e.at * 1.2 + (e.seed % 7)) * 2;
      e.blink += dt * (d < 60 ? 9 : 2.5);
      if (p && d < 12 && !e.boom) { e.boom = true; e.hp = 0; }
    },
    onDeath: function (e, game) { mineExplode(e, game); },
    draw: function (ctx, e) {
      for (var i = 0; i < 5; i++) K.px(ctx, e.x, e.y + 7 + i * 2, 1, 1, '#3e4c5c');
      K.spr(ctx, e, 'enemy_mine', Math.floor(e.blink) % 2, e.x, e.y);
    },
    light: function (e) { if (Math.floor(e.blink) % 2) K.glow(e.x, e.y - 3, 8, '#ff3030', 0.65); }
  });

  K.defineB('ghostjelly', {
    hp: 2, w: 10, h: 9, place: 'swim', pearls: [1, 3], color: '#c8c8ff',
    init: function (e) { e.pulseT = K.rnd(e) * 1.5; e.squish = 0; e.vy = 0; e.cyc = K.rnd(e) * 3.2; e.alpha = 1; },
    update: function (e, dt, game) {
      var p = K.ptr(game);
      e.pullX = p ? K.clamp(p.x - e.x, -10, 10) : 0;
      if (K.jellyMove) K.jellyMove(e, dt, game);
      e.cyc = (e.cyc + dt) % 3.2;
      var c = e.cyc;
      e.alpha = c < 1.8 ? 1 : (c < 2.1 ? 1 - (c - 1.8) / 0.3 : (c < 2.9 ? 0 : (c - 2.9) / 0.3));
      e.intangible = e.alpha < 0.4;
      if (e.alpha > 0.6 && !K.contactCircle(e, game, e.x, e.y, 5)) K.contactRect(e, game, e.x, e.y + 7, 8, 7);
    },
    draw: function (ctx, e) {
      if (e.alpha <= 0.02) return;
      K.spr(ctx, e, 'enemy_ghostjelly', K.jellyFrame ? K.jellyFrame(e) : 0, e.x, e.y, false, false, 0, e.alpha * 0.85);
    },
    light: function (e) { K.glow(e.x, e.y, 13, '#c8c8ff', 0.5 * e.alpha); }
  });

  // ------------------------------------------------------------------ 5 Hadal Trench
  K.defineB('vent', {
    hp: 5, w: 11, h: 8, place: 'floor', pearls: [2, 4], color: '#ff6a00', heavy: true,
    init: function (e, game) { K.attach(e, game, 'floor', 20); e.shotT = 1 + K.rnd(e) * 2; e.charge = 0; },
    update: function (e, dt, game) {
      var p = K.ptr(game);
      e.shotT -= dt * (game.rateMult || 1);
      e.charge = e.shotT < 0.6 ? K.clamp(1 - e.shotT / 0.6, 0, 1) : 0;
      if (e.shotT <= 0) {
        e.shotT = 2.4; e.charge = 0;
        if (p && K.dist(p.x, p.y, e.x, e.y) < 190) {
          var n = 4 + (e.tier > 0 ? 2 : 0);
          for (var i = 0; i < n; i++) K.shoot(game, e.x + (K.rnd(e) - 0.5) * 4, e.y - 7, (K.rnd(e) - 0.5) * 50, -60 - K.rnd(e) * 30, { r: 2, color: '#ff8a2a', life: 3 });
          K.sfx('enemyshoot', 0.35, 0.7, e.x, e.y);
          K.bubbles(e.x, e.y - 8, 5, 3);
        }
      }
      K.contactRect(e, game, e.x, e.y, e.w - 2, e.h - 1);
    },
    draw: function (ctx, e) { K.spr(ctx, e, 'enemy_vent', e.charge > 0.3 && Math.floor(e.at * 12) % 2 ? 1 : 0, e.x, e.y); },
    light: function (e) { K.glow(e.x, e.y - 6, 10 + e.charge * 12, '#ff6a00', 0.5 + e.charge * 0.4); }
  });

  var SEG_N = 5, SEG_GAP = 7, TRAIL = 90;
  function segPos(e, k) {
    var L = e.trail.length, idx = ((e.ti - 2 - k * SEG_GAP * 2) % L + L) % L;
    idx -= idx % 2;
    return [e.trail[idx], e.trail[idx + 1]];
  }
  K.defineB('frilled_shark', {
    hp: 5, w: 11, h: 8, place: 'swim', pearls: [3, 4], color: '#6a5a48', drawPad: 80,
    init: function (e) {
      e.ang = e.facing > 0 ? 0 : Math.PI;
      e.trail = []; for (var i = 0; i < TRAIL; i += 2) e.trail.push(e.x, e.y);
      e.ti = 0;
    },
    update: function (e, dt, game) {
      var p = K.ptr(game), s = K.sm(e, game), want;
      if (p && K.dist(p.x, p.y, e.x, e.y) < 200) want = Math.atan2(p.y - e.y, p.x - e.x) + Math.sin(e.at * 3) * 0.6;
      else want = e.ang + Math.sin(e.at * 0.7) * 0.8;
      e.ang += K.clamp(U.wrapAngle(want - e.ang), -1.8 * dt, 1.8 * dt);
      var r = K.moveBy(e, Math.cos(e.ang) * 44 * s * dt, Math.sin(e.ang) * 44 * s * dt, game);
      if (r.hitX || r.hitY) e.ang += Math.PI * 0.6;
      e.trail[e.ti] = e.x; e.trail[e.ti + 1] = e.y; e.ti = (e.ti + 2) % e.trail.length;
      e.facing = Math.cos(e.ang) >= 0 ? 1 : -1;
      if (!K.contactRect(e, game, e.x, e.y, e.w - 2, e.h - 2)) {
        for (var k = 1; k <= SEG_N; k++) { var q = segPos(e, k); if (K.contactCircle(e, game, q[0], q[1], 3)) break; }
      }
    },
    draw: function (ctx, e) {
      for (var k = SEG_N; k >= 1; k--) { var q = segPos(e, k); K.spr(ctx, e, 'enemy_shark_seg', 0, q[0], q[1], e.facing < 0, false, 0, 1, 1 - k * 0.07); }
      var left = Math.cos(e.ang) < 0;
      K.spr(ctx, e, 'enemy_frilled_shark', Math.floor(e.at * 3) % 2, e.x, e.y, left, false, left ? e.ang - Math.PI : e.ang);
    }
  });

  K.defineB('blobfish', {
    hp: 6, w: 15, h: 11, place: 'swim', pearls: [2, 4], color: '#f0a0b0',
    init: function (e) { e.squash = 0; e.mini = !!(e.extra && e.extra.mini); if (e.mini) { e.w = 9; e.h = 7; } },
    update: function (e, dt, game) {
      var p = K.ptr(game), s = K.sm(e, game), sp = (e.mini ? 34 : 17) * s;
      if (p && K.dist(p.x, p.y, e.x, e.y) < 180) {
        var a = Math.atan2(p.y - e.y, p.x - e.x);
        e.vx = K.lerp(e.vx, Math.cos(a) * sp, Math.min(1, dt * 1.5));
        e.vy = K.lerp(e.vy, Math.sin(a) * sp, Math.min(1, dt * 1.5));
      } else { e.vx *= Math.exp(-dt); e.vy = Math.sin(e.at) * 5; }
      var r = K.moveBy(e, e.vx * dt, e.vy * dt, game);
      if (r.hitX) e.vx = -e.vx;
      if (r.hitY) e.vy = -e.vy;
      if (Math.abs(e.vx) > 1) e.facing = e.vx > 0 ? 1 : -1;
      if (e.squash > 0) e.squash -= dt;
      K.contactCircle(e, game, e.x, e.y, e.mini ? 4 : 7);
    },
    onHit: function (e) { e.squash = 0.18; e.vx *= -0.3; e.vy *= -0.3; return true; },
    onDeath: function (e, game) {
      if (e.mini || !game || !game.spawnEnemy) return;
      for (var i = -1; i <= 1; i += 2) {
        var m = game.spawnEnemy('blobfish', e.x + i * 6, e.y, { mini: true, tier: e.tier });
        if (m) { m.vx = i * 60; m.vy = -20; m.hp = m.maxHp = Math.max(1, Math.round(m.maxHp / 3)); }
      }
    },
    draw: function (ctx, e) { K.spr(ctx, e, 'enemy_blobfish', e.squash > 0 ? 1 : 0, e.x, e.y, e.facing < 0, false, 0, 1, e.mini ? 0.6 : 1); }
  });

  // ------------------------------------------------------------------ 6 Sunken City
  K.defineB('guardian', {
    hp: 6, w: 13, h: 13, place: 'wall', pearls: [3, 5], color: '#5ff0c8', heavy: true,
    init: function (e, game) {
      K.attach(e, game, 'wall', 20);
      if (e.surf === 'none') K.attach(e, game, 'floor', 20);
      e.shotT = 1 + K.rnd(e) * 1.5; e.charge = 0;
    },
    update: function (e, dt, game) {
      var p = K.ptr(game);
      e.shotT -= dt * (game.rateMult || 1);
      e.charge = e.shotT < 0.5 ? K.clamp(1 - e.shotT / 0.5, 0, 1) : 0;
      if (e.shotT <= 0) {
        e.shotT = 2.0;
        if (p && K.dist(p.x, p.y, e.x, e.y) < 170 && K.rayClear(game, e.x, e.y, p.x, p.y)) {
          var a = Math.atan2(p.y - e.y, p.x - e.x), spread = (e.tier > 0 || (game.depthM || 0) > 2600) ? 1 : 0;
          for (var i = -spread; i <= spread; i++) K.shoot(game, e.x, e.y, Math.cos(a + i * 0.3) * 70, Math.sin(a + i * 0.3) * 70, { r: 2, color: '#5ff0c8', life: 4 });
          K.sfx('enemyshoot', 0.4, 1.2, e.x, e.y);
        }
      }
      K.contactRect(e, game, e.x, e.y, e.w - 2, e.h - 2);
    },
    draw: function (ctx, e) { K.spr(ctx, e, 'enemy_guardian', e.charge > 0.2 ? 1 : 0, e.x, e.y); },
    light: function (e) { K.glow(e.x, e.y - 1, 8 + e.charge * 10, '#5ff0c8', 0.4 + e.charge * 0.5); }
  });

  K.defineB('crystalcrab', {
    hp: 4, w: 13, h: 7, place: 'floor', pearls: [2, 4], color: '#3ac8a8',
    init: function (e, game) { if (K.crabInit) K.crabInit(e, game); },
    update: function (e, dt, game) { if (K.crabUpdate) K.crabUpdate(e, dt, game, 15); },
    onHit: function (e, dmg, game) {
      for (var i = 0; i < 3; i++) K.shoot(game, e.x, e.y - 5, (K.rnd(e) - 0.5) * 90, -40 - K.rnd(e) * 50, { r: 1, color: '#9dffe0', life: 1.2 });
      return true;
    },
    draw: function (ctx, e) { K.spr(ctx, e, 'enemy_crystalcrab', e.state === 'snap' ? 2 : (Math.floor(e.at * 8) % 2), e.x, e.y, e.facing < 0); },
    light: function (e) { K.glow(e.x, e.y - 4, 8, '#9dffe0', 0.35); }
  });

  K.defineB('sentinel_eel', {
    hp: 4, w: 13, h: 6, place: 'swim', pearls: [2, 4], color: '#2a9a84',
    init: function (e) { e.hx = e.x; e.hy = e.y; e.orb = K.rnd(e) * TAU; e.state = 'circle'; e.stT = 2 + K.rnd(e) * 1.5; e.ang = 0; },
    update: function (e, dt, game) {
      var p = K.ptr(game), s = K.sm(e, game);
      if (e.state === 'circle') {
        e.orb += dt * 1.6 * s;
        var tx = e.hx + Math.cos(e.orb) * 28, ty = e.hy + Math.sin(e.orb) * 18;
        var dx = tx - e.x, dy = ty - e.y;
        if (Math.abs(dx) + Math.abs(dy) > 0.5) e.ang = Math.atan2(dy, dx);
        K.moveBy(e, dx * Math.min(1, dt * 4), dy * Math.min(1, dt * 4), game);
        if (p) { e.hx += K.clamp(p.x - e.hx, -1, 1) * 8 * dt; e.hy += K.clamp(p.y - e.hy, -1, 1) * 8 * dt; }
        e.stT -= dt * (game.rateMult || 1);
        if (e.stT <= 0) {
          if (p && K.dist(p.x, p.y, e.x, e.y) < 130) { e.state = 'aim'; e.stT = 0.4; e.ang = Math.atan2(p.y - e.y, p.x - e.x); }
          else e.stT = 0.5;
        }
      } else if (e.state === 'aim') {
        e.stT -= dt;
        if (e.stT <= 0) {
          e.state = 'dash'; e.stT = 0.55;
          e.vx = Math.cos(e.ang) * 175 * s; e.vy = Math.sin(e.ang) * 175 * s;
          K.sfx('charge', 0.4, 1.5, e.x, e.y);
        }
      } else {
        e.stT -= dt;
        var r = K.moveBy(e, e.vx * dt, e.vy * dt, game);
        if (r.hitX || r.hitY || e.stT <= 0) { e.state = 'circle'; e.stT = 2.5 + K.rnd(e); e.hx = e.x; e.hy = e.y; }
      }
      e.facing = Math.cos(e.ang) >= 0 ? 1 : -1;
      K.contactRect(e, game, e.x, e.y, e.w - 2, e.h - 1);
    },
    draw: function (ctx, e) {
      var left = Math.cos(e.ang) < 0, jit = e.state === 'aim' ? Math.round(Math.sin(e.at * 70)) : 0;
      K.spr(ctx, e, 'enemy_sentinel_eel', Math.floor(e.at * 6) % 2, e.x + jit, e.y, left, false, left ? e.ang - Math.PI : e.ang);
    },
    light: function (e) { K.glow(e.x, e.y, 7, '#ff5a5a', 0.3); }
  });

  // ------------------------------------------------------------------ 7 The Heart
  function armPoints(e) {
    var n = 10, pts = [], x = e.bx, y = e.by, seg = e.len / n;
    var a0 = e.base + e.sweep;
    for (var i = 0; i <= n; i++) {
      pts.push([x, y, 5 - 3 * i / n]);
      var a = a0 + Math.sin(e.at * 2.2 + i * 0.6) * 0.12 * i;
      x += Math.cos(a) * seg; y += Math.sin(a) * seg;
    }
    return pts;
  }
  function disc(ctx, x, y, r, color) {
    ctx.fillStyle = color;
    var R = Math.round(r);
    for (var yy = -R; yy <= R; yy++) {
      var hw = Math.round(Math.sqrt(Math.max(0, r * r - yy * yy)));
      ctx.fillRect(Math.round(x) - hw, Math.round(y) + yy, hw * 2 + 1, 1);
    }
  }
  K.disc = disc;

  K.defineB('tentacle', {
    hp: 6, w: 10, h: 10, place: 'wall', pearls: [3, 5], color: '#d86a90', heavy: true, drawPad: 100,
    init: function (e, game) {
      K.attach(e, game, 'wall', 24);
      if (e.surf === 'none') K.attach(e, game, 'floor', 24);
      e.bx = e.x; e.by = e.y;
      e.base = e.surf === 'floor' ? -Math.PI / 2 : (e.side > 0 ? Math.PI : 0);
      e.len = 4; e.state = 'hidden'; e.stT = K.rnd(e) * 1.5; e.sweep = 0; e.dirS = 1; e.pts = null;
    },
    update: function (e, dt, game) {
      var p = K.ptr(game), s = K.sm(e, game), near = p && K.dist(p.x, p.y, e.bx, e.by) < 100;
      if (e.state === 'hidden') {
        e.len = Math.max(4, e.len - 60 * dt);
        e.stT -= dt * (game.rateMult || 1);
        if (e.stT <= 0 && near) {
          e.state = 'rise';
          var toP = Math.atan2(p.y - e.by, p.x - e.bx);
          e.dirS = U.wrapAngle(toP - e.base) > 0 ? 1 : -1;
          e.sweep = -0.9 * e.dirS;
        }
      } else if (e.state === 'rise') {
        e.len = Math.min(58, e.len + 90 * s * dt);
        if (e.len >= 58) { e.state = 'sweep'; e.stT = 1.6 / s; K.sfx('charge', 0.4, 0.6, e.x, e.y); }
      } else if (e.state === 'sweep') {
        e.stT -= dt;
        e.sweep += e.dirS * 1.1 * s * dt;
        if (e.stT <= 0) e.state = 'retract';
      } else {
        e.len -= 45 * dt;
        if (e.len <= 4) { e.len = 4; e.state = 'hidden'; e.stT = 1.2 + K.rnd(e); }
      }
      e.armored = e.len < 30;
      e.pts = armPoints(e);
      var tip = e.pts[e.pts.length - 1];
      e.x = tip[0]; e.y = tip[1];
      if (e.len > 8) {
        for (var i = 2; i < e.pts.length; i += 2) if (K.contactCircle(e, game, e.pts[i][0], e.pts[i][1], e.pts[i][2])) break;
      }
    },
    draw: function (ctx, e) {
      var pts = e.pts || armPoints(e), fl = e.flash > 0, i;
      for (i = 0; i < pts.length; i++) disc(ctx, pts[i][0], pts[i][1], pts[i][2] + 1, '#150409');
      for (i = 0; i < pts.length; i++) {
        disc(ctx, pts[i][0], pts[i][1], pts[i][2], fl ? '#ffffff' : (i % 2 ? '#a04468' : '#c05078'));
        if (i % 2 === 0 && pts[i][2] > 2.5 && !fl) K.px(ctx, pts[i][0], pts[i][1] + 1, 1, 1, '#ffd0e0');
      }
    }
  });

  K.defineB('spore', {
    hp: 1, w: 8, h: 8, place: 'swim', pearls: [1, 1], color: '#8ad83a',
    init: function (e) { e.life = 5 + K.rnd(e) * 2; e.popped = false; },
    update: function (e, dt, game) {
      var p = K.ptr(game), s = K.sm(e, game);
      if (p) {
        var d = K.dist(p.x, p.y, e.x, e.y) || 1;
        if (d < 170) {
          e.vx = K.lerp(e.vx, (p.x - e.x) / d * 24 * s, Math.min(1, dt));
          e.vy = K.lerp(e.vy, (p.y - e.y) / d * 24 * s, Math.min(1, dt));
          e.life -= dt;
          if (d < 26) e.life = Math.min(e.life, 0.5);
        }
      }
      K.moveBy(e, e.vx * dt, e.vy * dt, game);
      if (e.life <= 0 && !e.popped) { e.popped = true; e.hp = 0; }
      K.contactCircle(e, game, e.x, e.y, 4);
    },
    onDeath: function (e, game) {
      if (!e.popped) return;
      var p = K.ptr(game), a0 = p ? Math.atan2(p.y - e.y, p.x - e.x) : 0;
      for (var i = -1; i <= 1; i++) K.shoot(game, e.x, e.y, Math.cos(a0 + i * 0.5) * 60, Math.sin(a0 + i * 0.5) * 60, { r: 2, color: '#c8ff5a', life: 3 });
      K.sfx('enemyshoot', 0.4, 1.4, e.x, e.y);
    },
    draw: function (ctx, e) { K.spr(ctx, e, 'enemy_spore', Math.floor(e.at * (e.life < 1.5 ? 12 : 3)) % 2, e.x, e.y); },
    light: function (e) { K.glow(e.x, e.y, 9, '#8ad83a', 0.45); }
  });

  K.defineB('hum_wisp', {
    hp: 2, w: 8, h: 8, place: 'swim', pearls: [1, 2], color: '#ff9af0',
    init: function (e) { e.hx = e.x; e.hy = e.y; e.ph = K.rnd(e) * TAU; e.tx = [e.x, e.x, e.x, e.x]; e.ty = [e.y, e.y, e.y, e.y]; e.trT = 0; },
    update: function (e, dt, game) {
      var p = K.ptr(game), s = K.sm(e, game);
      if (p && K.dist(p.x, p.y, e.hx, e.hy) < 200) {
        e.hx += K.clamp(p.x - e.hx, -1, 1) * 14 * s * dt;
        e.hy += K.clamp(p.y - e.hy, -1, 1) * 14 * s * dt;
      }
      e.ph += dt * 1.7 * s;
      var tx = e.hx + Math.sin(e.ph) * 38, ty = e.hy + Math.sin(e.ph * 2) * 16;
      if (K.solid(game, tx, ty)) { e.hx += (e.x - e.hx) * 0.5; e.hy += (e.y - e.hy) * 0.5; }
      else K.moveBy(e, (tx - e.x) * Math.min(1, dt * 6), (ty - e.y) * Math.min(1, dt * 6), game);
      e.trT -= dt;
      if (e.trT <= 0) { e.trT = 0.05; e.tx.unshift(e.x); e.tx.pop(); e.ty.unshift(e.y); e.ty.pop(); }
      K.contactCircle(e, game, e.x, e.y, 4);
    },
    draw: function (ctx, e) {
      for (var i = 3; i >= 0; i--) { ctx.globalAlpha = 0.5 - i * 0.1; K.px(ctx, e.tx[i], e.ty[i], 2, 2, '#ff9af0'); }
      ctx.globalAlpha = 1;
      K.spr(ctx, e, 'enemy_hum_wisp', Math.floor(e.at * 6) % 2, e.x, e.y);
    },
    light: function (e) { K.glow(e.x, e.y, 14, '#ff9af0', 0.7); K.lightAt(e.x, e.y, 16, 0.5); }
  });
})(window.AD = window.AD || {});
