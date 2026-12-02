/* ABYSS DIVER - land3_ship.js  (STORY MODE, chapter 3: the Iron Gull, level 3-3)
 * Plugged in with AD.L3.add (see land3.js):
 *   - searchlights '(' sweep the deck; if one spots Kai the ALARM brings robot parrots (until the boss fight)
 *   - timed levers 'l': each stays pulled for leverTime s; all pulled at once = the cage 't' opens (and the doors in
 *     level field cageOpens, e.g. '}'), the caged NPC (level field freeMate) joins the team after freeSay
 *   - secret walls '?': when Professor Bix walks close, the whole wall group opens ("A SECRET PASSAGE!")
 *   - creatures: robot parrot 'w' (circles and dives), swab-bot 'i' (charges, dizzy after a crash)
 *   - boss BOSUN BOLTBEARD: cannon-arm bursts, cutlass SPIN, from 66% a cannon BROADSIDE (a wall of shots with one
 *     gap), from 33% faster + dash attacks (dizzy after) + parrots
 * Autopilot: pulls the levers in order (level field leverOrder).
 */
(function (AD) {
  'use strict';
  var K = AD.landKit, L3 = AD.L3;
  if (!K || !L3) return;
  var TILE = K.TILE, COLS = K.COLS, txt = K.txt, sfx = K.sfx, fx = K.fx, rnd = K.rnd, U = AD.util;
  function SH() { return AD.land && AD.land.x3 && AD.land.x3.ship; }

  // ------------------------------------------------------------------ sprites
  L3.sprites.push(function () {
    var EK = AD.EK, Grid = EK.Grid, G;
    function parrot(frame) {
      G = new Grid(14, 11);
      G.ell(7, 6, 3.2, 2.6, 'r'); G.ell(10, 4, 2.2, 2, 'r'); G.set(10, 3, 'e'); G.rect(12, 4, 2, 1, 'y'); G.set(12, 5, 'y');
      G.rect(2, 6, 3, 1, 'b'); G.rect(1, 7, 3, 1, 'g');
      if (frame) { G.line(4, 1, 7, 5, 's'); G.line(5, 1, 8, 5, 'S'); } else { G.line(4, 10, 7, 7, 's'); G.line(5, 10, 8, 7, 'S'); }
      G.set(6, 9, 'k'); G.set(8, 9, 'k');
      G.outline('o');
      return G.rows();
    }
    EK.defPix('q_parrot', 14, 11, { o: '#1a0a0a', r: '#ff4a3a', y: '#ffd23f', b: '#3a8ad2', g: '#4aa84a', s: '#c8d0d8', S: '#8a96a3', k: '#2a2a30', e: '#7dff9a' },
      [parrot(0), parrot(1)], 7, 6);
    function swab(frame) {
      G = new Grid(14, 15);
      G.rect(3, 5, 8, 7, 'd'); G.rect(4, 5, 6, 6, 'b'); G.rect(4, 5, 6, 1, 'l'); G.rect(3, 7, 8, 1, 'k');
      G.rect(5, 2, 4, 3, 'k'); G.rect(5, 3, 4, 1, 'e');
      G.line(11, 2, 12, 12, 'w'); G.rect(10 + frame, 12, 4, 2, 'm'); G.set(11, 14, 'm');
      G.rect(4, 12, 2, 2, 'k'); G.rect(8, 12, 2, 2, 'k');
      G.outline('o');
      return G.rows();
    }
    EK.defPix('q_swab', 14, 15, { o: '#0a1018', d: '#2a5a8a', b: '#3a8ad2', l: '#6fb0e8', k: '#2a2a30', e: '#ff3a3a', w: '#a8743a', m: '#e8e8d0' },
      [swab(0), swab(1)], 7, 9);
    // Bosun Boltbeard: a big robot pirate with a bolt beard, a cannon arm and a cutlass
    function bolt(frame) {
      G = new Grid(42, 36);
      var st = frame ? 1 : 0;
      G.rect(14, 28, 5, 6 - st, 'd'); G.rect(13, 33 - st, 7, 2, 'k');
      G.rect(24, 28, 3, 6 + st, 'w'); G.rect(24, 34, 3, 1, 'k');
      G.ball(20, 20, 11, 9, 'dbl');
      G.rect(13, 16, 15, 2, 'r'); G.rect(19, 18, 3, 8, 'r');
      G.ball(20, 9, 7, 6, 'dbl');
      G.rect(15, 7, 10, 3, 'v'); G.rect(17, 8, 2, 1, 'e'); G.rect(22, 7, 3, 3, 'k');
      for (var i = 0; i < 6; i++) { G.set(15 + i * 2, 12, 's'); G.set(16 + i * 2, 13, 's'); G.set(16 + i * 2, 14, 'S'); }
      G.rect(8, 1, 24, 3, 'h'); G.rect(12, 0, 16, 2, 'h'); G.rect(5, 3, 30, 2, 'h'); G.rect(18, 1, 4, 2, 'y'); G.set(19, 2, 'h'); G.set(20, 2, 'h');
      G.rect(31, 17, 9, 5, 'k'); G.rect(37, 16, 4, 7, 'd'); G.rect(39, 18, 2, 3, 'v');
      G.rect(3, 18, 7, 4, 'd'); G.line(3, 18, 0, 6 + st, 'c'); G.line(4, 18, 1, 6 + st, 'C');
      G.outline('o');
      return G.rows();
    }
    EK.defPix('q_boltbeard', 42, 36, { o: '#0a0c12', d: '#3a4250', b: '#6a7686', l: '#a8b4c4', k: '#1a1c24', v: '#000000', e: '#ff3a3a',
      r: '#a82a2a', h: '#15101a', y: '#ffd23f', w: '#8a5a30', s: '#c8d0d8', S: '#8a96a3', c: '#dfe8f1', C: '#9aa6b4' }, [bolt(0), bolt(1)], 21, 20);
  });

  // ------------------------------------------------------------------ creatures
  var FOES = K.FOES;
  FOES.parrot = { hp: 2, w: 10, h: 8, coins: [1, 1], sprite: 'q_parrot', color: '#ff4a3a', fly: true, glow: '#ff7a5a',
    update: function (e, dt, dx, dy, dist, ang) {
      var h = AD.land.hero;
      if (e.state === 'dive') {
        e.x += e.vx * dt; e.y += e.vy * dt;
        if (e.st <= 0) e.state = 'circle';
      } else {
        e.orb = (e.orb === undefined ? rnd() * 6 : e.orb) + dt * 1.7;
        var tx = h.x + Math.cos(e.orb) * 46, ty = h.y - 8 + Math.sin(e.orb) * 30, mx = tx - e.x, my = ty - e.y, md = Math.sqrt(mx * mx + my * my) || 1;
        e.x += mx / md * Math.min(md, 72 * dt); e.y += my / md * Math.min(md, 72 * dt);
        e.vx = mx;
        if (e.cd <= 0 && dist < 112) {
          e.state = 'dive'; e.st = 0.5; e.cd = 2.8 + rnd();
          e.vx = Math.cos(ang) * 118; e.vy = Math.sin(ang) * 118;
          K.bullet(e.x, e.y, ang, 72, '#ffe066');
        }
      }
      e.face = e.vx >= 0 ? 1 : -1;
      e.x = U.clamp(e.x, 8, 232);
    } };
  FOES.swab = { hp: 5, w: 11, h: 9, coins: [1, 2], sprite: 'q_swab', color: '#6fb0e8', glow: '#ff3a3a',
    update: function (e, dt, dx, dy, dist, ang) {
      var h = AD.land.hero;
      if (e.state === 'charge') {
        var hit = K.moveBox(e, e.vx * dt, e.vy * dt);
        if (hit.hitX || hit.hitY || e.st <= 0) { e.state = 'dizzy'; e.st = 1.1; if (hit.hitX || hit.hitY) { fx('shake', 1.5, 0.15); sfx('hit'); } }
      } else if (e.state === 'dizzy') {
        if (e.st <= 0) { e.state = 'idle'; e.cd = 1.4; }
      } else if (e.state === 'wind') {
        if (e.st <= 0) { var a = Math.atan2(dy - 4, dx); e.state = 'charge'; e.st = 0.8; e.vx = Math.cos(a) * 128; e.vy = Math.sin(a) * 128; }
      } else {
        if (K.moveBox(e, e.face * 16 * dt, 0).hitX) e.face = -e.face;
        if (e.st <= 0) { e.face = -e.face; e.st = 1.5 + rnd(); }
        if (dist < 92 && e.cd <= 0 && K.lineClear(e.x, e.y, h.x, h.y - 4)) { e.state = 'wind'; e.st = 0.45; e.face = dx >= 0 ? 1 : -1; }
      }
      e.stunned = e.state === 'dizzy';
    },
    draw: function (ctx, e, t, frame, opts) {
      K.drawShadow(ctx, e.x, e.y + 4, 10);
      if (e.state === 'wind' && Math.floor(e.t * 16) % 2) opts.white = true;
      AD.sprites.draw(ctx, 'q_swab', e.state === 'charge' ? Math.floor(e.t * 12) % 2 : frame, e.x + (e.state === 'wind' ? Math.sin(e.t * 60) : 0), e.y, opts);
      if (e.state === 'dizzy') txt(ctx, '@', e.x, e.y - 16, { color: '#ffe066', align: 'center', outline: '#02070d' });
    } };

  FOES.boltbeard = { hp: 180, w: 28, h: 22, coins: [0, 0], sprite: 'q_boltbeard', color: '#8a96a3', boss: true, name: 'BOSUN BOLTBEARD',
    update: updateBolt, draw: drawBolt };

  function arena() {
    var g = AD.land.def.goal;
    return { x0: 40, x1: 200, y0: ((g.top || 1) + 3) * TILE, y1: (g.gateRow - 3) * TILE };
  }
  function updateBolt(e, dt, dx, dy, dist, ang) {
    var L = AD.land, g = L.def.goal, h = L.hero, A = arena(), k = e.hp / e.maxHp, phase = k > 0.66 ? 1 : (k > 0.33 ? 2 : 3);
    e.stunned = e.state === 'dizzy';
    if (e.phase && e.phase !== phase) { fx('text', e.x, e.y - 34, phase === 2 ? 'FIRE THE CANNONS!' : 'GRRR! FULL SPEED!', '#ff8a5a', {}); sfx('boss'); fx('shake', 4, 0.4); }
    e.phase = phase;
    switch (e.state) {
      case 'enter':
        e.inv = true; e.y += 34 * dt;
        if (e.y >= g.y) { e.y = g.y; e.state = 'walk'; e.inv = false; e.cd = 1.6; e.spinT = 5; e.sideT = 4; e.dashT = 4; e.parrotT = 6; }
        break;
      case 'walk':
        var sp = phase === 3 ? 28 : 20;
        e.x = U.clamp(e.x + Math.cos(ang) * sp * dt, A.x0 + 4, A.x1 - 4);
        e.y = U.clamp(e.y + Math.sin(ang) * sp * dt, A.y0, A.y1);
        e.face = dx >= 0 ? 1 : -1;
        if (e.cd <= 0) { e.burst = phase === 3 ? 5 : 3; e.burstT = 0; e.cd = phase === 3 ? 1.8 : 2.3; }
        e.spinT -= dt;
        if (e.spinT <= 0 && dist < 72) { e.state = 'spinwind'; e.st = 0.5; sfx('boss', { vol: 0.5 }); break; }
        if (phase >= 2) {
          e.sideT -= dt;
          if (e.sideT <= 0) {
            e.state = 'broadside'; e.st = 1.3; e.side = rnd() < 0.5 ? -1 : 1;
            e.gapY = A.y0 + 10 + rnd() * (A.y1 - A.y0 - 20);
            fx('text', e.side < 0 ? 60 : 180, A.y0 - 6, 'CANNONS!', '#ff5a3a', {});
            sfx('boss');
            break;
          }
        }
        if (phase === 3) {
          e.dashT -= dt;
          if (e.dashT <= 0) { e.state = 'dashwind'; e.st = 0.6; e.dashT = 6.5; sfx('boss', { vol: 0.5 }); break; }
          e.parrotT -= dt;
          if (e.parrotT <= 0) {
            e.parrotT = 10;
            var alive = 0;
            for (var m = 0; m < L.enemies.length; m++) if (!L.enemies[m].dead && L.enemies[m].type === 'parrot') alive++;
            if (alive < 3) { K.addEnemy('parrot', e.x - 24, e.y - 20).awake = true; K.addEnemy('parrot', e.x + 24, e.y - 20).awake = true; }
          }
        }
        break;
      case 'spinwind':
        e.shake = Math.sin(e.t * 60) * 1.5;
        if (e.st <= 0) {
          e.shake = 0; e.state = 'spin'; e.st = 0.7;
          var n = phase === 3 ? 14 : 10;
          for (var q = 0; q < n; q++) K.bullet(e.x, e.y, q / n * Math.PI * 2 + e.t, 58, '#ffb020');
          fx('shake', 3, 0.3);
        }
        break;
      case 'spin':
        if (dist < 28) K.hurtHero(e.x, e.y);
        if (e.st <= 0) { e.state = 'walk'; e.spinT = phase === 3 ? 4.5 : 6.5; }
        break;
      case 'broadside':
        if (e.st <= 0) {                               // a wall of cannon balls from one side, with one gap
          var x0 = e.side < 0 ? A.x0 - 4 : A.x1 + 4;
          for (var y = A.y0 - 16; y <= A.y1 + 16; y += 9) {
            if (Math.abs(y - e.gapY) < 14) continue;
            K.bullet(x0, y, e.side < 0 ? 0 : Math.PI, 64, '#ff5a3a');
          }
          fx('shake', 5, 0.4); sfx('explode');
          e.state = 'walk'; e.sideT = phase === 3 ? 7 : 9;
        }
        break;
      case 'dashwind':
        e.shake = Math.sin(e.t * 60) * 2;
        if (e.st <= 0) { var a = Math.atan2(h.y - 4 - e.y, h.x - e.x); e.shake = 0; e.state = 'dash'; e.st = 1; e.vx = Math.cos(a) * 155; e.vy = Math.sin(a) * 155; }
        break;
      case 'dash':
        e.x += e.vx * dt; e.y += e.vy * dt;
        var wall = e.x < A.x0 || e.x > A.x1 || e.y < A.y0 || e.y > A.y1;
        e.x = U.clamp(e.x, A.x0, A.x1); e.y = U.clamp(e.y, A.y0, A.y1);
        if (wall || e.st <= 0) { e.state = 'dizzy'; e.st = 1.3; fx('shake', 5, 0.35); sfx('explode', { vol: 0.5 }); }
        break;
      case 'dizzy':
        if (e.st <= 0) e.state = 'walk';
        break;
    }
    if (e.burst > 0 && e.state !== 'dizzy') {          // cannon arm: quick bursts of shots
      e.burstT -= dt;
      if (e.burstT <= 0) {
        e.burst--; e.burstT = 0.14;
        var mx = e.x + e.face * 18, my = e.y - 1;
        K.bullet(mx, my, Math.atan2(h.y - 5 - my, h.x - mx) + (rnd() - 0.5) * 0.14, 84, '#ff5a5a');
      }
    }
  }
  function drawBolt(ctx, e, t, frame, opts) {
    var L = AD.land, A = arena();
    opts.flipX = e.face < 0;
    if ((e.state === 'spinwind' || e.state === 'dashwind') && Math.floor(e.t * 16) % 2) opts.white = true;
    K.drawShadow(ctx, e.x, e.y + 15, 30);
    AD.sprites.draw(ctx, 'q_boltbeard', e.state === 'dizzy' ? 0 : frame, e.x + (e.shake || 0), e.y, opts);
    if (e.state === 'spin') {                          // cutlass swoosh
      for (var k = 0; k < 10; k++) {
        var a = e.t * 22 + k * 0.25;
        ctx.fillStyle = k < 4 ? '#ffffff' : '#9aa6b4';
        ctx.fillRect(Math.round(e.x + Math.cos(a) * 24), Math.round(e.y + Math.sin(a) * 16), 2, 2);
      }
    }
    if (e.state === 'dizzy') {
      txt(ctx, 'DIZZY!', e.x, e.y - 30, { color: '#9fe8fa', align: 'center', outline: '#02070d' });
      for (k = 0; k < 3; k++) { var b = e.t * 5 + k * 2.1; ctx.fillStyle = '#ffe066'; ctx.fillRect(Math.round(e.x + Math.cos(b) * 12), Math.round(e.y - 22 + Math.sin(b) * 3), 2, 2); }
    }
    if (e.state === 'broadside') {                     // warning: the cannons glow on one side, the safe gap shows green
      var blink = Math.floor(e.t * 10) % 2, x0 = e.side < 0 ? A.x0 - 8 : A.x1 + 4;
      for (var y = A.y0 - 16; y <= A.y1 + 16; y += 9) {
        if (Math.abs(y - e.gapY) < 14) continue;
        ctx.fillStyle = blink ? '#ff5a3a' : '#7a1a1a'; ctx.fillRect(x0, Math.round(y) - 1, 4, 3);
      }
      ctx.globalAlpha = 0.25 + 0.15 * blink; ctx.fillStyle = '#7dff9a';
      ctx.fillRect(A.x0, Math.round(e.gapY) - 9, A.x1 - A.x0, 18);
      ctx.globalAlpha = 1;
    }
  }

  var SPAWN = { w: 'parrot', i: 'swab' };

  // ------------------------------------------------------------------ module
  function newShip(x3) { x3.ship = { lights: [], levers: [], secrets: [], leversDone: false }; return x3.ship; }
  L3.add({
    spawn: function (s, x, y, m) {
      if (s.ch !== '(' && !SPAWN[s.ch]) return;
      var L = AD.land, x3 = L3.ensure(L), sh = x3.ship || newShip(x3);
      if (s.ch === '(') {
        sh.lights.push({ x: x, y: y, base: x < 120 ? 0 : Math.PI, phase: rnd() * 6, a: 0, cd: 0, alarm: 0 });
        L.grid[s.r][s.c] = 'N';
        return true;
      }
      K.addEnemy(SPAWN[s.ch], x, y);
      return true;
    },
    load: function (L, def) {
      var x3 = L3.ensure(L), r, c, sh = x3.ship;
      var any = !!sh;
      for (r = 0; r < L.H && !any; r++) for (c = 0; c < COLS; c++) if (L.ground[r][c] === 'l' || L.ground[r][c] === '?') { any = true; break; }
      if (!any) return;
      sh = sh || newShip(x3);
      var seen = {};
      for (r = 0; r < L.H; r++) {
        for (c = 0; c < COLS; c++) {
          var ch = L.ground[r][c];
          if (ch === 'l') sh.levers.push({ c: c, r: r, x: c * TILE + 4, y: r * TILE + 4, t: 0 });
          if (ch === '?' && !seen[r * COLS + c]) {        // a group of touching secret wall tiles
            var group = [], q = [[c, r]];
            seen[r * COLS + c] = 1;
            while (q.length) {
              var p = q.pop();
              group.push({ c: p[0], r: p[1] });
              [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
                var nc = p[0] + d[0], nr = p[1] + d[1];
                if (nr >= 0 && nr < L.H && nc >= 0 && nc < COLS && L.ground[nr][nc] === '?' && !seen[nr * COLS + nc]) { seen[nr * COLS + nc] = 1; q.push([nc, nr]); }
              });
            }
            sh.secrets.push({ cells: group, open: false });
          }
        }
      }
      sh.leversDone = !sh.levers.length;
    },
    update: function (dt) {
      var L = AD.land, sh = SH();
      if (!sh) return;
      var h = L.hero, hc = L3.heroCell(), def = L.def, i;
      // searchlights (switched off once the boss fight starts)
      for (i = 0; i < sh.lights.length; i++) {
        var lt = sh.lights[i];
        lt.a = lt.base + Math.sin(L.time * 0.75 + lt.phase) * 1.15;
        if (lt.cd > 0) lt.cd -= dt;
        if (lt.alarm > 0) lt.alarm -= dt;
        if (L.bossStarted || lt.cd > 0) continue;
        var dx = h.x - lt.x, dy = h.y - 6 - (lt.y - 4), d = Math.sqrt(dx * dx + dy * dy);
        if (d > 92 || d < 6) continue;
        var diff = Math.atan2(dy, dx) - lt.a;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) < 0.3 && K.lineClear(lt.x, lt.y - 4, h.x, h.y - 6)) {
          lt.cd = 8; lt.alarm = 1.6;
          L3.toast('ALARM! ROBOT PARROTS!');
          sfx('boss'); fx('flash', '#ff2040', 0.12, 0.2);
          for (var k = 0; k < 2; k++) { var e = K.addEnemy('parrot', lt.x + (k ? 14 : -14), lt.y - 18); e.awake = true; e.cd = 1.5; }
        }
      }
      // timed levers
      if (!sh.leversDone) {
        var all = sh.levers.length > 0;
        for (i = 0; i < sh.levers.length; i++) {
          var lv = sh.levers[i];
          if (lv.t > 0) { lv.t -= dt; if (lv.t <= 0) { lv.t = 0; sfx('deny', { vol: 0.5 }); fx('text', lv.x, lv.y - 14, 'SPRING!', '#ff8a7a', {}); } }
          if (hc.c === lv.c && hc.r === lv.r && lv.t <= 0) {
            lv.t = def.leverTime || 12;
            sfx('click'); fx('text', lv.x, lv.y - 14, 'CLICK!', '#7dff9a', {});
          }
          if (lv.t <= 0) all = false;
        }
        if (all) freeCage();
      }
      // secret walls: Bix spots them
      var bix = L3.mateReady('bix');
      if (bix) {
        for (i = 0; i < sh.secrets.length; i++) {
          var sg = sh.secrets[i];
          if (sg.open) continue;
          for (var j = 0; j < sg.cells.length; j++) {
            var cx = sg.cells[j].c * TILE + 4 - bix.x, cy = sg.cells[j].r * TILE + 4 - (bix.y - 6);
            if (cx * cx + cy * cy < 40 * 40) { openSecret(sg); break; }
          }
        }
      }
    },
    drawGround: function (ctx) {
      var sh = SH();
      if (!sh) return;
      var t = AD.time || 0, i, L = AD.land;
      if (!L.bossStarted) {
        for (i = 0; i < sh.lights.length; i++) {        // beams
          var lt = sh.lights[i], ox = lt.x, oy = lt.y - 4;
          ctx.save();
          ctx.globalAlpha = lt.alarm > 0 ? 0.22 : 0.11; ctx.fillStyle = lt.alarm > 0 ? '#ff5a5a' : '#fff6b0';
          ctx.beginPath(); ctx.moveTo(ox, oy);
          ctx.lineTo(ox + Math.cos(lt.a - 0.3) * 92, oy + Math.sin(lt.a - 0.3) * 92);
          ctx.lineTo(ox + Math.cos(lt.a + 0.3) * 92, oy + Math.sin(lt.a + 0.3) * 92);
          ctx.closePath(); ctx.fill();
          ctx.restore();
        }
      }
      for (i = 0; i < sh.levers.length; i++) drawLever(ctx, sh.levers[i], t, sh.leversDone);
    },
    sortables: function (list) {
      var sh = SH();
      if (!sh) return;
      for (var i = 0; i < sh.lights.length; i++) list.push({ y: sh.lights[i].y + 3, k: 'ext', o: sh.lights[i], draw: drawLamp });
    },
    light: function (Lt) {
      var sh = SH(), L = AD.land;
      if (!sh) return;
      for (var i = 0; i < sh.lights.length; i++) {
        var lt = sh.lights[i];
        Lt.glow(lt.x, lt.y - 5, 7, lt.alarm > 0 ? '#ff5a5a' : '#fff6b0', 0.7);
        if (L.bossStarted) continue;
        for (var k = 1; k <= 3; k++) Lt.add(lt.x + Math.cos(lt.a) * k * 26, lt.y - 4 + Math.sin(lt.a) * k * 26, 10 + k * 5, 0.55);
      }
      for (i = 0; i < sh.levers.length; i++) if (sh.levers[i].t > 0) Lt.glow(sh.levers[i].x, sh.levers[i].y, 7, '#7dff9a', 0.5);
    }
  });

  function freeCage() {
    var L = AD.land, sh = SH(), def = L.def, i;
    sh.leversDone = true;
    for (i = 0; i < sh.levers.length; i++) sh.levers[i].t = 999;
    L3.open('t' + (def.cageOpens || ''));
    L3.toast('THE CAGE IS OPEN!');
    var id = def.freeMate;
    for (i = 0; i < L.npcs.length; i++) {
      var n = L.npcs[i];
      if (n.id !== id) continue;
      L.npcs.splice(i, 1);
      if (n.c !== undefined) { L.grid[n.r][n.c] = L.ground[n.r][n.c]; }
      var m = L3.addMate(id, n.x, n.y);
      fx('burst', m.x, m.y - 8, { count: 18, colors: ['#7dff9a', '#ffe066', '#ffffff'], speed: 70, life: 0.6, size: 1 });
      break;
    }
    if (def.freeSay) K.talk(def.freeSay);
  }
  function openSecret(sg) {
    var L = AD.land, i, o;
    sg.open = true;
    var news = sg.cells.map(function (cl) { return K.baseUnder(L.ground, cl.c, cl.r); });
    for (i = 0; i < sg.cells.length; i++) {
      o = sg.cells[i];
      L.ground[o.r][o.c] = news[i] === '?' ? '-' : news[i]; L.grid[o.r][o.c] = L.ground[o.r][o.c];
      fx('burst', o.c * TILE + 4, o.r * TILE + 4, { count: 8, colors: ['#ffe066', '#ffffff'], speed: 40, life: 0.5, size: 1 });
    }
    for (i = 0; i < sg.cells.length; i++) K.repaintAround(sg.cells[i].c, sg.cells[i].r);
    var bx = L3.mate('bix');
    if (bx) fx('text', bx.x, bx.y - 26, 'A SECRET PASSAGE!', '#ffe066', {});
    sfx('gate');
  }

  function drawLever(ctx, lv, t, done) {
    var x = lv.c * TILE, y = lv.r * TILE, on = lv.t > 0;
    ctx.fillStyle = '#5a3a1a'; ctx.fillRect(x + 3, y + (on ? 3 : -3), 2, 4);
    ctx.fillStyle = on ? '#7dff9a' : '#ff5a4e'; ctx.fillRect(x + 2, y + (on ? 5 : -4), 4, 2);
    if (on && !done) {
      var k = U.clamp(lv.t / (AD.land.def.leverTime || 12), 0, 1);
      ctx.fillStyle = '#02070d'; ctx.fillRect(x - 1, y - 7, 10, 3);
      ctx.fillStyle = k < 0.3 ? '#ff8a5a' : '#7dff9a'; ctx.fillRect(x, y - 6, Math.round(8 * k), 1);
    } else if (!on && Math.floor(t * 3) % 2) {
      ctx.fillStyle = '#ffe066'; ctx.fillRect(x + 3, y - 7, 2, 2);
    }
  }
  function drawLamp(ctx, lt) {
    var x = Math.round(lt.x), y = Math.round(lt.y);
    K.drawShadow(ctx, x, y + 2, 8);
    ctx.fillStyle = '#1a1c24'; ctx.fillRect(x - 1, y - 6, 3, 9);
    var hx = x + Math.round(Math.cos(lt.a) * 3), hy = y - 7 + Math.round(Math.sin(lt.a) * 2);
    ctx.fillStyle = '#2a2a30'; ctx.fillRect(hx - 3, hy - 2, 6, 4);
    ctx.fillStyle = lt.alarm > 0 && Math.floor((AD.time || 0) * 10) % 2 ? '#ff5a5a' : '#fff6b0';
    ctx.fillRect(hx - 1 + Math.round(Math.cos(lt.a) * 2), hy - 1, 2, 2);
  }

  // ------------------------------------------------------------------ autopilot: the levers, in order
  L3.autos.push(function (L) {
    var sh = L.x3 && L.x3.ship;
    if (!sh || sh.leversDone || !sh.levers.length) return null;
    var cv = L.x3.cave;
    if (cv && !cv.fixDone) return null;
    var order = L.def.leverOrder || sh.levers.map(function (l, i) { return i; });
    for (var i = 0; i < order.length; i++) {
      var lv = sh.levers[order[i]];
      if (lv.t <= 0) return { c: lv.c, r: lv.r };
    }
    return null;
  });
})(window.AD = window.AD || {});
