/* ABYSS DIVER - land.js  (STORY MODE)
 * Scene 'land': a top-down island level from AD.QLEVELS (30 tiles wide, scrolls north).
 * The hero walks with the same joystick as the sub; the bubble blaster fires by itself at the nearest
 * creature (or crate) in sight. Goals: 'reach' the goal pad, 'collect' story items, or beat a 'boss'.
 * NPCs talk when you walk up to them, row events trigger conversations/hints, crates hide coins.
 * Coins, stars and the level's reward item go to the story save (AD.qsave), then scene 'storyresult'.
 * Also: AD.HERO_UPS (story shop upgrades) and AD.heroStats(storySave).
 * Test hooks: AD.land (current level state), AD.landDebug.win().
 */
(function (AD) {
  'use strict';

  var U = AD.util, TILE = 8, COLS = 30;
  function sfx(n, o) { if (AD.audio && AD.audio.sfx) AD.audio.sfx(n, o); }
  function fx(name, a, b, c, d, e) { if (AD.fx && typeof AD.fx[name] === 'function') return AD.fx[name](a, b, c, d, e); }
  function txt(ctx, s, x, y, o) { if (AD.font) return AD.font.draw(ctx, s, x, y, o); return 0; }
  function px(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
  function rnd() { return Math.random(); }
  // chapter 3+ (land3.js) plugs in through AD.landX: hook(name, ...) calls AD.landX[name](...) if it exists
  function hook(n, a, b, c, d, e) { var x = AD.landX; return x && x[n] ? x[n](a, b, c, d, e) : undefined; }

  // ------------------------------------------------------------------ hero upgrades (story shop)
  AD.HERO_UPS = [
    { id: 'hearts', name: 'Extra Heart', desc: '+1 heart every level', icon: 'icon_patch', costs: [60, 160, 320] },
    { id: 'blaster', name: 'Bubble Power', desc: '+1 blaster damage', icon: 'icon_heavy', costs: [120, 300] },
    { id: 'rapid', name: 'Quick Trigger', desc: 'Shoot 20% faster', icon: 'icon_rapid', costs: [50, 130, 260] },
    { id: 'boots', name: 'Beach Sneakers', desc: 'Walk 12% faster', icon: 'icon_turbo', costs: [40, 110, 220] },
    { id: 'magnet', name: 'Coin Magnet', desc: 'Pull coins from further away', icon: 'icon_magnet', costs: [40, 100] }
  ];
  AD.heroStats = function (qd) {
    var h = (qd && qd.hero) || {};
    return {
      hearts: 3 + (h.hearts || 0), dmg: 1 + (h.blaster || 0), rate: 3 * Math.pow(1.2, h.rapid || 0),
      speed: 70 * Math.pow(1.12, h.boots || 0), magnet: 20 + 24 * (h.magnet || 0), range: 108
    };
  };

  // ------------------------------------------------------------------ tiles
  // walk: can walk on it, shot: bubbles fly over it
  var TILES = {
    '.': { k: 'grass', walk: 1, shot: 1 }, ',': { k: 'flowers', walk: 1, shot: 1 }, ':': { k: 'sand', walk: 1, shot: 1 },
    '_': { k: 'path', walk: 1, shot: 1 }, '=': { k: 'planks', walk: 1, shot: 1 }, 'G': { k: 'goal', walk: 1, shot: 1 },
    '~': { k: 'water', walk: 0, shot: 1 }, '%': { k: 'deep', walk: 0, shot: 1 }, '#': { k: 'rock', walk: 0, shot: 0 },
    'T': { k: 'tree', walk: 0, shot: 0 }, 'P': { k: 'palm', walk: 0, shot: 0 }, 'Q': { k: 'bush', walk: 0, shot: 0 },
    'O': { k: 'boulder', walk: 0, shot: 0 }, 'H': { k: 'wall', walk: 0, shot: 0 }, '+': { k: 'window', walk: 0, shot: 0 },
    '^': { k: 'roof', walk: 0, shot: 0 }, 'D': { k: 'door', walk: 0, shot: 0 }, '|': { k: 'fence', walk: 0, shot: 1 },
    'L': { k: 'tower', walk: 0, shot: 0 }, 'B': { k: 'barrel', walk: 0, shot: 0 },
    'X': { k: 'crate', walk: 0, shot: 0 }, 'N': { k: 'npc', walk: 0, shot: 1 },
    // chapter 2: town, junkyard, docks
    ';': { k: 'cobble', walk: 1, shot: 1 }, 'K': { k: 'switch', walk: 1, shot: 1 }, '!': { k: 'switchon', walk: 1, shot: 1 },
    '*': { k: 'stall', walk: 0, shot: 0 }, 'M': { k: 'scrap', walk: 0, shot: 0 }, 'A': { k: 'roof2', walk: 0, shot: 0 },
    'F': { k: 'fountain', walk: 0, shot: 1 }, 'Y': { k: 'lamp', walk: 0, shot: 1 }, 'U': { k: 'boat', walk: 0, shot: 0 },
    'Z': { k: 'gate', walk: 0, shot: 0 }, 'E': { k: 'steel', walk: 0, shot: 0 }, 'I': { k: 'stack', walk: 0, shot: 0 }
  };
  var GROUNDISH = { '.': 1, ',': 1, ':': 1, '_': 1, '=': 1, '~': 1, '%': 1, ';': 1 };
  var OBJECTS = { tree: 1, palm: 1, bush: 1, boulder: 1, wall: 1, window: 1, roof: 1, door: 1, fence: 1, tower: 1, barrel: 1,
    stall: 1, scrap: 1, roof2: 1, fountain: 1, lamp: 1, boat: 1, gate: 1, steel: 1, stack: 1, 'switch': 1, switchon: 1 };

  // ------------------------------------------------------------------ creature / item sprites (painted once)
  var made = false;
  function defineSprites() {
    if (made || !AD.EK || !AD.EK.Grid) return;
    made = true;
    var EK = AD.EK, Grid = EK.Grid, f, G;
    function crab(frame, bot) {
      G = new Grid(15, 11);
      var lift = frame ? 1 : 0;
      for (var i = 0; i < 3; i++) {
        G.set(3 + i * 2, 9 - ((i + frame) & 1), 'd'); G.set(11 - i * 2, 9 - ((i + frame + 1) & 1), 'd');
      }
      G.ball(7, 6, 5.2, 3.3, 'dbl');
      G.ball(2, 3.5 - lift, 1.9, 1.7, 'dbl'); G.ball(12, 3.5 - lift, 1.9, 1.7, 'dbl');
      G.set(2, 2 - lift, '.'); G.set(12, 2 - lift, '.');
      if (bot) {
        G.rect(4, 4, 7, 2, 'v'); G.set(5, 4, 'e'); G.set(9, 4, 'e');
        G.set(7, 1, 'd'); G.set(7, 0, 'e'); G.set(7, 2, 'd');
        G.rect(6, 7, 3, 1, 'l');
      } else {
        G.set(5, 2, 'w'); G.set(9, 2, 'w'); G.set(5, 3, 'e'); G.set(9, 3, 'e');
      }
      G.outline('o');
      return G.rows();
    }
    EK.defPix('q_crab', 15, 11, { o: '#3a1208', d: '#b83a1a', b: '#ff6a3c', l: '#ffa070', w: '#ffffff', e: '#1a1010' },
      [crab(0), crab(1)], 7, 6);
    EK.defPix('q_bot', 15, 11, { o: '#10141a', d: '#4a5a6a', b: '#8a9aaa', l: '#c8d4e0', v: '#1a1020', e: '#ff3a3a' },
      [crab(0, true), crab(1, true)], 7, 6);

    function gull(frame) {
      G = new Grid(15, 9);
      G.ell(7, 4.5, 2.6, 2.2, 'b');
      if (frame === 0) { G.line(1, 1, 5, 4, 'g'); G.line(13, 1, 9, 4, 'g'); G.line(2, 1, 5, 3, 'g'); G.line(12, 1, 9, 3, 'g'); }
      else { G.line(1, 6, 5, 4, 'g'); G.line(13, 6, 9, 4, 'g'); G.line(2, 7, 5, 5, 'g'); G.line(12, 7, 9, 5, 'g'); }
      G.set(1, frame ? 6 : 1, 'k'); G.set(13, frame ? 6 : 1, 'k');
      G.set(7, 7, 'y'); G.set(7, 8, 'y'); G.set(6, 4, 'e'); G.set(8, 4, 'e');
      G.outline('o');
      return G.rows();
    }
    EK.defPix('q_gull', 15, 9, { o: '#2a2a3a', b: '#ffffff', g: '#c8d0dc', k: '#3a3a4a', y: '#ffb020', e: '#1a1010' },
      [gull(0), gull(1)], 7, 4);

    function drone(frame) {
      G = new Grid(14, 11);
      G.ball(7, 6.5, 4.2, 3.4, 'dbl');
      G.rect(1, 2, 12, 1, 'd'); G.rect(6, 2, 2, 2, 'd');
      if (frame) { G.rect(0, 1, 5, 1, 'p'); G.rect(9, 1, 5, 1, 'p'); } else { G.rect(2, 1, 3, 1, 'p'); G.rect(9, 1, 3, 1, 'p'); }
      G.rect(5, 6, 4, 2, 'v'); G.set(6, 6, 'e'); G.set(7, 6, 'e');
      G.outline('o');
      return G.rows();
    }
    EK.defPix('q_drone', 14, 11, { o: '#15101a', d: '#4a2a5a', b: '#8a5aa0', l: '#c8a0e0', p: '#dfe8f1', v: '#1a1020', e: '#ff3a6a' },
      [drone(0), drone(1)], 7, 6);

    function clawdia(frame) {
      G = new Grid(38, 28);
      var lift = frame ? 1 : 0;
      for (var i = 0; i < 4; i++) {
        G.line(8 + i * 3, 20, 4 + i * 2, 25 - ((i + frame) & 1), 'd');
        G.line(29 - i * 3, 20, 33 - i * 2, 25 - ((i + frame + 1) & 1), 'd');
      }
      G.ball(19, 16, 12.5, 7.5, 'dbl');
      G.rect(10, 13, 19, 3, 'v');
      G.rect(13, 13, 3, 2, 'e'); G.rect(23, 13, 3, 2, 'e');
      G.rect(17, 18, 5, 3, 'w'); G.set(18, 19, 'v'); G.set(20, 19, 'v'); G.rect(18, 21, 3, 1, 'w');
      G.line(15, 8, 13, 3, 'd'); G.line(23, 8, 25, 3, 'd'); G.set(13, 2, 'e'); G.set(25, 2, 'e');
      G.ball(4.5, 9 - lift, 4.2, 3.8, 'dbl'); G.ball(33.5, 9 - lift, 4.2, 3.8, 'dbl');
      G.rect(2, 5 - lift, 3, 2, '.'); G.rect(34, 5 - lift, 3, 2, '.');
      G.line(7, 11, 10, 14, 'd'); G.line(31, 11, 28, 14, 'd');
      G.outline('o');
      return G.rows();
    }
    EK.defPix('q_clawdia', 38, 28, { o: '#10141a', d: '#3a4a5a', b: '#7a8a9a', l: '#b8c4d0', v: '#1a1020', e: '#ff3a3a', w: '#f4f4f4' },
      [clawdia(0), clawdia(1)], 19, 15);

    var coinPal = { o: '#5a3200', y: '#ffd23f', Y: '#d08a1a', w: '#fff6c8' };
    AD.sprites.define('q_coin', { w: 7, h: 7, palette: coinPal, ox: 3.5, oy: 3.5, frames: [
      ['..ooo..', '.oyyyo.', 'oyywyYo', 'oyyyyYo', 'oyyyYYo', '.oYYYo.', '..ooo..'],
      ['..ooo..', '..oyo..', '.oywYo.', '.oyyYo.', '.oyYYo.', '..oYo..', '..ooo..'],
      ['...o...', '...o...', '..owo..', '..oyo..', '..oYo..', '...o...', '...o...'],
      ['..ooo..', '..oyo..', '.oyyYo.', '.oywYo.', '.oyYYo.', '..oYo..', '..ooo..']] });
    AD.sprites.define('q_heart', { w: 7, h: 6, palette: { o: '#3a0a10', r: '#ff4a5a', R: '#b82a3a', w: '#ffd0d8' }, frames: [
      ['.oo.oo.', 'orwrrro', 'orrrrRo', '.orrRo.', '..oRo..', '...o...']] });
    AD.sprites.define('q_heart_off', { w: 7, h: 6, palette: { o: '#1a1a24', r: '#3a3a4a' }, frames: [
      ['.oo.oo.', 'orrrrro', 'orrrrro', '.orrro.', '..oro..', '...o...']] });
    AD.sprites.define('q_page', { w: 8, h: 9, palette: { o: '#5a3a1a', p: '#f2e0b4', P: '#d8c090', l: '#8a6a4a' }, frames: [
      ['ooooo...', 'oppppo..', 'opllpPo.', 'oppppppo', 'opllllpo', 'oppppppo', 'opllllpo', 'oPppppPo', 'oooooooo']] });
    AD.sprites.define('q_crate', { w: 9, h: 9, palette: { o: '#3a2410', b: '#a8743a', d: '#7a5028', l: '#c89050' }, frames: [
      ['ooooooooo', 'olllllllo', 'obdbbbdbo', 'obbdbdbbo', 'obbbdbbbo', 'obbdbdbbo', 'obdbbbdbo', 'odddddddo', 'ooooooooo'],
      ['ooooooooo', 'olll.lllo', 'obdb.bdbo', 'obb.bdbbo', 'ob.bdbbbo', 'obbd.dbbo', 'obdbb.dbo', 'odddddddo', 'ooooooooo']] });
    AD.sprites.define('q_talk', { w: 7, h: 9, palette: { o: '#1a1014', w: '#ffffff', y: '#ffd23f' }, ox: 3.5, oy: 9, frames: [
      ['.ooooo.', 'owwywwo', 'owwywwo', 'owwywwo', 'owwwwwo', 'owwywwo', '.ooooo.', '..oo...', '..o....']] });

    // story item icons (16 x 16)
    function icon(name, pal, paint) { G = new Grid(16, 16); paint(G); G.outline('o'); EK.defPix(name, 16, 16, pal, [G.rows()], 8, 8); }
    icon('q_item_journal', { o: '#2a1408', b: '#8a4a2a', B: '#6a3418', p: '#f2e0b4', y: '#ffd23f' }, function (g) {
      g.rect(2, 2, 12, 12, 'b'); g.rect(2, 2, 2, 12, 'B'); g.rect(13, 3, 1, 10, 'p'); g.rect(7, 6, 4, 3, 'y'); g.set(9, 7, 'b');
    });
    icon('q_item_map', { o: '#3a2410', p: '#f2e0b4', P: '#d8c090', r: '#d02a2a', l: '#8a6a4a' }, function (g) {
      g.rect(1, 3, 14, 10, 'p'); g.rect(5, 3, 1, 10, 'P'); g.rect(10, 3, 1, 10, 'P');
      g.line(3, 10, 8, 7, 'l'); g.line(8, 7, 11, 8, 'l'); g.line(11, 5, 13, 7, 'r'); g.line(13, 5, 11, 7, 'r');
    });
    icon('q_item_lens', { o: '#1a2a3a', c: '#9fe8fa', C: '#3fa9ff', w: '#ffffff', y: '#ffd23f' }, function (g) {
      g.ball(8, 8, 6, 6, 'Ccw'); g.set(6, 5, 'w'); g.set(5, 6, 'w'); g.rect(7, 1, 2, 1, 'y'); g.rect(7, 14, 2, 1, 'y');
    });

    // ---- chapter 2 creatures
    function rat(frame) {
      G = new Grid(15, 9);
      G.line(3, 5, 0, frame ? 3 : 6, 'p');
      G.ball(6.5, 4.6, 4.2, 2.7, 'dbl');
      G.ball(11, 4.2, 2.4, 2.1, 'dbl');
      G.set(10, 2, 'p'); G.set(9, 2, 'p'); G.set(13, 4, 'p'); G.set(11, 3, 'e');
      G.set(5 + frame, 7, 'd'); G.set(8 - frame, 7, 'd'); G.set(4, 3, 'l'); G.set(7, 3, 'l');
      G.outline('o');
      return G.rows();
    }
    EK.defPix('q_rat', 15, 9, { o: '#1a1c24', d: '#5a626e', b: '#8a949e', l: '#c0c8d0', p: '#ff9ab0', e: '#ff3a3a' }, [rat(0), rat(1)], 7, 5);

    function magnetBot(frame) {
      G = new Grid(15, 16);
      G.rect(3, 1, 2, 4, 'r'); G.rect(10, 1, 2, 4, 'r'); G.rect(3, 4, 9, 2, 'r'); G.rect(5, 5, 5, 1, 'R');
      G.rect(3, 1, 2, 1, 's'); G.rect(10, 1, 2, 1, 's');
      G.set(5, 7, 'd'); G.set(9, 7, 'd');
      G.ball(7, 10.5, 4.6, 3.8, 'dbl');
      G.rect(4, 9, 7, 2, 'v'); G.set(6, 9, 'e'); G.set(8, 9, 'e');
      G.rect(4 + frame, 14, 2, 1, 'd'); G.rect(9 - frame, 14, 2, 1, 'd');
      G.outline('o');
      return G.rows();
    }
    EK.defPix('q_magnet', 15, 16, { o: '#15101a', d: '#4a3a5a', b: '#7a6a8a', l: '#a89ab8', v: '#1a1020', e: '#7dff9a',
      r: '#e84a5a', R: '#a82a3a', s: '#dfe8f1' }, [magnetBot(0), magnetBot(1)], 7, 10);

    function cannon(frame) {
      G = new Grid(15, 14);
      G.rect(6, 0, 3, 3, 'k'); G.rect(6, 11, 3, 3, 'k'); G.rect(0, 6, 3, 3, 'k'); G.rect(12, 6, 3, 3, 'k');
      G.ball(7, 7, 4.8, 4.4, 'dbl');
      G.rect(5, 5, 5, 3, 'v'); G.set(7, 6, frame ? 'e' : 'E');
      G.outline('o');
      return G.rows();
    }
    EK.defPix('q_cannon', 15, 14, { o: '#10141a', d: '#3a3e4a', b: '#6a6e7a', l: '#9aa0aa', k: '#2a2a30', v: '#1a1020',
      e: '#ff3a3a', E: '#7a1a1a' }, [cannon(0), cannon(1)], 7, 7);

    function anchorbot(frame) {
      G = new Grid(40, 32);
      var up = frame ? 1 : 0;
      G.rect(13, 25, 4, 5 - up, 'd'); G.rect(23, 25, 4, 4 + up, 'd');
      G.rect(12, 29 - up, 6, 2, 'k'); G.rect(22, 28 + up, 6, 2, 'k');
      G.rect(4, 16, 6, 4, 'd'); G.ball(4, 18, 2.4, 2.4, 'dbl');
      G.rect(30, 16, 6, 4, 'd'); G.rect(35, 13, 2, 8, 's'); G.rect(33, 19, 3, 2, 's');
      G.ball(20, 18, 11.5, 9, 'dbl');
      G.ell(20, 21.5, 3.2, 2.4, 'k'); G.ell(20, 21.5, 1.6, 1.2, 'v');
      G.ell(20, 14, 3.2, 2.3, 'e'); G.set(19, 13, 'w');
      G.set(13, 18, 'l'); G.set(27, 18, 'l'); G.set(15, 24, 'l'); G.set(25, 24, 'l');
      G.rect(8, 7, 24, 3, 'h'); G.rect(13, 3, 14, 4, 'h'); G.rect(9, 9, 22, 1, 'y');
      G.rect(19, 4, 3, 2, 'w'); G.set(20, 6, 'w');
      G.outline('o');
      return G.rows();
    }
    EK.defPix('q_anchorbot', 40, 32, { o: '#0a0c12', d: '#3a4250', b: '#6a7686', l: '#a8b4c4', k: '#1a1c24', v: '#000000',
      h: '#15101a', y: '#ffd23f', w: '#f4f4f4', e: '#ff3a3a', s: '#c8d0d8' }, [anchorbot(0), anchorbot(1)], 20, 18);

    G = new Grid(13, 14);
    G.ell(6.5, 1.8, 1.9, 1.7, 's'); G.set(6, 1, '.');
    G.rect(6, 3, 1, 8, 's'); G.rect(3, 4, 7, 1, 's');
    G.line(1, 8, 6, 11, 's'); G.line(11, 8, 6, 11, 's');
    G.rect(0, 7, 2, 2, 'S'); G.rect(11, 7, 2, 2, 'S');
    G.outline('o');
    EK.defPix('q_anchor', 13, 14, { o: '#1a1c24', s: '#9aa6b4', S: '#6a7684' }, [G.rows()], 6.5, 6);

    // ---- chapter 2 story items: diving suit parts (on the map) + gear icons (16 x 16)
    function part(name, w, h, pal, paint) { G = new Grid(w, h); paint(G); G.outline('o'); EK.defPix(name, w, h, pal, [G.rows()], w / 2, h / 2); }
    var BRASS = { o: '#3a2410', B: '#a8743a', b: '#d8a040', Y: '#ffe08a', g: '#6fd6ff', w: '#ffffff', d: '#5a3a1a', y: '#ffd23f', s: '#c8d0d8' };
    part('q_part_helmet', 11, 11, BRASS, function (g) { g.ball(5.5, 5.5, 4.6, 4.6, 'BbY'); g.ell(5.5, 5.5, 2.2, 2, 'g'); g.set(4, 4, 'w'); g.set(1, 5, 'd'); g.set(9, 5, 'd'); });
    part('q_part_boots', 12, 10, BRASS, function (g) {
      g.rect(1, 1, 3, 5, 'B'); g.rect(1, 5, 5, 3, 'B'); g.rect(7, 1, 3, 5, 'b'); g.rect(7, 5, 4, 3, 'b');
      g.rect(1, 8, 5, 1, 'd'); g.rect(7, 8, 4, 1, 'd'); g.set(2, 3, 'y'); g.set(8, 3, 'y');
    });
    part('q_part_tank', 9, 12, { o: '#3a2410', y: '#ffd23f', Y: '#d08a1a', w: '#fff6c8', s: '#c8d0d8' }, function (g) {
      g.rect(2, 3, 5, 8, 'y'); g.rect(6, 3, 1, 8, 'Y'); g.rect(3, 4, 1, 5, 'w'); g.rect(3, 1, 3, 2, 's'); g.rect(2, 6, 5, 1, 'Y');
    });
    icon('q_item_compass', { o: '#3a2410', B: '#a8743a', b: '#d8a040', f: '#f2e0b4', r: '#d02a2a', c: '#9fe8fa', w: '#ffffff' }, function (g) {
      g.ell(8, 8, 6.6, 6.6, 'B'); g.ell(8, 8, 5.4, 5.4, 'f'); g.line(8, 3, 8, 7, 'r'); g.line(8, 9, 8, 13, 'b');
      g.ell(8, 8, 1.7, 1.7, 'c'); g.set(7, 7, 'w'); g.rect(7, 0, 2, 2, 'b');
    });
    icon('q_item_suit', BRASS, function (g) {
      g.ball(8, 8, 6.6, 6.6, 'BbY'); g.ell(8, 8, 3.4, 3, 'g'); g.set(6, 6, 'w'); g.set(7, 6, 'w');
      g.set(2, 8, 'd'); g.set(14, 8, 'd'); g.set(8, 2, 'd'); g.rect(4, 14, 9, 2, 'B');
    });
    icon('q_item_sonar', { o: '#10141a', d: '#3a3e4a', b: '#6a6e7a', k: '#0a2a14', g: '#3aff7a', G: '#1a8a3a', y: '#ffd23f' }, function (g) {
      g.rect(1, 4, 14, 11, 'd'); g.rect(2, 5, 12, 1, 'b');
      g.ell(8, 10, 4.6, 3.8, 'k'); g.ell(8, 10, 3.4, 2.6, 'G'); g.ell(8, 10, 2.2, 1.6, 'k'); g.set(8, 10, 'g'); g.set(10, 9, 'g');
      g.rect(12, 1, 1, 4, 'b'); g.set(12, 0, 'y');
    });
  }
  AD.qDefineLandSprites = defineSprites;

  // ------------------------------------------------------------------ map painting
  var C = {
    grass: ['#5fbf4a', '#4aa53c', '#7fd65a'], sand: ['#f2d09a', '#d9a86c', '#fff0c8'], path: ['#c8a070', '#a8804a', '#dcb888'],
    plank: ['#a8743a', '#7a5028', '#c89050', '#5a3a1a'], water: ['#3fc4d8', '#9fe8fa', '#dff8ff'], deep: ['#1f8fb0', '#3fb0d0'],
    rock: ['#8a8a96', '#b0b0bc', '#5a5a66', '#6a6a76'], leaf: ['#2f8a3a', '#4aa84a', '#1f6a2a', '#123a1a']
  };
  var FLOWERS = ['#ff7a9c', '#ffe066', '#ffffff', '#c9a6ff', '#ff9a3c'];

  function disc(g, cx, cy, r, c) {
    g.fillStyle = c;
    for (var y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      var dy = y + 0.5 - cy, w = r * r - dy * dy;
      if (w <= 0) continue;
      w = Math.sqrt(w);
      var x0 = Math.round(cx - w), x1 = Math.round(cx + w);
      if (x1 > x0) g.fillRect(x0, y, x1 - x0, 1);
    }
  }
  function at(ground, c, r) { return (r >= 0 && r < ground.length && c >= 0 && c < COLS) ? ground[r][c] : null; }
  function isWater(ch) { return ch === '~' || ch === '%'; }

  function baseUnder(ground, c, r) {
    var n = [at(ground, c - 1, r), at(ground, c + 1, r), at(ground, c, r + 1), at(ground, c, r - 1)], i;
    var hb = hook('baseUnder', n);
    if (hb) return hb;
    for (i = 0; i < 4; i++) if (n[i] === ';') return ';';
    for (i = 0; i < 4; i++) if (n[i] === ':') return ':';
    for (i = 0; i < 4; i++) if (n[i] === '=') return '=';
    return '.';
  }

  function paintGround(g, ch, x, y, n, frame, ground, c, r) {
    var k = TILES[ch] ? TILES[ch].k : 'grass', i;
    if (k === 'grass' || k === 'flowers' || k === 'goal') {
      px(g, x, y, 8, 8, C.grass[0]);
      for (i = 0; i < 3; i++) {
        var bx = x + ((n >> (i * 5)) & 7), by = y + 1 + ((n >> (i * 5 + 3)) & 3) * 2;
        px(g, bx, by, 1, 2, C.grass[1]); px(g, bx, by - 1, 1, 1, C.grass[2]);
      }
      if (k === 'flowers') {
        for (i = 0; i < 2; i++) {
          var fx0 = x + 1 + ((n >> (i * 7 + 2)) % 5), fy0 = y + 1 + ((n >> (i * 7 + 5)) % 5);
          var fc = FLOWERS[(n >> (i * 3 + 20)) % FLOWERS.length];
          px(g, fx0, fy0 + 1, 3, 1, fc); px(g, fx0 + 1, fy0, 1, 3, fc); px(g, fx0 + 1, fy0 + 1, 1, 1, '#ffe066');
        }
      }
      if (k === 'goal') {
        disc(g, x + 4, y + 4, 4.2, '#8a8a96'); disc(g, x + 4, y + 4, 3.2, '#c8c8d0'); disc(g, x + 4, y + 4, 1.6, '#e8e8f0');
      }
    } else if (k === 'sand') {
      px(g, x, y, 8, 8, C.sand[0]);
      px(g, x + (n & 7), y + ((n >> 3) & 7), 1, 1, C.sand[1]);
      px(g, x + ((n >> 6) & 7), y + ((n >> 9) & 7), 1, 1, C.sand[1]);
      px(g, x + ((n >> 12) & 7), y + ((n >> 15) & 7), 1, 1, C.sand[2]);
    } else if (k === 'path') {
      px(g, x, y, 8, 8, C.path[0]);
      px(g, x + (n & 7), y + ((n >> 3) & 7), 2, 1, C.path[1]);
      px(g, x + ((n >> 6) & 7), y + ((n >> 9) & 7), 1, 1, C.path[2]);
    } else if (k === 'cobble') {
      px(g, x, y, 8, 8, '#7a746a');
      for (i = 0; i < 4; i++) {
        var sx0 = x + (i & 1) * 4 + ((r & 1) ? 1 : 0), sy0 = y + (i >> 1) * 4;
        px(g, sx0, sy0, 3, 3, ((n >> (i * 3)) & 3) === 0 ? '#b0aa9c' : '#9c968a');
        px(g, sx0, sy0, 1, 1, '#c4beb0');
      }
    } else if (k === 'planks') {
      px(g, x, y, 8, 8, C.plank[0]);
      px(g, x, y, 8, 1, C.plank[2]); px(g, x, y + 3, 8, 1, C.plank[1]); px(g, x, y + 6, 8, 1, C.plank[1]);
      px(g, x + 1 + (n & 3), y + 1, 1, 1, C.plank[3]);
      if (at(ground, c - 1, r) !== '=') px(g, x, y, 1, 8, C.plank[3]);
      if (at(ground, c + 1, r) !== '=') px(g, x + 7, y, 1, 8, C.plank[3]);
    } else if (k === 'water' || k === 'deep') {
      var deep = k === 'deep';
      px(g, x, y, 8, 8, deep ? C.deep[0] : C.water[0]);
      var wx = (n + frame * 3) & 7, wy = (n >> 3) & 7;
      px(g, x + Math.min(6, wx), y + wy, 2, 1, deep ? C.deep[1] : C.water[1]);
      px(g, x + ((wx + 4) & 7) - (((wx + 4) & 7) === 7 ? 1 : 0), y + ((wy + 4) & 7), 2, 1, deep ? C.deep[1] : C.water[1]);
      if (!deep) {
        var up = at(ground, c, r - 1), lf = at(ground, c - 1, r), rt = at(ground, c + 1, r), dn = at(ground, c, r + 1);
        var foam = C.water[2];
        if (up && !isWater(up)) px(g, x, y, 8, 1 + frame, foam);
        if (lf && !isWater(lf)) px(g, x, y, 1 + frame, 8, foam);
        if (rt && !isWater(rt)) px(g, x + 7 - frame, y, 1 + frame, 8, foam);
        if (dn && !isWater(dn)) px(g, x, y + 7, 8, 1, foam);
      }
    } else if (k === 'rock') {
      px(g, x, y, 8, 8, C.rock[0]);
      px(g, x + (n & 7), y + ((n >> 3) & 7), 2, 1, C.rock[3]);
      px(g, x + ((n >> 6) & 7), y + ((n >> 9) & 7), 1, 2, C.rock[3]);
      if (at(ground, c, r - 1) !== '#') px(g, x, y, 8, 2, C.rock[1]);
      if (at(ground, c, r + 1) !== '#' && at(ground, c, r + 1) !== null) {
        px(g, x, y + 5, 8, 3, C.rock[2]);
        px(g, x + 1 + (n & 3), y + 5, 1, 3, C.rock[3]);
      }
    } else hook('paintGround', g, k, x, y, { n: n, frame: frame, ground: ground, c: c, r: r });
  }

  function paintObject(g, ch, x, y, n, ground, c, r) {
    var k = TILES[ch] ? TILES[ch].k : null;
    if (!k || !OBJECTS[k]) return;
    var i;
    switch (k) {
      case 'tree':
        px(g, x + 3, y + 5, 2, 3, '#7a5230');
        disc(g, x + 4, y + 2, 5.6, C.leaf[3]); disc(g, x + 4, y + 2, 4.8, C.leaf[0]);
        disc(g, x + 3, y + 1, 2.6, C.leaf[1]); px(g, x + 5, y + 4, 1, 1, C.leaf[2]); px(g, x + 2, y + 3, 1, 1, C.leaf[2]);
        break;
      case 'palm':
        for (i = 0; i < 8; i++) px(g, x + 3 + Math.round(Math.sin(i / 8 * 1.6) * 2), y + 8 - i, 2, 1, i % 2 ? '#8a5a30' : '#6a4222');
        var tx = x + 5, ty = y - 1;
        for (i = 0; i < 5; i++) {
          var ang = -2.9 + i * 1.45;
          for (var s = 1; s < 6; s++) px(g, Math.round(tx + Math.cos(ang) * s), Math.round(ty + Math.sin(ang) * s * 0.6 + s * s / 12), 1, 1, s < 4 ? '#3e8f3a' : '#5fbf4a');
        }
        px(g, tx - 1, ty + 1, 2, 2, '#6a4222');
        break;
      case 'bush':
        disc(g, x + 4, y + 4.5, 4.3, C.leaf[3]); disc(g, x + 4, y + 4.5, 3.5, '#3f9a3a'); disc(g, x + 3, y + 3.5, 1.8, '#5fbf4a');
        if (n & 1) { px(g, x + 5, y + 5, 1, 1, '#ff4a5a'); px(g, x + 2, y + 6, 1, 1, '#ff4a5a'); }
        break;
      case 'boulder':
        disc(g, x + 4, y + 4.5, 4.2, '#3a3a44'); disc(g, x + 4, y + 4.5, 3.4, '#9a9aa6'); disc(g, x + 3, y + 3.5, 1.7, '#c8c8d0');
        px(g, x + 5, y + 6, 2, 1, '#6a6a76');
        break;
      case 'wall': case 'window': case 'door':
        if (k === 'door' && (at(ground, c - 1, r) === 'E' || at(ground, c + 1, r) === 'E')) {   // warehouse: steel door
          px(g, x, y, 8, 8, '#2a2e38'); px(g, x, y + 2, 8, 1, '#ff5a3a'); px(g, x, y + 5, 8, 1, '#1a1c24');
          px(g, x + (at(ground, c - 1, r) === 'D' ? 0 : 7), y, 1, 8, '#4a4e5a');
          break;
        }
        px(g, x, y, 8, 8, '#e8d2a8'); px(g, x, y + 3, 8, 1, '#c8a878'); px(g, x, y + 7, 8, 1, '#a88858');
        if (k === 'window') { px(g, x + 1, y + 1, 6, 5, '#8a5a32'); px(g, x + 2, y + 2, 4, 3, '#6fd6ff'); px(g, x + 2, y + 2, 1, 1, '#dff8ff'); }
        if (k === 'door') { px(g, x + 1, y, 6, 8, '#4a2a12'); px(g, x + 2, y + 1, 4, 7, '#6a3a1a'); px(g, x + 5, y + 4, 1, 1, '#ffd23f'); }
        break;
      case 'roof':
        px(g, x, y, 8, 8, '#d24a3a'); px(g, x, y + 2, 8, 1, '#a83a2a'); px(g, x, y + 5, 8, 1, '#a83a2a');
        px(g, x + ((r & 1) ? 1 : 5), y, 1, 2, '#a83a2a'); px(g, x + ((r & 1) ? 5 : 1), y + 3, 1, 2, '#a83a2a');
        if (at(ground, c, r - 1) !== '^') px(g, x, y, 8, 1, '#ff7a5a');
        if (at(ground, c, r + 1) !== '^') px(g, x, y + 6, 8, 2, '#7a2a1a');
        break;
      case 'fence':
        var horiz = at(ground, c - 1, r) === '|' || at(ground, c + 1, r) === '|';
        if (horiz) {
          px(g, x, y + 2, 8, 1, '#c89050'); px(g, x, y + 5, 8, 1, '#c89050');
          px(g, x + 1, y + 1, 2, 6, '#8a5a30'); px(g, x + 1, y + 1, 2, 1, '#e0b070');
        } else {
          px(g, x + 3, y, 2, 8, '#8a5a30'); px(g, x + 2, y + 2, 4, 1, '#c89050'); px(g, x + 2, y + 6, 4, 1, '#c89050');
        }
        break;
      case 'tower':
        var stripe = Math.floor(r / 2) % 2 === 0;
        px(g, x, y, 8, 8, stripe ? '#f4f4f4' : '#e84a4a');
        if (at(ground, c + 1, r) !== 'L' && at(ground, c + 1, r) !== 'D') px(g, x + 6, y, 2, 8, stripe ? '#c8c8d0' : '#b83a3a');
        if (at(ground, c - 1, r) !== 'L' && at(ground, c - 1, r) !== 'D') px(g, x, y, 1, 8, stripe ? '#ffffff' : '#ff7a7a');
        if (at(ground, c, r - 1) !== 'L') { px(g, x, y, 8, 3, '#2a2a3a'); px(g, x + 1, y + 1, 6, 1, '#ffe066'); }
        break;
      case 'barrel':
        px(g, x + 1, y + 1, 6, 7, '#3a2410'); px(g, x + 2, y + 1, 4, 7, '#a8743a'); px(g, x + 1, y + 3, 6, 1, '#5a5a66'); px(g, x + 1, y + 6, 6, 1, '#5a5a66');
        break;
      // ---- chapter 2
      case 'stall':                                   // counter + striped awning (stripes run on across stall tiles)
        var aw = AWNING[(Math.floor(c / 4) + r) % AWNING.length];
        px(g, x, y + 4, 8, 4, '#8a5a30'); px(g, x, y + 4, 8, 1, '#c89050'); px(g, x, y + 7, 8, 1, '#5a3a1a');
        for (i = 0; i < 8; i++) px(g, x + i, y, 1, 3, ((c * 8 + i) >> 1) & 1 ? aw : '#f4f4f4');
        px(g, x, y + 3, 8, 1, U.shadeColor(aw, -0.35));
        if (n & 1) px(g, x + 1, y + 5, 2, 1, GOODS[n % GOODS.length]);
        if (n & 2) px(g, x + 4, y + 5, 2, 1, GOODS[(n >> 3) % GOODS.length]);
        break;
      case 'scrap':
        disc(g, x + 4, y + 4.5, 4.6, '#2a2a30'); disc(g, x + 4, y + 4.5, 3.8, '#6a6e76');
        px(g, x + 1 + (n & 3), y + 2, 3, 1, '#a8643a');
        px(g, x + 2, y + 4 + ((n >> 2) & 1), 4, 1, '#3a3e44');
        px(g, x + 5 - ((n >> 3) & 1), y + 1, 1, 4, '#c8d0d8');
        if (n & 16) { px(g, x + 1, y + 5, 3, 3, '#2a2a30'); px(g, x + 2, y + 6, 1, 1, '#8a8e96'); }
        break;
      case 'roof2':
        px(g, x, y, 8, 8, '#3a6ad2'); px(g, x, y + 2, 8, 1, '#2a4aa8'); px(g, x, y + 5, 8, 1, '#2a4aa8');
        px(g, x + ((r & 1) ? 1 : 5), y, 1, 2, '#2a4aa8'); px(g, x + ((r & 1) ? 5 : 1), y + 3, 1, 2, '#2a4aa8');
        if (at(ground, c, r - 1) !== 'A') px(g, x, y, 8, 1, '#6a9aff');
        if (at(ground, c, r + 1) !== 'A') px(g, x, y + 6, 8, 2, '#1a2a6a');
        break;
      case 'fountain':
        px(g, x, y, 8, 8, '#3fc4d8');
        px(g, x + 1 + (n & 3), y + 2 + ((n >> 2) & 3), 2, 1, '#9fe8fa');
        if (at(ground, c, r - 1) !== 'F') { px(g, x, y, 8, 2, '#c8c8d0'); px(g, x, y, 8, 1, '#e8e8f0'); }
        if (at(ground, c, r + 1) !== 'F') px(g, x, y + 6, 8, 2, '#8a8a96');
        if (at(ground, c - 1, r) !== 'F') px(g, x, y, 2, 8, '#a8a8b4');
        if (at(ground, c + 1, r) !== 'F') px(g, x + 6, y, 2, 8, '#8a8a96');
        if (at(ground, c - 1, r) === 'F' && at(ground, c, r - 1) === 'F') {     // spout in the middle of the basin
          px(g, x - 2, y - 2, 4, 4, '#8a8a96'); px(g, x - 1, y - 5, 2, 4, '#c8c8d0'); px(g, x - 2, y - 6, 4, 1, '#dff8ff');
        }
        break;
      case 'lamp':
        px(g, x + 3, y + 1, 2, 7, '#2a2a3a'); px(g, x + 2, y + 7, 4, 1, '#1a1a24');
        px(g, x + 1, y - 3, 6, 1, '#2a2a3a'); px(g, x + 2, y - 2, 4, 3, '#ffe066'); px(g, x + 2, y - 2, 1, 1, '#fff6c8');
        break;
      case 'boat':
        px(g, x, y + 1, 8, 6, '#3a2410'); px(g, x, y + 2, 8, 4, '#8a5a30'); px(g, x, y + 3, 8, 1, '#6a4222');
        if (n & 1) px(g, x + 3, y + 2, 2, 4, '#c89050');
        if (at(ground, c - 1, r) !== 'U') { px(g, x, y + 1, 2, 1, C.sand[0]); px(g, x, y + 6, 2, 1, C.sand[0]); px(g, x + 1, y + 2, 1, 4, '#3a2410'); }
        if (at(ground, c + 1, r) !== 'U') px(g, x + 7, y + 1, 1, 6, '#3a2410');
        break;
      case 'gate':
        for (var gy2 = 0; gy2 < 8; gy2++) {
          for (var gx2 = 0; gx2 < 8; gx2++) px(g, x + gx2, y + gy2, 1, 1, ((c * 8 + gx2 + r * 8 + gy2) >> 2) & 1 ? '#ffcc33' : '#1a1a1a');
        }
        px(g, x, y, 8, 1, '#6a6a76'); px(g, x, y + 7, 8, 1, '#3a3a44');
        break;
      case 'steel':
        px(g, x, y, 8, 8, '#3a3e4a'); px(g, x + 1, y, 1, 8, '#2a2e38'); px(g, x + 5, y, 1, 8, '#2a2e38'); px(g, x + 2, y, 1, 8, '#4a4e5a');
        if (at(ground, c, r - 1) !== 'E') px(g, x, y, 8, 1, '#6a6e7a');
        if (at(ground, c, r + 1) !== 'E' && at(ground, c, r + 1) !== 'D') px(g, x, y + 6, 8, 2, '#1a1c24');
        break;
      case 'stack':
        px(g, x, y, 8, 8, '#3a2410'); px(g, x + 1, y + 1, 6, 6, '#a8743a');
        px(g, x + 1, y + 1, 6, 1, '#c89050'); px(g, x + 1, y + 4, 6, 1, '#7a5028'); px(g, x + 3, y + 1, 1, 6, '#7a5028');
        break;
      case 'switch': case 'switchon':
        var on = k === 'switchon';
        px(g, x + 1, y + 1, 6, 6, '#3a3a44'); px(g, x + 1, y + 1, 6, 1, '#7a7a86');
        disc(g, x + 4, y + 4, 2.2, on ? '#7a1a1a' : '#ff3a3a');
        if (!on) px(g, x + 3, y + 3, 1, 1, '#ffb0b0');
        px(g, x + 6, y + 6, 1, 1, on ? '#7dff9a' : '#ffcc33');
        break;
      default:
        hook('paintObject', g, k, x, y, { n: n, ground: ground, c: c, r: r });
    }
  }
  var AWNING = ['#e84a4a', '#3a8ad2', '#4aa84a', '#f5b52e'];
  var GOODS = ['#ff4a5a', '#ff9a3c', '#9fc4dc', '#7fd65a', '#ffe066'];

  function paintMap(canvas, frame) {
    var g = canvas.getContext('2d'), ground = L.ground, r, c;
    for (r = 0; r < L.H; r++) {
      for (c = 0; c < COLS; c++) {
        var ch = ground[r][c], k = TILES[ch] ? TILES[ch].k : 'grass';
        var base = OBJECTS[k] ? baseUnder(ground, c, r) : ch;
        paintGround(g, base, c * TILE, r * TILE, AD.hash(c, r, 11), frame, ground, c, r);
      }
    }
    for (r = 0; r < L.H; r++) for (c = 0; c < COLS; c++) paintObject(g, ground[r][c], c * TILE, r * TILE, AD.hash(c, r, 11), ground, c, r);
  }
  function repaintCell(c, r) {
    for (var f = 0; f < 2; f++) {
      var g = L.canvases[f].getContext('2d'), ch = L.ground[r][c], k = TILES[ch] ? TILES[ch].k : 'grass';
      paintGround(g, OBJECTS[k] ? baseUnder(L.ground, c, r) : ch, c * TILE, r * TILE, AD.hash(c, r, 11), f, L.ground, c, r);
      paintObject(g, ch, c * TILE, r * TILE, AD.hash(c, r, 11), L.ground, c, r);
    }
  }

  // ------------------------------------------------------------------ level state
  var L = null;

  function load(id) {
    var def = AD.QLEVELS[id] || AD.QLEVELS['1-1'];
    var H = def.map.length, ground = [], grid = [], spawns = [], r, c;
    for (r = 0; r < H; r++) {
      var row = def.map[r], gr = [];
      for (c = 0; c < COLS; c++) {
        var ch = row.charAt(c) || '#';
        if (TILES[ch]) gr.push(ch);
        else { spawns.push({ ch: ch, c: c, r: r }); gr.push(null); }
      }
      ground.push(gr);
    }
    // entity cells get the ground next to them (left, right, above, below, else the level ground)
    for (r = 0; r < H; r++) {
      for (c = 0; c < COLS; c++) {
        if (ground[r][c] !== null) continue;
        var cand = [at(ground, c - 1, r), at(ground, c + 1, r), at(ground, c, r - 1), at(ground, c, r + 1)], pick = def.ground || '.';
        for (var k = 0; k < 4; k++) if (cand[k] && GROUNDISH[cand[k]]) { pick = cand[k]; break; }
        ground[r][c] = pick;
      }
    }
    for (r = 0; r < H; r++) grid.push(ground[r].slice());

    var st = AD.heroStats(AD.qsave ? AD.qsave.data : null);
    L = AD.land = {
      id: def.id, def: def, H: H, ground: ground, grid: grid, canvases: [], waterFrame: 0,
      stats: st, hero: null, enemies: [], shots: [], bullets: [], pickups: [], crates: [], npcs: [],
      coins: 0, coinTotal: 0, itemsGot: 0, time: 0, state: 'play', stateT: 0, lost: 0,
      events: (def.events || []).map(function (e) { return { row: e.row, say: e.say, hint: e.hint, sub: e.sub, unless: e.unless, fired: false }; }),
      hint: null, toast: null, banner: 2.6, boss: null, bossStarted: false, bossDone: false, goalCell: null,
      paused: false, camLock: null, finished: false
    };
    var start = { x: 120, y: (H - 4) * TILE };
    for (var i = 0; i < spawns.length; i++) {
      var s = spawns[i], x = s.c * TILE + 4, y = s.r * TILE + 4;
      switch (s.ch) {
        case 'S': start = { x: x, y: y + 2 }; break;
        case 'c': addEnemy('crab', x, y); break;
        case 'g': addEnemy('gull', x, y); break;
        case 'r': addEnemy('bot', x, y); break;
        case 'd': addEnemy('drone', x, y); break;
        case 'v': addEnemy('rat', x, y); break;
        case 'b': addEnemy('magnet', x, y); break;
        case 'u': addEnemy('cannon', x, y); break;
        case '$': addPickup('coin', x, y); L.coinTotal += 1; break;
        case '@': for (var p = 0; p < 5; p++) addPickup('coin', x + (p % 3) * 3 - 3, y + Math.floor(p / 3) * 3 - 2); L.coinTotal += 5; break;
        case 'h': addPickup('heart', x, y); break;
        case 'x': L.crates.push({ c: s.c, r: s.r, x: x, y: y, hp: 2, flash: 0 }); L.grid[s.r][s.c] = 'X'; L.coinTotal += 3; break;
        default:
          var m = def.marks && def.marks[s.ch];
          if (m && m.npc) {
            L.npcs.push({ id: m.npc, x: x, y: y + 3, say: m.say || null, talked: !m.say, dir: 0, c: s.c, r: s.r });
            L.grid[s.r][s.c] = 'N';
          } else if (m && m.item) addPickup('item', x, y, m.item);
          else hook('spawn', s, x, y, m);
      }
    }
    for (r = 0; r < H; r++) for (c = 0; c < COLS; c++) if (ground[r][c] === 'G') L.goalCell = { c: c, r: r };
    // chapter 2 bits: red buttons that open the striped gates, lamp posts that light up the night
    L.switches = []; L.gates = []; L.lamps = []; L.switchOn = false; L.pullX = 0; L.pullY = 0; L.pushX = 0; L.pushY = 0;
    for (r = 0; r < H; r++) {
      for (c = 0; c < COLS; c++) {
        var gc = ground[r][c];
        if (gc === 'K') L.switches.push({ c: c, r: r });
        else if (gc === 'Z') L.gates.push({ c: c, r: r, under: baseUnder(ground, c, r) });
        else if (gc === 'Y') L.lamps.push({ x: c * TILE + 4, y: r * TILE });
      }
    }
    L.hero = { x: start.x, y: start.y, vx: 0, vy: 0, kx: 0, ky: 0, w: 7, h: 5, dir: 1, anim: 0, hp: st.hearts, maxHp: st.hearts,
      iframes: 0, fireCd: 0.4, flash: 0, shootDir: -1, shootT: 0 };
    hook('load', L, def);
    for (var f = 0; f < 2; f++) { L.canvases.push(U.makeCanvas(COLS * TILE, H * TILE)); paintMap(L.canvases[f], f); }
    return L;
  }

  // ------------------------------------------------------------------ collisions
  function blocked(c, r, fly) {
    if (c < 0 || c >= COLS || r < 0 || r >= L.H) return true;
    if (fly) return false;
    var t = TILES[L.grid[r][c]];
    return !t || !t.walk;
  }
  function hitsSolid(x, y, w, h, fly) {
    var c0 = Math.floor((x - w / 2) / TILE), c1 = Math.floor((x + w / 2 - 0.01) / TILE);
    var r0 = Math.floor((y - h / 2) / TILE), r1 = Math.floor((y + h / 2 - 0.01) / TILE);
    for (var r = r0; r <= r1; r++) for (var c = c0; c <= c1; c++) if (blocked(c, r, fly)) return true;
    return false;
  }
  function moveBox(e, dx, dy, assist) {
    var n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 3)), sx = dx / n, sy = dy / n, hx = false, hy = false;
    for (var i = 0; i < n; i++) {
      if (sx) { e.x += sx; if (hitsSolid(e.x, e.y, e.w, e.h, e.fly)) { e.x -= sx; hx = true; sx = 0; } }
      if (sy) {
        e.y += sy;
        if (hitsSolid(e.x, e.y, e.w, e.h, e.fly)) {
          e.y -= sy; hy = true;
          // corner assist: slide around a corner when only a pixel or three is in the way
          if (assist && Math.abs(dx) < Math.abs(dy)) {
            for (var k = 1; k <= 4; k++) {
              if (!hitsSolid(e.x - k, e.y + sy, e.w, e.h)) { e.x -= 1; break; }
              if (!hitsSolid(e.x + k, e.y + sy, e.w, e.h)) { e.x += 1; break; }
            }
          }
          sy = 0;
        }
      }
    }
    return { hitX: hx, hitY: hy };
  }
  function shotBlocked(x, y) {
    var c = Math.floor(x / TILE), r = Math.floor(y / TILE);
    if (c < 0 || c >= COLS || r < 0 || r >= L.H) return true;
    var t = TILES[L.grid[r][c]];
    return !t || !t.shot;
  }
  function lineClear(x0, y0, x1, y1, skipEnd) {
    var dx = x1 - x0, dy = y1 - y0, d = Math.sqrt(dx * dx + dy * dy), n = Math.ceil(d / 4);
    for (var i = 1; i < n; i++) {
      if (skipEnd && i * 4 > d - skipEnd) break;
      if (shotBlocked(x0 + dx * i / n, y0 + dy * i / n)) return false;
    }
    return true;
  }
  function near(a, b, dist) { var dx = a.x - b.x, dy = a.y - b.y; return dx * dx + dy * dy < dist * dist; }

  // ------------------------------------------------------------------ creatures
  var FOES = {
    crab: { hp: 2, w: 10, h: 7, coins: [1, 2], sprite: 'q_crab', color: '#ff6a3c' },
    gull: { hp: 1, w: 10, h: 7, coins: [1, 1], sprite: 'q_gull', color: '#ffffff', fly: true },
    bot: { hp: 4, w: 11, h: 8, coins: [2, 3], sprite: 'q_bot', color: '#8a9aaa' },
    drone: { hp: 2, w: 10, h: 8, coins: [1, 2], sprite: 'q_drone', color: '#c8a0e0', fly: true },
    clawdia: { hp: 36, w: 30, h: 16, coins: [0, 0], sprite: 'q_clawdia', color: '#b8c4d0', boss: true, name: 'CLAWDIA' },
    // chapter 2
    rat: { hp: 1, w: 9, h: 6, coins: [1, 1], sprite: 'q_rat', color: '#9aa4ae' },
    magnet: { hp: 3, w: 11, h: 10, coins: [2, 3], sprite: 'q_magnet', color: '#e84a5a' },
    cannon: { hp: 5, w: 11, h: 9, coins: [3, 4], sprite: 'q_cannon', color: '#7a7a86' },
    anchorbot: { hp: 70, w: 28, h: 20, coins: [0, 0], sprite: 'q_anchorbot', color: '#8a96a3', boss: true, name: 'ANCHORBOT 3000' }
  };

  function addEnemy(type, x, y) {
    var d = FOES[type];
    var e = { type: type, def: d, x: x, y: y, hx: x, hy: y, vx: 0, vy: 0, w: d.w, h: d.h, hp: d.hp, maxHp: d.hp,
      t: rnd() * 3, state: 'idle', st: rnd() * 1.5, flash: 0, dead: false, fly: !!d.fly, face: rnd() < 0.5 ? -1 : 1,
      awake: false, cd: 1 + rnd() * 1.5 };
    L.enemies.push(e);
    return e;
  }

  function bullet(x, y, a, speed, color) {
    L.bullets.push({ x: x, y: y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 4, color: color || '#ff5ad0' });
    sfx('eshot');
  }

  function hurtHero(fromX, fromY) {
    var h = L.hero;
    if (h.iframes > 0 || L.state !== 'play') return;
    h.hp -= 1; L.lost++;
    h.iframes = 1.1; h.flash = 0.15;
    var dx = h.x - fromX, dy = h.y - fromY, d = Math.sqrt(dx * dx + dy * dy) || 1;
    h.kx = dx / d * 150; h.ky = dy / d * 150;
    fx('shake', 3, 0.25); fx('flash', '#ff2040', 0.15, 0.25);
    fx('burst', h.x, h.y - 6, { count: 10, colors: ['#ff6a5a', '#ffd0a0', '#ffffff'], speed: 70, life: 0.35, size: 1 });
    sfx('hurt');
    if (h.hp <= 0) { L.state = 'down'; L.stateT = 0; AD.input.joystickEnabled = false; sfx('lose'); fx('shake', 5, 0.5); }
  }

  function killEnemy(e) {
    e.dead = true;
    var d = e.def, n = d.coins[0] + Math.floor(rnd() * (d.coins[1] - d.coins[0] + 1));
    for (var i = 0; i < n; i++) addPickup('coin', e.x, e.y, null, (rnd() - 0.5) * 90, -20 - rnd() * 50);
    if (AD.fx && AD.fx.explosion) AD.fx.explosion(e.x, e.y, d.boss ? 3 : 1, d.color);
    fx('shake', d.boss ? 6 : 1.2, d.boss ? 0.6 : 0.1);
    sfx('explode');
    hook('killed', e);
  }

  function hurtEnemy(e, dmg) {
    if (e.dead || e.inv) return;
    e.hp -= dmg * (e.stunned ? 2 : 1);
    e.flash = 0.1;
    sfx('hit');
    if (e.hp <= 0) killEnemy(e);
  }

  function updateEnemy(e, dt) {
    var h = L.hero, dx = h.x - e.x, dy = h.y - e.y, dist = Math.sqrt(dx * dx + dy * dy) || 1;
    e.t += dt; e.st -= dt; e.cd -= dt;
    if (e.flash > 0) e.flash -= dt;
    var ang = Math.atan2(dy, dx);
    switch (e.type) {
      case 'crab':
        if (e.state === 'chase') {
          e.vx = Math.cos(ang) * 38; e.vy = Math.sin(ang) * 38;
          if (e.st <= 0) { e.state = 'rest'; e.st = 0.6; }
        } else if (e.state === 'rest') {
          e.vx = 0; e.vy = 0;
          if (e.st <= 0) { e.state = 'idle'; e.st = 1 + rnd(); }
        } else {
          e.vx = e.face * 18; e.vy = 0;
          if (e.st <= 0) { e.face = -e.face; e.st = 1.2 + rnd() * 1.4; }
          if (dist < 72) { e.state = 'chase'; e.st = 1.3; }
        }
        var hit = moveBox(e, e.vx * dt, e.vy * dt);
        if (hit.hitX) e.face = -e.face;
        break;
      case 'gull':
        if (e.state === 'dive') {
          e.x += e.vx * dt; e.y += e.vy * dt;
          if (e.st <= 0) { e.state = 'back'; e.st = 1.4; }
        } else {
          var tx = e.hx + Math.cos(e.t * 1.6) * 18, ty = e.hy + Math.sin(e.t * 1.6) * 10;
          if (e.state === 'back' && e.st <= 0) e.state = 'idle';
          e.x += (tx - e.x) * Math.min(1, dt * 2.5); e.y += (ty - e.y) * Math.min(1, dt * 2.5);
          if (e.state === 'idle' && dist < 84 && e.cd <= 0) {
            e.state = 'dive'; e.st = 0.9; e.cd = 2.6;
            e.vx = Math.cos(ang) * 100; e.vy = Math.sin(ang) * 100;
          }
        }
        e.face = e.vx >= 0 ? 1 : -1;
        e.x = U.clamp(e.x, 6, 234);
        break;
      case 'bot':
        if (e.state === 'aim') {
          e.vx = 0; e.vy = 0;
          if (e.st <= 0) {
            for (var b = -1; b <= 1; b++) bullet(e.x, e.y - 3, ang + b * 0.28, 62, '#ff5a5a');
            e.state = 'idle'; e.cd = 2.2 + rnd() * 0.6;
          }
        } else {
          if (dist < 130) { e.vx = Math.cos(ang) * 15; e.vy = Math.sin(ang) * 15; } else { e.vx = 0; e.vy = 0; }
          if (dist < 125 && e.cd <= 0 && lineClear(e.x, e.y - 3, h.x, h.y - 5)) { e.state = 'aim'; e.st = 0.45; }
        }
        moveBox(e, e.vx * dt, e.vy * dt);
        e.face = dx >= 0 ? 1 : -1;
        break;
      case 'drone':
        var want = 72, side = Math.sin(e.t * 0.9) * 40;
        var gx = h.x - Math.cos(ang) * want + Math.cos(ang + Math.PI / 2) * side;
        var gy = h.y - Math.sin(ang) * want + Math.sin(ang + Math.PI / 2) * side;
        e.x += U.clamp(gx - e.x, -45 * dt, 45 * dt); e.y += U.clamp(gy - e.y, -45 * dt, 45 * dt);
        e.x = U.clamp(e.x, 8, 232);
        if (e.cd <= 0 && dist < 140) { bullet(e.x, e.y, ang, 76, '#ff7ab6'); e.cd = 1.8 + rnd() * 0.5; }
        e.face = dx >= 0 ? 1 : -1;
        break;
      case 'clawdia':
        updateBoss(e, dt, dx, dy, dist, ang);
        break;
      case 'rat':                                     // robo-rat: scurries at you in zig-zags
        if (dist < 110) {
          var zig = Math.sin(e.t * 9 + e.hx) * 0.9;
          e.vx = Math.cos(ang + zig) * 56; e.vy = Math.sin(ang + zig) * 56;
        } else {
          e.vx = e.face * 20; e.vy = 0;
          if (e.st <= 0) { e.face = -e.face; e.st = 0.8 + rnd(); }
        }
        if (moveBox(e, e.vx * dt, e.vy * dt).hitX && dist >= 110) e.face = -e.face;
        if (e.vx) e.face = e.vx > 0 ? 1 : -1;
        break;
      case 'magnet':                                  // magna-bot: plods closer and pulls the hero in with its magnet
        if (dist < 150) { e.vx = Math.cos(ang) * 13; e.vy = Math.sin(ang) * 13; } else { e.vx = 0; e.vy = 0; }
        moveBox(e, e.vx * dt, e.vy * dt);
        e.pulling = dist < 96 && lineClear(e.x, e.y, h.x, h.y - 4);
        if (e.pulling) { L.pullX -= dx / dist * 34; L.pullY -= dy / dist * 34; }
        e.face = dx >= 0 ? 1 : -1;
        break;
      case 'cannon':                                  // dock cannon: 4 shots in a cross, turning 45 degrees each time
        e.vx = 0; e.vy = 0;
        e.warn = e.cd < 0.4;
        if (e.cd <= 0) {
          if (dist < 170) {
            var base = (e.shots || 0) % 2 ? Math.PI / 4 : 0;
            for (var q = 0; q < 4; q++) bullet(e.x, e.y - 2, base + q * Math.PI / 2, 58, '#ffb020');
            e.shots = (e.shots || 0) + 1;
          }
          e.cd = 1.7;
        }
        break;
      case 'anchorbot':
        updateAnchorbot(e, dt, dx, dy, dist, ang);
        break;
      default:                                        // chapter 3+ creatures bring their own update (land3.js)
        if (e.def.update) e.def.update(e, dt, dx, dy, dist, ang);
    }
    // contact
    if (!e.dead && !e.def.noContact && e.state !== 'enter' && Math.abs(dx) * 2 < e.w + h.w && Math.abs((h.y - 4) - e.y) * 2 < e.h + h.h + 6) hurtHero(e.x, e.y);
  }

  // Clawdia: patrol + fans of bullets, wind-up charge, stunned after a charge (double damage), enraged below 50%
  function updateBoss(e, dt, dx, dy, dist, ang) {
    var g = L.def.goal, top = 9 * TILE, bottom = (g.gateRow - 2) * TILE, enraged = e.hp < e.maxHp / 2;
    e.stunned = e.state === 'stun';
    switch (e.state) {
      case 'enter':
        e.inv = true;
        e.y += 40 * dt;
        if (e.y >= g.y) { e.y = g.y; e.state = 'patrol'; e.st = 4.5; e.inv = false; e.face = 1; }
        break;
      case 'patrol':
        e.x += e.face * (enraged ? 42 : 30) * dt;
        if (e.x > 196) { e.x = 196; e.face = -1; }
        if (e.x < 44) { e.x = 44; e.face = 1; }
        e.y += (g.y - e.y) * Math.min(1, dt * 2);
        if (e.cd <= 0) {
          var n = enraged ? 7 : 5;
          for (var i = 0; i < n; i++) bullet(e.x, e.y + 4, ang + (i - (n - 1) / 2) * 0.22, 66, '#ff5a5a');
          e.cd = enraged ? 1.5 : 2.0;
        }
        if (enraged && (e.ring || 0) <= 0) {
          for (var k = 0; k < 10; k++) bullet(e.x, e.y, k / 10 * Math.PI * 2 + e.t, 52, '#ffb020');
          e.ring = 4.2;
        }
        e.ring = (e.ring || 3) - dt;
        if (enraged && (e.spawnT || 0) <= 0) {
          var alive = 0;
          for (var m = 0; m < L.enemies.length; m++) if (!L.enemies[m].dead && L.enemies[m].type === 'crab') alive++;
          if (alive < 4) { addEnemy('crab', e.x - 20, e.y + 12).awake = true; addEnemy('crab', e.x + 20, e.y + 12).awake = true; }
          e.spawnT = 8;
        }
        e.spawnT = (e.spawnT || 6) - dt;
        if (e.st <= 0) { e.state = 'windup'; e.st = 0.7; sfx('boss'); }
        break;
      case 'windup':
        e.shake = Math.sin(e.t * 60) * 1.5;
        if (e.st <= 0) {
          e.state = 'charge'; e.st = 1.2; e.shake = 0;
          var a = Math.atan2(L.hero.y - e.y, L.hero.x - e.x);
          e.vx = Math.cos(a) * 150; e.vy = Math.sin(a) * 150;
        }
        break;
      case 'charge':
        e.x += e.vx * dt; e.y += e.vy * dt;
        var wall = e.x < 30 || e.x > 210 || e.y < top || e.y > bottom;
        e.x = U.clamp(e.x, 30, 210); e.y = U.clamp(e.y, top, bottom);
        if (wall || e.st <= 0) { e.state = 'stun'; e.st = 1.1; fx('shake', 4, 0.3); sfx('explode', { vol: 0.5 }); }
        break;
      case 'stun':
        if (e.st <= 0) { e.state = 'patrol'; e.st = 4 + rnd() * 2; }
        break;
    }
  }

  // Anchorbot 3000: plods after you swinging its anchor and fires its chest cannon, then throws the anchor (it
  // flies back like a boomerang) and is TIRED for a moment (double damage). Angry below 50%: faster anchor,
  // 5-way cannon, robo-rats, and the thrown anchor SLAMS down at the far end with a ring of shots.
  // (Made harder on 2026-10-06: more HP, faster swings and walking, shorter rests.)
  function updateAnchorbot(e, dt, dx, dy, dist, ang) {
    var g = L.def.goal, h = L.hero, enraged = e.hp < e.maxHp / 2;
    var top = ((g.top || 2) + 2) * TILE, bottom = (g.gateRow - 3) * TILE;
    e.stunned = e.state === 'tired';
    if (!e.anchor) e.anchor = { state: 'orbit', a: 0, x: e.x, y: e.y, vx: 0, vy: 0, t: 0 };
    var an = e.anchor;
    if (an.state === 'orbit') {
      an.a += dt * (enraged ? 3.9 : 2.8);
      an.x = e.x + Math.cos(an.a) * 30; an.y = e.y + 2 + Math.sin(an.a) * 22;
    } else if (an.state === 'out') {
      an.t -= dt;
      an.x += an.vx * dt; an.y += an.vy * dt;
      if (an.t <= 0 || shotBlocked(an.x, an.y)) {
        an.state = 'back';
        if (enraged) {                                // CLANG! a ring of shots where the anchor lands
          for (var q = 0; q < 8; q++) bullet(an.x, an.y, q / 8 * Math.PI * 2 + e.t, 56, '#ffb020');
          fx('shake', 3, 0.25);
          fx('text', an.x, an.y - 10, 'CLANG!', '#ffb020', {});
        }
      }
    } else {
      var bx = e.x - an.x, by = e.y - an.y, bd = Math.sqrt(bx * bx + by * by) || 1;
      an.x += bx / bd * 180 * dt; an.y += by / bd * 180 * dt;
      if (bd < 14) { an.state = 'orbit'; an.a = Math.atan2(an.y - e.y, an.x - e.x); e.state = 'tired'; e.st = 1.05; sfx('explode', { vol: 0.4 }); }
    }
    if (e.state !== 'enter' && Math.abs(an.x - h.x) < 8 && Math.abs(an.y - (h.y - 4)) < 8) hurtHero(an.x, an.y);
    switch (e.state) {
      case 'enter':
        e.inv = true;
        e.y += 34 * dt;
        if (e.y >= g.y) { e.y = g.y; e.state = 'walk'; e.st = 5; e.inv = false; e.cd = 1.5; }
        break;
      case 'walk':
        var sp = enraged ? 32 : 22;
        e.x = U.clamp(e.x + Math.cos(ang) * sp * dt, 44, 196);
        e.y = U.clamp(e.y + Math.sin(ang) * sp * dt, top, bottom);
        e.face = dx >= 0 ? 1 : -1;
        if (e.cd <= 0) {
          var n = enraged ? 5 : 3;
          for (var i = 0; i < n; i++) bullet(e.x, e.y + 4, ang + (i - (n - 1) / 2) * 0.26, 72, '#ff5a5a');
          e.cd = enraged ? 1.3 : 1.9;
        }
        if (enraged) {
          e.spawnT = (e.spawnT === undefined ? 4 : e.spawnT) - dt;
          if (e.spawnT <= 0) {
            var alive = 0;
            for (var m = 0; m < L.enemies.length; m++) if (!L.enemies[m].dead && L.enemies[m].type === 'rat') alive++;
            if (alive < 4) { addEnemy('rat', e.x - 22, e.y + 14).awake = true; addEnemy('rat', e.x + 22, e.y + 14).awake = true; }
            e.spawnT = 9;
          }
        }
        if (e.st <= 0) { e.state = 'windup'; e.st = 0.6; sfx('boss'); }
        break;
      case 'windup':
        e.shake = Math.sin(e.t * 60) * 1.5;
        if (e.st <= 0) {
          var ta = Math.atan2(h.y - 4 - an.y, h.x - an.x);
          e.shake = 0; e.state = 'throw';
          an.state = 'out'; an.t = 0.9; an.vx = Math.cos(ta) * 170; an.vy = Math.sin(ta) * 170;
        }
        break;
      case 'tired':
        if (e.st <= 0) { e.state = 'walk'; e.st = 3.8 + rnd() * 1.6; }
        break;
    }
  }

  // ------------------------------------------------------------------ pickups
  function addPickup(type, x, y, item, vx, vy) {
    var p = { type: type, x: x, y: y, vx: vx || 0, vy: vy || 0, t: rnd() * 2, item: item || null, dead: false, pop: vx !== undefined ? 0.5 : 0 };
    L.pickups.push(p);
    return p;
  }

  function updatePickups(dt) {
    var h = L.hero, st = L.stats;
    for (var i = 0; i < L.pickups.length; i++) {
      var p = L.pickups[i];
      if (p.dead) continue;
      p.t += dt;
      if (p.pop > 0) { p.pop -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy = p.vy * 0.9 + 60 * dt; continue; }
      var dx = h.x - p.x, dy = (h.y - 4) - p.y, d = Math.sqrt(dx * dx + dy * dy);
      if ((p.type === 'coin' || p.mag) && d < st.magnet && d > 1) { p.x += dx / d * 110 * dt; p.y += dy / d * 110 * dt; }
      if (d < 9) {
        p.dead = true;
        if (p.type === 'coin') { L.coins++; sfx('coin'); }
        else if (p.type === 'heart') {
          if (h.hp < h.maxHp) h.hp++; else L.coins += 3;
          sfx('item'); fx('text', p.x, p.y - 8, '+1 HEART', '#ff6a8a', {});
        } else if (p.type === 'item') collectItem(p);
        else hook('pickup', p);                       // chapter 3: bolts...
      }
    }
  }

  // story item sprite on the map: 'q_part_<id>' if painted (suit parts), else the map page
  function itemSprite(id) { return AD.sprites.has('q_part_' + id) ? 'q_part_' + id : 'q_page'; }

  function collectItem(p) {
    var g = L.def.goal;
    L.itemsGot++;
    sfx('item');
    fx('burst', p.x, p.y, { count: 22, colors: ['#ffe066', '#ffffff', '#f2e0b4'], speed: 80, life: 0.6, size: 1 });
    fx('flash', '#ffffff', 0.15, 0.2);
    L.toast = { title: (g.label || 'ITEM') + ' ' + L.itemsGot + '/' + (g.need || 1), t: 2.4, icon: itemSprite(p.item) };
    if (g.type === 'collect' && L.itemsGot >= g.need) win();
  }

  // ------------------------------------------------------------------ crates + shots
  function crateAtCell(c, r) {
    for (var i = 0; i < L.crates.length; i++) if (!L.crates[i].dead && L.crates[i].c === c && L.crates[i].r === r) return L.crates[i];
    return null;
  }
  function hitCrate(cr, dmg) {
    cr.hp -= dmg; cr.flash = 0.1;
    sfx('hit');
    if (cr.hp > 0) return;
    cr.dead = true;
    L.grid[cr.r][cr.c] = L.ground[cr.r][cr.c];
    fx('debris', cr.x, cr.y, '#a8743a', 8);
    var n = 2 + Math.floor(rnd() * 3);
    for (var i = 0; i < n; i++) addPickup('coin', cr.x, cr.y, null, (rnd() - 0.5) * 80, -10 - rnd() * 40);
    if (rnd() < 0.15) addPickup('heart', cr.x, cr.y, null, 0, -30);
    sfx('explode', { vol: 0.4 });
  }

  function findTarget() {
    var h = L.hero, best = null, bd = L.stats.range * L.stats.range, sx = h.x, sy = h.y - 6, i;
    for (i = 0; i < L.enemies.length; i++) {
      var e = L.enemies[i];
      if (e.dead || !e.awake || e.inv) continue;
      var dx = e.x - sx, dy = e.y - sy, d2 = dx * dx + dy * dy;
      if (d2 < bd && lineClear(sx, sy, e.x, e.y)) { best = e; bd = d2; }
    }
    if (best) return best;
    bd = 64 * 64;
    for (i = 0; i < L.crates.length; i++) {
      var cr = L.crates[i];
      if (cr.dead) continue;
      var cx = cr.x - sx, cy = cr.y - sy, c2 = cx * cx + cy * cy;
      if (c2 < bd && lineClear(sx, sy, cr.x, cr.y, 6)) { best = cr; bd = c2; }
    }
    if (L.targets) {                                  // chapter 3: other things worth a bubble (light crystals...)
      for (i = 0; i < L.targets.length; i++) {
        var tg = L.targets[i];
        if (tg.dead) continue;
        var tx = tg.x - sx, ty = tg.y - sy, t2 = tx * tx + ty * ty;
        if (t2 < bd && lineClear(sx, sy, tg.x, tg.y, 6)) { best = tg; bd = t2; }
      }
    }
    return best;
  }

  function updateHero(dt) {
    var h = L.hero, j = AD.input.joy, swim = !!L.swim;              // swimming (chapter 3): slower, floaty
    var sp = L.stats.speed * (swim ? 0.82 : 1), k = Math.min(1, dt * (swim ? 3.2 : 14));
    h.vx += (j.x * sp - h.vx) * k; h.vy += (j.y * sp - h.vy) * k;
    h.kx *= Math.exp(-dt * 9); h.ky *= Math.exp(-dt * 9);
    // + magna-bot pull (last frame) + water currents (this frame, land3.js)
    moveBox(h, (h.vx + h.kx + L.pullX + L.pushX) * dt, (h.vy + h.ky + L.pullY + L.pushY) * dt, true);
    L.pullX = 0; L.pullY = 0; L.pushX = 0; L.pushY = 0;
    var moving = Math.abs(h.vx) + Math.abs(h.vy) > 10;
    if (j.mag > 0.2) h.dir = Math.abs(j.x) > Math.abs(j.y) ? (j.x > 0 ? 2 : 3) : (j.y > 0 ? 0 : 1);
    h.anim = moving ? h.anim + dt * 9 : 0;
    if (h.iframes > 0) h.iframes -= dt;
    if (h.flash > 0) h.flash -= dt;
    if (h.shootT > 0) h.shootT -= dt;
    // auto-fire
    h.fireCd -= dt;
    if (h.fireCd <= 0) {
      var tg = findTarget();
      if (tg) {
        h.fireCd = 1 / L.stats.rate;
        var sx = h.x, sy = h.y - 6, a = Math.atan2(tg.y - sy, tg.x - sx);
        L.shots.push({ x: sx + Math.cos(a) * 5, y: sy + Math.sin(a) * 5, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, life: 0.8 });
        if (!moving) { h.dir = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)) ? (Math.cos(a) > 0 ? 2 : 3) : (Math.sin(a) > 0 ? 0 : 1); }
        h.shootT = 0.12;
        sfx('shoot');
      } else h.fireCd = 0.1;
    }
  }

  function updateShots(dt) {
    var i, j;
    for (i = 0; i < L.shots.length; i++) {
      var s = L.shots[i];
      if (s.dead) continue;
      s.life -= dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.life <= 0) { s.dead = true; continue; }
      if (shotBlocked(s.x, s.y)) {
        s.dead = true;
        var cr = crateAtCell(Math.floor(s.x / TILE), Math.floor(s.y / TILE));
        if (cr) hitCrate(cr, L.stats.dmg);
        else hook('shotWall', Math.floor(s.x / TILE), Math.floor(s.y / TILE), s);
        fx('bubbles', s.x, s.y, 2, 2);
        continue;
      }
      for (j = 0; j < L.enemies.length; j++) {
        var e = L.enemies[j];
        if (e.dead || !e.awake) continue;
        if (Math.abs(s.x - e.x) * 2 < e.w + 3 && Math.abs(s.y - e.y) * 2 < e.h + 3) {
          s.dead = true;
          hurtEnemy(e, L.stats.dmg);
          fx('bubbles', s.x, s.y, 3, 3);
          break;
        }
      }
    }
    for (i = 0; i < L.bullets.length; i++) {
      var b = L.bullets[i];
      if (b.dead) continue;
      b.life -= dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.life <= 0 || shotBlocked(b.x, b.y)) { b.dead = true; continue; }
      if (hook('bullet', b)) { b.dead = true; continue; }     // a teammate, a turret or Shelby's shell got in the way
      var h = L.hero;
      if (Math.abs(b.x - h.x) < 5 && Math.abs(b.y - (h.y - 5)) < 7) { b.dead = true; hurtHero(b.x, b.y); }
    }
  }

  function compact(list) {
    var n = 0;
    for (var i = 0; i < list.length; i++) if (!list[i].dead) list[n++] = list[i];
    list.length = n;
  }

  // ------------------------------------------------------------------ events, NPCs, goals
  function heroRow() { return Math.floor(L.hero.y / TILE); }

  function talk(lines, done) {
    AD.input.joystickEnabled = false;
    L.hero.vx = 0; L.hero.vy = 0;
    AD.talk.start(lines, function () {
      if (AD.scene !== S || !L) return;
      if (L.state === 'play') AD.input.joystickEnabled = true;
      if (done) done();
    });
  }

  function updateEvents() {
    var row = heroRow(), i;
    for (i = 0; i < L.events.length; i++) {
      var ev = L.events[i];
      if (ev.fired || row > ev.row) continue;
      ev.fired = true;
      if (ev.unless === 'switch' && L.switchOn) continue;     // e.g. "find the button" after it's pressed
      if (ev.say) { talk(ev.say); return; }
      if (ev.hint) L.hint = { text: ev.hint, sub: ev.sub || '', t: 4 };
    }
    for (i = 0; i < L.npcs.length; i++) {
      var n = L.npcs[i], h = L.hero;
      if (n.talked || !near(n, { x: h.x, y: h.y }, 17)) continue;
      n.talked = true;
      talk(n.say);
      return;
    }
    if (hook('events')) return;                       // chapter 3: stone tablets, puzzle talks...
    var g = L.def.goal;
    if (g.type === 'reach' && L.goalCell && Math.floor(L.hero.x / TILE) === L.goalCell.c && row === L.goalCell.r) win();
    if (g.type === 'boss' && !L.bossStarted && row <= g.trigger) startBoss();
  }

  // red buttons ('K'): stepping on one presses every button and opens every striped gate ('Z') of the level
  function checkSwitch() {
    if (L.switchOn || !L.switches.length) return;
    var c = Math.floor(L.hero.x / TILE), r = Math.floor(L.hero.y / TILE);
    if (L.ground[r] && L.ground[r][c] === 'K') pressSwitch();
  }
  function repaintAround(c, r) {
    for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) if (at(L.ground, c + dc, r + dr) !== null) repaintCell(c + dc, r + dr);
  }
  function pressSwitch() {
    var i, s;
    L.switchOn = true;
    for (i = 0; i < L.switches.length; i++) { s = L.switches[i]; L.ground[s.r][s.c] = '!'; L.grid[s.r][s.c] = '!'; }
    for (i = 0; i < L.gates.length; i++) { s = L.gates[i]; L.ground[s.r][s.c] = s.under; L.grid[s.r][s.c] = s.under; }
    for (i = 0; i < L.switches.length; i++) repaintCell(L.switches[i].c, L.switches[i].r);
    for (i = 0; i < L.gates.length; i++) repaintAround(L.gates[i].c, L.gates[i].r);
    L.toast = { title: 'THE GATE IS OPEN!', t: 2.6 };
    fx('shake', 3, 0.4);
    sfx('gate');
  }

  function startBoss() {
    var g = L.def.goal;
    L.bossStarted = true;
    for (var c = 0; c < COLS; c++) {
      if (TILES[L.grid[g.gateRow][c]].walk) { L.ground[g.gateRow][c] = '|'; L.grid[g.gateRow][c] = '|'; }
    }
    for (c = 0; c < COLS; c++) repaintCell(c, g.gateRow);
    L.camLock = ((g.top !== undefined ? g.top : 9) + g.gateRow) / 2 * TILE;
    // clear the stage: nothing outside the arena keeps shooting through the fence during the fight
    for (var i = 0; i < L.enemies.length; i++) {
      var e = L.enemies[i];
      if (!e.dead) { e.dead = true; fx('bubbles', e.x, e.y, 4, 4); }
    }
    L.bullets.length = 0;
    fx('shake', 3, 0.4);
    talk(L.def.bossSay || [], function () {
      var e = addEnemy(g.boss || 'clawdia', g.x, (g.spawnRow !== undefined ? g.spawnRow : 2) * TILE);
      e.state = 'enter'; e.awake = true; e.inv = true; e.cd = 2;
      L.boss = e;
      fx('shake', 6, 0.6);
      sfx('boss');
    });
  }

  function win() {
    if (L.state !== 'play') return;
    L.state = 'won'; L.stateT = 0;
    AD.input.joystickEnabled = false;
    sfx('win');
    fx('flash', '#ffffff', 0.25, 0.3);
    for (var i = 0; i < 4; i++) fx('burst', L.hero.x, L.hero.y - 8, { count: 14, colors: ['#ffe066', '#7dff9a', '#6fd6ff', '#ff7ab6'], speed: 90, life: 0.8, size: 1 });
  }

  function finish(won) {
    if (L.finished) return;
    L.finished = true;
    var Q = AD.qsave, d = Q.data, def = L.def;
    var stars = 0, newItem = null;
    d.coins += L.coins;
    d.totalCoins += L.coins;
    if (won) {
      stars = 1 + (L.coins >= Math.ceil(L.coinTotal * 0.6) ? 1 : 0) + (L.lost <= 1 ? 1 : 0);
      var hs = hook('stars');                         // e.g. tower defense: workshop HP instead of coins
      if (typeof hs === 'number') stars = hs;
      var prev = d.levels[def.id] || { stars: 0, coins: 0 };
      d.levels[def.id] = { stars: Math.max(prev.stars, stars), coins: Math.max(prev.coins, L.coins) };
      if (def.reward && Q.give(def.reward)) newItem = def.reward;
    }
    Q.write();
    AD.setScene('storyresult', { id: def.id, won: won, stars: stars, coins: L.coins, item: newItem, reward: def.reward, lost: L.lost,
      loseText: L.loseText || null });
  }

  // ------------------------------------------------------------------ scene
  var S = {};

  function pauseRect() { var v = AD.view; return { x: v.ox + 240 - 26, y: (v.safeTop || 0) + 4, w: 22, h: 18 }; }

  S.enter = function (p) {
    p = p || {};
    defineSprites();
    load(p.id || '1-1');
    AD.qperson('kai');
    for (var i = 0; i < L.npcs.length; i++) AD.qperson(L.npcs[i].id);
    if (AD.fx && AD.fx.clear) AD.fx.clear();
    AD.input.joystickEnabled = true;
    AD.input.blockRects = [pauseRect()];
    S.cam(true);
    if (AD.audio && AD.audio.music) AD.audio.music('story');
  };

  S.exit = function () {
    AD.input.joystickEnabled = false;
    AD.input.blockRects = [];
    AD.talk.active = false;
  };

  // The camera keeps the hero at ~60% of the screen, and may look past the map's bottom edge (filled with
  // the level's edge color) so the hero never stands under the fixed joystick at the start.
  S.cam = function (snap) {
    var v = AD.view, maxY = L.H * TILE - v.h;
    var target = L.camLock !== null ? L.camLock - v.h / 2 : L.hero.y - v.h * 0.6;
    target = maxY < 0 ? maxY / 2 : U.clamp(target, 0, maxY + v.h * 0.42);
    AD.cam.y = snap ? target : AD.cam.y + (target - AD.cam.y) * Math.min(1, (1 / 60) * 6);
  };

  S.update = function (dt) {
    if (!L) return;
    var I = AD.input;
    I.blockRects[0] = pauseRect();
    L.waterFrame = Math.floor((AD.time || 0) * 2) % 2;
    if (AD.fx && AD.fx.update) AD.fx.update(dt);
    if (L.banner > 0) L.banner -= dt;
    if (L.hint) { L.hint.t -= dt; if (L.hint.t <= 0) L.hint = null; }
    if (L.toast) { L.toast.t -= dt; if (L.toast.t <= 0) L.toast = null; }

    if (AD.talk.active) { AD.talk.update(dt); S.cam(false); return; }
    if (L.paused) return;
    if (L.state === 'play' && (I.keysPressed.has('Escape') || I.keysPressed.has('KeyP') || I.consumeTap(pauseRect()))) {
      I.keysPressed['delete']('Escape'); I.keysPressed['delete']('KeyP');   // the same press must not resume at once
      L.paused = true; I.joystickEnabled = false; sfx('click'); return;
    }
    L.time += dt;
    if (L.state === 'won') {
      L.stateT += dt;
      if (L.stateT > 1.1 && !L.outroDone) {
        L.outroDone = true;
        if (L.def.outro) AD.talk.start(L.def.outro, function () { if (AD.scene === S && L) finish(true); });
        else finish(true);
      }
      S.cam(false);
      return;
    }
    if (L.state === 'down') {
      L.stateT += dt;
      if (L.stateT > 1.6) finish(false);
      return;
    }
    if (AD.fx && AD.fx.frozen > 0) return;

    hook('update', dt);                               // chapter 3: team, puzzles, waves, swimming...
    if (L.state !== 'play') return;
    updateHero(dt);
    checkSwitch();
    var camY = AD.cam.y, v = AD.view, i;
    for (i = 0; i < L.enemies.length; i++) {
      var e = L.enemies[i];
      if (e.dead) continue;
      if (!e.awake) { if (e.y > camY - 24 && e.y < camY + v.h + 16) e.awake = true; else continue; }
      if (e.frozenT > 0) {                            // dazed by Professor Bix's camera flash: frozen, double damage
        e.frozenT -= dt; e.stunned = true; e.t += dt * 0.2;
        if (e.frozenT <= 0) e.stunned = false;
        continue;
      }
      updateEnemy(e, dt);
      if (L.state !== 'play') break;
    }
    updateShots(dt);
    updatePickups(dt);
    for (i = 0; i < L.crates.length; i++) if (L.crates[i].flash > 0) L.crates[i].flash -= dt;
    if (L.boss && !L.boss.dead && L.boss.state !== 'enter') {        // a heart drops now and then during the fight
      L.heartT = (L.heartT === undefined ? 10 : L.heartT) - dt;
      if (L.heartT <= 0) {
        L.heartT = 13;
        var gb = L.def.goal, hx = 40 + rnd() * 160;
        var hy = (gb.top !== undefined ? gb.top + 3 + rnd() * (gb.gateRow - gb.top - 6) : 14 + rnd() * 14) * TILE;
        if (L.hero.hp < L.hero.maxHp && !hitsSolid(hx, hy, 6, 6)) { addPickup('heart', hx, hy, null, 0, -40); fx('text', hx, hy - 10, 'HEART!', '#ff6a8a', {}); }
      }
    }
    if (L.boss && L.boss.dead && !L.bossDone) {
      L.bossDone = true; L.bossWinT = 1.4;
      for (var ci = 0; ci < 24; ci++) addPickup('coin', L.boss.x, L.boss.y, null, (rnd() - 0.5) * 160, -30 - rnd() * 60);
      for (var ei = 0; ei < L.enemies.length; ei++) if (!L.enemies[ei].dead) killEnemy(L.enemies[ei]);
      L.bullets.length = 0;
    }
    if (L.bossWinT > 0) { L.bossWinT -= dt; if (L.bossWinT <= 0) win(); }
    compact(L.enemies); compact(L.shots); compact(L.bullets); compact(L.pickups);
    if (L.state === 'play') updateEvents();
    S.cam(false);
  };

  // ------------------------------------------------------------------ drawing
  function drawShadow(ctx, x, y, w) {
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#02070d';
    ctx.fillRect(Math.round(x - w / 2), Math.round(y), w, 2);
    ctx.fillRect(Math.round(x - w / 2 + 1), Math.round(y - 1), w - 2, 4);
    ctx.globalAlpha = 1;
  }

  function drawWorld(ctx) {
    var v = AD.view, camY = Math.round(AD.cam.y), t = AD.time || 0, i;
    var sx = AD.fx ? Math.round(AD.fx.shakeX || 0) : 0, sy = AD.fx ? Math.round(AD.fx.shakeY || 0) : 0;
    ctx.save();
    ctx.translate(v.ox + sx, -camY + sy);
    // map (only the visible rows)
    var y0 = Math.max(0, camY - 8), y1 = Math.min(L.H * TILE, camY + v.h + 8);
    if (y1 > y0) ctx.drawImage(L.canvases[L.waterFrame], 0, y0, COLS * TILE, y1 - y0, 0, y0, COLS * TILE, y1 - y0);
    // levels with edgeRepeat: past the map's bottom edge, keep repeating its last row (water, sand, street...)
    var mapBottom = L.H * TILE;
    if (L.def.edgeRepeat && camY + v.h > mapBottom) {
      for (var ey = mapBottom; ey < camY + v.h + TILE; ey += TILE) {
        ctx.drawImage(L.canvases[L.waterFrame], 0, mapBottom - TILE, COLS * TILE, TILE, 0, ey, COLS * TILE, TILE);
      }
    }
    // goal pad glow
    if (L.goalCell) {
      var gx = L.goalCell.c * TILE + 4, gy = L.goalCell.r * TILE + 4, pulse = 0.5 + 0.5 * Math.sin(t * 4);
      ctx.globalAlpha = 0.35 + 0.35 * pulse;
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(gx - 3, gy - 3, 6, 6);
      ctx.fillRect(gx - 1, gy - 6 - Math.round(pulse * 3), 2, 3);
      ctx.globalAlpha = 1;
    }
    hook('drawGround', ctx, camY);                    // chapter 3: pads, plates, currents, beams...
    // pickups
    for (i = 0; i < L.pickups.length; i++) {
      var p = L.pickups[i], bob = Math.round(Math.sin(p.t * 3) * 1.5);
      if (p.y < camY - 12 || p.y > camY + v.h + 12) continue;
      if (p.type === 'coin') AD.sprites.draw(ctx, 'q_coin', Math.floor(p.t * 8) % 4, p.x, p.y + bob);
      else if (p.type === 'heart') AD.sprites.draw(ctx, 'q_heart', 0, p.x, p.y + bob);
      else if (p.type === 'item') {
        ctx.globalAlpha = 0.3 + 0.2 * Math.sin(t * 5);
        ctx.fillStyle = '#fff6b0';
        ctx.fillRect(Math.round(p.x) - 6, Math.round(p.y) - 7 + bob, 12, 14);
        ctx.globalAlpha = 1;
        AD.sprites.draw(ctx, itemSprite(p.item), 0, p.x, p.y + bob);
      } else hook('drawPickup', ctx, p, bob);
    }
    // y-sorted ground things
    var list = [];
    for (i = 0; i < L.crates.length; i++) if (!L.crates[i].dead) list.push({ y: L.crates[i].y + 4, k: 'crate', o: L.crates[i] });
    for (i = 0; i < L.npcs.length; i++) list.push({ y: L.npcs[i].y, k: 'npc', o: L.npcs[i] });
    for (i = 0; i < L.enemies.length; i++) {
      var en = L.enemies[i];
      if (!en.dead && en.y > camY - 40 && en.y < camY + v.h + 40) list.push({ y: en.fly ? en.y + 1000 : en.y + en.h / 2, k: 'enemy', o: en });
    }
    list.push({ y: L.hero.y, k: 'hero', o: L.hero });
    hook('sortables', list, camY);                    // chapter 3: teammates, turrets, boulders ({k:'ext', draw})
    list.sort(function (a, b) { return a.y - b.y; });
    for (i = 0; i < list.length; i++) {
      var it = list[i], o = it.o;
      if (it.k === 'crate') AD.sprites.draw(ctx, 'q_crate', o.hp < 2 ? 1 : 0, o.x, o.y, o.flash > 0 ? { white: true } : null);
      else if (it.k === 'npc') {
        var hh = L.hero, fdir = Math.abs(hh.x - o.x) > Math.abs(hh.y - o.y) ? (hh.x > o.x ? 2 : 3) : (hh.y > o.y ? 0 : 1);
        drawShadow(ctx, o.x, o.y - 1, 10);
        AD.qdrawPerson(ctx, o.id, o.x, o.y, near(o, hh, 60) ? fdir : 0, 0);
        if (!o.talked) AD.sprites.draw(ctx, 'q_talk', 0, o.x, o.y - 20 + Math.round(Math.sin(t * 5) * 1.5));
      } else if (it.k === 'enemy') drawEnemy(ctx, o, t);
      else if (it.k === 'ext') it.draw(ctx, o, t);
      else drawHero(ctx, o, t);
    }
    // bubbles + bullets
    for (i = 0; i < L.shots.length; i++) {
      var s = L.shots[i];
      ctx.fillStyle = '#dff8ff'; ctx.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 2, 3, 4); ctx.fillRect(Math.round(s.x) - 2, Math.round(s.y) - 1, 5, 2);
      ctx.fillStyle = '#6fd6ff'; ctx.fillRect(Math.round(s.x), Math.round(s.y), 2, 1);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 1, 1, 1);
    }
    for (i = 0; i < L.bullets.length; i++) {
      var b = L.bullets[i], bx = Math.round(b.x), by = Math.round(b.y);
      ctx.fillStyle = '#2a0a1a'; ctx.fillRect(bx - 2, by - 1, 5, 3); ctx.fillRect(bx - 1, by - 2, 3, 5);
      ctx.fillStyle = b.color; ctx.fillRect(bx - 1, by - 1, 3, 3);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(bx - 1, by - 1, 1, 1);
    }
    hook('drawTop', ctx, camY);                       // chapter 3: wrenches, turret bolts, the underwater tint
    if (AD.fx) AD.fx.draw(ctx);
    ctx.restore();
  }

  function drawHero(ctx, h, t) {
    if (L.state === 'down') {
      drawShadow(ctx, h.x, h.y - 1, 10);
      AD.qdrawPerson(ctx, 'kai', h.x, h.y, Math.floor(L.stateT * 10) % 4 === 0 ? 0 : [2, 1, 3][Math.floor(L.stateT * 10) % 3], 0, { alpha: Math.max(0.2, 1 - L.stateT * 0.4) });
      return;
    }
    if (h.iframes > 0 && Math.floor(h.iframes * 14) % 2 === 0) return;
    var jump = L.state === 'won' ? Math.round(Math.abs(Math.sin(L.stateT * 9)) * -5) : 0;
    drawShadow(ctx, h.x, h.y - 1, 10);
    var frame = h.anim > 0 ? 1 + Math.floor(h.anim) % 2 : 0;
    AD.qdrawPerson(ctx, 'kai', h.x, h.y + jump, L.state === 'won' ? 0 : h.dir, frame, h.flash > 0 ? { white: true } : null);
    // bubble blaster in hand
    var bx = h.x + (h.dir === 2 ? 5 : h.dir === 3 ? -5 : 4), by = h.y - 6 + jump;
    ctx.fillStyle = '#1a2a3a'; ctx.fillRect(Math.round(bx) - 2, Math.round(by) - 1, 4, 3);
    ctx.fillStyle = h.shootT > 0 ? '#ffffff' : '#6fd6ff'; ctx.fillRect(Math.round(bx) - 1, Math.round(by), 2, 1);
    hook('heroDrawn', ctx, h, jump);                  // chapter 3: diving helmet when swimming
  }

  function drawEnemy(ctx, e, t) {
    var d = e.def, frame = Math.floor(e.t * (e.fly ? 8 : 5)) % 2, opts = { flipX: e.face < 0 };
    if (e.flash > 0) opts.white = true;
    if (e.frozenT > 0) {                              // Bix's flash: little stars over the dazed creature
      for (var fz = 0; fz < 2; fz++) {
        var fa = t * 6 + fz * 3.1;
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(Math.round(e.x + Math.cos(fa) * 6), Math.round(e.y - e.h / 2 - 6 + Math.sin(fa) * 2), 2, 2);
      }
    }
    if (d.draw) { d.draw(ctx, e, t, frame, opts); return; }
    if (e.type === 'clawdia') {
      opts.flipX = false;
      if (e.state === 'windup' && Math.floor(e.t * 16) % 2) opts.white = true;
      drawShadow(ctx, e.x, e.y + 12, 30);
      AD.sprites.draw(ctx, d.sprite, e.state === 'stun' ? 0 : frame, e.x + (e.shake || 0), e.y, opts);
      if (e.state === 'stun') {
        txt(ctx, 'DIZZY!', e.x, e.y - 24, { color: '#9fe8fa', align: 'center', outline: '#02070d' });
        for (var k = 0; k < 3; k++) {
          var a = e.t * 5 + k * 2.1;
          ctx.fillStyle = '#ffe066';
          ctx.fillRect(Math.round(e.x + Math.cos(a) * 12), Math.round(e.y - 14 + Math.sin(a) * 3), 2, 2);
        }
      }
      return;
    }
    if (e.type === 'anchorbot') { drawAnchorbot(ctx, e, t, frame, opts); return; }
    if (e.fly) drawShadow(ctx, e.x, e.y + 10, 8);
    else drawShadow(ctx, e.x, e.y + e.h / 2 - 1, e.w);
    if (e.type === 'bot' && e.state === 'aim' && Math.floor(e.t * 20) % 2 === 0) opts.tint = '#ff5a5a';
    if (e.type === 'cannon') { opts.flipX = false; if (e.warn && Math.floor(e.t * 16) % 2 === 0) opts.white = true; }
    AD.sprites.draw(ctx, d.sprite, frame, e.x, e.y + (e.fly ? Math.round(Math.sin(e.t * 4) * 1.5) : 0), opts);
    if (e.type === 'magnet' && e.pulling) drawPull(ctx, e, t);
  }

  // magna-bot pull: little sparks marching from the hero to the magnet
  function drawPull(ctx, e, t) {
    var h = L.hero, x0 = e.x, y0 = e.y - 7, dx = h.x - x0, dy = h.y - 6 - y0, len = Math.sqrt(dx * dx + dy * dy) || 1;
    for (var i = 1; i < 7; i++) {
      var u = (i - (t * 2) % 1) / 7, w = Math.sin(t * 20 + i * 2) * 2;
      ctx.fillStyle = i % 2 ? '#ff7a7a' : '#9fe8fa';
      ctx.fillRect(Math.round(x0 + dx * u - dy / len * w), Math.round(y0 + dy * u + dx / len * w), 2, 1);
    }
  }

  function drawAnchorbot(ctx, e, t, frame, opts) {
    var an = e.anchor, k;
    opts.flipX = e.face < 0;
    if (e.state === 'windup' && Math.floor(e.t * 16) % 2) opts.white = true;
    drawShadow(ctx, e.x, e.y + 14, 28);
    if (an) {                                         // chain from the hook arm to the anchor
      var hx = e.x + (e.face < 0 ? -15 : 15), hy = e.y + 1;
      ctx.fillStyle = '#6a6e7a';
      for (k = 1; k < 8; k++) ctx.fillRect(Math.round(hx + (an.x - hx) * k / 8) - 1, Math.round(hy + (an.y - hy) * k / 8) - 1, 2, 2);
    }
    AD.sprites.draw(ctx, 'q_anchorbot', e.state === 'tired' ? 0 : frame, e.x + (e.shake || 0), e.y, opts);
    if (an) {
      drawShadow(ctx, an.x, an.y + 7, 8);
      AD.sprites.draw(ctx, 'q_anchor', 0, an.x, an.y, { rot: Math.atan2(an.y - e.y, an.x - e.x) - Math.PI / 2 });
    }
    if (e.state === 'tired') {
      txt(ctx, 'PHEW!', e.x, e.y - 30, { color: '#9fe8fa', align: 'center', outline: '#02070d' });
      for (k = 0; k < 2; k++) {
        ctx.fillStyle = '#9fe8fa';
        ctx.fillRect(Math.round(e.x - 8 + k * 16), Math.round(e.y - 18 + ((e.t * 20 + k * 7) % 8)), 1, 2);
      }
    }
  }

  // night levels: real darkness (light.js) with the hero's lantern, lamp posts and glowing robot eyes
  function drawNight(ctx) {
    var Lt = AD.light;
    if (!Lt || !Lt.render) return;
    var v = AD.view, camY = AD.cam.y, h = L.hero, time = AD.time || 0, i;
    Lt.begin(L.def.dark || 0.55, '#000a1a');
    if (L.state !== 'down') { Lt.add(h.x, h.y - 6, 54, 0.95); Lt.glow(h.x, h.y - 8, 12, '#fff0b0', 0.3); }
    for (i = 0; i < L.lamps.length; i++) {
      var lp = L.lamps[i];
      if (lp.y < camY - 60 || lp.y > camY + v.h + 60) continue;
      var fl = 0.9 + 0.1 * Math.sin(time * 7 + i * 3);
      Lt.add(lp.x, lp.y, 30, 0.8 * fl);
      Lt.glow(lp.x, lp.y - 1, 9, '#ffd860', 0.55 * fl);
    }
    for (i = 0; i < L.enemies.length; i++) {
      var e = L.enemies[i];
      if (e.dead || e.y < camY - 30 || e.y > camY + v.h + 30 || e.def.glow === false) continue;
      if (e.type === 'rat') Lt.glow(e.x, e.y, 4, '#ff3a3a', 0.4);
      else if (e.type !== 'crab' && e.type !== 'gull') Lt.glow(e.x, e.y - 2, e.def.boss ? 16 : 7, e.def.glow || '#ff3a3a', 0.45);
    }
    hook('light', Lt, camY);                          // chapter 3: crystals, searchlights, teammates
    for (i = 0; i < L.bullets.length; i++) Lt.glow(L.bullets[i].x, L.bullets[i].y, 6, L.bullets[i].color, 0.6);
    for (i = 0; i < L.shots.length; i++) Lt.glow(L.shots[i].x, L.shots[i].y, 5, '#bff6ff', 0.4);
    for (i = 0; i < L.pickups.length; i++) {
      var p = L.pickups[i];
      if (p.y < camY - 20 || p.y > camY + v.h + 20) continue;
      Lt.glow(p.x, p.y, p.type === 'item' ? 12 : 4, p.type === 'heart' ? '#ff6a8a' : '#ffd23f', p.type === 'item' ? 0.6 : 0.3);
    }
    if (L.goalCell) Lt.glow(L.goalCell.c * TILE + 4, L.goalCell.r * TILE + 4, 12, '#ffe066', 0.5);
    for (i = 0; i < L.npcs.length; i++) Lt.add(L.npcs[i].x, L.npcs[i].y - 8, 26, 0.6);
    Lt.render(ctx);
  }

  function drawHUD(ctx) {
    var v = AD.view, top = (v.safeTop || 0), t = AD.time || 0, h = L.hero, g = L.def.goal, i;
    for (i = 0; i < h.maxHp; i++) AD.sprites.draw(ctx, i < h.hp ? 'q_heart' : 'q_heart_off', 0, v.ox + 8 + i * 9, top + 9, { scale: 1 });
    AD.qui.drawCoins(ctx, v.ox + 240 - 30, top + 7, L.coins, 'right');
    AD.ui.button(ctx, pauseRect(), 'II', { style: 'normal', silent: true });
    // objective
    var goal = g.text;
    if (g.type === 'collect') goal = (g.label || 'ITEMS') + ' ' + L.itemsGot + '/' + g.need;
    if (g.type === 'boss' && L.bossStarted) goal = 'DEFEAT ' + ((FOES[g.boss] && FOES[g.boss].name) || 'THE BOSS') + '!';
    var hg = hook('goalText');
    if (hg) goal = hg;
    var bossOn = L.boss && !L.boss.dead;
    if (!bossOn) {
      var gw = AD.font.measure(goal, 1) + 10;
      ctx.globalAlpha = 0.55; ctx.fillStyle = '#02070d'; ctx.fillRect(Math.round(v.ox + 120 - gw / 2), top + 21, gw, 11); ctx.globalAlpha = 1;
      txt(ctx, goal, v.ox + 120, top + 23, { color: '#ffe066', align: 'center' });
    }
    // boss bar (replaces the objective during the fight)
    if (bossOn) {
      var bw = 160, bx = v.ox + 40, by = top + 24, k = U.clamp(L.boss.hp / L.boss.maxHp, 0, 1);
      ctx.fillStyle = '#02070d'; ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
      ctx.fillStyle = '#3a1020'; ctx.fillRect(bx, by, bw, 5);
      ctx.fillStyle = k < 0.5 ? '#ff5a3a' : '#ff9a3a'; ctx.fillRect(bx, by, Math.round(bw * k), 5);
      ctx.fillStyle = '#ffd0a0'; ctx.fillRect(bx, by, Math.round(bw * k), 1);
      txt(ctx, L.boss.def.name || 'BOSS', v.ox + 120, by + 8, { color: '#ffb0a0', align: 'center', outline: '#02070d' });
    }
    // level banner
    if (L.banner > 0) {
      var a = U.clamp(L.banner / 0.5, 0, 1), cy = Math.round(v.h * 0.32);
      ctx.globalAlpha = a * 0.6; ctx.fillStyle = '#02070d'; ctx.fillRect(v.ox, cy - 6, 240, 34); ctx.globalAlpha = a;
      txt(ctx, 'LEVEL ' + L.def.id, v.ox + 120, cy, { color: '#9fe8fa', align: 'center' });
      txt(ctx, L.def.name, v.ox + 120, cy + 10, { color: '#ffffff', scale: 2, align: 'center', outline: '#02070d' });
      ctx.globalAlpha = 1;
    }
    hook('drawHUD', ctx, top);                        // chapter 3: bolts, workshop HP, air meter
    if (L.hint && !AD.talk.active) {
      var ha = U.clamp(L.hint.t / 0.4, 0, 1), hy = Math.round(v.h * 0.5);
      ctx.globalAlpha = ha;
      txt(ctx, L.hint.text, v.ox + 120, hy, { color: '#ffffff', align: 'center', outline: '#02070d' });
      if (L.hint.sub) txt(ctx, L.hint.sub, v.ox + 120, hy + 11, { color: '#9fe8fa', align: 'center', outline: '#02070d' });
      ctx.globalAlpha = 1;
    }
    if (L.toast) {
      var ty = top + 48, ta = U.clamp(L.toast.t / 0.3, 0, 1);
      ctx.globalAlpha = ta;
      AD.ui.panel(ctx, { x: v.ox + 50, y: ty, w: 140, h: 24 }, { style: 'dark' });
      if (L.toast.icon) AD.sprites.draw(ctx, L.toast.icon, 0, v.ox + 64, ty + 12);
      txt(ctx, L.toast.title, v.ox + 128, ty + 9, { color: '#ffe066', align: 'center' });
      ctx.globalAlpha = 1;
    }
    if (L.state === 'won' && !AD.talk.active) {
      var wy = Math.round(v.h * 0.36) + Math.round(Math.sin(t * 6) * 2);
      txt(ctx, 'CLEAR!', v.ox + 120, wy, { color: '#ffe066', scale: 3, align: 'center', outline: '#3a2600' });
    }
    if (L.state === 'down') {
      txt(ctx, L.downText || 'OUCH!', v.ox + 120, Math.round(v.h * 0.36), { color: '#ff6a5a', scale: 3, align: 'center', outline: '#02070d' });
    }
  }

  function drawPause(ctx) {
    var v = AD.view, cx = v.ox + 120;
    AD.ui.overlay(ctx, 0.65, '#02070d');
    var inner = AD.ui.panel(ctx, { x: v.ox + 30, y: Math.round(v.h / 2 - 80), w: 180, h: 150 }, { style: 'dark', title: 'PAUSED' });
    txt(ctx, 'LEVEL ' + L.def.id + '  ' + L.def.name, cx, inner.y + 2, { color: '#9fe8fa', align: 'center' });
    if (AD.ui.button(ctx, { x: v.ox + 50, y: inner.y + 16, w: 140, h: 28 }, 'RESUME', { style: 'primary', key: 'Escape', scale: 2 })) {
      L.paused = false; AD.input.joystickEnabled = true;
    }
    if (AD.ui.button(ctx, { x: v.ox + 50, y: inner.y + 52, w: 140, h: 24 }, 'RESTART', { style: 'normal' })) { AD.setScene('land', { id: L.def.id }); return; }
    if (AD.ui.button(ctx, { x: v.ox + 50, y: inner.y + 82, w: 140, h: 24 }, 'LEVEL MAP', { style: 'danger' })) { AD.setScene('storymap', {}); }
  }

  function drawPanels(ctx) {
    var v = AD.view;
    if (v.ox <= 0) return;
    var dusk = L.def.theme === 'dusk', night = L.def.theme === 'night' || L.def.theme === 'cave', t = AD.time || 0;
    ctx.fillStyle = night ? '#060c1c' : (dusk ? '#3a2448' : '#1f8fb0');
    ctx.fillRect(0, 0, v.ox, v.h); ctx.fillRect(v.ox + 240, 0, v.w - v.ox - 240, v.h);
    ctx.fillStyle = night ? '#1a2a4a' : (dusk ? '#6a3a6a' : '#3fc4d8');
    for (var i = 0; i < 40; i++) {
      var x = (i * 71 + t * 6) % v.w, y = (i * 53 + Math.round(AD.cam.y * 0.5)) % v.h;
      if (x > v.ox - 2 && x < v.ox + 242) continue;
      ctx.fillRect(Math.round(x), Math.round(y), 5, 1);
    }
    ctx.fillStyle = '#16283a';
    ctx.fillRect(v.ox - 1, 0, 1, v.h); ctx.fillRect(v.ox + 240, 0, 1, v.h);
  }

  S.draw = function (ctx) {
    if (!L) return;
    var v = AD.view;
    ctx.fillStyle = L.def.edge || '#1f8fb0';
    ctx.fillRect(0, 0, v.w, v.h);
    drawWorld(ctx);
    if (L.def.theme === 'night' || L.def.theme === 'cave') drawNight(ctx);
    if (L.def.theme === 'dusk') {
      ctx.globalAlpha = 0.3; ctx.fillStyle = '#4a2060'; ctx.fillRect(v.ox, 0, 240, v.h);
      ctx.globalAlpha = 0.14; ctx.fillStyle = '#ff8a3a'; ctx.fillRect(v.ox, 0, 240, v.h);
      ctx.globalAlpha = 1;
    }
    drawPanels(ctx);
    drawHUD(ctx);
    if (AD.fx && AD.fx.drawScreen) AD.fx.drawScreen(ctx);
    if (AD.talk.active) AD.talk.draw(ctx);
    else if (L.paused) drawPause(ctx);
    else if (L.state === 'play') AD.input.drawJoystick(ctx);
  };

  AD.scenes.land = S;
  AD.on('app:hidden', function () {
    if (AD.sceneName === 'land' && L && L.state === 'play' && !AD.talk.active) { L.paused = true; AD.input.joystickEnabled = false; }
  });

  AD.landDebug = { win: function () { if (L) win(); } };

  // toolkit for chapter 3+ (land3.js); the level state itself is AD.land
  AD.landKit = {
    TILE: TILE, COLS: COLS, TILES: TILES, OBJECTS: OBJECTS, GROUNDISH: GROUNDISH, FOES: FOES, C: C,
    px: px, disc: disc, at: at, paintGround: paintGround, paintObject: paintObject, txt: txt, sfx: sfx, fx: fx, rnd: rnd, baseUnder: baseUnder,
    addEnemy: addEnemy, bullet: bullet, hurtHero: hurtHero, hurtEnemy: hurtEnemy, killEnemy: killEnemy,
    addPickup: addPickup, moveBox: moveBox, hitsSolid: hitsSolid, blocked: blocked, shotBlocked: shotBlocked,
    lineClear: lineClear, near: near, talk: talk, win: win, repaintCell: repaintCell, repaintAround: repaintAround,
    drawShadow: drawShadow, heroRow: heroRow
  };
})(window.AD = window.AD || {});
