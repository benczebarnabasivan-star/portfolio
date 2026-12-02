/* ABYSS DIVER - land3.js  (STORY MODE, chapter 3+, shared parts)
 * Plugs into land.js through AD.landX (land.js calls hook('name', ...) at fixed points; see AD.landKit for its helpers).
 * Other chapter 3 files register more hook handlers with AD.L3.add({ hookName: fn, ... }); the first handler that
 * returns something other than undefined wins (draw/update handlers return nothing, so they all run).
 * This file:
 *   - the dispatcher + the chapter 3 tiles (painting, legend in quest_data3.js)
 *   - door groups (AD.L3.open), stone tablets / notes (marks { sign: true, say })
 *   - the TEAM: teammates follow Kai's trail (level field team: ['juno', 'bix', 'shelby'])
 *       Juno throws wrenches + fixes broken machines ('m'), Bix's camera flash dazes creatures + he spots secret
 *       walls ('?'), Shelby swims in front of Kai and blocks shots. Hit teammates are DIZZY for a moment (no powers)
 *   - TOWER DEFENSE (goal type 'defend'): robots walk the road ('_' / ';') to the workshop door ('W') in waves;
 *     robots drop bolts, standing on a pad ('J') builds / upgrades / repairs a turret. The workshop has HP.
 * Test hooks: AD.L3.auto(L) (autopilot target for tools/inject_story.js).
 */
(function (AD) {
  'use strict';
  var K = AD.landKit;
  if (!K) return;
  var U = AD.util, TILE = K.TILE, COLS = K.COLS, px = K.px, disc = K.disc, at = K.at, txt = K.txt, sfx = K.sfx, fx = K.fx, rnd = K.rnd;
  function X() { return AD.land && AD.land.x3; }

  // ------------------------------------------------------------------ hook dispatcher
  var MODS = [];
  var NAMES = ['load', 'update', 'events', 'spawn', 'paintGround', 'paintObject', 'baseUnder', 'killed', 'shotWall', 'bullet',
    'pickup', 'drawPickup', 'drawGround', 'sortables', 'drawTop', 'heroDrawn', 'light', 'goalText', 'drawHUD', 'stars'];
  AD.landX = {};
  NAMES.forEach(function (n) {
    AD.landX[n] = function (a, b, c, d, e) {
      for (var i = 0; i < MODS.length; i++) {
        var f = MODS[i][n];
        if (!f) continue;
        var r = f(a, b, c, d, e);
        if (r !== undefined) return r;
      }
      return undefined;
    };
  });
  var L3 = AD.L3 = { add: function (m) { MODS.push(m); return m; }, X: X, autos: [] };

  // ------------------------------------------------------------------ tiles
  function tile(ch, k, walk, shot, obj, groundish) {
    K.TILES[ch] = { k: k, walk: walk, shot: shot };
    if (obj) K.OBJECTS[k] = 1;
    if (groundish) K.GROUNDISH[ch] = 1;
  }
  tile('-', 'cave', 1, 1, 0, 1); tile('`', 'seabed', 1, 1, 0, 1); tile('n', 'hold', 1, 1, 0, 1);
  tile('e', 'kelp', 1, 1); tile('J', 'pad', 1, 1); tile('k', 'plate', 1, 1); tile('z', 'reset', 1, 1); tile('l', 'lever', 1, 1);
  tile('q', 'valve', 1, 1); tile('<', 'curW', 1, 1); tile('>', 'curE', 1, 1); tile('[', 'curN', 1, 1); tile(']', 'curS', 1, 1);
  tile('C', 'crystal', 0, 0, 1); tile('W', 'garage', 0, 0, 1); tile('R', 'runedoor', 0, 0, 1); tile('V', 'stonedoor', 0, 0, 1);
  tile('/', 'broken', 0, 1, 1); tile('}', 'sluice', 0, 1, 1); tile('{', 'crysdoor', 0, 0, 1); tile('?', 'secret', 0, 0, 1);
  tile('t', 'cage', 0, 1, 1); tile('m', 'machine', 0, 0, 1); tile('j', 'lightcrystal', 0, 0, 1); tile('p', 'mast', 0, 0, 1);
  K.TILES['§'] = { k: 'pboulder', walk: 0, shot: 0 };     // grid-only marker under a pushable boulder (land3_cave.js)
  var CURRENT = { '<': [-1, 0], '>': [1, 0], '[': [0, -1], ']': [0, 1] };
  L3.CURRENT = CURRENT;
  function isWater(ch) { return ch === '~' || ch === '%'; }

  // ------------------------------------------------------------------ painting
  function base(g, x, y, o) { K.paintGround(g, K.baseUnder(o.ground, o.c, o.r), x, y, o.n, o.frame || 0, o.ground, o.c, o.r); }
  var GROUND = {
    cave: function (g, x, y, o) {
      var n = o.n;
      px(g, x, y, 8, 8, '#4a4858');
      px(g, x + (n & 7), y + ((n >> 3) & 7), 2, 1, '#3a3848'); px(g, x + ((n >> 6) & 7), y + ((n >> 9) & 7), 1, 1, '#5a586a');
      px(g, x + ((n >> 12) & 7), y + ((n >> 15) & 7), 1, 1, '#3a3848');
    },
    seabed: function (g, x, y, o) {
      var n = o.n;
      px(g, x, y, 8, 8, '#d8c890');
      px(g, x + (n & 3), y + 2 + ((n >> 2) & 1) * 3, 4, 1, '#c0b078'); px(g, x + ((n >> 6) & 7), y + ((n >> 9) & 7), 1, 1, '#f0e0a8');
      if ((n & 31) === 3) { px(g, x + 3, y + 3, 2, 2, '#ff9ab0'); px(g, x + 3, y + 3, 1, 1, '#ffd0d8'); }   // a little shell
    },
    kelp: function (g, x, y, o) {
      GROUND.seabed(g, x, y, o);
      var n = o.n;
      for (var s = 0; s < 2; s++) {
        var kx = x + 1 + s * 4 + (n >> (s + 3) & 1);
        for (var k = 0; k < 8; k++) px(g, kx + ((k >> 1) & 1), y + k, 1, 1, k & 1 ? '#2f8a3a' : '#4aa84a');
      }
    },
    hold: function (g, x, y, o) {
      px(g, x, y, 8, 8, '#5a3a22'); px(g, x, y, 8, 1, '#6a4a2a'); px(g, x, y + 4, 8, 1, '#3a2414');
      px(g, x + 1 + (o.n & 3), y + 2, 1, 1, '#2a180c'); if (o.n & 8) px(g, x + 5, y + 6, 1, 1, '#2a180c');
    },
    pad: function (g, x, y, o) {
      base(g, x, y, o);
      px(g, x, y, 8, 8, '#3a3e48'); px(g, x + 1, y + 1, 6, 6, '#6a6e7a'); px(g, x + 2, y + 2, 4, 4, '#8a8e9a');
      px(g, x, y, 2, 1, '#ffcc33'); px(g, x, y, 1, 2, '#ffcc33'); px(g, x + 6, y, 2, 1, '#ffcc33'); px(g, x + 7, y, 1, 2, '#ffcc33');
      px(g, x, y + 7, 2, 1, '#ffcc33'); px(g, x, y + 6, 1, 2, '#ffcc33'); px(g, x + 6, y + 7, 2, 1, '#ffcc33'); px(g, x + 7, y + 6, 1, 2, '#ffcc33');
    },
    plate: function (g, x, y, o) {
      base(g, x, y, o);
      px(g, x, y, 8, 8, '#2a2834'); px(g, x + 1, y + 1, 6, 6, '#6a6878'); px(g, x + 2, y + 2, 4, 4, '#7a788a'); px(g, x + 1, y + 1, 6, 1, '#8a889a');
    },
    reset: function (g, x, y, o) {
      base(g, x, y, o);
      var S = ['#2a5a7a', '#6fe8ff'];
      px(g, x + 1, y + 1, 6, 1, S[0]); px(g, x + 6, y + 1, 1, 6, S[0]); px(g, x + 1, y + 6, 6, 1, S[0]); px(g, x + 1, y + 3, 1, 3, S[0]);
      px(g, x + 3, y + 3, 2, 1, S[1]); px(g, x + 4, y + 4, 1, 1, S[1]); px(g, x + 2, y + 3, 1, 2, S[1]);
    },
    lever: function (g, x, y, o) {
      base(g, x, y, o);
      px(g, x + 1, y + 2, 6, 5, '#2a2a30'); px(g, x + 2, y + 3, 4, 3, '#4a4a56'); px(g, x + 3, y + 4, 2, 1, '#1a1a20');
    },
    valve: function (g, x, y, o) { base(g, x, y, o); px(g, x + 3, y + 3, 2, 5, '#6a6e7a'); px(g, x + 2, y + 6, 4, 2, '#4a4e5a'); },
    curW: function (g, x, y, o) { base(g, x, y, o); }, curE: function (g, x, y, o) { base(g, x, y, o); },
    curN: function (g, x, y, o) { base(g, x, y, o); }, curS: function (g, x, y, o) { base(g, x, y, o); }
  };
  var RUNES = [['.###.', '#...#', '#.#.#', '#...#', '.###.'], ['#.#.#', '.#.#.', '#.#.#', '.#.#.', '#.#.#'], ['..#..', '.###.', '#####', '..#..', '..#..']];
  function glyph(g, x, y, rows, c) { for (var r = 0; r < rows.length; r++) for (var k = 0; k < rows[r].length; k++) if (rows[r].charAt(k) === '#') px(g, x + k, y + r, 1, 1, c); }
  var OBJECT = {
    crystal: function (g, x, y, o) {
      var cols = (o.n & 1) ? ['#3fb0d8', '#6fe8ff', '#dff8ff'] : ['#8a5ad0', '#c890ff', '#f0e0ff'];
      px(g, x + 1, y + 3, 2, 5, cols[0]); px(g, x + 1, y + 3, 1, 4, cols[1]);
      px(g, x + 3, y, 2, 8, cols[0]); px(g, x + 3, y + 1, 1, 6, cols[1]); px(g, x + 3, y, 1, 1, cols[2]);
      px(g, x + 5, y + 2, 2, 6, cols[0]); px(g, x + 5, y + 3, 1, 4, cols[1]);
      px(g, x, y + 7, 8, 1, '#2a2838');
    },
    garage: function (g, x, y, o) {
      px(g, x, y, 8, 8, '#8a8e96');
      for (var k = 0; k < 8; k += 2) px(g, x, y + k, 8, 1, '#6a6e76');
      if (at(o.ground, o.c, o.r + 1) !== 'W') for (var s = 0; s < 8; s++) px(g, x + s, y + 6, 1, 2, ((o.c * 8 + s) >> 1) & 1 ? '#ffcc33' : '#1a1a1a');
      if (at(o.ground, o.c - 1, o.r) !== 'W') px(g, x, y, 1, 8, '#3a3e48');
      if (at(o.ground, o.c + 1, o.r) !== 'W') px(g, x + 7, y, 1, 8, '#3a3e48');
    },
    runedoor: function (g, x, y, o) {
      px(g, x, y, 8, 8, '#3a3848'); px(g, x + 1, y + 1, 6, 6, '#5a5868'); px(g, x + 1, y + 1, 6, 1, '#6a687a');
      glyph(g, x + 1, y + 2, RUNES[(o.c + o.r) % 3], '#c890ff');
    },
    stonedoor: function (g, x, y, o) {
      px(g, x, y, 8, 8, '#4a4a56'); px(g, x + 1, y + 1, 6, 6, '#7a7a86'); px(g, x + 1, y + 1, 6, 1, '#9a9aa6');
      px(g, x + 2 + (o.n & 1), y + 2, 1, 3, '#5a5a66'); px(g, x + 3 + (o.n & 1), y + 4, 2, 1, '#5a5a66');
    },
    broken: function (g, x, y, o) {
      var wl = isWater(at(o.ground, o.c - 1, o.r)) || isWater(at(o.ground, o.c + 1, o.r)) ||
        isWater(at(o.ground, o.c, o.r - 1)) || isWater(at(o.ground, o.c, o.r + 1));
      if (wl) {                                       // a broken bridge: water + plank stubs
        K.paintGround(g, '~', x, y, o.n, 0, o.ground, o.c, o.r);
        px(g, x + 1, y, 6, 1, '#7a5028'); px(g, x + 2, y + 1, 2, 1, '#a8743a'); px(g, x + 5, y + 6, 2, 1, '#a8743a'); px(g, x + 1, y + 7, 6, 1, '#7a5028');
      } else {                                        // a jammed steel hatch
        px(g, x, y, 8, 8, '#2a2e38'); px(g, x + 1, y + 1, 6, 6, '#4a4e5a'); px(g, x + 1, y + 3, 6, 2, '#3a3e48');
        px(g, x + 1, y + 1, 1, 1, '#9aa0aa'); px(g, x + 6, y + 1, 1, 1, '#9aa0aa'); px(g, x + 1, y + 6, 1, 1, '#9aa0aa'); px(g, x + 6, y + 6, 1, 1, '#9aa0aa');
      }
    },
    sluice: function (g, x, y, o) {
      px(g, x, y + 1, 8, 1, '#5a3a22'); px(g, x, y + 6, 8, 1, '#5a3a22');
      for (var k = 1; k < 8; k += 3) { px(g, x + k, y, 2, 8, '#8a6a4a'); px(g, x + k, y, 1, 8, '#b08a5a'); }
    },
    crysdoor: function (g, x, y, o) {
      px(g, x, y, 8, 8, '#2a7aa8'); px(g, x + 1, y + 1, 6, 6, '#4ab0d8'); px(g, x + 1 + (o.n & 1), y + 1, 2, 5, '#9fe8fa');
      px(g, x + 5, y + 4, 1, 3, '#dff8ff');
    },
    secret: function (g, x, y, o) {                  // looks like the wall next to it (rock, crates, walls)
      var n = [at(o.ground, o.c - 1, o.r), at(o.ground, o.c + 1, o.r), at(o.ground, o.c, o.r - 1), at(o.ground, o.c, o.r + 1)];
      for (var i = 0; i < 4; i++) if (n[i] === 'I' || n[i] === 'H' || n[i] === 'E') { K.paintObject(g, n[i], x, y, o.n, o.ground, o.c, o.r); px(g, x + 3, y + 3, 1, 1, '#2a1a0a'); return; }
      K.paintGround(g, '#', x, y, o.n, 0, o.ground, o.c, o.r);
      px(g, x + 3, y + 3, 1, 2, '#6a6a76');
    },
    cage: function (g, x, y, o) {
      px(g, x, y, 8, 1, '#2a2a34'); px(g, x, y + 7, 8, 1, '#2a2a34');
      for (var k = 0; k < 8; k += 2) { px(g, x + k, y, 1, 8, '#4a4a56'); px(g, x + k, y + 1, 1, 2, '#8a8a96'); }
    },
    machine: function (g, x, y, o) {
      px(g, x, y + 2, 8, 6, '#3a3e48'); px(g, x + 1, y + 3, 6, 4, '#5a5e6a'); px(g, x + 1, y + 3, 6, 1, '#7a7e8a');
      disc(g, x + 4, y + 2.5, 2.6, '#a87810'); disc(g, x + 4, y + 2.5, 1.2, '#3a3e48');
      px(g, x + 6, y + 5, 2, 1, '#ff5a3a'); px(g, x + 7, y + 4, 1, 1, '#ff5a3a');
    },
    lightcrystal: function (g, x, y, o) {
      px(g, x + 1, y + 6, 6, 2, '#3a3848');
      px(g, x + 2, y + 1, 4, 6, '#2a3a5a'); px(g, x + 3, y, 2, 1, '#2a3a5a'); px(g, x + 2, y + 1, 1, 5, '#3a5a8a');
    },
    mast: function (g, x, y, o) {
      px(g, x + 2, y, 4, 8, '#6a4222'); px(g, x + 2, y, 1, 8, '#8a5a30'); px(g, x + 5, y, 1, 8, '#4a2a12');
      if (at(o.ground, o.c, o.r - 1) !== 'p') { px(g, x + 1, y, 6, 2, '#3a2410'); px(g, x + 2, y, 4, 1, '#a8743a'); }
      px(g, x + 1, y + 4, 6, 1, '#c8a878');
    }
  };

  // ------------------------------------------------------------------ sprites
  var made = false;
  function define3() {
    if (made || !AD.EK || !AD.EK.Grid) return;
    made = true;
    var EK = AD.EK, Grid = EK.Grid, G;
    AD.sprites.define('q_bolt', { w: 7, h: 7, palette: { o: '#1a1c24', s: '#a8b4c4', d: '#6a7686', w: '#ffffff' }, ox: 3.5, oy: 3.5, frames: [
      ['..ooo..', '.ossso.', 'oswdsso', 'osdodso', 'ossdsso', '.osddo.', '..ooo..']] });
    // the Wrecking Bot (3-1 final wave): yellow digger on treads with a wrecking ball
    function wrecker(frame) {
      G = new Grid(40, 30);
      var tr = frame ? 1 : 0;
      G.rect(4, 22, 32, 7, 'k'); G.rect(5, 23, 30, 5, 'd');
      for (var i = 0; i < 8; i++) G.set(6 + i * 4 + tr * 2, 25, 'l');
      G.ball(20, 15, 13, 8, 'Yyw');
      G.rect(12, 9, 16, 6, 'y'); G.rect(14, 10, 12, 3, 'v'); G.set(16, 11, 'e'); G.set(23, 11, 'e'); G.set(17, 11, 'e'); G.set(22, 11, 'e');
      G.rect(10, 18, 20, 2, 'k'); for (var s = 0; s < 10; s++) G.set(10 + s * 2, 18, 'y');
      G.rect(31, 6, 3, 12, 'Y'); G.rect(29, 4, 7, 3, 'k');
      G.outline('o');
      return G.rows();
    }
    EK.defPix('q_wrecker', 40, 30, { o: '#1a1408', k: '#2a2a30', d: '#4a4a52', l: '#8a8a92', Y: '#c88a10', y: '#f5b52e', w: '#ffe08a',
      v: '#1a1020', e: '#ff3a3a' }, [wrecker(0), wrecker(1)], 20, 16);
    function tank(frame) {
      G = new Grid(19, 14);
      G.rect(1, 9, 17, 4, 'k'); for (var i = 0; i < 5; i++) G.set(2 + i * 3 + frame, 11, 'l');
      G.ball(9.5, 7, 7.5, 4.5, 'dbm'); G.rect(5, 5, 9, 2, 'v'); G.set(7, 5, 'e'); G.set(11, 5, 'e');
      G.rect(8, 1, 3, 3, 'd'); G.rect(9, 0, 1, 2, 'k');
      G.rect(3, 4, 2, 2, 'm'); G.rect(14, 4, 2, 2, 'm');
      G.outline('o');
      return G.rows();
    }
    EK.defPix('q_tank', 19, 14, { o: '#0a100a', k: '#2a2a30', l: '#8a8a92', d: '#3a4a30', b: '#5a6a48', m: '#8a9a6a', v: '#1a1020', e: '#ff3a3a' },
      [tank(0), tank(1)], 9.5, 8);
    G = new Grid(11, 11); G.ball(5.5, 5.5, 4.8, 4.8, 'dbl'); G.set(3, 3, 'w'); G.set(4, 3, 'w'); G.outline('o');
    EK.defPix('q_wball', 11, 11, { o: '#0a0a10', d: '#2a2a34', b: '#4a4a56', l: '#7a7a86', w: '#c8c8d0' }, [G.rows()], 5.5, 5.5);
    // stone tablet + paper note
    G = new Grid(10, 13);
    G.rect(1, 2, 8, 10, 'b'); G.ell(5, 2, 4, 2, 'b'); G.rect(2, 4, 6, 1, 'r'); G.rect(2, 6, 5, 1, 'r'); G.rect(2, 8, 6, 1, 'r'); G.rect(0, 11, 10, 2, 'd');
    G.outline('o');
    EK.defPix('q_tablet', 10, 13, { o: '#1a1824', b: '#7a788a', d: '#4a4858', r: '#c890ff' }, [G.rows()], 5, 12);
    G = new Grid(9, 9);
    G.rect(1, 1, 7, 7, 'p'); G.rect(2, 3, 5, 1, 'l'); G.rect(2, 5, 4, 1, 'l'); G.set(6, 1, 'r');
    G.outline('o');
    EK.defPix('q_note', 9, 9, { o: '#3a2410', p: '#f2e0b4', l: '#8a6a4a', r: '#d02a2a' }, [G.rows()], 4.5, 8);
    // teammate cards (story menu + result screen)
    function icon(name, pal, paint) { G = new Grid(16, 16); paint(G); G.outline('o'); EK.defPix(name, 16, 16, pal, [G.rows()], 8, 8); }
    icon('q_item_juno', { o: '#1a1c24', s: '#a8b4c4', d: '#6a7686', w: '#ffffff', r: '#ff8a3a' }, function (g) {
      g.line(3, 13, 11, 5, 's'); g.line(4, 13, 12, 5, 's'); g.line(3, 12, 11, 4, 'd');
      g.ball(12, 4, 3, 3, 'dss'); g.rect(12, 2, 2, 2, '.'); g.ball(3.5, 12.5, 2.2, 2.2, 'dss'); g.set(3, 12, '.');
      g.rect(6, 9, 3, 2, 'r');
    });
    icon('q_item_bix', { o: '#2a1a0a', b: '#8a5a2a', p: '#f2e0b4', r: '#c890ff', g: '#9fe8fa', s: '#c8d0d8' }, function (g) {
      g.rect(1, 3, 9, 11, 'b'); g.rect(2, 4, 7, 9, 'p'); g.rect(3, 6, 5, 1, 'r'); g.rect(3, 8, 4, 1, 'r'); g.rect(3, 10, 5, 1, 'r');
      g.ell(11, 7, 3.4, 3.4, 's'); g.ell(11, 7, 2.2, 2.2, 'g'); g.line(13, 9, 15, 13, 'b');
    });
    icon('q_item_shelby', { o: '#0a2a1a', s: '#3a8a4a', S: '#2a6a3a', p: '#6ac06a', k: '#8ad08a', e: '#1a1010' }, function (g) {
      g.ell(13, 9, 2.4, 2, 'k'); g.set(14, 8, 'e');
      g.ell(3, 12, 2, 1.4, 'k'); g.ell(11, 13, 2, 1.4, 'k');
      g.ball(7, 9, 6, 4.4, 'Ssp'); g.set(7, 9, 'p'); g.set(4, 10, 'p'); g.set(10, 10, 'p'); g.set(6, 7, 'p'); g.set(9, 7, 'p');
    });
    for (var i = 0; i < L3.sprites.length; i++) L3.sprites[i]();   // more chapter 3 sprites (other files)
  }
  L3.sprites = [];
  var origDefine = AD.qDefineLandSprites;
  AD.qDefineLandSprites = function () { if (origDefine) origDefine(); define3(); };

  // ------------------------------------------------------------------ door groups
  // open every cell whose ground is one of `chars` (rune doors, stone doors, gates...). to(c, r) picks the new ground.
  L3.open = function (chars, to) {
    var L = AD.land, cells = [], r, c;
    for (r = 0; r < L.H; r++) for (c = 0; c < COLS; c++) if (chars.indexOf(L.ground[r][c]) >= 0) cells.push({ c: c, r: r });
    for (var i = 0; i < cells.length; i++) cells[i].ch = to ? to(cells[i].c, cells[i].r) : K.baseUnder(L.ground, cells[i].c, cells[i].r);
    for (i = 0; i < cells.length; i++) {
      var o = cells[i];
      L.ground[o.r][o.c] = o.ch;
      if (L.grid[o.r][o.c] !== '§') L.grid[o.r][o.c] = o.ch;
      fx('debris', o.c * TILE + 4, o.r * TILE + 4, '#9a9aa6', 3);
    }
    for (i = 0; i < cells.length; i++) K.repaintAround(cells[i].c, cells[i].r);
    if (cells.length) { fx('shake', 3, 0.35); sfx('gate'); }
    return cells.length;
  };
  L3.cellOf = function (x, y) { return { c: Math.floor(x / TILE), r: Math.floor(y / TILE) }; };
  L3.heroCell = function () { var h = AD.land.hero; return { c: Math.floor(h.x / TILE), r: Math.floor(h.y / TILE) }; };
  L3.toast = function (title, icon) { AD.land.toast = { title: title, t: 2.6, icon: icon || null }; };
  L3.hint = function (text, sub, t) { AD.land.hint = { text: text, sub: sub || '', t: t || 4 }; };

  // ------------------------------------------------------------------ the team
  var GAP = { juno: 6, bix: 11, shelby: 16 };
  var MATE_SPEED = 92;
  function addMate(id, x, y) {
    var x3 = X();
    AD.qperson(id); AD.qface(id);
    var m = { id: id, x: x, y: y, dir: 1, anim: 0, dizzy: 0, cd: 1.5 + rnd(), state: 'follow', tired: 0, blocks: 0, flash: 0, gone: false };
    x3.team.push(m);
    return m;
  }
  L3.addMate = addMate;
  L3.mate = function (id) {
    var x3 = X();
    if (!x3) return null;
    for (var i = 0; i < x3.team.length; i++) if (x3.team[i].id === id) return x3.team[i];
    return null;
  };
  L3.mateReady = function (id) { var m = L3.mate(id); return m && m.dizzy <= 0 && m.tired <= 0 ? m : null; };

  function nearestFoe(x, y, range, needLine) {
    var L = AD.land, best = null, bd = range * range;
    for (var i = 0; i < L.enemies.length; i++) {
      var e = L.enemies[i];
      if (e.dead || !e.awake || e.inv || e.state === 'enter') continue;
      var dx = e.x - x, dy = e.y - y, d2 = dx * dx + dy * dy;
      if (d2 < bd && (!needLine || K.lineClear(x, y, e.x, e.y))) { best = e; bd = d2; }
    }
    return best;
  }
  L3.nearestFoe = nearestFoe;

  function updateTeam(dt) {
    var L = AD.land, x3 = L.x3, h = L.hero, i;
    // Kai's trail: a point every 3 px he moves
    var tr = x3.trail, last = tr[tr.length - 1];
    if (!last || Math.abs(h.x - last.x) + Math.abs(h.y - last.y) >= 3) { tr.push({ x: h.x, y: h.y }); if (tr.length > 60) tr.shift(); }
    for (i = 0; i < x3.team.length; i++) {
      var m = x3.team[i];
      if (m.gone) continue;
      if (m.dizzy > 0) m.dizzy -= dt;
      if (m.tired > 0) { m.tired -= dt; if (m.tired <= 0) m.blocks = 0; }
      if (m.flash > 0) m.flash -= dt;
      var tx, ty, sp = MATE_SPEED;
      if (m.state === 'work' && m.workX !== undefined) { tx = m.workX; ty = m.workY; }
      else if (m.id === 'shelby' && m.tired <= 0 && m.dizzy <= 0 && (m.guard = nearestFoe(h.x, h.y, 120, false))) {
        var ga = Math.atan2(m.guard.y - (h.y - 4), m.guard.x - h.x);              // swim in front of Kai, toward the danger
        tx = h.x + Math.cos(ga) * 15; ty = h.y + Math.sin(ga) * 12; sp = 80;
      } else {
        var k = Math.max(0, tr.length - 1 - (GAP[m.id] || 8) - (m.id === 'shelby' && x3.team.length < 3 ? -5 : 0));
        var p = tr[k] || h;
        tx = p.x; ty = p.y;
      }
      var dx = tx - m.x, dy = ty - m.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d > 0.5) {
        var step = Math.min(d, sp * dt * (d > 40 ? 1.6 : 1));
        m.x += dx / d * step; m.y += dy / d * step;
        m.anim += dt * 9;
        m.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 3) : (dy > 0 ? 0 : 1);
      } else m.anim = 0;
      // enemy contact makes a teammate dizzy
      if (m.dizzy <= 0) {
        for (var j = 0; j < L.enemies.length; j++) {
          var e = L.enemies[j];
          if (e.dead || !e.awake || e.state === 'enter' || e.def.boss || e.frozenT > 0) continue;
          if (Math.abs(e.x - m.x) * 2 < e.w + 6 && Math.abs(e.y - (m.y - 4)) * 2 < e.h + 8) { dizzy(m); break; }
        }
      }
      if (m.dizzy > 0 || m.tired > 0) continue;
      m.cd -= dt;
      if (m.id === 'juno' && m.state !== 'work' && m.cd <= 0) {          // wrench throw
        var tg = nearestFoe(m.x, m.y - 6, 96, true);
        if (tg) {
          var a = Math.atan2(tg.y - (m.y - 6), tg.x - m.x);
          x3.wrenches.push({ x: m.x, y: m.y - 6, vx: Math.cos(a) * 165, vy: Math.sin(a) * 165, life: 0.8, rot: 0 });
          m.cd = 2.3; sfx('shoot', { vol: 0.5 });
        } else m.cd = 0.25;
      } else if (m.id === 'bix' && m.cd <= 0) {                          // camera flash
        var near = nearestFoe(m.x, m.y - 6, 58, true);
        if (near) {
          m.cd = 8; m.flash = 0.25;
          fx('flash', '#ffffff', 0.12, 0.18); sfx('click');
          fx('text', m.x, m.y - 24, 'FLASH!', '#fff6b0', {});
          for (j = 0; j < L.enemies.length; j++) {
            var f = L.enemies[j];
            if (f.dead || !f.awake || f.state === 'enter') continue;
            var fdx = f.x - m.x, fdy = f.y - (m.y - 6);
            if (fdx * fdx + fdy * fdy < 76 * 76) f.frozenT = f.def.boss ? 0.7 : 1.7;
          }
        } else m.cd = 0.3;
      }
    }
    // wrenches
    for (i = 0; i < x3.wrenches.length; i++) {
      var w = x3.wrenches[i];
      if (w.dead) continue;
      w.life -= dt; w.rot += dt * 18;
      w.x += w.vx * dt; w.y += w.vy * dt;
      if (w.life <= 0 || K.shotBlocked(w.x, w.y)) { w.dead = true; continue; }
      for (j = 0; j < L.enemies.length; j++) {
        var en = L.enemies[j];
        if (en.dead || !en.awake || en.inv) continue;
        if (Math.abs(w.x - en.x) * 2 < en.w + 4 && Math.abs(w.y - en.y) * 2 < en.h + 4) {
          w.dead = true; K.hurtEnemy(en, en.def.boss ? 2 : 1);
          fx('burst', w.x, w.y, { count: 5, colors: ['#c8d0d8', '#ffffff'], speed: 50, life: 0.25, size: 1 });
          break;
        }
      }
    }
    var n = 0;
    for (i = 0; i < x3.wrenches.length; i++) if (!x3.wrenches[i].dead) x3.wrenches[n++] = x3.wrenches[i];
    x3.wrenches.length = n;
  }
  function dizzy(m) {
    if (m.dizzy > 0) return;
    m.dizzy = 3; m.state = 'follow';
    fx('burst', m.x, m.y - 8, { count: 6, colors: ['#ffe066', '#ffffff'], speed: 40, life: 0.3, size: 1 });
    sfx('hurt', { vol: 0.4 });
  }

  function drawMate(ctx, m, t) {
    var L = AD.land, frame = m.anim > 0 ? 1 + Math.floor(m.anim) % 2 : 0;
    K.drawShadow(ctx, m.x, m.y - 1, m.id === 'shelby' ? 12 : 10);
    if (m.id === 'shelby' && m.tired > 0) {                             // hiding in the shell for a rest
      AD.qdrawPerson(ctx, 'shelby', m.x, m.y, 1, 0);
      txt(ctx, 'ZZZ', m.x, m.y - 22 + Math.round(Math.sin(t * 3) * 2), { color: '#9fe8fa', align: 'center', outline: '#02070d' });
    } else AD.qdrawPerson(ctx, m.id, m.x, m.y, m.dizzy > 0 ? [0, 2, 1, 3][Math.floor(t * 8) % 4] : m.dir, frame, m.flash > 0 ? { white: true } : null);
    if (m.dizzy > 0) {
      for (var k = 0; k < 3; k++) {
        var a = t * 6 + k * 2.1;
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(Math.round(m.x + Math.cos(a) * 6), Math.round(m.y - 21 + Math.sin(a) * 2), 2, 2);
      }
    }
    if (m.id === 'juno' && m.state === 'work') {                       // wrench hammering
      ctx.fillStyle = Math.floor(t * 10) % 2 ? '#ffe066' : '#ffffff';
      ctx.fillRect(Math.round(m.x + (m.dir === 3 ? -6 : 5)), Math.round(m.y - 9 - (Math.floor(t * 10) % 2) * 2), 2, 2);
    }
    if (L.swimAt && L.swimAt(m.y)) drawHelmet(ctx, m.x, m.y, t, m.id === 'shelby');
  }

  // brass diving helmet + rising bubbles (used when swimming, land3_cave.js sets L.swimAt)
  function drawHelmet(ctx, x, y, t, turtle) {
    var bx = Math.round(x), by = Math.round(y);
    if (!turtle) {
      ctx.fillStyle = '#5a3a1a'; ctx.fillRect(bx - 6, by - 20, 12, 10);
      ctx.fillStyle = '#d8a040'; ctx.fillRect(bx - 5, by - 19, 10, 8);
      ctx.fillStyle = '#ffe08a'; ctx.fillRect(bx - 5, by - 19, 3, 2);
      ctx.fillStyle = '#6fd6ff'; ctx.fillRect(bx - 3, by - 17, 6, 4);
      ctx.fillStyle = '#dff8ff'; ctx.fillRect(bx - 3, by - 17, 2, 1);
    }
    var k = Math.floor(t * 2.5 + x * 0.1) % 3;
    ctx.fillStyle = '#bff6ff';
    ctx.fillRect(bx + 2, by - 22 - k * 4, 2, 2);
    if (k > 0) ctx.fillRect(bx, by - 26 - k * 3, 1, 1);
  }
  L3.drawHelmet = drawHelmet;

  function drawWrench(ctx, x, y, rot) {
    var a = Math.round(rot / (Math.PI / 4)) & 3, X0 = Math.round(x), Y0 = Math.round(y);
    var D = [[1, 0], [1, 1], [0, 1], [-1, 1]][a];
    ctx.fillStyle = '#1a1c24';
    for (var i = -3; i <= 3; i++) ctx.fillRect(X0 + D[0] * i - 1, Y0 + D[1] * i - 1, 3, 3);
    ctx.fillStyle = '#c8d0d8';
    for (i = -3; i <= 3; i++) ctx.fillRect(X0 + D[0] * i, Y0 + D[1] * i, 1, 1);
    ctx.fillRect(X0 + D[0] * 3 - 1, Y0 + D[1] * 3 - 1, 2, 2);
  }
  L3.drawWrench = drawWrench;

  // ------------------------------------------------------------------ tower defense
  var TUR = [null, { range: 56, rate: 1.0, dmg: 1, hp: 10 }, { range: 64, rate: 1.5, dmg: 1, hp: 14 }, { range: 72, rate: 2.0, dmg: 2, hp: 18 }];
  var COST = [8, 11, 15], REPAIR = 4;

  function tdInit(L, def) {
    var td = L.x3.td = { hp: def.workshopHp || 20, maxHp: def.workshopHp || 20, bolts: def.startBolts || 10, wave: 0, waves: def.waves || [],
      phase: 'prep', t: def.prep || 10, queue: [], spawnT: 0, pads: [], tshots: [], flyers: [], hitT: 0, doorX: 120, doorY: 48, need: 0 };
    var road = def.road || '_;', W = [], r, c, q = [];
    td.flow = new Int16Array(L.H * COLS).fill(-1);
    for (r = 0; r < L.H; r++) {
      for (c = 0; c < COLS; c++) {
        var ch = L.ground[r][c];
        if (ch === 'W') W.push({ c: c, r: r });
        if (ch === 'J') td.pads.push({ c: c, r: r, x: c * TILE + 4, y: r * TILE + 6, lvl: 0, hp: 0, maxHp: 0, cd: 0, aim: -Math.PI / 2, stand: 0, armed: true, flash: 0, hitCd: 0 });
      }
    }
    var sx = 0;
    for (var i = 0; i < W.length; i++) {
      sx += W[i].c;
      var below = W[i].r + 1;
      if (below < L.H && road.indexOf(L.ground[below][W[i].c]) >= 0 && td.flow[below * COLS + W[i].c] < 0) {
        td.flow[below * COLS + W[i].c] = 0; q.push(below * COLS + W[i].c);
      }
    }
    if (W.length) { td.doorX = sx / W.length * TILE + 4; td.doorY = (W[0].r + 1) * TILE + 2; }
    td.doors = [];                                    // each run of door tiles is one door
    for (i = 0; i < W.length; i++) {
      var dl = td.doors[td.doors.length - 1];
      if (dl && dl.r === W[i].r && dl.c1 === W[i].c - 1) dl.c1 = W[i].c;
      else td.doors.push({ r: W[i].r, c0: W[i].c, c1: W[i].c });
    }
    td.doors.forEach(function (d) { d.x = (d.c0 + d.c1 + 1) / 2 * TILE; d.y = (d.r + 1) * TILE + 2; d.half = (d.c1 - d.c0 + 1) * TILE / 2; });
    for (var qi = 0; qi < q.length; qi++) {          // flow field: steps to the door along the road
      var cur = q[qi], cr = Math.floor(cur / COLS), cc = cur % COLS, nb = [[cc + 1, cr], [cc - 1, cr], [cc, cr + 1], [cc, cr - 1]];
      for (var k = 0; k < 4; k++) {
        var nc = nb[k][0], nr = nb[k][1];
        if (nc < 0 || nc >= COLS || nr < 0 || nr >= L.H) continue;
        var ni = nr * COLS + nc;
        if (td.flow[ni] >= 0 || road.indexOf(L.ground[nr][nc]) < 0) continue;
        td.flow[ni] = td.flow[cur] + 1; q.push(ni);
      }
    }
    L3.hint('BUILD TURRETS ON THE GLOWING PADS!', 'ROBOTS DROP BOLTS', 5);
  }

  function expandWave(w) {
    var groups = (w.list || []).map(function (g) { return { type: g[0], left: g[1], gap: g[2] || 1 }; }), out = [], any = true;
    while (any) {                                     // mix the groups: one of each in turn
      any = false;
      for (var i = 0; i < groups.length; i++) if (groups[i].left > 0) { groups[i].left--; out.push({ type: groups[i].type, gap: groups[i].gap }); any = true; }
    }
    return out;
  }
  function tdAlive() {
    var L = AD.land, n = 0;
    for (var i = 0; i < L.enemies.length; i++) if (!L.enemies[i].dead && L.enemies[i].td) n++;
    return n;
  }
  function tdSpawn(type) {
    var L = AD.land, x3 = L.x3, td = x3.td;
    if (!x3.entries.length) return;
    var en = x3.entries[(td.spawned = (td.spawned || 0) + 1) % x3.entries.length];
    var e = K.addEnemy(type, en.x, en.y);
    var st = L.stats, mul = Math.max(1, Math.sqrt(st.dmg * st.rate / 3));
    e.hp = e.maxHp = Math.round(e.def.hp * mul);
    e.awake = true; e.td = true; e.lane = (rnd() - 0.5) * 4;
    if (e.def.boss) {
      L.boss = e; e.cd = 2;
      fx('shake', 5, 0.6); sfx('boss');
    }
    return e;
  }
  function updateTD(dt) {
    var L = AD.land, x3 = L.x3, td = x3.td, h = L.hero, i;
    if (td.hitT > 0) td.hitT -= dt;
    if (td.need > 0) td.need -= dt;
    if (td.phase === 'prep' || td.phase === 'break') {
      td.t -= dt;
      if (td.t <= 0) {
        var w = td.waves[td.wave];
        td.wave++; td.phase = 'wave'; td.queue = expandWave(w); td.spawnT = 0.6;
        L3.toast('WAVE ' + td.wave + '!');
        sfx('boss', { vol: 0.5 });
        if (w.say) K.talk(w.say);
        else if (w.hint) L3.hint(w.hint, w.sub);
      }
    } else if (td.phase === 'wave') {
      td.spawnT -= dt;
      if (td.queue.length && td.spawnT <= 0) { var it = td.queue.shift(); tdSpawn(it.type); td.spawnT = it.gap; }
      if (!td.queue.length && tdAlive() === 0) {
        var bonus = td.waves[td.wave - 1].bonus || 4;
        td.bolts += bonus;
        if (td.wave >= td.waves.length) { td.phase = 'done'; if (!L.boss) K.win(); }
        else {
          td.phase = 'break'; td.t = L.def.breakTime || 8; L3.toast('WAVE ' + td.wave + ' CLEAR! +' + bonus + ' BOLTS', 'q_bolt'); sfx('item');
          if (h.hp < h.maxHp) { K.addPickup('heart', h.x, h.y - 16, null, 0, -40); fx('text', h.x, h.y - 26, 'JUNO: SNACK!', '#ff6a8a', {}); }
        }
      }
    }
    // build / upgrade / repair: stand on a pad
    var hc = L3.heroCell();
    for (i = 0; i < td.pads.length; i++) {
      var p = td.pads[i];
      if (p.flash > 0) p.flash -= dt;
      if (p.hitCd > 0) p.hitCd -= dt;
      var on = hc.c === p.c && hc.r === p.r;
      if (!on) { p.armed = true; p.stand = 0; }
      else if (p.armed) {
        p.stand += dt;
        if (p.stand >= 0.45) {
          p.armed = false;
          var cost = padCost(p);
          if (cost <= 0) { /* fully built and healthy */ }
          else if (td.bolts >= cost) {
            td.bolts -= cost;
            if (p.lvl < 3) p.lvl++;
            p.maxHp = TUR[p.lvl].hp; p.hp = p.maxHp; p.cd = 0.4;
            var juno = juneNpc();
            td.flyers.push({ x0: juno.x, y0: juno.y - 10, x1: p.x, y1: p.y - 4, t: 0, dur: 0.4 });
            fx('burst', p.x, p.y - 4, { count: 14, colors: ['#ffe066', '#c8d0d8', '#ffffff'], speed: 60, life: 0.4, size: 1 });
            fx('text', p.x, p.y - 16, p.lvl === 1 ? 'TURRET!' : (cost === REPAIR ? 'FIXED!' : 'LEVEL ' + p.lvl + '!'), '#ffe066', {});
            sfx('buy');
          } else { td.need = 1.4; td.needPad = p; sfx('deny'); }
        }
      }
      // turret fire
      if (p.lvl > 0) {
        p.cd -= dt;
        var T = TUR[p.lvl];
        if (p.cd <= 0) {
          var tg = nearestFoe(p.x, p.y - 5, T.range, true);
          if (tg) {
            var a = Math.atan2(tg.y - (p.y - 5), tg.x - p.x);
            p.aim = a; p.cd = 1 / T.rate;
            td.tshots.push({ x: p.x + Math.cos(a) * 5, y: p.y - 5 + Math.sin(a) * 5, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, life: 0.6, dmg: T.dmg });
            sfx('shoot', { vol: 0.35 });
          } else p.cd = 0.15;
        }
      }
    }
    for (i = 0; i < td.tshots.length; i++) {
      var s = td.tshots[i];
      if (s.dead) continue;
      s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.life <= 0 || K.shotBlocked(s.x, s.y)) { s.dead = true; continue; }
      for (var j = 0; j < L.enemies.length; j++) {
        var e = L.enemies[j];
        if (e.dead || !e.awake || e.inv) continue;
        if (Math.abs(s.x - e.x) * 2 < e.w + 3 && Math.abs(s.y - e.y) * 2 < e.h + 3) { s.dead = true; K.hurtEnemy(e, s.dmg); break; }
      }
    }
    var n = 0;
    for (i = 0; i < td.tshots.length; i++) if (!td.tshots[i].dead) td.tshots[n++] = td.tshots[i];
    td.tshots.length = n;
    for (i = 0; i < td.flyers.length; i++) td.flyers[i].t += dt;
    n = 0;
    for (i = 0; i < td.flyers.length; i++) if (td.flyers[i].t < td.flyers[i].dur) td.flyers[n++] = td.flyers[i];
    td.flyers.length = n;
  }
  function padCost(p) {
    if (p.lvl < 3) return COST[p.lvl];
    return p.hp < p.maxHp ? REPAIR : 0;
  }
  function juneNpc() {
    var L = AD.land;
    for (var i = 0; i < L.npcs.length; i++) if (L.npcs[i].id === 'juno') return L.npcs[i];
    return { x: L.x3.td.doorX, y: L.x3.td.doorY };
  }
  function breakTurret(p) {
    p.lvl = 0; p.hp = 0;
    fx('debris', p.x, p.y - 4, '#6a6e7a', 10);
    if (AD.fx && AD.fx.explosion) AD.fx.explosion(p.x, p.y - 4, 1, '#ffb020');
    L3.toast('A TURRET BROKE!');
    sfx('explode');
  }
  L3.hitTurret = function (p, dmg) {
    if (p.lvl <= 0) return;
    p.hp -= dmg; p.flash = 0.12;
    if (p.hp <= 0) breakTurret(p);
  };
  L3.turretNear = function (x, y, r) {
    var td = X() && X().td;
    if (!td) return null;
    var best = null, bd = r * r;
    for (var i = 0; i < td.pads.length; i++) {
      var p = td.pads[i];
      if (p.lvl <= 0) continue;
      var dx = p.x - x, dy = p.y - 5 - y, d2 = dx * dx + dy * dy;
      if (d2 < bd) { best = p; bd = d2; }
    }
    return best;
  };
  function tdLose() {
    var L = AD.land;
    if (L.state !== 'play') return;
    L.state = 'down'; L.stateT = 0;
    AD.input.joystickEnabled = false;
    L.downText = 'OH NO!'; L.loseText = 'THE ROBOTS WRECKED THE WORKSHOP...';
    sfx('lose'); fx('shake', 6, 0.6);
  }
  L3.doorHit = function (dmg, x, y) {
    var td = X().td;
    td.hp = Math.max(0, td.hp - dmg); td.hitT = 0.35;
    fx('text', x, y - 10, '-' + dmg, '#ff6a5a', {});
    fx('shake', 2 + dmg * 0.4, 0.25); sfx('hurt', { vol: 0.6 });
    if (td.hp <= 0) tdLose();
  };

  // ---- tower defense robots: they follow the flow field along the road to the door
  function pathStep(e, dt, speed) {
    var td = X().td, c = Math.floor(e.x / TILE), r = Math.floor(e.y / TILE), here = (r >= 0 && r < AD.land.H) ? td.flow[r * COLS + c] : -1;
    if (here === 0) return true;                      // at the door
    if (e.tx === undefined || (Math.abs(e.tx - e.x) < 1.5 && Math.abs(e.ty - e.y) < 1.5)) {
      var best = null, bv = here < 0 ? 9999 : here, nb = [[c, r - 1], [c - 1, r], [c + 1, r], [c, r + 1]];
      for (var k = 0; k < 4; k++) {
        var nc = nb[k][0], nr = nb[k][1];
        if (nc < 0 || nc >= COLS || nr < 0 || nr >= AD.land.H) continue;
        var v = td.flow[nr * COLS + nc];
        if (v >= 0 && v < bv) { bv = v; best = nb[k]; }
      }
      if (!best) {                                    // off the road: back to the closest road tile
        var bd = 1e9;
        for (var rr = r - 3; rr <= r + 3; rr++) for (var cc = c - 3; cc <= c + 3; cc++) {
          if (rr < 0 || rr >= AD.land.H || cc < 0 || cc >= COLS || td.flow[rr * COLS + cc] < 0) continue;
          var dd = (rr - r) * (rr - r) + (cc - c) * (cc - c);
          if (dd < bd) { bd = dd; best = [cc, rr]; }
        }
      }
      if (!best) { e.tx = td.doorX; e.ty = td.doorY; }
      else { e.tx = best[0] * TILE + 4 + (e.lane || 0); e.ty = best[1] * TILE + 4 + (e.lane || 0) * 0.5; }
    }
    var dx = e.tx - e.x, dy = e.ty - e.y, d = Math.sqrt(dx * dx + dy * dy) || 1, st = Math.min(d, speed * dt);
    e.x += dx / d * st; e.y += dy / d * st;
    if (Math.abs(dx) > 0.5) e.face = dx > 0 ? 1 : -1;
    return false;
  }
  function crash(e) {
    if (AD.fx && AD.fx.explosion) AD.fx.explosion(e.x, e.y, 1, '#ffb020');
    e.dead = true;
    L3.doorHit(e.def.door || 1, e.x, e.y);
  }
  // shoot at Kai when he is close, else at the closest turret
  function pickShot(e, kaiR, turR) {
    var h = AD.land.hero, dx = h.x - e.x, dy = h.y - 5 - e.y;
    if (dx * dx + dy * dy < kaiR * kaiR && K.lineClear(e.x, e.y - 3, h.x, h.y - 5)) return { x: h.x, y: h.y - 5 };
    var p = L3.turretNear(e.x, e.y, turR);
    if (p && K.lineClear(e.x, e.y - 3, p.x, p.y - 5)) return { x: p.x, y: p.y - 5 };
    return null;
  }
  var FOES = K.FOES;
  FOES.tdrat = { hp: 5, w: 9, h: 6, coins: [0, 1], bolts: 1, sprite: 'q_rat', color: '#9aa4ae', door: 1, update: function (e, dt) {
    var zig = Math.sin(e.t * 9 + e.hx) * 2;
    e.lane = zig;
    if (pathStep(e, dt, 35)) crash(e);
  } };
  FOES.tdbot = { hp: 11, w: 11, h: 8, coins: [1, 1], bolts: 2, sprite: 'q_bot', color: '#8a9aaa', door: 2, update: function (e, dt) {
    if (e.state === 'aim') {
      if (e.st <= 0) {
        var a = Math.atan2(e.ay - (e.y - 3), e.ax - e.x);
        for (var b = -1; b <= 1; b++) K.bullet(e.x, e.y - 3, a + b * 0.26, 64, '#ff5a5a');
        e.state = 'walk'; e.cd = 2.4 + rnd() * 0.6;
      }
      return;
    }
    if (pathStep(e, dt, 18)) { crash(e); return; }
    if (e.cd <= 0) {
      var tg = pickShot(e, 100, 84);
      if (tg) { e.state = 'aim'; e.st = 0.45; e.ax = tg.x; e.ay = tg.y; } else e.cd = 0.4;
    }
  }, draw: function (ctx, e, t, frame, opts) {
    K.drawShadow(ctx, e.x, e.y + e.h / 2 - 1, e.w);
    if (e.state === 'aim' && Math.floor(e.t * 20) % 2 === 0) opts.tint = '#ff5a5a';
    AD.sprites.draw(ctx, 'q_bot', frame, e.x, e.y, opts);
  } };
  FOES.tddrone = { hp: 5, w: 10, h: 8, coins: [0, 1], bolts: 1, sprite: 'q_drone', color: '#c8a0e0', fly: true, door: 1, update: function (e, dt) {
    var td = X().td;
    if (!e.door) {                                   // fly to the door on this side
      e.door = td.doors[0];
      for (var di = 1; di < td.doors.length; di++) if (Math.abs(td.doors[di].x - e.x) < Math.abs(e.door.x - e.x)) e.door = td.doors[di];
    }
    var tx = e.door.x + Math.sin(e.t * 1.3 + e.hx) * e.door.half * 0.6, ty = e.door.y + 6;
    var dx = tx - e.x, dy = ty - e.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    e.x += dx / d * 26 * dt; e.y += dy / d * 26 * dt;
    e.face = dx >= 0 ? 1 : -1;
    if (Math.abs(e.y - e.door.y) < 8 && Math.abs(e.x - e.door.x) < e.door.half + 4) { crash(e); return; }
    if (e.cd <= 0) {
      var tg = pickShot(e, 110, 90);
      if (tg) { K.bullet(e.x, e.y, Math.atan2(tg.y - e.y, tg.x - e.x), 72, '#ff7ab6'); e.cd = 2 + rnd() * 0.5; } else e.cd = 0.4;
    }
  } };
  FOES.tdmagnet = { hp: 12, w: 11, h: 10, coins: [1, 1], bolts: 2, sprite: 'q_magnet', color: '#e84a5a', door: 2, update: function (e, dt) {
    if (pathStep(e, dt, 15)) { crash(e); return; }
    var h = AD.land.hero, dx = h.x - e.x, dy = h.y - e.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    e.pulling = d < 84 && K.lineClear(e.x, e.y, h.x, h.y - 4);
    if (e.pulling) { AD.land.pullX -= dx / d * 30; AD.land.pullY -= dy / d * 30; }
  }, draw: function (ctx, e, t, frame, opts) {
    K.drawShadow(ctx, e.x, e.y + e.h / 2 - 1, e.w);
    AD.sprites.draw(ctx, 'q_magnet', frame, e.x, e.y, opts);
    if (!e.pulling) return;
    var h = AD.land.hero, x0 = e.x, y0 = e.y - 7, dx = h.x - x0, dy = h.y - 6 - y0, len = Math.sqrt(dx * dx + dy * dy) || 1;
    for (var i = 1; i < 7; i++) {
      var u = (i - (t * 2) % 1) / 7, wv = Math.sin(t * 20 + i * 2) * 2;
      ctx.fillStyle = i % 2 ? '#ff7a7a' : '#9fe8fa';
      ctx.fillRect(Math.round(x0 + dx * u - dy / len * wv), Math.round(y0 + dy * u + dx / len * wv), 2, 1);
    }
  } };
  // the tank robot: slow and armored, fires heavy shells at turrets (3 damage), hits the door hard
  FOES.tdtank = { hp: 34, w: 15, h: 10, coins: [2, 3], bolts: 4, sprite: 'q_tank', color: '#6a7a5a', door: 4, update: function (e, dt) {
    if (pathStep(e, dt, 11)) { crash(e); return; }
    if (e.cd <= 0) {
      var p = L3.turretNear(e.x, e.y, 96), h = AD.land.hero, tx, ty;
      if (p && K.lineClear(e.x, e.y - 3, p.x, p.y - 5)) { tx = p.x; ty = p.y - 5; }
      else if (Math.abs(h.x - e.x) + Math.abs(h.y - e.y) < 110) { tx = h.x; ty = h.y - 5; }
      if (tx !== undefined) {
        K.bullet(e.x, e.y - 4, Math.atan2(ty - (e.y - 4), tx - e.x), 58, '#ff9a3c');
        AD.land.bullets[AD.land.bullets.length - 1].heavy = 3;
        e.cd = 3.2;
      } else e.cd = 0.5;
    }
  } };
  // the Wrecking Bot: slow, swings a wrecking ball that smashes turrets, pounds the door until it is stopped,
  // calls robo-rats when it is angry
  FOES.wrecker = { hp: 170, w: 26, h: 18, coins: [0, 0], sprite: 'q_wrecker', color: '#f5b52e', boss: true, name: 'WRECKING BOT', door: 3,
    update: function (e, dt) {
      var L = AD.land, h = L.hero, angry = e.hp < e.maxHp / 2;
      if (!e.ball) e.ball = { a: 0, x: e.x, y: e.y };
      var b = e.ball;
      b.a += dt * (angry ? 3.2 : 2.3);
      b.x = e.x + Math.cos(b.a) * 28; b.y = e.y + 2 + Math.sin(b.a) * 18;
      if (Math.abs(b.x - h.x) < 8 && Math.abs(b.y - (h.y - 4)) < 8) K.hurtHero(b.x, b.y);
      var p = L3.turretNear(b.x, b.y + 5, 10);
      if (p && p.hitCd <= 0) { p.hitCd = 0.8; L3.hitTurret(p, 4); fx('shake', 2, 0.2); sfx('explode', { vol: 0.4 }); }
      if (e.state === 'smash') {                       // at the door: BANG... BANG...
        if (e.cd <= 0) { e.cd = 1.7; L3.doorHit(e.def.door, e.x, e.y - 10); fx('text', e.x, e.y - 26, 'BANG!', '#ffb020', {}); }
      } else if (pathStep(e, dt, angry ? 12 : 9)) { e.state = 'smash'; e.cd = 0.6; }
      if (e.cd <= 0 && e.state !== 'smash') {        // cannon: 3 shots at Kai
        var a = Math.atan2(h.y - 5 - e.y, h.x - e.x);
        for (var k = -1; k <= 1; k++) K.bullet(e.x, e.y - 4, a + k * 0.24, 62, '#ffb020');
        e.cd = angry ? 2.0 : 2.8;
      }
      if (angry) {
        e.spawnT = (e.spawnT === undefined ? 2 : e.spawnT) - dt;
        if (e.spawnT <= 0) { e.spawnT = 7; tdSpawn('tdrat'); tdSpawn('tdrat'); }
      }
    },
    draw: function (ctx, e, t, frame, opts) {
      var b = e.ball, k;
      K.drawShadow(ctx, e.x, e.y + 13, 30);
      opts.flipX = false;
      AD.sprites.draw(ctx, 'q_wrecker', frame, e.x, e.y, opts);
      if (b) {
        var hx = e.x + 13, hy = e.y - 12;
        ctx.fillStyle = '#3a3a44';
        for (k = 1; k < 7; k++) ctx.fillRect(Math.round(hx + (b.x - hx) * k / 7) - 1, Math.round(hy + (b.y - hy) * k / 7) - 1, 2, 2);
        K.drawShadow(ctx, b.x, b.y + 6, 9);
        AD.sprites.draw(ctx, 'q_wball', 0, b.x, b.y);
      }
    } };

  // ------------------------------------------------------------------ the core module (team, signs, tower defense)
  // chapter 3 state of the level (made on the first spawn or at load, whichever comes first)
  function ensure(L) {
    if (!L.x3) { L.x3 = { team: [], trail: [], wrenches: [], signs: [], entries: [], td: null }; L.swimAt = null; L.swim = false; L.targets = null; }
    return L.x3;
  }
  L3.ensure = ensure;

  L3.add({
    load: function (L, def) {
      define3();
      var x3 = ensure(L), h = L.hero, i;
      if (def.loseText) L.loseText = def.loseText;
      for (i = 0; i < 12; i++) x3.trail.push({ x: h.x, y: h.y + 12 - i });
      (def.team || []).forEach(function (id, k) { addMate(id, h.x + (k % 2 ? 6 : -6), h.y + 6 + k * 6); });
      if (def.goal && def.goal.type === 'defend') tdInit(L, def);
    },
    spawn: function (s, x, y, m) {
      var x3 = ensure(AD.land);
      if (s.ch === '&') {                              // robot entry: always on the road
        var road = (AD.land.def.road || '_;').charAt(0);
        AD.land.ground[s.r][s.c] = road; AD.land.grid[s.r][s.c] = road;
        x3.entries.push({ x: x, y: y });
        return true;
      }
      if (m && m.sign) {
        x3.signs.push({ x: x, y: y + 4, say: m.say, look: m.sign === 'note' ? 'q_note' : 'q_tablet', read: false, away: true });
        AD.land.grid[s.r][s.c] = 'N';
        return true;
      }
    },
    baseUnder: function (n) {
      var i;
      for (i = 0; i < 4; i++) if (n[i] === '-') return '-';
      for (i = 0; i < 4; i++) if (n[i] === '`' || n[i] === 'e' || CURRENT[n[i]]) return '`';
      for (i = 0; i < 4; i++) if (n[i] === 'n') return 'n';
    },
    paintGround: function (g, k, x, y, o) { if (GROUND[k]) { GROUND[k](g, x, y, o); return true; } },
    paintObject: function (g, k, x, y, o) { if (OBJECT[k]) { OBJECT[k](g, x, y, o); return true; } },
    update: function (dt) {
      var L = AD.land, x3 = L.x3;
      if (!x3) return;
      if (x3.team.length) updateTeam(dt);
      if (x3.td) updateTD(dt);
    },
    events: function () {
      var L = AD.land, x3 = L.x3, h = L.hero;
      if (!x3) return;
      for (var i = 0; i < x3.signs.length; i++) {
        var s = x3.signs[i], dx = s.x - h.x, dy = s.y - h.y, d2 = dx * dx + dy * dy;
        if (d2 > 48 * 48) s.away = true;
        if (s.away && d2 < 18 * 18) { s.away = false; s.read = true; K.talk(s.say); return true; }
      }
    },
    killed: function (e) {
      if (!e.td || !e.def.bolts || !X() || !X().td) return;
      for (var i = 0; i < e.def.bolts; i++) {
        var p = K.addPickup('bolt', e.x, e.y, null, (rnd() - 0.5) * 80, -20 - rnd() * 40);
        p.mag = true;
      }
    },
    pickup: function (p) {
      if (p.type === 'bolt' && X() && X().td) { X().td.bolts++; sfx('coin', { vol: 0.6 }); return true; }
    },
    drawPickup: function (ctx, p, bob) {
      if (p.type === 'bolt') { AD.sprites.draw(ctx, 'q_bolt', 0, p.x, p.y + bob); return true; }
    },
    bullet: function (b) {
      var x3 = X();
      if (!x3) return;
      for (var i = 0; i < x3.team.length; i++) {
        var m = x3.team[i];
        if (m.gone) continue;
        if (m.id === 'shelby') {
          if (m.tired > 0 || m.dizzy > 0) continue;
          if (Math.abs(b.x - m.x) < 8 && Math.abs(b.y - (m.y - 5)) < 7) {
            m.blocks++;
            fx('burst', b.x, b.y, { count: 6, colors: ['#7dff9a', '#ffffff'], speed: 50, life: 0.25, size: 1 });
            fx('text', m.x, m.y - 20, 'TINK!', '#7dff9a', {});
            sfx('hit', { vol: 0.5 });
            if (m.blocks >= 6) { m.tired = 5; fx('text', m.x, m.y - 28, 'TIRED!', '#9fe8fa', {}); }
            return true;
          }
        } else if (m.dizzy <= 0 && Math.abs(b.x - m.x) < 5 && Math.abs(b.y - (m.y - 6)) < 7) { dizzy(m); return true; }
      }
      if (x3.td) {
        var p = L3.turretNear(b.x, b.y, 6);
        if (p) { L3.hitTurret(p, b.heavy || 1); return true; }
      }
    },
    drawGround: function (ctx, camY) {
      var x3 = X();
      if (!x3 || !x3.td) return;
      var td = x3.td, t = AD.time || 0, pulse = 0.5 + 0.5 * Math.sin(t * 4);
      for (var i = 0; i < td.pads.length; i++) {
        var p = td.pads[i];
        if (p.lvl > 0) continue;
        ctx.globalAlpha = 0.25 + 0.35 * pulse;
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(p.c * TILE - 1, p.r * TILE - 1, 10, 1); ctx.fillRect(p.c * TILE - 1, p.r * TILE + 8, 10, 1);
        ctx.fillRect(p.c * TILE - 1, p.r * TILE, 1, 8); ctx.fillRect(p.c * TILE + 8, p.r * TILE, 1, 8);
        ctx.globalAlpha = 1;
      }
    },
    sortables: function (list, camY) {
      var x3 = X();
      if (!x3) return;
      var i;
      for (i = 0; i < x3.team.length; i++) if (!x3.team[i].gone) list.push({ y: x3.team[i].y, k: 'ext', o: x3.team[i], draw: drawMate });
      for (i = 0; i < x3.signs.length; i++) list.push({ y: x3.signs[i].y, k: 'ext', o: x3.signs[i], draw: drawSign });
      if (x3.td) for (i = 0; i < x3.td.pads.length; i++) if (x3.td.pads[i].lvl > 0) list.push({ y: x3.td.pads[i].y + 1, k: 'ext', o: x3.td.pads[i], draw: drawTurret });
    },
    drawTop: function (ctx) {
      var x3 = X();
      if (!x3) return;
      var i, t = AD.time || 0;
      for (i = 0; i < x3.wrenches.length; i++) drawWrench(ctx, x3.wrenches[i].x, x3.wrenches[i].y, x3.wrenches[i].rot);
      if (!x3.td) return;
      var td = x3.td;
      for (i = 0; i < td.tshots.length; i++) {
        var s = td.tshots[i];
        ctx.fillStyle = '#3a2410'; ctx.fillRect(Math.round(s.x) - 2, Math.round(s.y) - 2, 4, 4);
        ctx.fillStyle = '#ffb020'; ctx.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 1, 2, 2);
      }
      for (i = 0; i < td.flyers.length; i++) {
        var f = td.flyers[i], u = f.t / f.dur;
        drawWrench(ctx, f.x0 + (f.x1 - f.x0) * u, f.y0 + (f.y1 - f.y0) * u - Math.sin(u * Math.PI) * 24, t * 20);
      }
      // the pad Kai stands next to: what it costs
      var h = AD.land.hero;
      for (i = 0; i < td.pads.length; i++) {
        var p = td.pads[i], dx = p.x - h.x, dy = p.y - h.y;
        if (dx * dx + dy * dy > 26 * 26) continue;
        var cost = padCost(p), label = p.lvl === 0 ? 'BUILD' : (p.lvl < 3 ? 'UPGRADE' : (cost ? 'REPAIR' : 'MAX'));
        var col = cost && td.bolts < cost ? '#ff8a7a' : '#ffe066';
        txt(ctx, label + (cost ? ' ' + cost : ''), p.x, p.y - 30, { color: col, align: 'center', outline: '#02070d' });
        if (cost) AD.sprites.draw(ctx, 'q_bolt', 0, p.x + AD.font.measure(label + ' ' + cost, 1) / 2 + 6, p.y - 27);
        if (p.armed && p.stand > 0) {
          ctx.fillStyle = '#02070d'; ctx.fillRect(p.x - 9, p.y - 20, 18, 3);
          ctx.fillStyle = '#7dff9a'; ctx.fillRect(p.x - 8, p.y - 19, Math.round(16 * Math.min(1, p.stand / 0.45)), 1);
        }
      }
      if (td.need > 0 && td.needPad) txt(ctx, 'NEED MORE BOLTS!', td.needPad.x, td.needPad.y - 40, { color: '#ff8a7a', align: 'center', outline: '#02070d' });
    },
    heroDrawn: function (ctx, h) { if (AD.land.swim) drawHelmet(ctx, h.x, h.y, AD.time || 0, false); },
    goalText: function () {
      var x3 = X();
      if (!x3 || !x3.td) return;
      var td = x3.td;
      if (td.phase === 'prep' || td.phase === 'break') return 'WAVE ' + (td.wave + 1) + '/' + td.waves.length + ' IN ' + Math.max(1, Math.ceil(td.t));
      if (td.phase === 'wave') return 'WAVE ' + td.wave + '/' + td.waves.length + '  ROBOTS LEFT: ' + (tdAlive() + td.queue.length);
      return 'THE WORKSHOP IS SAFE!';
    },
    drawHUD: function (ctx, top) {
      var x3 = X();
      if (!x3 || !x3.td) return;
      var v = AD.view, td = x3.td, L = AD.land;
      AD.sprites.draw(ctx, 'q_bolt', 0, v.ox + 11, top + 20);
      txt(ctx, '' + td.bolts, v.ox + 17, top + 17, { color: '#dfe8f1', outline: '#02070d' });
      var by = top + (L.boss && !L.boss.dead ? 44 : 36), bw = 110, bx = v.ox + 120 - bw / 2, k = U.clamp(td.hp / td.maxHp, 0, 1);
      ctx.fillStyle = '#02070d'; ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
      ctx.fillStyle = '#1a2a3a'; ctx.fillRect(bx, by, bw, 4);
      ctx.fillStyle = td.hitT > 0 ? '#ffffff' : (k < 0.35 ? '#ff5a3a' : '#3ad0ff'); ctx.fillRect(bx, by, Math.round(bw * k), 4);
      txt(ctx, 'WORKSHOP', v.ox + 120, by + 6, { color: '#9fe8fa', align: 'center', outline: '#02070d' });
    },
    stars: function () {
      var x3 = X();
      if (!x3 || !x3.td) return;
      return 1 + (x3.td.hp >= x3.td.maxHp * 0.75 ? 1 : 0) + (AD.land.lost <= 1 ? 1 : 0);
    }
  });

  function drawSign(ctx, s, t) {
    K.drawShadow(ctx, s.x, s.y - 1, 10);
    AD.sprites.draw(ctx, s.look, 0, s.x, s.y);
    if (!s.read) AD.sprites.draw(ctx, 'q_talk', 0, s.x, s.y - 16 + Math.round(Math.sin(t * 5) * 1.5));
  }

  function drawTurret(ctx, p, t) {
    var x = Math.round(p.x), y = Math.round(p.y), lv = p.lvl;
    var body = ['', '#6a6e7a', '#3a7ab8', '#d8a040'][lv], hi = ['', '#9aa0aa', '#6fb0e8', '#ffe08a'][lv];
    K.drawShadow(ctx, x, y - 1, 10);
    ctx.fillStyle = '#1a1c24'; ctx.fillRect(x - 5, y - 6, 10, 6);
    ctx.fillStyle = '#3a3e48'; ctx.fillRect(x - 4, y - 5, 8, 4);
    ctx.fillStyle = '#1a1c24'; ctx.fillRect(x - 4, y - 12, 8, 7);
    ctx.fillStyle = p.flash > 0 ? '#ffffff' : body; ctx.fillRect(x - 3, y - 11, 6, 5);
    ctx.fillStyle = hi; ctx.fillRect(x - 3, y - 11, 6, 1);
    var ca = Math.cos(p.aim), sa = Math.sin(p.aim);
    for (var k = 2; k <= 7; k++) {
      ctx.fillStyle = k === 7 ? '#ffb020' : '#2a2a30';
      ctx.fillRect(Math.round(x + ca * k) - (lv === 3 ? 1 : 0), Math.round(y - 8 + sa * k), lv === 3 ? 2 : 1, lv === 3 ? 2 : 1);
    }
    for (k = 0; k < lv; k++) { ctx.fillStyle = '#ffe066'; ctx.fillRect(x - 3 + k * 2, y - 2, 1, 1); }
    if (p.hp < p.maxHp) {
      ctx.fillStyle = '#02070d'; ctx.fillRect(x - 6, y - 16, 12, 3);
      ctx.fillStyle = p.hp / p.maxHp < 0.4 ? '#ff5a3a' : '#7dff9a'; ctx.fillRect(x - 5, y - 15, Math.round(10 * p.hp / p.maxHp), 1);
    }
  }

  // ------------------------------------------------------------------ autopilot (tools/inject_story.js)
  // returns { c, r } to walk to, { x, y } to steer, or null (default behaviour)
  L3.auto = function (L) {
    for (var i = 0; i < L3.autos.length; i++) { var r = L3.autos[i](L); if (r) return r; }
    var x3 = L.x3;
    if (!x3 || !x3.td) return null;
    var td = x3.td, h = L.hero, hc = L3.heroCell(), best = null, bd = 1e9, p;
    for (i = 0; i < td.pads.length; i++) {
      p = td.pads[i];
      if (hc.c === p.c && hc.r === p.r && !p.armed) return { c: p.c, r: p.r - 2 };      // step off to build again
    }
    for (i = 0; i < L.pickups.length; i++) {          // grab nearby bolts
      var q = L.pickups[i];
      if (q.type !== 'bolt' || q.dead || q.pop > 0) continue;
      var d0 = Math.abs(q.x - h.x) + Math.abs(q.y - h.y);
      if (d0 < 70 && d0 < bd) { bd = d0; best = { c: Math.floor(q.x / TILE), r: Math.floor(q.y / TILE) }; }
    }
    if (best) return best;
    var order = L.def.padOrder || [];
    for (i = 0; i < order.length; i++) {
      p = td.pads[order[i]];
      if (p && padCost(p) > 0 && td.bolts >= padCost(p)) return { c: p.c, r: p.r };
    }
    var left = 0, right = 0;                         // guard the side with more robots
    for (i = 0; i < L.enemies.length; i++) { var e = L.enemies[i]; if (!e.dead && e.td) { if (e.x < 120) left++; else right++; } }
    return right > left ? { c: 21, r: 11 } : { c: 8, r: 11 };
  };
})(window.AD = window.AD || {});
