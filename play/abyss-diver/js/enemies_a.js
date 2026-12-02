/* ABYSS DIVER - enemies_a.js
 * Creatures of zones 0-3, built with the shared toolkit AD.EK (enemy_kit.js):
 *   0 Sunlit Reef:    reeffish, crab, jelly, urchin
 *   1 Kelp Forest:    eel, puffer, starfish
 *   2 Twilight Zone:  squid, lanternfish (schools), barracuda, jelly_glow
 *   3 Midnight Zone:  angler, gulper, vampsquid
 * Every creature moves itself, handles its own contact damage and telegraphs attacks.
 * Shared helpers are exported on AD.EK for enemies_b.js (crabUpdate, jellyMove, paint.*).
 */
(function (AD) {
  'use strict';

  var K = AD.EK;
  if (!K) return;
  var Grid = K.Grid, TAU = K.TAU, U = AD.util;

  // ------------------------------------------------------------------ sprite painting
  function reefFishFrames() {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var g = new Grid(17, 11);
      g.ball(9.5, 5.5, 5.6, 3.5, 'dbl');
      g.map(function (x, y, c) { if (c !== '.' && (x === 7 || x === 8 || x === 11)) return y < 5 ? 'S' : 's'; });
      g.set(9, 1, 't'); g.set(10, 1, 't'); g.set(8, 2, 't'); g.set(11, 2, 't');
      g.set(9, 9, 't'); g.set(10, 9, 't');
      var w = f ? 1 : 0;
      for (var y = 2 + w; y <= 8 - w; y++) { g.set(2, y, 't'); if (y > 3 && y < 8) g.set(3, y, 't'); }
      g.set(4, 5, 't'); g.set(3, 5, 'T');
      g.set(1, 2 + w, 't'); g.set(1, 8 - w, 't');
      g.outline('o');
      g.set(13, 4, 'w'); g.set(13, 5, 'k'); g.set(14, 6, 'd');
      frames.push(g.rows());
    }
    return frames;
  }

  function crabFrames(crystal) {
    var frames = [];
    for (var f = 0; f < 3; f++) {
      var g = new Grid(19, 12), snap = f === 2;
      g.ball(9.5, 7, 6, 3.4, 'Rrl');
      var cy = snap ? 3 : 6;
      g.ball(2.5, cy, 2.2, 1.8, 'Rrl'); g.ball(16.5, cy, 2.2, 1.8, 'Rrl');
      g.line(4, 7, 3, cy + 1, 'R'); g.line(15, 7, 16, cy + 1, 'R');
      if (snap) { g.set(1, cy - 2, 'c'); g.set(3, cy - 2, 'c'); g.set(16, cy - 2, 'c'); g.set(18, cy - 2, 'c'); }
      var legs = f === 1 ? [5, 7, 12, 14] : [6, 8, 11, 13];
      for (var i = 0; i < legs.length; i++) { g.set(legs[i], 10, 'R'); g.set(legs[i] + (legs[i] < 10 ? -1 : 1), 11, 'R'); }
      g.set(7, 3, 'r'); g.set(12, 3, 'r'); g.set(7, 2, 'w'); g.set(12, 2, 'w');
      if (crystal) { g.line(8, 4, 7, 1, 'c'); g.line(10, 4, 10, 0, 'c'); g.line(12, 4, 13, 1, 'c'); }
      g.outline('o');
      g.set(7, 2, 'k'); g.set(12, 2, 'k');
      frames.push(g.rows());
    }
    return frames;
  }

  function jellyFrames() {
    var frames = [];
    for (var f = 0; f < 3; f++) {
      var g = new Grid(15, 19), rx = f === 1 ? 4.6 : 5.6, ry = f === 1 ? 5.2 : 4.4, cy = f === 1 ? 5.5 : 6;
      g.ball(7.5, cy, rx, ry, 'Ppl', function (x, y) { return y <= cy + 1; });
      for (var x = Math.ceil(7.5 - rx); x < 7.5 + rx; x++) g.set(x, Math.floor(cy) + 2, 'l');
      g.set(6, Math.floor(cy) - 2, 'w'); g.set(5, Math.floor(cy) - 1, 'w');
      g.outline('o');
      var tx = [4, 6, 9, 11];
      for (var i = 0; i < tx.length; i++) {
        for (var j = 0; j < 8 + (i % 2) * 2; j++) {
          var yy = Math.floor(cy) + 4 + j, xx = tx[i] + Math.round(Math.sin(j * 0.8 + f * 2 + i) * 0.8);
          g.set(xx, yy, j % 3 === 2 ? 'l' : 't');
        }
      }
      frames.push(g.rows());
    }
    return frames;
  }

  function urchinFrames() {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var g = new Grid(17, 17);
      g.ball(8.5, 8.5, 3.6, 3.6, 'Vvl');
      g.outline('o');
      var len = f ? 7 : 6;
      for (var k = 0; k < 12; k++) {
        var a = k / 12 * TAU + (f ? 0.13 : 0);
        for (var d = 4.5; d <= len; d += 0.5) g.set(8.5 + Math.cos(a) * d, 8.5 + Math.sin(a) * d, d >= len - 0.5 ? 'w' : 's');
      }
      frames.push(g.rows());
    }
    return frames;
  }

  function eelHeadFrames() {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var g = new Grid(14, 11), open = f === 1;
      g.ball(6, 5.5, 6, 3.4, 'Ggl');
      g.map(function (x, y, c) { if (c !== '.' && (x * 7 + y * 13) % 11 === 0) return 's'; });
      if (open) { g.rect(9, 5, 5, 2, 'r'); g.set(10, 5, 'w'); g.set(12, 5, 'w'); g.set(11, 6, 'w'); }
      else g.line(8, 7, 12, 6, 'G');
      g.outline('o');
      g.set(8, 3, 'y'); g.set(9, 3, 'k');
      frames.push(g.rows());
    }
    return frames;
  }

  function eelBodyFrames() {
    var g = new Grid(6, 9);
    g.ball(3, 4.5, 3.4, 3.2, 'Ggl');
    g.set(2, 3, 's'); g.set(4, 6, 's');
    g.outline('o');
    return [g.rows()];
  }

  function pufferFrames() {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var g = new Grid(16, 12);
      g.ball(8.5, 6, 5.3, 4.2, 'DObl');
      g.map(function (x, y, c) { if (c !== '.' && y >= 7) return 'y'; });
      g.map(function (x, y, c) { if (c === 'O' && (x + y * 3) % 5 === 0) return 'D'; });
      var fy = f ? 1 : 0;
      g.set(2, 4 + fy, 'O'); g.set(2, 7 - fy, 'O'); g.set(3, 5, 'O'); g.set(3, 6, 'O');
      g.set(8, 9, 'b'); g.set(8, 10, 'b');
      g.outline('o');
      g.set(11, 4, 'w'); g.set(12, 4, 'k'); g.set(14, 6, 'k');
      frames.push(g.rows());
    }
    return frames;
  }

  function pufferBigFrames() {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var g = new Grid(25, 25);
      g.ball(12.5, 12.5, 8, 8, 'DObl');
      g.map(function (x, y, c) { if (c !== '.' && y >= 15) return 'y'; });
      g.map(function (x, y, c) { if (c === 'O' && (x * 2 + y * 3) % 7 === 0) return 'D'; });
      g.outline('o');
      var len = f ? 12 : 11;
      for (var k = 0; k < 16; k++) {
        var a = k / 16 * TAU;
        for (var d = 9; d <= len; d += 0.5) g.set(12.5 + Math.cos(a) * d, 12.5 + Math.sin(a) * d, d >= len - 0.5 ? 't' : 'S');
      }
      g.set(16, 9, 'w'); g.set(17, 9, 'w'); g.set(17, 10, 'k'); g.set(16, 10, 'k');
      g.rect(18, 14, 2, 2, 'k');
      frames.push(g.rows());
    }
    return frames;
  }

  function starFrames() {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var g = new Grid(15, 15);
      for (var k = 0; k < 5; k++) {
        var a = -Math.PI / 2 + k * TAU / 5, len = 6 + (f && k % 2 ? -1 : 0);
        for (var d = 0; d <= len; d += 0.5) {
          var w = d < len * 0.55 ? 1.4 : 0.6;
          g.ell(7.5 + Math.cos(a) * d, 7.5 + Math.sin(a) * d, w, w, 'O');
        }
      }
      g.ball(7.5, 7.5, 2.6, 2.6, 'DOl');
      g.map(function (x, y, c) { if (c === 'O' && (x * 3 + y * 5) % 7 === 0) return 's'; });
      g.outline('o');
      g.set(7, 7, 'D');
      frames.push(g.rows());
    }
    return frames;
  }

  function squidFrames() {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var g = new Grid(13, 19), sq = f === 1, rx = sq ? 4.4 : 3.5;
      g.ball(6.5, 6, rx, 6, 'Rrl');
      g.set(6.5 - rx - 1, 2, 'r'); g.set(6.5 - rx - 1.5, 3, 'r'); g.set(6.5 + rx, 2, 'r'); g.set(6.5 + rx + 0.5, 3, 'r');
      g.map(function (x, y, c) { if (c === 'r' && (x * 5 + y * 3) % 7 === 0) return 'R'; });
      g.rect(4, 11, 5, 2, 'r');
      var xs = [4.5, 5.5, 7.5, 8.5];
      for (var i = 0; i < 4; i++) {
        for (var j = 0; j < 6; j++) {
          var x = xs[i] + (sq ? (i < 2 ? -1 : 1) * j * 0.45 : Math.sin(j * 0.9 + i) * 0.5);
          g.set(x, 13 + j, j > 3 ? 'l' : 'r');
        }
      }
      g.outline('o');
      g.set(4, 11, 'k'); g.set(8, 11, 'k'); g.set(4, 10, 'w'); g.set(8, 10, 'w');
      frames.push(g.rows());
    }
    return frames;
  }

  function lanternFrames() {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var g = new Grid(12, 8);
      g.ball(6.5, 3.5, 4.5, 2.5, 'Bbl');
      g.set(1, 1 + f, 'b'); g.set(1, 5 - f, 'b'); g.set(2, 2, 'b'); g.set(2, 4, 'b'); g.set(1, 3, 'B');
      g.outline('o');
      g.set(8, 2, 'w'); g.set(9, 2, 'k');
      g.set(4, 5, 'c'); g.set(6, 5, 'c'); g.set(8, 5, 'c');
      frames.push(g.rows());
    }
    return frames;
  }

  function barracudaFrames() {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var g = new Grid(26, 9);
      g.ball(13.5, 4.5, 10.5, 2.6, 'Ssl');
      g.map(function (x, y, c) { if (c !== '.' && y < 4 && (x === 9 || x === 12 || x === 15 || x === 18)) return 'd'; });
      var w = f ? 1 : 0;
      g.set(2, 2 + w, 'y'); g.set(2, 6 - w, 'y'); g.set(1, 1 + w, 'y'); g.set(1, 7 - w, 'y'); g.set(3, 3, 'y'); g.set(3, 5, 'y'); g.set(3, 4, 'y');
      g.set(14, 1, 'y'); g.set(15, 1, 'y');
      g.line(19, 5, 24, 5, 'S');
      g.outline('o');
      g.set(20, 3, 'k'); g.set(21, 5, 'w'); g.set(23, 5, 'w');
      frames.push(g.rows());
    }
    return frames;
  }

  function anglerFrames() {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var g = new Grid(24, 19), open = f === 1;
      g.ball(11, 10, 9, 7.5, 'Ddb');
      g.set(1, 7, 'd'); g.set(1, 13, 'd'); g.set(2, 8, 'd'); g.set(2, 12, 'd'); g.set(1, 8, 'b'); g.set(1, 12, 'b');
      for (var sx = 6; sx <= 14; sx += 4) g.line(sx, 3, sx - 1, 1, 'b');
      if (open) {
        for (var x = 13; x <= 22; x++) {
          var hh = (x - 13) * 0.45;
          for (var y = Math.round(10 - hh); y <= Math.round(12 + hh); y++) g.set(x, y, 'm');
          if (x % 2 === 0) { g.set(x, Math.round(10 - hh), 'w'); g.set(x, Math.round(12 + hh), 'w'); }
        }
      } else {
        g.line(12, 12, 20, 11, 'm');
        for (var tx2 = 13; tx2 <= 19; tx2 += 2) g.set(tx2, 11, 'w');
      }
      g.outline('o');
      g.set(15, 7, 'y'); g.set(16, 7, 'k');
      frames.push(g.rows());
    }
    return frames;
  }

  function gulperFrames() {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var g = new Grid(20, 16), open = f === 1;
      if (open) {
        g.ball(10, 6, 9, 5, 'Ddb', function (x, y) { return y <= 6; });
        g.ball(10, 10, 9, 5, 'Ddb', function (x, y) { return y >= 10; });
        for (var x = 3; x <= 18; x++) {
          var hh = (x - 3) * 0.3;
          for (var y = Math.round(8 - hh); y <= Math.round(8 + hh); y++) g.set(x, y, 'm');
          g.set(x, Math.round(8 - hh), 'm');
        }
        g.rect(2, 6, 2, 5, 'd');
      } else {
        g.ball(10, 7, 9, 4, 'Ddb', function (x, y) { return y <= 7; });
        g.ball(10, 8, 9, 3, 'Ddb', function (x, y) { return y >= 8; });
        g.line(3, 8, 18, 8, 'm');
      }
      g.outline('o');
      g.set(5, open ? 4 : 5, 'w');
      frames.push(g.rows());
    }
    return frames;
  }

  function vampFrames() {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var g = new Grid(17, 15), wide = f === 0;
      g.ball(8.5, 5, 4.5, 4.5, 'Rrl');
      for (var y = 7; y <= 13; y++) {
        var half = 3 + (y - 7) * (wide ? 0.95 : 0.55);
        for (var x = Math.round(8.5 - half); x <= Math.round(8.5 + half) - 1; x++) g.set(x, y, (x + y) % 3 ? 'R' : 'r');
      }
      var h2 = 3 + 6 * (wide ? 0.95 : 0.55);
      g.set(Math.round(8.5 - h2), 13, 'l'); g.set(Math.round(8.5 + h2) - 1, 13, 'l');
      g.outline('o');
      g.set(6, 5, 'e'); g.set(10, 5, 'e');
      frames.push(g.rows());
    }
    return frames;
  }

  var JELLY_GLOW_PAL = { o: '#04122a', P: '#1a6aa8', p: '#4ad0ff', l: '#c8fbff', w: '#ffffff', t: '#7ff0ff' };

  function defineSprites() {
    if (!AD.sprites) return;
    var jf = jellyFrames();
    K.defPix('enemy_reeffish', 17, 11, { o: '#1b1030', d: '#c07a10', b: '#ffc933', l: '#fff08a', S: '#1d3f8a', s: '#2f6fd8', t: '#ff8a3a', T: '#c85a1a', w: '#ffffff', k: '#101018' }, reefFishFrames());
    K.defPix('enemy_crab', 19, 12, { o: '#2a0808', R: '#8a1a16', r: '#e8453a', l: '#ff9a7a', w: '#ffffff', k: '#101010', c: '#ffd0b8' }, crabFrames(false), 9.5, 8);
    K.defPix('enemy_jelly', 15, 19, { o: '#3a0a2a', P: '#c8559a', p: '#ff8ad0', l: '#ffd0ee', w: '#ffffff', t: '#ff9ad5' }, jf, 7.5, 6);
    K.defPix('enemy_jelly_glow', 15, 19, JELLY_GLOW_PAL, jf, 7.5, 6);
    K.defPix('enemy_urchin', 17, 17, { o: '#12061e', V: '#3c1a5c', v: '#7a3b8f', l: '#b86ad0', s: '#2a1040', w: '#e0a8ff' }, urchinFrames());
    K.defPix('enemy_eel', 14, 11, { o: '#0a1a0a', G: '#2f5a2a', g: '#5f9a3a', l: '#9ed06a', s: '#d8e8a0', y: '#ffe066', k: '#101010', r: '#c8404a', w: '#ffffff' }, eelHeadFrames());
    K.defPix('enemy_eel_body', 6, 9, { o: '#0a1a0a', G: '#2f5a2a', g: '#5f9a3a', l: '#9ed06a', s: '#d8e8a0' }, eelBodyFrames());
    var PUF = { o: '#2a1206', D: '#a04a14', O: '#e8792a', b: '#ffb35a', l: '#ffe0a0', y: '#fff2c8', k: '#101010', w: '#ffffff', S: '#6b3a1e', t: '#fff2c8' };
    K.defPix('enemy_puffer', 16, 12, PUF, pufferFrames());
    K.defPix('enemy_puffer_big', 25, 25, PUF, pufferBigFrames());
    K.defPix('enemy_starfish', 15, 15, { o: '#3a1204', D: '#b8501a', O: '#ff8c42', l: '#ffc89a', s: '#fff0d8' }, starFrames());
    K.defPix('enemy_squid', 13, 19, { o: '#2a0612', R: '#9a2438', r: '#e85a6a', l: '#ffb0b8', w: '#ffffff', k: '#101010' }, squidFrames(), 6.5, 8);
    K.defPix('enemy_lanternfish', 12, 8, { o: '#050a1a', B: '#12305a', b: '#2a5a9a', l: '#6a9ad0', c: '#7ff0ff', w: '#e8f8ff', k: '#000000' }, lanternFrames());
    K.defPix('enemy_barracuda', 26, 9, { o: '#0a121c', S: '#6a7a8c', s: '#b8c6d4', l: '#eef4fa', d: '#3a4656', y: '#ffcf3a', w: '#ffffff', k: '#101010' }, barracudaFrames());
    K.defPix('enemy_angler', 24, 19, { o: '#000000', D: '#141024', d: '#2a2240', b: '#463a62', m: '#07040c', w: '#e8e0d0', y: '#ffe066', k: '#101010' }, anglerFrames());
    K.defPix('enemy_gulper', 20, 16, { o: '#000000', D: '#10141e', d: '#1e2638', b: '#34405a', m: '#050308', w: '#e0f0ff' }, gulperFrames());
    K.defPix('enemy_vampsquid', 17, 15, { o: '#08020a', R: '#5a0a1e', r: '#8a1a34', l: '#c84a6a', e: '#6ad8ff' }, vampFrames(), 8.5, 7);
  }
  defineSprites();

  // ------------------------------------------------------------------ shared behaviours (exported)
  function crabUpdate(e, dt, game, speed) {
    var p = K.ptr(game), s = K.sm(e, game);
    if (e.surf !== 'floor') {
      var fall = K.moveBy(e, 0, 40 * dt, game);
      if (fall.hitY) K.attach(e, game, 'floor', 4);
    } else if (e.state === 'walk') {
      var fx = e.x + e.dir * (e.w / 2 + 1);
      var floorAhead = K.solid(game, fx, e.y + e.h / 2 + 2), wallAhead = K.solid(game, fx, e.y);
      if (!floorAhead || wallAhead) e.dir = -e.dir;
      else e.x += e.dir * speed * s * dt;
      e.cool -= dt;
      if (p && e.cool <= 0 && Math.abs(p.x - e.x) < 34 && Math.abs(p.y - e.y) < 26) {
        e.state = 'snap'; e.snapT = 0.8; e.dir = p.x < e.x ? -1 : 1;
        K.sfx('enemyshoot', 0.35, 1.6, e.x, e.y);
      }
    } else {
      e.snapT -= dt;
      if (e.snapT <= 0) { e.state = 'walk'; e.cool = 1.2; }
    }
    e.facing = e.dir;
    var snapping = e.state === 'snap';
    K.contactRect(e, game, e.x, e.y - (snapping ? 2 : 0), e.w + (snapping ? 6 : -2), e.h + (snapping ? 3 : -1));
  }
  function crabInit(e, game) { K.attach(e, game, 'floor', 20); e.dir = e.facing; e.state = 'walk'; e.snapT = 0; e.cool = 0; }

  function jellyMove(e, dt, game) {
    var s = K.sm(e, game);
    e.pulseT -= dt;
    if (e.pulseT <= 0) { e.pulseT = 1.6 + K.rnd(e) * 0.7; e.vy = -32 * s; e.squish = 0.3; }
    e.vy = Math.min(e.vy + 24 * dt, 9 * s);
    e.vx = Math.sin(e.at * 0.7 + (e.seed % 10)) * 6 + (e.pullX || 0);
    K.moveBy(e, e.vx * dt, e.vy * dt, game);
    if (e.squish > 0) e.squish -= dt;
  }
  function jellyFrame(e) { return e.squish > 0 ? 1 : (Math.floor(e.at * 3) % 2 ? 0 : 2); }

  K.crabUpdate = crabUpdate;
  K.crabInit = crabInit;
  K.jellyMove = jellyMove;
  K.jellyFrame = jellyFrame;
  K.paint = { crab: crabFrames, jelly: jellyFrames };

  // ------------------------------------------------------------------ 0 Sunlit Reef
  K.defineB('reeffish', {
    hp: 1, w: 12, h: 7, place: 'swim', pearls: [1, 1], color: '#ffc933',
    init: function (e) { e.vx = e.facing * 16; e.bob = K.rnd(e) * TAU; e.turnT = 1.5 + K.rnd(e) * 3; },
    update: function (e, dt, game) {
      var s = K.sm(e, game), sp = 20 * s, p = K.ptr(game);
      e.turnT -= dt;
      var ahead = K.probe(game, e.x + e.facing * (e.w / 2 + 1), e.y, e.facing, 0, 10);
      if ((ahead >= 0 && ahead < 6) || e.turnT <= 0) { e.facing = -e.facing; e.turnT = 2.5 + K.rnd(e) * 3; }
      // curious: drifts toward the sub when it is close
      var vy = Math.sin(e.at * 1.7 + e.bob) * 7;
      if (p && K.dist(p.x, p.y, e.x, e.y) < 70) vy += K.clamp(p.y - e.y, -12, 12);
      e.vx = K.lerp(e.vx, e.facing * sp, Math.min(1, dt * 2));
      var r = K.moveBy(e, e.vx * dt, vy * dt, game);
      if (r.hitX) e.facing = -e.facing;
      K.contactRect(e, game, e.x, e.y, e.w - 2, e.h - 2);
    },
    draw: function (ctx, e) { K.spr(ctx, e, 'enemy_reeffish', Math.floor(e.at * 6) % 2, e.x, e.y, e.facing < 0); }
  });

  K.defineB('crab', {
    hp: 2, w: 13, h: 7, place: 'floor', pearls: [1, 3], color: '#e8453a',
    init: crabInit,
    update: function (e, dt, game) { crabUpdate(e, dt, game, 13); },
    draw: function (ctx, e) { K.spr(ctx, e, 'enemy_crab', e.state === 'snap' ? 2 : (Math.floor(e.at * 8) % 2), e.x, e.y, e.facing < 0); }
  });

  K.defineB('jelly', {
    hp: 1, w: 10, h: 9, place: 'swim', pearls: [1, 2], color: '#ff8ad0',
    init: function (e) { e.pulseT = K.rnd(e) * 1.5; e.squish = 0; e.vy = 0; },
    update: function (e, dt, game) {
      jellyMove(e, dt, game);
      if (!K.contactCircle(e, game, e.x, e.y, 5)) K.contactRect(e, game, e.x, e.y + 7, 8, 7);
    },
    draw: function (ctx, e) { K.spr(ctx, e, 'enemy_jelly', jellyFrame(e), e.x, e.y); },
    light: function (e) { K.glow(e.x, e.y, 10, '#ff8ad0', 0.3); }
  });

  K.defineB('urchin', {
    hp: 2, w: 10, h: 10, place: 'floor', pearls: [1, 2], color: '#b86ad0', heavy: true,
    init: function (e, game) { K.attach(e, game, 'floor', 20); if (e.surf === 'none') K.attach(e, game, 'wall', 20); },
    update: function (e, dt, game) { K.contactCircle(e, game, e.x, e.y, 6); },
    draw: function (ctx, e) { K.spr(ctx, e, 'enemy_urchin', Math.floor(e.at * 1.5 + (e.seed % 7)) % 2, e.x, e.y); }
  });

  // ------------------------------------------------------------------ 1 Kelp Forest
  K.defineB('eel', {
    hp: 2, w: 11, h: 7, place: 'wall', pearls: [2, 3], color: '#5f9a3a', heavy: true, drawPad: 70,
    init: function (e, game) {
      K.attach(e, game, 'wall', 20);
      e.facing = e.side ? -e.side : e.facing;
      e.homeX = e.x; e.ext = 3; e.state = 'hide'; e.cool = K.rnd(e) * 1.5; e.stT = 0; e.wig = 0;
    },
    update: function (e, dt, game) {
      var p = K.ptr(game), s = K.sm(e, game);
      if (e.state === 'hide') {
        e.ext = Math.max(3, e.ext - 30 * dt);
        e.cool -= dt;
        if (p && e.cool <= 0 && Math.abs(p.y - e.y) < 16 && (p.x - e.homeX) * e.facing > 0 && Math.abs(p.x - e.homeX) < 72) {
          e.state = 'warn'; e.stT = 0.4;
        }
      } else if (e.state === 'warn') {
        e.stT -= dt;
        e.wig = Math.sin(e.at * 60) * 1.2;
        if (e.stT <= 0) { e.state = 'lunge'; e.wig = 0; K.sfx('charge', 0.4, 1.3, e.x, e.y); }
      } else if (e.state === 'lunge') {
        e.ext += 170 * s * dt;
        var front = e.homeX + e.facing * (e.ext + e.w / 2 + 1);
        if (e.ext >= 46 || K.solid(game, front, e.y)) { e.state = 'hold'; e.stT = 0.45; }
      } else if (e.state === 'hold') {
        e.stT -= dt;
        if (e.stT <= 0) e.state = 'back';
      } else {
        e.ext -= 45 * dt;
        if (e.ext <= 3) { e.ext = 3; e.state = 'hide'; e.cool = 1.5; }
      }
      e.x = e.homeX + e.facing * e.ext + e.wig;
      K.contactRect(e, game, e.x, e.y, e.w - 1, e.h - 1);
    },
    draw: function (ctx, e) {
      var wave = e.state === 'lunge' || e.state === 'hold' ? 0 : 1;
      for (var d = 0; d < e.ext - 2; d += 4) {
        var bx = e.homeX + e.facing * d, by = e.y + Math.round(Math.sin(d * 0.35 + e.at * 5) * wave);
        K.spr(ctx, e, 'enemy_eel_body', 0, bx, by, e.facing < 0);
      }
      var open = e.state === 'lunge' || e.state === 'hold' || (e.state === 'warn' && Math.floor(e.at * 12) % 2 === 0);
      K.spr(ctx, e, 'enemy_eel', open ? 1 : 0, e.x, e.y, e.facing < 0);
    }
  });

  K.defineB('puffer', {
    hp: 2, w: 10, h: 8, place: 'swim', pearls: [2, 3], color: '#e8792a',
    init: function (e) { e.state = 'small'; e.puffT = 0; e.turnT = 2 + K.rnd(e) * 3; e.grow = 0; },
    update: function (e, dt, game) {
      var p = K.ptr(game), s = K.sm(e, game);
      var near = p && K.dist(p.x, p.y, e.x, e.y) < 44;
      if (e.state === 'small') {
        if (near) {
          e.state = 'puff'; e.puffT = 2.2; e.w = 17; e.h = 17;
          K.unstick(e, game);
          K.sfx('charge', 0.35, 1.9, e.x, e.y);
          K.bubbles(e.x, e.y, 6, 6);
        }
      } else {
        e.puffT -= dt;
        if (near) e.puffT = Math.max(e.puffT, 1.1);
        if (e.puffT <= 0) { e.state = 'small'; e.w = 10; e.h = 8; }
      }
      e.grow = K.clamp(e.grow + (e.state === 'puff' ? dt * 6 : -dt * 4), 0, 1);
      e.turnT -= dt;
      if (e.turnT <= 0) { e.facing = -e.facing; e.turnT = 2.5 + K.rnd(e) * 3; }
      var sp = (e.state === 'small' ? 10 : 3) * s;
      var r = K.moveBy(e, e.facing * sp * dt, Math.sin(e.at * 1.3 + (e.seed % 5)) * 5 * dt, game);
      if (r.hitX) e.facing = -e.facing;
      if (e.state === 'puff') K.contactCircle(e, game, e.x, e.y, 5 + 4 * e.grow);
      else K.contactRect(e, game, e.x, e.y, 8, 6);
    },
    draw: function (ctx, e) {
      if (e.grow > 0.5) K.spr(ctx, e, 'enemy_puffer_big', Math.floor(e.at * 3) % 2, e.x, e.y, e.facing < 0, false, 0, 1, 0.75 + 0.25 * e.grow);
      else K.spr(ctx, e, 'enemy_puffer', Math.floor(e.at * 5) % 2, e.x, e.y, e.facing < 0, false, 0, 1, 1 + e.grow * 0.4);
    }
  });

  K.defineB('starfish', {
    hp: 2, w: 10, h: 10, place: 'wall', pearls: [1, 2], color: '#ff8c42',
    init: function (e, game) {
      K.attach(e, game, 'wall', 20);
      if (e.surf === 'none') K.attach(e, game, 'floor', 24);
      e.state = 'crawl'; e.dir = K.rnd(e) < 0.5 ? -1 : 1; e.flingT = 1.5 + K.rnd(e) * 3; e.spin = 0; e.stT = 0;
    },
    update: function (e, dt, game) {
      var p = K.ptr(game), s = K.sm(e, game);
      if (e.state === 'crawl') {
        if (e.surf === 'wall') {
          var ny = e.y + e.dir * 9 * s * dt;
          var wallX = e.x + e.side * (e.w / 2 + 2), edgeY = ny + e.dir * (e.h / 2);
          if (!K.solid(game, wallX, edgeY) || K.solid(game, e.x, edgeY + e.dir)) e.dir = -e.dir;
          else e.y = ny;
        } else if (e.surf === 'floor') {
          var fx = e.x + e.dir * (e.w / 2 + 1);
          if (!K.solid(game, fx, e.y + e.h / 2 + 2) || K.solid(game, fx, e.y)) e.dir = -e.dir;
          else e.x += e.dir * 9 * s * dt;
        } else {
          var fall = K.moveBy(e, 0, 16 * dt, game);
          if (fall.hitY) K.attach(e, game, 'floor', 4);
        }
        e.flingT -= dt;
        if (p && e.flingT <= 0 && K.dist(p.x, p.y, e.x, e.y) < 80 && K.rayClear(game, e.x, e.y, p.x, p.y)) {
          e.state = 'windup'; e.stT = 0.5;
        }
      } else if (e.state === 'windup') {
        e.stT -= dt;
        if (e.stT <= 0) {
          var a = p ? Math.atan2(p.y - e.y, p.x - e.x) : -Math.PI / 2;
          e.vx = Math.cos(a) * 115 * s; e.vy = Math.sin(a) * 115 * s;
          e.state = 'fly'; e.stT = 1.3;
          K.sfx('charge', 0.3, 2.2, e.x, e.y);
        }
      } else {
        e.spin += dt * 14;
        var dr = Math.exp(-1.3 * dt);
        e.vx *= dr; e.vy *= dr;
        var r = K.moveBy(e, e.vx * dt, e.vy * dt, game);
        e.stT -= dt;
        if (r.hitX || r.hitY || e.stT <= 0) {
          e.vx = 0; e.vy = 0;
          K.attach(e, game, 'wall', 10);
          if (e.surf === 'none') K.attach(e, game, 'floor', 10);
          e.state = 'crawl'; e.flingT = 3 + K.rnd(e) * 2; e.spin = 0;
        }
      }
      K.contactCircle(e, game, e.x, e.y, 5);
    },
    draw: function (ctx, e) {
      var jit = e.state === 'windup' ? Math.round(Math.sin(e.at * 70)) : 0;
      var rot = e.state === 'fly' ? e.spin : (e.surf === 'wall' ? e.side * 0.3 : 0);
      K.spr(ctx, e, 'enemy_starfish', Math.floor(e.at * 1.5) % 2, e.x + jit, e.y, false, false, rot);
    }
  });

  // ------------------------------------------------------------------ 2 Twilight Zone
  K.defineB('squid', {
    hp: 2, w: 8, h: 11, place: 'swim', pearls: [1, 2], color: '#e85a6a',
    init: function (e) { e.state = 'drift'; e.stT = 0.8 + K.rnd(e) * 1.2; e.ang = -Math.PI / 2; },
    update: function (e, dt, game) {
      var p = K.ptr(game), s = K.sm(e, game);
      if (e.state === 'drift') {
        e.vx *= Math.exp(-2 * dt); e.vy = e.vy * Math.exp(-2 * dt) + 6 * dt;
        if (p) e.ang += K.clamp(U.wrapAngle(Math.atan2(p.y - e.y, p.x - e.x) - e.ang), -2.5 * dt, 2.5 * dt);
        e.stT -= dt * (game.rateMult || 1);
        if (e.stT <= 0) {
          if (p && K.dist(p.x, p.y, e.x, e.y) < 140) { e.state = 'squash'; e.stT = 0.3; } else e.stT = 0.6;
        }
      } else if (e.state === 'squash') {
        e.stT -= dt;
        if (e.stT <= 0) {
          e.state = 'jet'; e.stT = 0.45;
          e.vx = Math.cos(e.ang) * 125 * s; e.vy = Math.sin(e.ang) * 125 * s;
          K.bubbles(e.x - Math.cos(e.ang) * 7, e.y - Math.sin(e.ang) * 7, 5, 3);
        }
      } else {
        e.stT -= dt;
        e.vx *= Math.exp(-2.2 * dt); e.vy *= Math.exp(-2.2 * dt);
        if (e.stT <= 0) { e.state = 'drift'; e.stT = 1.3 + K.rnd(e) * 0.8; }
      }
      var r = K.moveBy(e, e.vx * dt, e.vy * dt, game);
      if (r.hitX) e.vx *= -0.5;
      if (r.hitY) e.vy *= -0.5;
      K.contactCircle(e, game, e.x, e.y, 5);
    },
    draw: function (ctx, e) { K.spr(ctx, e, 'enemy_squid', e.state === 'squash' ? 1 : 0, e.x, e.y, false, false, e.ang + Math.PI / 2); }
  });

  K.defineB('lanternfish', {
    hp: 1, w: 7, h: 5, place: 'swim', pearls: [1, 1], color: '#7ff0ff',
    init: function (e, game) {
      var ex = e.extra || {};
      e.orbA = K.rnd(e) * TAU; e.orbR = 8 + K.rnd(e) * 8; e.dartT = 0; e.cool = 1 + K.rnd(e) * 2;
      e.leader = ex.leader || null;
      e.cx = e.leader ? e.leader.cx : e.x; e.cy = e.leader ? e.leader.cy : e.y;
      e.wanderA = K.rnd(e) * TAU;
      if (!e.leader && !ex.solo && game && game.spawnEnemy) {
        var n = 3 + Math.floor(K.rnd(e) * 3);
        for (var i = 0; i < n; i++) game.spawnEnemy('lanternfish', e.x + (K.rnd(e) - 0.5) * 16, e.y + (K.rnd(e) - 0.5) * 12, { leader: e, tier: e.tier });
      }
    },
    update: function (e, dt, game) {
      var p = K.ptr(game), s = K.sm(e, game);
      var L = e.leader && !e.leader.dead ? e.leader : null;
      if (!L) {
        e.wanderA += (K.rnd(e) - 0.5) * dt * 2;
        var ncx = e.cx + Math.cos(e.wanderA) * 14 * s * dt, ncy = e.cy + Math.sin(e.wanderA) * 10 * s * dt;
        if (K.solid(game, ncx, ncy)) e.wanderA += Math.PI; else { e.cx = ncx; e.cy = ncy; }
        if (p && K.dist(p.x, p.y, e.cx, e.cy) < 120) { e.cx += (p.x - e.cx) * 0.3 * dt; e.cy += (p.y - e.cy) * 0.3 * dt; }
      } else { e.cx = L.cx; e.cy = L.cy; }
      e.orbA += dt * 2.2;
      var tx = e.cx + Math.cos(e.orbA) * e.orbR, ty = e.cy + Math.sin(e.orbA) * e.orbR * 0.6;
      e.cool -= dt;
      if (e.dartT > 0) e.dartT -= dt;
      else if (p && e.cool <= 0 && K.dist(p.x, p.y, e.x, e.y) < 60) {
        e.dartT = 0.45; e.cool = 2 + K.rnd(e) * 2;
        var a = Math.atan2(p.y - e.y, p.x - e.x);
        e.vx = Math.cos(a) * 95 * s; e.vy = Math.sin(a) * 95 * s;
      }
      if (e.dartT <= 0) { e.vx = (tx - e.x) * 3; e.vy = (ty - e.y) * 3; }
      if (Math.abs(e.vx) > 1) e.facing = e.vx > 0 ? 1 : -1;
      K.moveBy(e, e.vx * dt, e.vy * dt, game);
      K.contactRect(e, game, e.x, e.y, e.w - 1, e.h - 1);
    },
    draw: function (ctx, e) { K.spr(ctx, e, 'enemy_lanternfish', Math.floor(e.at * 8) % 2, e.x, e.y, e.facing < 0); },
    light: function (e) { K.glow(e.x, e.y + 1, 7, '#7ff0ff', 0.4); }
  });

  K.defineB('barracuda', {
    hp: 3, w: 20, h: 6, place: 'swim', pearls: [2, 3], color: '#b8c6d4',
    init: function (e) { e.state = 'patrol'; e.stT = 0; e.cool = K.rnd(e) * 1.5; },
    update: function (e, dt, game) {
      var p = K.ptr(game), s = K.sm(e, game);
      if (e.state === 'patrol') {
        var ahead = K.probe(game, e.x + e.facing * (e.w / 2 + 1), e.y, e.facing, 0, 14);
        if (ahead >= 0 && ahead < 10) e.facing = -e.facing;
        K.moveBy(e, e.facing * 24 * s * dt, Math.sin(e.at * 1.2) * 4 * dt, game);
        e.cool -= dt * (game.rateMult || 1);
        if (p && e.cool <= 0 && Math.abs(p.y - e.y) < 14 && Math.abs(p.x - e.x) < 120) {
          e.facing = p.x > e.x ? 1 : -1; e.state = 'aim'; e.stT = 0.4;
        }
      } else if (e.state === 'aim') {
        e.stT -= dt;
        if (e.stT <= 0) { e.state = 'charge'; e.stT = 0.65; K.sfx('charge', 0.4, 1.6, e.x, e.y); }
      } else {
        e.stT -= dt;
        var r = K.moveBy(e, e.facing * 200 * s * dt, 0, game);
        if (r.hitX || e.stT <= 0) {
          e.state = 'patrol'; e.cool = 1.6;
          if (r.hitX) { e.facing = -e.facing; K.debris(e.x, e.y, '#6a7a8c', 3); }
        }
      }
      K.contactRect(e, game, e.x, e.y, e.w - 2, e.h - 1);
    },
    draw: function (ctx, e) {
      var jit = e.state === 'aim' ? Math.round(Math.sin(e.at * 70)) : 0;
      K.spr(ctx, e, 'enemy_barracuda', Math.floor(e.at * (e.state === 'charge' ? 14 : 6)) % 2, e.x + jit, e.y, e.facing < 0);
    }
  });

  K.defineB('jelly_glow', {
    hp: 2, w: 10, h: 9, place: 'swim', pearls: [1, 2], color: '#4ad0ff',
    init: function (e) { e.pulseT = K.rnd(e) * 1.5; e.squish = 0; e.vy = 0; e.shotT = 1.5 + K.rnd(e) * 2; },
    update: function (e, dt, game) {
      var p = K.ptr(game);
      e.pullX = p ? K.clamp(p.x - e.x, -8, 8) : 0;
      jellyMove(e, dt, game);
      e.shotT -= dt * (game.rateMult || 1);
      if (e.shotT <= 0) {
        e.shotT = 2.8 + K.rnd(e);
        if (p && K.dist(p.x, p.y, e.x, e.y) < 150) K.shoot(game, e.x, e.y + 7, 0, 30, { r: 2, color: '#7ff0ff', life: 5 });
      }
      if (!K.contactCircle(e, game, e.x, e.y, 5)) K.contactRect(e, game, e.x, e.y + 7, 8, 7);
    },
    draw: function (ctx, e) { K.spr(ctx, e, 'enemy_jelly_glow', jellyFrame(e), e.x, e.y, false, false, 0, 0.8 + 0.2 * Math.sin(e.at * 5)); },
    light: function (e) { K.glow(e.x, e.y, 14, '#4ad0ff', 0.55); }
  });

  // ------------------------------------------------------------------ 3 Midnight Zone
  K.defineB('angler', {
    hp: 4, w: 16, h: 12, place: 'swim', pearls: [2, 4], color: '#fff6a8',
    init: function (e) { e.state = 'hover'; e.stT = 0; e.cool = 1; },
    update: function (e, dt, game) {
      var p = K.ptr(game), s = K.sm(e, game), d = p ? K.dist(p.x, p.y, e.x, e.y) : 999;
      if (e.state === 'hover') {
        if (p) e.facing = p.x > e.x ? 1 : -1;
        var vx = 0, vy = Math.sin(e.at * 1.1) * 4;
        if (p && d > 80 && d < 220) { vx = (p.x - e.x) / d * 12 * s; vy += (p.y - e.y) / d * 12 * s; }
        K.moveBy(e, vx * dt, vy * dt, game);
        e.cool -= dt * (game.rateMult || 1);
        if (p && e.cool <= 0 && d < 62) { e.state = 'open'; e.stT = 0.45; }
      } else if (e.state === 'open') {
        e.stT -= dt;
        if (e.stT <= 0) {
          var a = p ? Math.atan2(p.y - e.y, p.x - e.x) : (e.facing > 0 ? 0 : Math.PI);
          e.vx = Math.cos(a) * 150 * s; e.vy = Math.sin(a) * 150 * s;
          e.state = 'lunge'; e.stT = 0.5;
          K.sfx('charge', 0.5, 0.8, e.x, e.y);
        }
      } else {
        e.stT -= dt;
        var r = K.moveBy(e, e.vx * dt, e.vy * dt, game);
        if (r.hitX || r.hitY || e.stT <= 0) { e.state = 'hover'; e.cool = 1.8; }
      }
      K.contactCircle(e, game, e.x + e.facing * 2, e.y, e.state === 'hover' ? 7 : 9);
    },
    draw: function (ctx, e) {
      K.spr(ctx, e, 'enemy_angler', e.state !== 'hover' ? 1 : 0, e.x, e.y, e.facing < 0);
      var f = e.facing, bx = e.x + f, by = e.y - 8, lx = e.x + f * 11, ly = e.y - 13 + Math.round(Math.sin(e.at * 2.5));
      for (var i = 0; i <= 6; i++) {
        var t = i / 6;
        K.px(ctx, bx + (lx - bx) * t, by + (ly - by) * t - Math.sin(t * Math.PI) * 3, 1, 1, '#463a62');
      }
      K.px(ctx, lx - 1, ly - 1, 3, 3, Math.sin(e.at * 4) > 0 ? '#fff6a8' : '#ffe066');
      K.px(ctx, lx, ly, 1, 1, '#ffffff');
    },
    light: function (e) {
      var lx = e.x + e.facing * 11, ly = e.y - 13;
      K.glow(lx, ly, 16, '#fff6a8', 0.75);
      K.lightAt(lx, ly, 22, 0.6);
    }
  });

  K.defineB('gulper', {
    hp: 4, w: 16, h: 9, place: 'swim', pearls: [2, 4], color: '#34405a', drawPad: 70,
    init: function (e) { e.state = 'swim'; e.stT = 0; e.cool = 0; },
    update: function (e, dt, game) {
      var p = K.ptr(game), s = K.sm(e, game);
      var ahead = K.probe(game, e.x + e.facing * (e.w / 2 + 1), e.y, e.facing, 0, 12);
      if (ahead >= 0 && ahead < 8) e.facing = -e.facing;
      if (p && e.state === 'gape') {
        var a = Math.atan2(p.y - e.y, p.x - e.x);
        e.facing = Math.cos(a) >= 0 ? 1 : -1;
        K.moveBy(e, Math.cos(a) * 32 * s * dt, Math.sin(a) * 32 * s * dt, game);
      } else K.moveBy(e, e.facing * 16 * s * dt, Math.sin(e.at * 1.4) * 10 * dt, game);
      e.cool -= dt;
      if (e.state === 'swim' && p && e.cool <= 0 && K.dist(p.x, p.y, e.x, e.y) < 52) {
        e.state = 'gape'; e.stT = 1.3; e.h = 15; K.unstick(e, game);
      } else if (e.state === 'gape') {
        e.stT -= dt;
        if (e.stT <= 0) { e.state = 'swim'; e.h = 9; e.cool = 1.5; }
      }
      K.contactRect(e, game, e.x + e.facing * 2, e.y, e.w - 2, e.h - 2);
    },
    draw: function (ctx, e) {
      var f = e.facing;
      for (var i = 0; i < 26; i++) {
        var tx = e.x - f * (9 + i), ty = e.y + Math.sin(e.at * 4 - i * 0.35) * (1 + i * 0.12);
        K.px(ctx, tx, ty, 1, 1, i > 22 ? '#ff4a6a' : '#34405a');
      }
      K.spr(ctx, e, 'enemy_gulper', e.state === 'gape' ? 1 : 0, e.x, e.y, f < 0);
    },
    light: function (e) { K.glow(e.x - e.facing * 33, e.y, 7, '#ff4a6a', 0.7); }
  });

  function vampTeleport(e, game) {
    var p = K.ptr(game);
    if (!p) return;
    for (var i = 0; i < 14; i++) {
      var a = K.rnd(e) * TAU, d = 40 + K.rnd(e) * 30;
      var nx = p.x + Math.cos(a) * d, ny = p.y + Math.sin(a) * d * 0.8;
      if (nx > 8 && nx < 232 && !K.rectSolid(game, nx, ny, e.w + 6, e.h + 6)) { e.x = nx; e.y = ny; return; }
    }
  }

  K.defineB('vampsquid', {
    hp: 3, w: 11, h: 11, place: 'swim', pearls: [2, 3], color: '#8a1a34',
    init: function (e) { e.state = 'idle'; e.stT = 1.5 + K.rnd(e); e.alpha = 1; },
    update: function (e, dt, game) {
      var p = K.ptr(game), rate = game.rateMult || 1;
      if (e.state === 'idle') {
        K.moveBy(e, Math.sin(e.at * 0.8) * 6 * dt, Math.sin(e.at * 1.3) * 6 * dt, game);
        e.stT -= dt * rate;
        if (e.stT <= 0) {
          if (p && K.dist(p.x, p.y, e.x, e.y) < 170) { e.state = 'fadeout'; e.stT = 0.3; } else e.stT = 0.8;
        }
      } else if (e.state === 'fadeout') {
        e.stT -= dt; e.alpha = Math.max(0, e.stT / 0.3);
        if (e.stT <= 0) { vampTeleport(e, game); e.state = 'fadein'; e.stT = 0.3; }
      } else if (e.state === 'fadein') {
        e.stT -= dt; e.alpha = 1 - Math.max(0, e.stT / 0.3);
        if (e.stT <= 0) { e.alpha = 1; e.state = 'shoot'; e.stT = 0.3; }
      } else {
        e.stT -= dt;
        if (e.stT <= 0) {
          if (p) {
            var a = Math.atan2(p.y - e.y, p.x - e.x);
            for (var i = -1; i <= 1; i++) K.shoot(game, e.x, e.y, Math.cos(a + i * 0.28) * 62, Math.sin(a + i * 0.28) * 62, { r: 2, color: '#b04aff', life: 4 });
            K.sfx('enemyshoot', 0.4, 1, e.x, e.y);
          }
          e.state = 'idle'; e.stT = 2.4 + K.rnd(e);
        }
      }
      e.intangible = e.alpha < 0.45;
      if (e.alpha > 0.6) K.contactCircle(e, game, e.x, e.y, 5);
    },
    draw: function (ctx, e) { K.spr(ctx, e, 'enemy_vampsquid', Math.floor(e.at * 2) % 2, e.x, e.y, false, false, 0, e.alpha); },
    light: function (e) { K.glow(e.x, e.y - 2, 8, '#6ad8ff', 0.5 * e.alpha); }
  });
})(window.AD = window.AD || {});
