/* ABYSS DIVER - land3_cave.js  (STORY MODE, chapter 3: the Sea Cave, level 3-2)
 * Puzzles and swimming, plugged in with AD.L3.add (see land3.js):
 *   - rune plates: marks { plate: 'sun'|'wave'|'moon'|'star' }; step on them in the order of level field runes[]
 *     (a wrong plate resets them and wakes bats). Solved = rune doors 'R' open
 *   - push boulders ('0') onto every pressure plate 'k' = stone doors 'V' open; the reset spiral 'z' puts them back
 *   - broken machines 'm': stand next to one with Juno and she fixes it (fixTime s) while critters attack
 *     (level field fixAmbush: [[foe, c, r]...]) = broken bridges / jammed hatches '/' open
 *   - SWIMMING: level field swim: [firstRow, endRow) is under water: floaty steering, an AIR meter (bubbles 'o'
 *     refill it, empty air = lose hearts), currents < > [ ] push you, valve 'q' (stand on it) opens sluice gates '}',
 *     light crystals 'j' (shoot them; each glows crystalTime s) all lit at once = crystal doors '{' open
 *   - creatures: bat 'a', jellyfish 'f', eel 's' (lunges out of its nook), scuba drone 'y'
 * Autopilot: level fields autoFix [c, r], pushes [[boulder, 'L'|'R'|'U'|'D', tiles]...], crystalSpots [[c, r]...].
 */
(function (AD) {
  'use strict';
  var K = AD.landKit, L3 = AD.L3;
  if (!K || !L3) return;
  var TILE = K.TILE, COLS = K.COLS, txt = K.txt, sfx = K.sfx, fx = K.fx, rnd = K.rnd, U = AD.util;
  var BOULDER = '§', DIRS = { L: [-1, 0], R: [1, 0], U: [0, -1], D: [0, 1] };
  function CV() { return AD.land && AD.land.x3 && AD.land.x3.cave; }

  // ------------------------------------------------------------------ sprites
  L3.sprites.push(function () {
    var EK = AD.EK, Grid = EK.Grid, G;
    function bat(frame) {
      G = new Grid(13, 8);
      G.ell(6.5, 4, 2, 2.2, 'b'); G.set(5, 2, 'b'); G.set(8, 2, 'b');
      if (frame) { G.line(0, 1, 4, 4, 'w'); G.line(12, 1, 8, 4, 'w'); G.line(1, 2, 4, 5, 'w'); G.line(11, 2, 8, 5, 'w'); }
      else { G.line(0, 6, 4, 4, 'w'); G.line(12, 6, 8, 4, 'w'); G.line(1, 7, 4, 5, 'w'); G.line(11, 7, 8, 5, 'w'); }
      G.set(6, 4, 'e'); G.set(7, 4, 'e');
      G.outline('o');
      return G.rows();
    }
    EK.defPix('q_bat', 13, 8, { o: '#120a18', b: '#5a3a6a', w: '#7a5a8a', e: '#ffe066' }, [bat(0), bat(1)], 6.5, 4);
    function jelly(frame) {
      G = new Grid(11, 13);
      G.ell(5.5, 4, 4.6 + frame * 0.4, 3.6 - frame * 0.3, 'p'); G.ell(5.5, 3, 3, 1.8, 'l'); G.set(4, 2, 'w');
      for (var i = 0; i < 4; i++) G.line(2 + i * 2, 7, 2 + i * 2 + ((i + frame) & 1 ? 1 : -1), 12, i & 1 ? 'd' : 'p');
      G.outline('o');
      return G.rows();
    }
    EK.defPix('q_jelly', 11, 13, { o: '#3a0a2a', p: '#ff7ad8', d: '#c84aa8', l: '#ffc0ec', w: '#ffffff' }, [jelly(0), jelly(1)], 5.5, 5);
    function eel(frame) {
      G = new Grid(17, 7);
      for (var x = 0; x < 13; x++) G.rect(x, 2 + Math.round(Math.sin(x * 0.8 + frame * 1.6) * 1), 1, 3, x < 2 ? 'd' : 'g');
      G.ell(14, 3.5, 2.6, 2.2, 'g'); G.set(15, 2, 'e'); G.rect(15, 4, 2, 1, 'd');
      G.rect(4, 1, 6, 1, 'y');
      G.outline('o');
      return G.rows();
    }
    EK.defPix('q_eel', 17, 7, { o: '#0a1a08', g: '#7ab84a', d: '#4a7a2a', y: '#d8e85a', e: '#ff3a3a' }, [eel(0), eel(1)], 9, 3.5);
    function scuba(frame) {
      G = new Grid(15, 10);
      G.ball(7, 5, 5, 3.4, 'dbl'); G.rect(4, 4, 6, 2, 'v'); G.set(8, 4, 'e'); G.set(9, 4, 'e');
      G.rect(12, 3, 2, 4, 'k'); G.rect(13, frame ? 1 : 2, 2, frame ? 8 : 6, 'p');
      G.rect(6, 0, 1, 2, 'k'); G.rect(6, 0, 3, 1, 'k');
      G.outline('o');
      return G.rows();
    }
    EK.defPix('q_scuba', 15, 10, { o: '#10141a', d: '#a85a1a', b: '#ff9a3c', l: '#ffc88a', v: '#1a1020', e: '#7dff9a', k: '#2a2a30', p: '#c8d0d8' },
      [scuba(0), scuba(1)], 7, 5);
    G = new Grid(10, 10);
    G.ball(5, 5.5, 4.4, 4, 'dbl'); G.set(3, 3, 'w'); G.set(6, 7, 'd'); G.set(7, 6, 'd');
    G.outline('o');
    EK.defPix('q_rock', 10, 10, { o: '#1a1824', d: '#5a5868', b: '#8a889a', l: '#b0aec0', w: '#d8d6e4' }, [G.rows()], 5, 6);
  });

  // ------------------------------------------------------------------ creatures
  var FOES = K.FOES;
  FOES.bat = { hp: 2, w: 10, h: 7, coins: [1, 1], sprite: 'q_bat', color: '#7a5a8a', fly: true, glow: false, update: function (e, dt, dx, dy, dist, ang) {
    if (e.state === 'dive') {
      e.x += e.vx * dt; e.y += e.vy * dt;
      if (e.st <= 0) { e.state = 'back'; e.st = 1.2; }
    } else {
      var tx = e.hx + Math.cos(e.t * 2.2) * 16, ty = e.hy + Math.sin(e.t * 3.1) * 8;
      if (e.state === 'back' && e.st <= 0) e.state = 'idle';
      e.x += (tx - e.x) * Math.min(1, dt * 3); e.y += (ty - e.y) * Math.min(1, dt * 3);
      if (e.state === 'idle' && dist < 86 && e.cd <= 0) {
        e.state = 'dive'; e.st = 0.75; e.cd = 2.2 + rnd();
        var zig = (rnd() - 0.5) * 0.5;
        e.vx = Math.cos(ang + zig) * 112; e.vy = Math.sin(ang + zig) * 112;
      }
    }
    e.face = e.vx >= 0 ? 1 : -1;
    e.x = U.clamp(e.x, 6, 234);
  } };
  FOES.jelly = { hp: 3, w: 9, h: 9, coins: [1, 1], sprite: 'q_jelly', color: '#ff7ad8', glow: '#ff7ad8', update: function (e, dt, dx, dy, dist, ang) {
    var pulse = Math.max(0, Math.sin(e.t * 3));
    if (dist < 96) { e.vx = Math.cos(ang) * 16 * pulse; e.vy = Math.sin(ang) * 16 * pulse - 2; }
    else { e.vx = Math.sin(e.t * 0.7 + e.hx) * 6; e.vy = Math.cos(e.t * 0.9) * 6; }
    K.moveBox(e, e.vx * dt, e.vy * dt);
  }, draw: function (ctx, e, t, frame, opts) {
    opts.flipX = false;
    AD.sprites.draw(ctx, 'q_jelly', Math.sin(e.t * 3) > 0 ? 1 : 0, e.x, e.y + Math.round(Math.sin(e.t * 2) * 1.5), opts);
  } };
  FOES.eel = { hp: 4, w: 12, h: 6, coins: [1, 2], sprite: 'q_eel', color: '#7ab84a', glow: false, update: function (e, dt, dx, dy, dist, ang) {
    var h = AD.land.hero;
    if (e.state === 'lunge') {
      K.moveBox(e, e.vx * dt, e.vy * dt);
      if (e.st <= 0) { e.state = 'back'; }
    } else if (e.state === 'back') {
      var bx = e.hx - e.x, by = e.hy - e.y, bd = Math.sqrt(bx * bx + by * by);
      if (bd < 2) { e.x = e.hx; e.y = e.hy; e.state = 'idle'; e.cd = 1.8 + rnd(); }
      else { e.x += bx / bd * 45 * dt; e.y += by / bd * 45 * dt; e.ang = Math.atan2(-by, -bx); }
    } else {
      e.ang = Math.atan2(dy - 4, dx);
      if (dist < 62 && e.cd <= 0 && K.lineClear(e.x, e.y, h.x, h.y - 4)) {
        e.state = 'lunge'; e.st = 0.5; sfx('eshot', { vol: 0.4 });
        var a = Math.atan2(h.y - 4 - e.y, h.x - e.x);
        e.vx = Math.cos(a) * 125; e.vy = Math.sin(a) * 125; e.ang = a;
      }
    }
  }, draw: function (ctx, e, t, frame, opts) {
    var a = e.ang || 0, flip = Math.cos(a) < 0;
    opts.flipX = false; opts.rot = flip ? a - Math.PI : a;
    if (flip) opts.flipX = true;
    if (e.state === 'idle') opts.alpha = 0.75;
    AD.sprites.draw(ctx, 'q_eel', frame, e.x, e.y, opts);
  } };
  FOES.scuba = { hp: 4, w: 11, h: 8, coins: [1, 2], sprite: 'q_scuba', color: '#ff9a3c', glow: '#ff9a3c', update: function (e, dt, dx, dy, dist, ang) {
    var want = 70, side = Math.sin(e.t * 0.8) * 34, h = AD.land.hero;
    var gx = h.x - Math.cos(ang) * want + Math.cos(ang + Math.PI / 2) * side;
    var gy = h.y - Math.sin(ang) * want + Math.sin(ang + Math.PI / 2) * side;
    K.moveBox(e, U.clamp(gx - e.x, -36 * dt, 36 * dt), U.clamp(gy - e.y, -36 * dt, 36 * dt));
    if (e.cd <= 0 && dist < 130 && K.lineClear(e.x, e.y, h.x, h.y - 4)) { K.bullet(e.x, e.y, ang, 56, '#ff9a3c'); e.cd = 2.3 + rnd() * 0.6; }
    e.face = dx >= 0 ? 1 : -1;
  } };

  var SPAWN = { a: 'bat', f: 'jelly', s: 'eel', y: 'scuba' };
  function newCave(x3) { x3.cave = { plates: [], boulders: [], machines: [], valves: [], crystals: [], air: 100, bubbles: [] }; return x3.cave; }

  // ------------------------------------------------------------------ helpers
  function cellChar(c, r) { var L = AD.land; return (r >= 0 && r < L.H && c >= 0 && c < COLS) ? L.ground[r][c] : null; }
  function boulderAt(c, r) {
    var cv = CV();
    for (var i = 0; i < cv.boulders.length; i++) if (cv.boulders[i].c === c && cv.boulders[i].r === r) return cv.boulders[i];
    return null;
  }
  var PUSHABLE_ON = '-k`';
  function canPushTo(c, r) {
    var L = AD.land;
    if (c < 0 || c >= COLS || r < 0 || r >= L.H) return false;
    if (PUSHABLE_ON.indexOf(L.grid[r][c]) < 0) return false;
    for (var i = 0; i < L.enemies.length; i++) {
      var e = L.enemies[i];
      if (!e.dead && !e.fly && Math.floor(e.x / TILE) === c && Math.floor(e.y / TILE) === r) return false;
    }
    return true;
  }
  function moveBoulder(b, c, r) {
    var L = AD.land;
    L.grid[b.r][b.c] = L.ground[b.r][b.c];
    b.fromX = b.c * TILE + 4; b.fromY = b.r * TILE + 4; b.moving = 0.16;
    b.c = c; b.r = r;
    L.grid[r][c] = BOULDER;
  }
  function platesCovered() {
    var cv = CV();
    if (!cv.plates2.length) return false;
    for (var i = 0; i < cv.plates2.length; i++) if (!boulderAt(cv.plates2[i].c, cv.plates2[i].r)) return false;
    return true;
  }

  function spawnNear(type, x, y) {
    var L = AD.land;
    for (var k = 0; k < 12; k++) {
      var a = rnd() * Math.PI * 2, d = 30 + rnd() * 30, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
      if (FOES[type].fly || !K.hitsSolid(px, py, 8, 6)) { var e = K.addEnemy(type, U.clamp(px, 10, 230), py); e.awake = true; return e; }
    }
    return null;
  }

  // ------------------------------------------------------------------ the module
  L3.add({
    load: function (L, def) {
      var x3 = L3.ensure(L), r, c;
      if (!x3.cave) {                                  // no cave things spawned: does the map have machines, plates...?
        var any = !!def.swim;
        for (r = 0; r < L.H && !any; r++) for (c = 0; c < COLS; c++) if ('kmqjz'.indexOf(L.ground[r][c]) >= 0) { any = true; break; }
        if (!any) return;
        newCave(x3);
      }
      var cv = x3.cave;
      cv.runeStep = 0; cv.runesDone = !cv.plates.length; cv.air = 100; cv.airHurt = 0; cv.wrongT = 0; cv.inZ = false; cv.wasSwim = false;
      cv.plates2 = [];
      for (r = 0; r < L.H; r++) {
        for (c = 0; c < COLS; c++) {
          var ch = L.ground[r][c];
          if (ch === 'k') cv.plates2.push({ c: c, r: r });
          else if (ch === 'm') cv.machines.push({ c: c, r: r, x: c * TILE + 4, y: r * TILE + 4, prog: 0, done: false, started: false });
          else if (ch === 'q') cv.valves.push({ c: c, r: r, x: c * TILE + 4, y: r * TILE + 4, prog: 0, done: false });
          else if (ch === 'j') cv.crystals.push({ c: c, r: r, x: c * TILE + 4, y: r * TILE + 4, lit: 0, dead: false });
        }
      }
      cv.bouldersDone = !cv.boulders.length;
      cv.fixDone = !cv.machines.length; cv.valveDone = !cv.valves.length; cv.crystalsDone = !cv.crystals.length;
      if (cv.crystals.length) L.targets = cv.crystals;
      if (def.swim) {
        var s0 = def.swim[0], s1 = def.swim[1];
        L.swimAt = function (y) { var rr = Math.floor(y / TILE); return rr >= s0 && rr < s1; };
      }
    },
    spawn: function (s, x, y, m) {
      if (!(m && m.plate) && s.ch !== '0' && s.ch !== 'o' && !SPAWN[s.ch]) return;
      var L = AD.land, x3 = L3.ensure(L), cv = x3.cave || newCave(x3);
      if (m && m.plate) { cv.plates.push({ c: s.c, r: s.r, x: x, y: y, sym: m.plate, lit: false, on: false }); return true; }
      if (s.ch === '0') {
        cv.boulders.push({ c: s.c, r: s.r, c0: s.c, r0: s.r, fromX: x, fromY: y, moving: 0 });
        L.grid[s.r][s.c] = BOULDER;
        return true;
      }
      if (s.ch === 'o') { cv.bubbles.push({ x: x, y: y, cd: 0, t: rnd() * 3 }); return true; }
      if (SPAWN[s.ch]) { K.addEnemy(SPAWN[s.ch], x, y); return true; }
    },
    update: function (dt) {
      var L = AD.land, cv = CV();
      if (!cv) return;
      var h = L.hero, hc = L3.heroCell(), def = L.def, i;
      if (cv.wrongT > 0) cv.wrongT -= dt;
      // ---- rune plates
      for (i = 0; i < cv.plates.length; i++) {
        var p = cv.plates[i], pdx = h.x - (p.c * TILE + 4), pdy = h.y - (p.r * TILE + 4), on = pdx * pdx + pdy * pdy < 7.5 * 7.5;
        if (on && !p.on && !cv.runesDone && !p.lit) {
          if (p.sym === def.runes[cv.runeStep]) {
            p.lit = true; cv.runeStep++;
            sfx('coin'); fx('burst', p.x, p.y, { count: 10, colors: ['#ffe066', '#c890ff', '#ffffff'], speed: 50, life: 0.4, size: 1 });
            if (cv.runeStep >= def.runes.length) {
              cv.runesDone = true;
              L3.open('R');
              L3.toast('THE RUNE DOOR OPENS!');
            }
          } else {
            for (var k = 0; k < cv.plates.length; k++) cv.plates[k].lit = false;
            cv.runeStep = 0;
            sfx('deny'); fx('shake', 3, 0.3);
            L3.toast('WRONG ORDER! THE RUNES BUZZ!');
            if (cv.wrongT <= 0) { cv.wrongT = 4; spawnNear('bat', h.x, h.y - 30); spawnNear('bat', h.x, h.y - 30); }
          }
        }
        p.on = on;
      }
      // ---- boulders: push by walking into one
      for (i = 0; i < cv.boulders.length; i++) if (cv.boulders[i].moving > 0) cv.boulders[i].moving -= dt;
      var j = AD.input.joy;
      if (!cv.bouldersDone && j.mag > 0.5) {
        var d = Math.abs(j.x) > Math.abs(j.y) ? [j.x > 0 ? 1 : -1, 0] : [0, j.y > 0 ? 1 : -1];
        var fc = Math.floor((h.x + d[0] * (h.w / 2 + 2)) / TILE), fr = Math.floor((h.y + d[1] * (h.h / 2 + 2)) / TILE);
        var b = boulderAt(fc, fr);
        var aligned = b && (d[0] ? Math.abs(h.y - (b.r * TILE + 4)) < 4.5 : Math.abs(h.x - (b.c * TILE + 4)) < 4.5);
        if (b && aligned && b.moving <= 0) {
          cv.pushT = (cv.pushT || 0) + dt;
          if (cv.pushT > 0.22) {
            cv.pushT = 0;
            if (canPushTo(b.c + d[0], b.r + d[1])) {
              moveBoulder(b, b.c + d[0], b.r + d[1]);
              sfx('hit'); fx('debris', b.c * TILE + 4, b.r * TILE + 8, '#8a889a', 3);
              if (platesCovered()) {
                cv.bouldersDone = true;
                L3.open('V');
                L3.toast('THE STONE DOOR OPENS!');
              }
            } else { sfx('deny', { vol: 0.3 }); cv.pushT = -0.3; }
          }
        } else cv.pushT = 0;
      } else cv.pushT = 0;
      var onZ = cellChar(hc.c, hc.r) === 'z';
      if (onZ && !cv.inZ && !cv.bouldersDone) {
        var moved = 0;
        for (i = 0; i < cv.boulders.length; i++) {
          var bb = cv.boulders[i];
          if ((bb.c !== bb.c0 || bb.r !== bb.r0) && !boulderAt(bb.c0, bb.r0)) {
            fx('debris', bb.c * TILE + 4, bb.r * TILE + 4, '#6fe8ff', 6);
            moveBoulder(bb, bb.c0, bb.r0); bb.moving = 0; moved++;
          }
        }
        if (moved) { sfx('gate'); L3.toast('THE STONES ROLL BACK!'); }
      }
      cv.inZ = onZ;
      // ---- broken machines: Juno fixes them while Kai keeps her safe
      for (i = 0; i < cv.machines.length; i++) {
        var m = cv.machines[i];
        if (m.done) continue;
        var juno = L3.mateReady('juno'), dx = m.x - h.x, dy = m.y - h.y, near = dx * dx + dy * dy < 30 * 30;
        var jm = L3.mate('juno');
        if (juno && near) {
          juno.state = 'work'; juno.workX = m.x - 10; juno.workY = m.y + 6;
          if (!m.started) {
            m.started = true;
            L3.hint('COVER JUNO!', 'KEEP THE CRITTERS AWAY FROM HER', 3.5);
            (def.fixAmbush || []).forEach(function (a) { var e = K.addEnemy(a[0], a[1] * TILE + 4, a[2] * TILE + 4); e.awake = true; });
          }
          if (Math.abs(juno.x - juno.workX) < 6 && Math.abs(juno.y - juno.workY) < 6) {
            m.prog += dt / (def.fixTime || 4);
            if (m.prog >= 0.5 && !m.wave2 && def.fixAmbush2) {
              m.wave2 = true;
              L3.hint('MORE CRITTERS!', 'KEEP JUNO SAFE', 2.5);
              def.fixAmbush2.forEach(function (a) { var e = K.addEnemy(a[0], a[1] * TILE + 4, a[2] * TILE + 4); e.awake = true; });
            }
            if (Math.floor(L.time * 8) % 3 === 0) fx('burst', m.x, m.y - 2, { count: 2, colors: ['#ffe066', '#ffffff'], speed: 40, life: 0.2, size: 1 });
            if (m.prog >= 1) {
              m.done = true; juno.state = 'follow';
              L3.open('/', function (c, r) {
                var n = [cellChar(c - 1, r), cellChar(c + 1, r), cellChar(c, r - 1), cellChar(c, r + 1)];
                for (var q = 0; q < 4; q++) if (n[q] === '~' || n[q] === '%') return '=';
                return K.baseUnder(L.ground, c, r);
              });
              L3.toast('JUNO FIXED IT!');
              fx('text', m.x, m.y - 14, 'FIXED!', '#7dff9a', {});
              cv.fixDone = true;
              for (var mm = 0; mm < cv.machines.length; mm++) if (!cv.machines[mm].done) cv.fixDone = false;
            }
          }
        } else if (jm && jm.state === 'work') jm.state = 'follow';
        if (m.started && !m.done && !(juno && near)) m.prog = Math.max(0, m.prog - dt * 0.04);   // the winch slips back
      }
      // ---- valves
      for (i = 0; i < cv.valves.length; i++) {
        var v = cv.valves[i];
        if (v.done) continue;
        if (hc.c === v.c && hc.r === v.r) {
          v.prog += dt / (def.valveTime || 1.4);
          if (v.prog >= 1) {
            v.done = true;
            var left = 0;
            for (var vv = 0; vv < cv.valves.length; vv++) if (!cv.valves[vv].done) left++;
            if (!left) { cv.valveDone = true; L3.open('}'); L3.toast('THE SLUICE GATE OPENS!'); }
            else { L3.toast('VALVE ' + (cv.valves.length - left) + '/' + cv.valves.length + ' OPEN!'); sfx('gate'); }
          }
        } else v.prog = Math.max(0, v.prog - dt * 2);
      }
      // ---- light crystals
      if (cv.crystals.length && !cv.crystalsDone) {
        var all = true;
        for (i = 0; i < cv.crystals.length; i++) {
          var cr = cv.crystals[i];
          if (cr.lit > 0) { cr.lit -= dt; if (cr.lit <= 0) { cr.lit = 0; sfx('deny', { vol: 0.3 }); } }
          cr.dead = cr.lit > 0;
          if (cr.lit <= 0) all = false;
        }
        if (all) {
          cv.crystalsDone = true;
          for (i = 0; i < cv.crystals.length; i++) { cv.crystals[i].lit = 999; cv.crystals[i].dead = true; }
          L3.open('{');
          L3.toast('THE CRYSTAL DOOR OPENS!');
        }
      }
      // ---- swimming: air, bubbles, currents
      L.swim = !!(L.swimAt && L.swimAt(h.y));
      if (L.swim && !cv.wasSwim) { fx('bubbles', h.x, h.y - 6, 10, 6); sfx('bubbles'); }
      cv.wasSwim = L.swim;
      if (L.swim) {
        cv.air -= dt * (def.airDrain || 5);
        if (cv.air <= 0) {
          cv.air = 0; cv.airHurt -= dt;
          if (cv.airHurt <= 0) { cv.airHurt = 2; K.hurtHero(h.x, h.y); fx('text', h.x, h.y - 24, 'NO AIR!', '#ff6a5a', {}); }
        }
        var cur = L3.CURRENT[cellChar(hc.c, hc.r)];
        if (cur) { L.pushX += cur[0] * 50; L.pushY += cur[1] * 50; }
      } else { cv.air = Math.min(100, cv.air + dt * 60); cv.airHurt = 0.6; }
      for (i = 0; i < cv.bubbles.length; i++) {
        var bu = cv.bubbles[i];
        bu.t += dt;
        if (bu.cd > 0) { bu.cd -= dt; continue; }
        if (Math.abs(bu.x - h.x) < 10 && Math.abs(bu.y - (h.y - 5)) < 11) {
          bu.cd = 9; cv.air = Math.min(100, cv.air + 40);
          sfx('bubbles'); fx('bubbles', bu.x, bu.y, 8, 5); fx('text', bu.x, bu.y - 10, '+AIR', '#9fe8fa', {});
        }
      }
    },
    shotWall: function (c, r) {
      var cv = CV();
      if (!cv || cv.crystalsDone) return;
      for (var i = 0; i < cv.crystals.length; i++) {
        var cr = cv.crystals[i];
        if (cr.c === c && cr.r === r) {
          if (cr.lit <= 0) { sfx('item'); fx('burst', cr.x, cr.y, { count: 14, colors: ['#9fe8fa', '#ffffff', '#6fe8ff'], speed: 60, life: 0.5, size: 1 }); }
          cr.lit = AD.land.def.crystalTime || 7; cr.dead = true;
          return true;
        }
      }
    },
    drawGround: function (ctx, camY) {
      var cv = CV();
      if (!cv) return;
      var L = AD.land, v = AD.view, t = AD.time || 0, i;
      for (i = 0; i < cv.plates.length; i++) drawPlate(ctx, cv.plates[i], t);
      for (i = 0; i < cv.plates2.length; i++) {
        var p2 = cv.plates2[i];
        if (boulderAt(p2.c, p2.r)) { ctx.fillStyle = '#7dff9a'; ctx.globalAlpha = 0.6 + 0.3 * Math.sin(t * 5); ctx.fillRect(p2.c * TILE - 1, p2.r * TILE + 7, 10, 2); ctx.globalAlpha = 1; }
      }
      for (i = 0; i < cv.valves.length; i++) drawValve(ctx, cv.valves[i], t);
      for (i = 0; i < cv.crystals.length; i++) drawCrystal(ctx, cv.crystals[i], t);
      // currents: little streaks drifting along
      var r0 = Math.max(0, Math.floor(camY / TILE) - 1), r1 = Math.min(L.H - 1, Math.floor((camY + v.h) / TILE) + 1);
      ctx.fillStyle = '#dff8ff';
      for (var r = r0; r <= r1; r++) {
        for (var c = 0; c < COLS; c++) {
          var cur = L3.CURRENT[L.ground[r][c]];
          if (!cur) continue;
          var ph = ((t * 2 + (c + r) * 0.37) % 1);
          ctx.globalAlpha = 0.35;
          if (cur[0]) ctx.fillRect(c * TILE + Math.round((cur[0] > 0 ? ph : 1 - ph) * 7), r * TILE + 2 + ((c * 3 + r) % 4), 3, 1);
          else ctx.fillRect(c * TILE + 2 + ((r * 3 + c) % 4), r * TILE + Math.round((cur[1] > 0 ? ph : 1 - ph) * 7), 1, 3);
        }
      }
      ctx.globalAlpha = 1;
    },
    sortables: function (list) {
      var cv = CV();
      if (!cv) return;
      var i;
      for (i = 0; i < cv.boulders.length; i++) {
        var b = cv.boulders[i], k = b.moving > 0 ? b.moving / 0.16 : 0;
        b.x = b.c * TILE + 4 + (b.fromX - (b.c * TILE + 4)) * k; b.y = b.r * TILE + 4 + (b.fromY - (b.r * TILE + 4)) * k;
        list.push({ y: b.y + 4, k: 'ext', o: b, draw: drawBoulder });
      }
      for (i = 0; i < cv.bubbles.length; i++) list.push({ y: cv.bubbles[i].y + 4, k: 'ext', o: cv.bubbles[i], draw: drawBubble });
    },
    drawTop: function (ctx, camY) {
      var cv = CV(), L = AD.land;
      if (!cv) return;
      var t = AD.time || 0, v = AD.view, i;
      for (i = 0; i < cv.machines.length; i++) {
        var m = cv.machines[i];
        if (m.done) continue;
        if (m.prog > 0) {
          ctx.fillStyle = '#02070d'; ctx.fillRect(m.x - 11, m.y - 14, 22, 4);
          ctx.fillStyle = '#7dff9a'; ctx.fillRect(m.x - 10, m.y - 13, Math.round(20 * m.prog), 2);
          txt(ctx, 'FIXING...', m.x, m.y - 24, { color: '#ffe066', align: 'center', outline: '#02070d' });
        } else if (Math.floor(t * 2) % 2) {           // sparks: it is broken
          ctx.fillStyle = '#ffe066'; ctx.fillRect(m.x + 3, m.y - 6, 1, 2); ctx.fillRect(m.x + 5, m.y - 5, 1, 1);
        }
      }
      for (i = 0; i < cv.valves.length; i++) {
        var va = cv.valves[i];
        if (!va.done && va.prog > 0) txt(ctx, 'TURNING...', va.x, va.y - 16, { color: '#ffe066', align: 'center', outline: '#02070d' });
      }
      if (!L.def.swim) return;
      // under water: a blue tint over the flooded rows, the water lines and rising bubbles
      var y0 = L.def.swim[0] * TILE, y1 = L.def.swim[1] * TILE;
      var a = Math.max(y0, camY - 8), b = Math.min(y1, camY + v.h + 8);
      if (b > a) {
        ctx.globalAlpha = 0.3; ctx.fillStyle = '#1a6ab8'; ctx.fillRect(0, a, COLS * TILE, b - a);
        ctx.globalAlpha = 0.5; ctx.fillStyle = '#bff6ff';
        for (i = 0; i < 26; i++) {
          var bx = (i * 37) % 240, by = y1 - ((t * (14 + (i % 5) * 4) + i * 53) % (y1 - y0));
          if (by > a && by < b && !K.shotBlocked(bx, by)) ctx.fillRect(bx + Math.round(Math.sin(t * 2 + i) * 2), Math.round(by), i % 3 ? 1 : 2, i % 3 ? 1 : 2);
        }
        ctx.globalAlpha = 1;
      }
      [y0, y1].forEach(function (wy) {
        if (wy < camY - 4 || wy > camY + v.h + 4) return;
        for (var x = 0; x < 240; x += 2) {
          if (K.shotBlocked(x, wy + 2) && K.shotBlocked(x, wy - 2)) continue;
          ctx.fillStyle = (Math.floor(x / 6 + t * 3) % 2) ? '#dff8ff' : '#6fd6ff';
          ctx.fillRect(x, wy + Math.round(Math.sin(x * 0.2 + t * 3)), 2, 1);
        }
      });
    },
    light: function (Lt, camY) {
      var cv = CV(), L = AD.land;
      if (!cv && L.def.theme !== 'cave') return;
      var v = AD.view, t = AD.time || 0, i;
      var r0 = Math.max(0, Math.floor(camY / TILE) - 2), r1 = Math.min(L.H - 1, Math.floor((camY + v.h) / TILE) + 2);
      for (var r = r0; r <= r1; r++) {
        for (var c = 0; c < COLS; c++) {
          if (L.ground[r][c] !== 'C') continue;
          Lt.add(c * TILE + 4, r * TILE + 4, 22, 0.55);
          Lt.glow(c * TILE + 4, r * TILE + 2, 9, (AD.hash(c, r, 5) & 1) ? '#6fe8ff' : '#c890ff', 0.45 + 0.1 * Math.sin(t * 2 + c));
        }
      }
      if (!cv) return;
      for (i = 0; i < cv.crystals.length; i++) {
        var cr = cv.crystals[i];
        if (cr.lit > 0) { Lt.add(cr.x, cr.y, 34, 0.9); Lt.glow(cr.x, cr.y - 2, 14, '#9fe8fa', 0.7); }
        else Lt.glow(cr.x, cr.y - 2, 6, '#3a5a8a', 0.4);
      }
      for (i = 0; i < cv.plates.length; i++) {
        var pl = cv.plates[i];
        Lt.add(pl.c * TILE + 4, pl.r * TILE + 4, 16, pl.lit ? 0.8 : 0.45);
        Lt.glow(pl.c * TILE + 4, pl.r * TILE + 4, 12, SYMCOL[pl.sym] || '#ffe066', pl.lit ? 0.75 : 0.35);
      }
      for (i = 0; i < cv.bubbles.length; i++) if (cv.bubbles[i].cd <= 0) Lt.glow(cv.bubbles[i].x, cv.bubbles[i].y, 6, '#bff6ff', 0.35);
      if (L.x3) for (i = 0; i < L.x3.team.length; i++) Lt.add(L.x3.team[i].x, L.x3.team[i].y - 8, 24, 0.5);
    },
    drawHUD: function (ctx, top) {
      var cv = CV(), L = AD.land;
      if (!cv || !L.swim) return;
      var v = AD.view, bw = 52, bx = v.ox + 8, by = top + 36, k = U.clamp(cv.air / 100, 0, 1), low = cv.air < 25;
      txt(ctx, 'AIR', bx, by - 1, { color: low && Math.floor((AD.time || 0) * 6) % 2 ? '#ff6a5a' : '#9fe8fa', outline: '#02070d' });
      ctx.fillStyle = '#02070d'; ctx.fillRect(bx + 17, by, bw + 2, 6);
      ctx.fillStyle = '#0a2a4a'; ctx.fillRect(bx + 18, by + 1, bw, 4);
      ctx.fillStyle = low ? '#ff6a5a' : '#6fd6ff'; ctx.fillRect(bx + 18, by + 1, Math.round(bw * k), 4);
      ctx.fillStyle = '#dff8ff'; ctx.fillRect(bx + 18, by + 1, Math.round(bw * k), 1);
    }
  });

  // ------------------------------------------------------------------ drawing bits
  // rune symbols: 7 x 7, drawn twice as big on an 18 x 18 stone slab
  var SYMS = {
    sun: ['#..#..#', '.#...#.', '..###..', '#.###.#', '..###..', '.#...#.', '#..#..#'],
    wave: ['.......', '.##..##', '#..##..', '.......', '.##..##', '#..##..', '.......'],
    moon: ['..###..', '.##....', '##.....', '##.....', '##.....', '.##....', '..###..'],
    star: ['...#...', '...#...', '..###..', '#######', '.#####.', '.##.##.', '##...##']
  };
  var SYMCOL = { sun: '#ff8a3a', wave: '#3fb0ff', moon: '#e8f0ff', star: '#ffe066' };
  function drawPlate(ctx, p, t) {
    var x = p.c * TILE - 5, y = p.r * TILE - 5, rows = SYMS[p.sym] || SYMS.star, lit = p.lit, col = SYMCOL[p.sym] || '#ffe066';
    ctx.fillStyle = '#1a1824'; ctx.fillRect(x, y, 18, 18);
    ctx.fillStyle = lit ? '#7a6a3a' : '#4a4858'; ctx.fillRect(x + 1, y + 1, 16, 16);
    ctx.fillStyle = lit ? '#a8904a' : '#5a5868'; ctx.fillRect(x + 1, y + 1, 16, 1);
    if (lit) { ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 6); ctx.fillRect(x, y, 18, 1); ctx.fillRect(x, y + 17, 18, 1); ctx.fillRect(x, y, 1, 18); ctx.fillRect(x + 17, y, 1, 18); ctx.globalAlpha = 1; }
    var r, k;
    ctx.fillStyle = '#0a0812';                        // dark outline under the symbol
    for (r = 0; r < 7; r++) for (k = 0; k < 7; k++) if (rows[r].charAt(k) === '#') ctx.fillRect(x + 1 + k * 2, y + 1 + r * 2, 4, 4);
    ctx.fillStyle = lit ? '#ffffff' : col;
    if (!lit) ctx.globalAlpha = 0.85 + 0.15 * Math.sin(t * 2.5 + p.c);
    for (r = 0; r < 7; r++) for (k = 0; k < 7; k++) if (rows[r].charAt(k) === '#') ctx.fillRect(x + 2 + k * 2, y + 2 + r * 2, 2, 2);
    ctx.globalAlpha = 1;
    if (lit) {                                        // a few sparkles
      ctx.fillStyle = col;
      for (k = 0; k < 3; k++) { var a = t * 3 + k * 2.1; ctx.fillRect(Math.round(x + 9 + Math.cos(a) * 11), Math.round(y + 9 + Math.sin(a) * 11), 1, 1); }
    }
  }
  function drawValve(ctx, v, t) {
    var cx = v.x, cy = v.y - 1, a = v.done ? 0.8 : v.prog * 6;
    ctx.fillStyle = '#5a1a1a';
    for (var k = 0; k < 4; k++) {
      var ca = Math.cos(a + k * Math.PI / 2), sa = Math.sin(a + k * Math.PI / 2);
      for (var s = 0; s <= 3; s++) ctx.fillRect(Math.round(cx + ca * s), Math.round(cy + sa * s), 1, 1);
    }
    ctx.fillStyle = v.done ? '#7dff9a' : '#e84a4a';
    for (k = 0; k < 12; k++) { var b = k / 12 * Math.PI * 2 + a; ctx.fillRect(Math.round(cx + Math.cos(b) * 3.5), Math.round(cy + Math.sin(b) * 3.5), 1, 1); }
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(cx - 1, cy - 1, 2, 2);
  }
  function drawCrystal(ctx, cr, t) {
    if (cr.lit <= 0) return;
    var x = cr.c * TILE, y = cr.r * TILE, blink = cr.lit < 2 && cr.lit < 900 && Math.floor(t * 8) % 2;
    ctx.fillStyle = blink ? '#3a5a8a' : '#9fe8fa'; ctx.fillRect(x + 2, y + 1, 4, 6); ctx.fillRect(x + 3, y, 2, 1);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 2, y + 1, 1, 4);
    if (cr.lit < 900) {                               // time left
      ctx.fillStyle = '#02070d'; ctx.fillRect(x - 1, y - 5, 10, 3);
      ctx.fillStyle = '#9fe8fa'; ctx.fillRect(x, y - 4, Math.round(8 * U.clamp(cr.lit / (AD.land.def.crystalTime || 7), 0, 1)), 1);
    }
  }
  function drawBoulder(ctx, b) {
    K.drawShadow(ctx, b.x, b.y + 3, 10);
    AD.sprites.draw(ctx, 'q_rock', 0, b.x, b.y);
  }
  function drawBubble(ctx, b, t) {
    if (b.cd > 0) {
      ctx.globalAlpha = 0.25; ctx.fillStyle = '#bff6ff'; ctx.fillRect(Math.round(b.x) - 1, Math.round(b.y) - 1, 2, 2); ctx.globalAlpha = 1;
      return;
    }
    var bob = Math.round(Math.sin(b.t * 3) * 1.5), x = Math.round(b.x), y = Math.round(b.y) + bob;
    ctx.fillStyle = '#6fd6ff'; ctx.fillRect(x - 3, y - 2, 6, 4); ctx.fillRect(x - 2, y - 3, 4, 6);
    ctx.fillStyle = '#dff8ff'; ctx.fillRect(x - 2, y - 2, 4, 3); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 2, y - 2, 1, 1);
    ctx.fillStyle = '#3fa9d8'; ctx.fillRect(x - 1, y + 2, 3, 1);
  }

  // ------------------------------------------------------------------ autopilot (tools/inject_story.js)
  L3.autos.push(function (L) {
    var cv = L.x3 && L.x3.cave;
    if (!cv) return null;
    var h = L.hero, hc = L3.heroCell(), def = L.def, i, best = null, bd = 1e9;
    if (L.swim && cv.air < 45) {                      // air first
      for (i = 0; i < cv.bubbles.length; i++) {
        var bu = cv.bubbles[i];
        if (bu.cd > 0) continue;
        var d0 = Math.abs(bu.x - h.x) + Math.abs(bu.y - h.y);
        if (d0 < bd && d0 < 200) { bd = d0; best = { c: Math.floor(bu.x / TILE), r: Math.floor(bu.y / TILE) }; }
      }
      if (best) return best;
    }
    if (!cv.runesDone && cv.plates.length) {
      for (i = 0; i < cv.plates.length; i++) if (cv.plates[i].sym === def.runes[cv.runeStep]) return { c: cv.plates[i].c, r: cv.plates[i].r };
    }
    if (!cv.fixDone && def.autoFix) return { c: def.autoFix[0], r: def.autoFix[1] };
    if (!cv.bouldersDone && def.pushes) {
      cv.stuckT = (cv.stuckT || 0) + 1 / 60;
      if (cv.stuckT > 25 || cv.resetting) {           // something went wrong: roll the stones back and start over
        cv.resetting = true;
        for (var rr = 0; rr < L.H; rr++) for (var cc = 0; cc < COLS; cc++) if (L.ground[rr][cc] === 'z') {
          if (hc.c === cc && hc.r === rr) { cv.resetting = false; cv.stuckT = 0; cv.pushStep = 0; cv.pushFromStep = -1; }
          return { c: cc, r: rr };
        }
      }
      var step = cv.pushStep || 0;
      while (step < def.pushes.length) {
        var pu = def.pushes[step], b = cv.boulders[pu[0]], dd = DIRS[pu[1]];
        if (cv.pushFromStep !== step) { cv.pushFrom = { c: b.c, r: b.r }; cv.pushFromStep = step; }
        if (Math.abs(b.c - cv.pushFrom.c) + Math.abs(b.r - cv.pushFrom.r) >= pu[2]) { step++; cv.pushStep = step; cv.stuckT = 0; continue; }
        var sc = b.c - dd[0], sr = b.r - dd[1];
        if (hc.c === sc && hc.r === sr) {
          var ax = sc * TILE + 4 - h.x, ay = sr * TILE + 4 - h.y;
          if (dd[0] === 0 && Math.abs(ax) > 1.5) return { x: ax > 0 ? 1 : -1, y: 0 };
          if (dd[1] === 0 && Math.abs(ay) > 1.5) return { x: 0, y: ay > 0 ? 1 : -1 };
          return { x: dd[0], y: dd[1] };
        }
        return { c: sc, r: sr };
      }
    }
    if (!cv.valveDone) for (i = 0; i < cv.valves.length; i++) if (!cv.valves[i].done) return { c: cv.valves[i].c, r: cv.valves[i].r };
    if (!cv.crystalsDone && def.crystalSpots) {
      for (i = 0; i < cv.crystals.length; i++) {
        var cr = def.crystalOrder ? cv.crystals[def.crystalOrder[i]] : cv.crystals[(i + (def.crystalStart || 0)) % cv.crystals.length];
        if (cr.lit <= 0) { var spot = def.crystalSpots[cv.crystals.indexOf(cr)]; return { c: spot[0], r: spot[1] }; }
      }
    }
    return null;
  });
})(window.AD = window.AD || {});
