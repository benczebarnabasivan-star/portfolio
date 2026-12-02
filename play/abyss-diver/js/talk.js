/* ABYSS DIVER - talk.js  (STORY MODE)
 * Characters, conversations and cutscenes.
 *   AD.CAST          who is who: name, name-tag color and look (skin, hair style, clothes, hats...)
 *   AD.qperson(id)   paints (once) the walking sprites 'q_<id>_<dir>' (dir 0 down, 1 up, 2 side-right;
 *                    3 frames: stand, step, step) used on land maps and on the cutscene stage
 *   AD.qface(id)     paints (once) the 26x26 portrait 'face_<id>' (frames: mouth shut, mouth open, blink)
 *   AD.talk          the dialogue box: start(lines, onDone) with lines = [[who, text], ...], update(dt),
 *                    draw(ctx), advance(), skip(), active. Typewriter text, long lines split into pages,
 *                    tap / Enter to continue
 *   AD.stage         cutscene backdrops (pier, sunset, ship, cliffs, lighthouse, map, house) + standing cast
 *   scene 'cutscene' plays AD.CUTSCENES[id] (title cards + backdrops + dialogue) with a SKIP button, then
 *                    AD.setScene(params.next, params.nextParams)
 */
(function (AD) {
  'use strict';

  var U = AD.util;
  function txt(ctx, s, x, y, o) { if (AD.font) return AD.font.draw(ctx, s, x, y, o); return 0; }
  function sfx(name, o) { if (AD.audio && AD.audio.sfx) AD.audio.sfx(name, o); }
  function rect(ctx, x, y, w, h, c) { if (c) ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }

  // ------------------------------------------------------------------ the cast
  AD.CAST = {
    kai: { name: 'KAI', tag: '#ffd23f', skin: '#f0b890', hair: '#4a2a18', top: '#ff5a4e', legs: '#34467a',
      shoes: '#5a3a2a', hair2: 'short', hat: 'cap', hatColor: '#2b86c8' },
    grandma: { name: 'GRANDMA PEARL', tag: '#d6b8ff', skin: '#f2cca6', hair: '#e6e6f0', top: '#7a5acd', legs: '#7a5acd',
      shoes: '#3a2a4a', hair2: 'bun', dress: true, glasses: true },
    salt: { name: 'OLD SALT', tag: '#9fe8fa', skin: '#d89a6a', hair: '#f4f4f4', top: '#1f3f6f', legs: '#2a2a3a',
      shoes: '#1a1a22', hair2: 'short', hat: 'captain', hatColor: '#1a2238', beard: true },
    fisher: { name: 'FISHER FINN', tag: '#8ff0a0', skin: '#c88a64', hair: '#6a4a2a', top: '#3fa06a', legs: '#4a4a3a',
      shoes: '#3a2a1a', hair2: 'short', hat: 'bucket', hatColor: '#e8c060', beard: true },
    milo: { name: 'MILO', tag: '#ffe066', skin: '#8a5a3a', hair: '#1a1010', top: '#ffd23f', legs: '#2b86c8',
      shoes: '#e8e8f0', hair2: 'curly', small: true },
    vex: { name: 'CAPTAIN VEX', tag: '#ff7ab6', skin: '#d0b8e0', hair: '#1a1020', top: '#4a1f5f', legs: '#1a1020',
      shoes: '#101018', hair2: 'long', hat: 'pirate', hatColor: '#15101a', eyepatch: true, coat: true },
    // chapter 2
    rusty: { name: 'RUSTY', tag: '#ff9a3c', skin: '#e8b48a', hair: '#c8642a', top: '#4a7a8a', legs: '#4a7a8a',
      shoes: '#3a2a1a', hair2: 'long', hat: 'goggles', hatColor: '#4a4a5a' },
    baker: { name: 'BAKER BEA', tag: '#ffb0c8', skin: '#f0c8a0', hair: '#8a5a3a', top: '#f4f4f4', legs: '#e8a0b0',
      shoes: '#6a4a3a', hair2: 'short', dress: true, hat: 'chef', hatColor: '#ffffff' },
    hugo: { name: 'HARBOR MASTER HUGO', tag: '#7fd6ff', skin: '#8a5a3a', hair: '#e8e8f0', top: '#2a4a8a', legs: '#1a2a4a',
      shoes: '#101018', hair2: 'short', hat: 'captain', hatColor: '#f4f4f4', beard: true },
    juno: { name: 'JUNO', tag: '#ff8a5a', skin: '#6a4028', hair: '#1a1010', top: '#ff8a3a', legs: '#ff8a3a',
      shoes: '#3a2a1a', hair2: 'long', hat: 'goggles', hatColor: '#3a8aa0' },
    // chapter 3
    bix: { name: 'PROFESSOR BIX', tag: '#c8e88a', skin: '#e8c0a0', hair: '#f4f4f4', top: '#d8c8a0', legs: '#6a5a4a',
      shoes: '#3a2a1a', hair2: 'short', coat: true, glasses: true, beard: true, hat: 'pith', hatColor: '#e8d8a8' },
    shelby: { name: 'SHELBY', tag: '#7dff9a', custom: 'turtle' },        // a sea turtle: own sprite + portrait below
    narrator: { name: '', tag: '#9fc4dc', none: true }
  };

  function pal(c) {
    var hat = c.hatColor || c.hair;
    return {
      o: '#1a1014', s: c.skin, S: U.shadeColor(c.skin, -0.18), h: c.hair, H: U.shadeColor(c.hair, -0.25),
      t: c.top, T: U.shadeColor(c.top, -0.28), l: c.legs, L: U.shadeColor(c.legs, -0.28), f: c.shoes,
      e: '#1a1010', w: '#ffffff', a: hat, A: U.shadeColor(hat, -0.35), g: '#dfe8f1', b: c.hair,
      y: '#ffd23f', M: '#8a2a3a', r: '#ff8a9a', k: U.shadeColor(c.skin, 0.12)
    };
  }

  // hair masks: (x, y) inside the 12 x 17 body box, dir 0 down / 1 up / 2 side
  var HAIR = {
    short: function (x, y, d) {
      if (d === 1) return y <= 6;
      if (d === 2) return y <= 2 || (x <= 4 && y <= 6);
      return y <= 2 || (y <= 4 && (x <= 2 || x >= 9));
    },
    long: function (x, y, d) {
      if (d === 1) return y <= 8;
      if (d === 2) return y <= 2 || (x <= 5 && y <= 8);
      return y <= 2 || (y <= 8 && (x <= 2 || x >= 9));
    }
  };
  HAIR.bun = HAIR.short;
  HAIR.curly = HAIR.short;

  // ------------------------------------------------------------------ walking sprites (14 x 19, feet at the bottom)
  function paintPerson(c, d, frame) {
    var G = new AD.EK.Grid(14, 19), X = 1, Y = c.small ? 2 : 1;
    var step = frame === 1 ? 1 : (frame === 2 ? -1 : 0);
    var hairFn = HAIR[c.hair2] || HAIR.short;
    // legs / skirt / coat
    if (c.dress || c.coat) {
      for (var r = 0; r < 5; r++) G.rect(X + 3 - (r >> 1), Y + 11 + r, 6 + (r >> 1) * 2, 1, r > 2 ? 'T' : 't');
      G.rect(X + 3, Y + 16 - (step > 0 ? 1 : 0), 2, 1, 'f');
      G.rect(X + 7, Y + 16 - (step < 0 ? 1 : 0), 2, 1, 'f');
    } else if (d === 2) {
      G.rect(X + 4 + step, Y + 12, 2, 4, 'l'); G.rect(X + 6 - step, Y + 12, 2, 4, 'L');
      G.rect(X + 4 + step, Y + 16, 3, 1, 'f'); G.rect(X + 6 - step, Y + 16, 3, 1, 'f');
    } else {
      G.rect(X + 3, Y + 12 - (step > 0 ? 1 : 0), 2, 4, 'l'); G.rect(X + 7, Y + 12 - (step < 0 ? 1 : 0), 2, 4, 'L');
      G.rect(X + 3, Y + 16 - (step > 0 ? 1 : 0), 2, 1, 'f'); G.rect(X + 7, Y + 16 - (step < 0 ? 1 : 0), 2, 1, 'f');
    }
    // torso + arms
    if (d === 2) {
      G.rect(X + 4, Y + 8, 4, 5, 't'); G.rect(X + 7, Y + 8, 1, 5, 'T');
      G.rect(X + 5 - step, Y + 9, 2, 3, 'T'); G.rect(X + 5 - step, Y + 12, 2, 1, 's');
    } else {
      G.rect(X + 3, Y + 8, 6, 5, 't'); G.rect(X + 8, Y + 8, 1, 5, 'T');
      G.rect(X + 2, Y + 9, 1, 3, 't'); G.rect(X + 9, Y + 9, 1, 3, 'T');
      G.rect(X + 2, Y + 12 - (step > 0 ? 1 : 0), 1, 1, 's'); G.rect(X + 9, Y + 12 - (step < 0 ? 1 : 0), 1, 1, 's');
    }
    if (c.coat) { G.set(X + 6, Y + 9, 'y'); G.set(X + 6, Y + 11, 'y'); }
    // head + shading + hair
    G.ell(X + 6, Y + 4.5, 4.7, 4.5, 's');
    G.map(function (x, y, ch) {
      if (ch !== 's') return undefined;
      if (hairFn(x - X, y - Y, d)) return x >= X + 9 ? 'H' : 'h';
      if (x >= X + 9 || y >= Y + 8) return 'S';
      return undefined;
    });
    if (c.hair2 === 'long') {
      if (d === 0) { G.rect(X + 1, Y + 4, 2, 5, 'h'); G.rect(X + 9, Y + 4, 2, 5, 'H'); }
      else if (d === 2) G.rect(X + 1, Y + 4, 3, 5, 'h');
    }
    if (c.hair2 === 'bun') G.ell(d === 2 ? X + 3 : X + 6, Y + 0.5, 2.2, 1.6, 'h');
    if (c.hair2 === 'curly') for (var cx = X + 2; cx <= X + 10; cx += 2) G.set(cx, Y, 'H');
    // face
    if (d === 0) {
      G.rect(X + 4, Y + 5, 1, 2, 'e'); G.rect(X + 8, Y + 5, 1, 2, 'e');
      if (c.glasses) { G.set(X + 3, Y + 5, 'g'); G.set(X + 5, Y + 5, 'g'); G.set(X + 7, Y + 5, 'g'); G.set(X + 9, Y + 5, 'g'); }
      if (c.eyepatch) { G.rect(X + 3, Y + 5, 2, 2, 'e'); G.rect(X + 2, Y + 4, 9, 1, 'e'); }
      if (c.beard) { G.rect(X + 3, Y + 7, 7, 2, 'b'); G.rect(X + 4, Y + 9, 5, 1, 'b'); }
    } else if (d === 2) {
      G.rect(X + 8, Y + 5, 1, 2, 'e');
      G.set(X + 11, Y + 6, 's');
      if (c.glasses) { G.set(X + 7, Y + 5, 'g'); G.set(X + 9, Y + 5, 'g'); }
      if (c.eyepatch) G.rect(X + 4, Y + 4, 7, 1, 'e');
      if (c.beard) { G.rect(X + 6, Y + 7, 5, 2, 'b'); G.rect(X + 7, Y + 9, 3, 1, 'b'); }
    }
    // hats
    var hat = c.hat;
    if (hat === 'cap') {
      G.map(function (x, y, ch) { if ((ch === 'h' || ch === 'H') && y - Y <= 2) return x >= X + 9 ? 'A' : 'a'; return undefined; });
      if (d === 0) G.rect(X + 2, Y + 3, 9, 1, 'A');
      else if (d === 2) G.rect(X + 7, Y + 3, 5, 1, 'A');
    } else if (hat === 'captain') {
      G.rect(X + 2, Y - 1, 9, 3, 'a'); G.rect(X + 1, Y + 2, 11, 1, 'A');
      if (d !== 1) G.set(X + 6, Y, 'y');
    } else if (hat === 'bucket') {
      G.rect(X + 3, Y - 1, 7, 2, 'a'); G.rect(X + 1, Y + 1, 11, 2, 'A');
    } else if (hat === 'pirate') {
      G.rect(X + 3, Y - 1, 7, 1, 'a'); G.rect(X, Y, 13, 2, 'a'); G.rect(X + 1, Y + 1, 11, 1, 'y');
      if (d === 0) G.set(X + 6, Y, 'w');
    } else if (hat === 'goggles') {
      G.rect(X + 1, Y + 2, 11, 1, 'A');
      if (d === 0) { G.rect(X + 3, Y + 1, 2, 2, 'g'); G.rect(X + 7, Y + 1, 2, 2, 'g'); }
      else if (d === 2) G.rect(X + 8, Y + 1, 2, 2, 'g');
    } else if (hat === 'chef') {
      G.ell(X + 6, Y, 4.2, 1.8, 'a'); G.rect(X + 2, Y + 1, 9, 2, 'a'); G.rect(X + 2, Y + 2, 9, 1, 'A');
    } else if (hat === 'pith') {                      // explorer helmet
      G.ell(X + 6, Y + 0.5, 4.6, 2.4, 'a'); G.rect(X, Y + 2, 13, 1, 'A');
      if (d !== 1) G.rect(X + 2, Y + 1, 9, 1, 'A');
    }
    G.outline('o');
    return G.rows();
  }

  // ---- Shelby the sea turtle (chapter 3): 14 x 19 walking frames, feet at the bottom like the people
  var TURTLE = { o: '#0a2a1a', s: '#3a8a4a', S: '#2a6a3a', p: '#6ac06a', k: '#8ad08a', K: '#5aa05a', e: '#1a1010',
    w: '#ffffff', b: '#e8d890', M: '#3a1a1a', r: '#ff9ab0', y: '#ffd23f' };
  function paintTurtle(d, frame) {
    var G = new AD.EK.Grid(14, 19), wig = frame === 1 ? 1 : (frame === 2 ? -1 : 0);
    function shellPattern(cx, cy) { G.set(cx, cy, 'p'); G.set(cx - 3, cy + 1, 'p'); G.set(cx + 3, cy + 1, 'p'); G.set(cx - 1, cy - 2, 'p'); G.set(cx + 2, cy - 2, 'p'); }
    if (d === 2) {                                    // side view, facing right
      G.ell(3, 17 - (wig > 0 ? 1 : 0), 2, 1.2, 'K'); G.ell(10, 17 - (wig < 0 ? 1 : 0), 2.2, 1.3, 'k');
      G.ell(11.5, 12.5, 2.4, 2.1, 'k'); G.set(12, 12, 'e'); G.set(13, 13, 'M');
      G.ell(6, 13.5, 4.8, 3.2, 's'); G.ell(6, 12.5, 3, 1.6, 'p'); G.set(4, 13, 'S'); G.set(8, 13, 'S');
      G.rect(1, 16, 10, 1, 'b');
    } else if (d === 1) {                             // from behind: head peeks over the shell
      G.ell(7, 8.5, 2.3, 2, 'k');
      G.ell(2, 15 - wig, 1.6, 1.2, 'K'); G.ell(12, 15 + wig, 1.6, 1.2, 'K');
      G.ball(7, 13, 5.6, 4.6, 'Ssp'); shellPattern(7, 13);
      G.set(7, 18, 'K');
    } else {                                          // facing you
      G.ell(2, 11 + wig, 1.6, 1.2, 'K'); G.ell(12, 11 - wig, 1.6, 1.2, 'K');
      G.ball(7, 11, 5.6, 4.4, 'Ssp'); shellPattern(7, 11);
      G.ell(1.5, 15 - wig, 1.8, 1.3, 'k'); G.ell(12.5, 15 + wig, 1.8, 1.3, 'k');
      G.ell(7, 15.5, 2.8, 2.4, 'k'); G.set(6, 15, 'e'); G.set(8, 15, 'e'); G.rect(6, 17, 3, 1, 'M');
    }
    G.outline('o');
    return G.rows();
  }
  function paintTurtleFace(frame) {
    var G = new AD.EK.Grid(26, 26);
    G.ell(13, 26, 12, 6, 's'); G.ell(13, 25, 9, 3, 'p'); G.set(8, 24, 'S'); G.set(18, 24, 'S'); G.set(13, 23, 'S');
    G.rect(10, 17, 6, 5, 'K');
    G.ell(13, 11.5, 9, 8, 'k');
    G.map(function (x, y, ch) { if (ch === 'k' && (x >= 19 || y >= 17)) return 'K'; return undefined; });
    G.set(9, 5, 'K'); G.set(16, 6, 'K'); G.set(12, 4, 'K');
    if (frame === 2) { G.rect(7, 11, 4, 1, 'e'); G.rect(15, 11, 4, 1, 'e'); }
    else { G.ell(9, 10.5, 2.4, 2.6, 'w'); G.ell(17, 10.5, 2.4, 2.6, 'w'); G.rect(9, 10, 2, 3, 'e'); G.rect(17, 10, 2, 3, 'e'); G.set(9, 10, 'w'); G.set(17, 10, 'w'); }
    G.set(6, 14, 'r'); G.set(7, 14, 'r'); G.set(19, 14, 'r'); G.set(20, 14, 'r');
    if (frame === 1) { G.rect(10, 15, 6, 2, 'M'); G.rect(11, 16, 4, 1, 'r'); }
    else { G.rect(10, 15, 6, 1, 'M'); G.set(9, 14, 'M'); G.set(16, 14, 'M'); }
    G.outline('o');
    return G.rows();
  }
  function paintCustom(id, c) {
    if (c.custom === 'turtle') {
      for (var d = 0; d < 3; d++) AD.EK.defPix('q_' + id + '_' + d, 14, 19, TURTLE, [paintTurtle(d, 0), paintTurtle(d, 1), paintTurtle(d, 2)], 7, 18);
    }
  }

  var madePerson = {};
  AD.qperson = function (id) {
    if (madePerson[id]) return;
    var c = AD.CAST[id];
    if (!c || c.none || !AD.EK || !AD.EK.Grid) return;
    madePerson[id] = true;
    if (c.custom) { paintCustom(id, c); return; }
    for (var d = 0; d < 3; d++) {
      AD.EK.defPix('q_' + id + '_' + d, 14, 19, pal(c), [paintPerson(c, d, 0), paintPerson(c, d, 1), paintPerson(c, d, 2)], 7, 18);
    }
  };

  // draw a person standing/walking; dir 0 down, 1 up, 2 right, 3 left
  AD.qdrawPerson = function (ctx, id, x, y, dir, frame, opts) {
    AD.qperson(id);
    var o = opts || {};
    var d = dir === 3 ? 2 : dir;
    var so = { flipX: dir === 3, scale: o.scale || 1, alpha: o.alpha, white: o.white };
    AD.sprites.draw(ctx, 'q_' + id + '_' + d, frame || 0, x, y, so);
  };

  // ------------------------------------------------------------------ portraits (26 x 26)
  function paintFace(c, frame) {
    var G = new AD.EK.Grid(26, 26);
    G.ell(13, 27, 11, 6.5, 't');
    G.map(function (x, y, ch) { if (ch === 't' && x >= 17) return 'T'; return undefined; });
    if (c.coat) { G.set(13, 23, 'y'); G.set(13, 25, 'y'); }
    G.rect(11, 18, 4, 3, 'S');
    G.ell(13, 11.5, 7.5, 8.5, 's');
    var style = c.hair2 || 'short';
    G.map(function (x, y, ch) {
      if (ch !== 's') return undefined;
      var hair = y <= 6 || (y <= 10 && (x <= 6 || x >= 20));
      if (style === 'long') hair = hair || (y <= 16 && (x <= 7 || x >= 19));
      if (hair) return x >= 17 ? 'H' : 'h';
      if (x >= 18 || y >= 18) return 'S';
      return undefined;
    });
    if (style === 'long') { G.rect(4, 8, 3, 13, 'h'); G.rect(20, 8, 3, 13, 'H'); }
    if (style === 'bun') G.ell(13, 2.5, 4, 2.6, 'h');
    if (style === 'curly') for (var cx = 7; cx <= 19; cx += 3) G.ell(cx, 3.5, 1.6, 1.6, 'H');
    // eyebrows, eyes, nose
    G.rect(8, 9, 3, 1, 'H'); G.rect(15, 9, 3, 1, 'H');
    if (frame === 2) { G.rect(9, 12, 2, 1, 'e'); G.rect(15, 12, 2, 1, 'e'); }
    else {
      G.rect(9, 11, 2, 2, 'e'); G.set(9, 11, 'w');
      G.rect(15, 11, 2, 2, 'e'); G.set(15, 11, 'w');
    }
    G.set(13, 14, 'S'); G.set(12, 14, 'k');
    if (c.glasses) {
      G.rect(7, 10, 5, 1, 'g'); G.rect(7, 13, 5, 1, 'g'); G.rect(7, 10, 1, 4, 'g'); G.rect(11, 10, 1, 4, 'g');
      G.rect(14, 10, 5, 1, 'g'); G.rect(14, 13, 5, 1, 'g'); G.rect(14, 10, 1, 4, 'g'); G.rect(18, 10, 1, 4, 'g');
      G.rect(12, 11, 2, 1, 'g');
    }
    if (c.beard) {
      G.map(function (x, y, ch) { if ((ch === 's' || ch === 'S') && y >= 15) return 'b'; return undefined; });
      G.rect(8, 15, 10, 1, 'b');
    }
    // mouth
    if (frame === 1) { G.rect(11, 16, 4, 2, 'M'); G.rect(12, 17, 2, 1, 'r'); }
    else G.rect(11, 16, 4, 1, 'M');
    if (c.eyepatch) { G.rect(8, 10, 4, 4, 'e'); G.line(4, 7, 22, 12, 'e'); }
    // hats
    if (c.hat === 'cap') {
      G.map(function (x, y, ch) { if ((ch === 'h' || ch === 'H') && y <= 5) return x >= 17 ? 'A' : 'a'; return undefined; });
      G.rect(5, 6, 17, 1, 'A');
    } else if (c.hat === 'captain') {
      G.rect(5, 0, 17, 5, 'a'); G.rect(4, 5, 19, 2, 'A'); G.rect(12, 2, 3, 2, 'y');
    } else if (c.hat === 'bucket') {
      G.rect(7, 0, 13, 4, 'a'); G.rect(4, 4, 19, 2, 'A');
    } else if (c.hat === 'pirate') {
      G.rect(7, 0, 13, 2, 'a'); G.rect(2, 2, 23, 3, 'a'); G.rect(3, 4, 21, 1, 'y');
      G.rect(12, 1, 3, 2, 'w'); G.set(13, 3, 'e');
    } else if (c.hat === 'goggles') {
      G.rect(4, 6, 19, 2, 'A');
      G.ell(10, 5.5, 2.6, 2.3, 'g'); G.ell(16, 5.5, 2.6, 2.3, 'g');
      G.set(9, 4, 'w'); G.set(15, 4, 'w');
    } else if (c.hat === 'chef') {
      G.ell(13, 3, 8.5, 3.6, 'a'); G.rect(5, 4, 17, 4, 'a'); G.rect(5, 7, 17, 1, 'A');
      G.set(9, 2, 'A'); G.set(16, 2, 'A');
    } else if (c.hat === 'pith') {
      G.ell(13, 3.5, 8.5, 4.5, 'a'); G.rect(2, 6, 23, 2, 'A'); G.rect(5, 5, 17, 1, 'A'); G.set(10, 1, 'w'); G.set(11, 1, 'w');
    }
    G.outline('o');
    return G.rows();
  }

  var madeFace = {};
  AD.qface = function (id) {
    if (madeFace[id]) return;
    var c = AD.CAST[id];
    if (!c || c.none || !AD.EK || !AD.EK.Grid) return;
    madeFace[id] = true;
    if (c.custom === 'turtle') { AD.EK.defPix('face_' + id, 26, 26, TURTLE, [paintTurtleFace(0), paintTurtleFace(1), paintTurtleFace(2)], 13, 13); return; }
    AD.EK.defPix('face_' + id, 26, 26, pal(c), [paintFace(c, 0), paintFace(c, 1), paintFace(c, 2)], 13, 13);
  };

  // ------------------------------------------------------------------ dialogue box
  var BOX_H = 66, TEXT_W = 156, TEXT_W_FULL = 216, LINES = 4, CPS = 46;
  var T = { active: false };
  var st = { lines: null, i: 0, pages: null, page: 0, shown: 0, t: 0, done: null, who: 'narrator', blipAt: 0 };

  function pageChars() {
    var p = st.pages && st.pages[st.page];
    if (!p) return 0;
    var n = 0;
    for (var i = 0; i < p.length; i++) n += p[i].length;
    return n;
  }
  function nextLine() {
    st.i++;
    if (!st.lines || st.i >= st.lines.length) { finish(); return; }
    var L = st.lines[st.i] || ['narrator', ''];
    var c = AD.CAST[L[0]] || AD.CAST.narrator;
    var lines = AD.font.wrap(String(L[1] || ''), c.none ? TEXT_W_FULL : TEXT_W, 1);
    st.pages = [];
    for (var k = 0; k < lines.length; k += LINES) st.pages.push(lines.slice(k, k + LINES));
    if (!st.pages.length) st.pages.push(['']);
    st.page = 0; st.shown = 0; st.t = 0; st.blipAt = 0;
    st.who = AD.CAST[L[0]] ? L[0] : 'narrator';
    if (!c.none) AD.qface(st.who);
  }
  function finish() {
    T.active = false;
    var cb = st.done;
    st.done = null;
    if (cb) cb();
  }

  // lines: [[who, text], ...]; onDone runs when the last line is closed (or skipped)
  T.start = function (lines, onDone) {
    st.lines = lines || [];
    st.i = -1;
    st.done = onDone || null;
    T.active = true;
    nextLine();
  };
  T.advance = function () {
    if (!T.active) return;
    var n = pageChars();
    if (st.shown < n) { st.shown = n; return; }
    if (st.page + 1 < st.pages.length) { st.page++; st.shown = 0; st.t = 0; return; }
    sfx('click');
    nextLine();
  };
  T.skip = function () {
    if (!T.active) return;
    st.i = st.lines ? st.lines.length : 0;
    finish();
  };
  T.speaker = function () { return T.active ? st.who : null; };
  T.typing = function () { return T.active && st.shown < pageChars(); };

  T.update = function (dt) {
    if (!T.active) return;
    st.t += dt;
    var n = pageChars();
    if (st.shown < n) {
      st.shown = Math.min(n, st.shown + dt * CPS);
      if (st.shown - st.blipAt >= 3) { st.blipAt = st.shown; sfx('talk', { pitch: 0.9 + Math.random() * 0.3 }); }
    }
    var I = AD.input;
    if (I.taps.length) { I.taps.length = 0; T.advance(); return; }
    if (I.keysPressed.has('Enter') || I.keysPressed.has('Space')) {
      I.keysPressed['delete']('Enter'); I.keysPressed['delete']('Space');
      T.advance();
    }
  };

  T.boxRect = function () {
    var v = AD.view;
    return { x: v.ox + 4, y: v.h - (v.safeBottom || 0) - BOX_H - 6, w: 232, h: BOX_H };
  };

  T.draw = function (ctx) {
    if (!T.active || !st.pages) return;
    var b = T.boxRect(), c = AD.CAST[st.who] || AD.CAST.narrator;
    AD.ui.panel(ctx, b, { style: 'dark', alpha: 0.97 });
    var tx = b.x + 8, ty = b.y + 8, talking = T.typing();
    if (!c.none) {
      rect(ctx, b.x + 5, b.y + 5, 56, 56, '#02070d');
      rect(ctx, b.x + 6, b.y + 6, 54, 54, U.mixColor(c.tag, '#0c1a29', 0.72));
      rect(ctx, b.x + 6, b.y + 40, 54, 20, U.mixColor(c.tag, '#0c1a29', 0.82));
      var blink = !talking && (st.t % 3.4) > 3.25;
      AD.sprites.draw(ctx, 'face_' + st.who, talking && Math.floor(st.t * 9) % 2 === 0 ? 1 : (blink ? 2 : 0),
        b.x + 33, b.y + 33, { scale: 2 });
      tx = b.x + 68;
      txt(ctx, c.name, tx, ty, { color: c.tag, shadow: '#02070d' });
      ty += 11;
    } else ty += 4;
    var lines = st.pages[st.page], left = Math.floor(st.shown);
    for (var i = 0; i < lines.length && left > 0; i++) {
      var s = lines[i].substr(0, left);
      left -= lines[i].length;
      txt(ctx, s, tx, ty + i * 10, { color: c.none ? '#cfe8ff' : '#ffffff', shadow: '#02070d' });
    }
    if (!talking && Math.floor(st.t * 3) % 2 === 0) {
      var ax = b.x + b.w - 12, ay = b.y + b.h - 11;
      rect(ctx, ax, ay, 5, 1, '#ffe066'); rect(ctx, ax + 1, ay + 1, 3, 1, '#ffe066'); rect(ctx, ax + 2, ay + 2, 1, 1, '#ffe066');
    }
  };

  AD.talk = T;

  // ------------------------------------------------------------------ stage (cutscene backdrops)
  function sky(ctx, v, cols, y1) {
    var g = ctx.createLinearGradient(0, 0, 0, Math.max(1, y1));
    g.addColorStop(0, cols[0]);
    g.addColorStop(0.6, cols[1]);
    g.addColorStop(1, cols[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, v.w, Math.ceil(y1));
  }
  function sea(ctx, v, y0, top, bot, t, glint) {
    var g = ctx.createLinearGradient(0, y0, 0, v.h);
    g.addColorStop(0, top);
    g.addColorStop(1, bot);
    ctx.fillStyle = g;
    ctx.fillRect(0, y0, v.w, v.h - y0);
    ctx.fillStyle = glint;
    for (var i = 0; i < 26; i++) {
      var yy = y0 + 3 + ((i * 37) % Math.max(8, v.h - y0 - 6));
      var xx = ((i * 53 + t * (6 + (i % 3) * 3)) % (v.w + 30)) - 15;
      ctx.globalAlpha = 0.35 + 0.25 * Math.sin(t * 2 + i);
      ctx.fillRect(Math.round(xx), Math.round(yy), 4 + (i % 4) * 2, 1);
    }
    ctx.globalAlpha = 1;
  }
  function clouds(ctx, v, t, color, y) {
    ctx.fillStyle = color;
    for (var k = 0; k < 4; k++) {
      var cx = Math.round(((t * (2 + k) + k * 130) % (v.w + 80)) - 40), cy = y + k * 13 - (k % 2) * 6;
      ctx.fillRect(cx, cy, 22, 4); ctx.fillRect(cx + 4, cy - 3, 12, 3); ctx.fillRect(cx + 16, cy - 1, 10, 3);
    }
  }
  function sunDisc(ctx, x, y, r, c1, c2) {
    for (var yy = -r; yy <= r; yy++) {
      var w = Math.round(Math.sqrt(r * r - yy * yy));
      rect(ctx, x - w, y + yy, w * 2, 1, yy < -r * 0.3 ? c2 : c1);
    }
  }
  function house(ctx, x, gy) {
    rect(ctx, x, gy - 30, 44, 30, '#e8d2a8');
    for (var i = 0; i < 5; i++) rect(ctx, x, gy - 30 + i * 6, 44, 1, '#c8a878');
    for (var r = 0; r < 12; r++) rect(ctx, x - 4 + r, gy - 31 - r, 52 - r * 2, 1, r % 3 === 0 ? '#a83a2a' : '#d24a3a');
    rect(ctx, x + 18, gy - 18, 9, 18, '#6a3a1a'); rect(ctx, x + 24, gy - 10, 1, 1, '#ffd23f');
    rect(ctx, x + 5, gy - 22, 8, 7, '#6fd6ff'); rect(ctx, x + 8, gy - 22, 1, 7, '#e8d2a8'); rect(ctx, x + 5, gy - 19, 8, 1, '#e8d2a8');
    rect(ctx, x + 31, gy - 22, 8, 7, '#6fd6ff'); rect(ctx, x + 34, gy - 22, 1, 7, '#e8d2a8');
  }
  function pierDeck(ctx, v, gy) {
    rect(ctx, 0, gy, v.w, 7, '#a8743a');
    for (var x = 0; x < v.w; x += 9) rect(ctx, x, gy, 1, 7, '#7a5028');
    rect(ctx, 0, gy, v.w, 1, '#d8a060');
    rect(ctx, 0, gy + 7, v.w, 2, '#5a3a1a');
    for (var p = 6; p < v.w; p += 40) rect(ctx, p, gy + 9, 4, 30, '#5a3a1a');
  }

  var BG = {
    pier: function (ctx, v, t, gy) {
      sky(ctx, v, ['#4aa8e8', '#8fd4ff', '#d8f4ff'], gy - 36);
      sunDisc(ctx, v.w - 50, 34, 11, '#ffe08a', '#fff6c8');
      clouds(ctx, v, t, '#ffffff', 40);
      sea(ctx, v, gy - 36, '#3fc4d8', '#1f8fb0', t, '#bff6ff');
      rect(ctx, v.ox + 150, gy - 44, 90, 8, '#d9a86c');
      rect(ctx, v.ox + 150, gy - 46, 90, 2, '#5fbf4a');
      house(ctx, v.ox + 176, gy - 44);
      pierDeck(ctx, v, gy);
    },
    sunset: function (ctx, v, t, gy) {
      sky(ctx, v, ['#3a2a6a', '#e0607a', '#ffb86a'], gy - 36);
      sunDisc(ctx, v.ox + 70, gy - 40, 16, '#ff9a4a', '#ffd08a');
      clouds(ctx, v, t, '#ff9ab0', 30);
      sea(ctx, v, gy - 36, '#e0708a', '#3a2a6a', t, '#ffd0a0');
      rect(ctx, v.ox + 150, gy - 44, 90, 8, '#b07a5a');
      rect(ctx, v.ox + 150, gy - 46, 90, 2, '#4a8a4a');
      house(ctx, v.ox + 176, gy - 44);
      rect(ctx, v.ox + 188, gy - 66, 4, 4, Math.floor(t * 2) % 2 ? '#ffe066' : '#ffcc33');
      pierDeck(ctx, v, gy);
    },
    ship: function (ctx, v, t, gy) {
      sky(ctx, v, ['#05060f', '#141a3a', '#2a2a5a'], gy - 20);
      for (var i = 0; i < 40; i++) {
        ctx.globalAlpha = 0.4 + 0.4 * Math.sin(t * 1.5 + i * 7);
        rect(ctx, (i * 73) % v.w, (i * 41) % Math.max(10, gy - 60), 1, 1, '#ffffff');
      }
      ctx.globalAlpha = 1;
      sunDisc(ctx, v.ox + 40, 40, 10, '#e8e8f0', '#ffffff');
      sea(ctx, v, gy - 20, '#141a3a', '#05060f', t, '#6a6aa0');
      var sx = v.ox + 30, bob = Math.round(Math.sin(t * 1.2) * 1.5);
      rect(ctx, sx + 60, gy - 120 + bob, 3, 120, '#2a1a10');
      rect(ctx, sx + 120, gy - 100 + bob, 3, 100, '#2a1a10');
      for (var s = 0; s < 36; s++) {
        rect(ctx, sx + 64, gy - 112 + s + bob, 30 - Math.abs(s - 18) * 0.6, 1, '#5a2a7a');
        if (s < 30) rect(ctx, sx + 124, gy - 94 + s + bob, 24 - Math.abs(s - 15) * 0.6, 1, '#5a2a7a');
      }
      rect(ctx, sx + 66, gy - 100 + bob, 10, 8, '#e8e8f0'); rect(ctx, sx + 68, gy - 98 + bob, 2, 2, '#15101a'); rect(ctx, sx + 72, gy - 98 + bob, 2, 2, '#15101a');
      for (var k = 0; k < 22; k++) rect(ctx, sx + k * 2 - 6, gy - 2 + bob + Math.round(k * 0.25), 190 - k * 4, 1, k === 0 ? '#3a2a4a' : '#15101a');
      rect(ctx, sx - 6, gy - 4 + bob, 190, 3, '#2a1a3a');
      for (var w = 0; w < 5; w++) rect(ctx, sx + 20 + w * 32, gy + 6 + bob, 6, 4, Math.floor(t * 3 + w) % 4 ? '#ff7ab6' : '#ffd23f');
    },
    cliffs: function (ctx, v, t, gy) {
      sky(ctx, v, ['#58b8f0', '#a8e0ff', '#e8f8ff'], v.h);
      clouds(ctx, v, t, '#ffffff', 24);
      sea(ctx, v, gy + 30, '#2aa8c8', '#0f5a7a', t, '#bff6ff');
      rect(ctx, 0, gy, v.w, v.h - gy, '#7a7a86');
      for (var x = 0; x < v.w; x += 7) rect(ctx, x, gy + 3 + (x * 13) % 9, 4, 2, '#5a5a66');
      rect(ctx, 0, gy - 3, v.w, 4, '#5fbf4a');
      rect(ctx, 0, gy - 3, v.w, 1, '#8fe07a');
      for (var gl = 0; gl < 3; gl++) {
        var gx = ((t * (14 + gl * 4) + gl * 90) % (v.w + 40)) - 20, gyy = 50 + gl * 18 + Math.sin(t * 2 + gl) * 5;
        var fl = Math.floor(t * 6 + gl) % 2;
        rect(ctx, gx - 4, gyy - fl, 3, 1, '#ffffff'); rect(ctx, gx - 1, gyy, 3, 1, '#ffffff'); rect(ctx, gx + 2, gyy - fl, 3, 1, '#ffffff');
      }
    },
    lighthouse: function (ctx, v, t, gy) {
      sky(ctx, v, ['#2a1a4a', '#c0507a', '#ff9a5a'], gy);
      sea(ctx, v, gy - 24, '#8a4a7a', '#2a1a4a', t, '#ffb08a');
      var lx = v.ox + 170;
      for (var y = 0; y < 110; y++) {
        var w = 16 + Math.round(y * 0.08);
        rect(ctx, lx - w / 2, gy - 110 + y, w, 1, Math.floor(y / 14) % 2 ? '#e84a4a' : '#f4f4f4');
      }
      rect(ctx, lx - 12, gy - 124, 24, 14, '#2a2a3a');
      rect(ctx, lx - 8, gy - 121, 16, 9, '#ffe066');
      rect(ctx, lx - 14, gy - 128, 28, 4, '#e84a4a');
      var ang = t * 1.4;
      ctx.save();
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = '#fff6b0';
      ctx.beginPath();
      ctx.moveTo(lx, gy - 117);
      ctx.lineTo(lx + Math.cos(ang) * 400, gy - 117 + Math.sin(ang) * 40 - 20);
      ctx.lineTo(lx + Math.cos(ang) * 400, gy - 117 + Math.sin(ang) * 40 + 20);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      rect(ctx, 0, gy, v.w, v.h - gy, '#6a5a6a');
      for (var x = 0; x < v.w; x += 11) rect(ctx, x, gy + 2 + (x * 7) % 6, 6, 2, '#4a3a4a');
      rect(ctx, 0, gy, v.w, 1, '#9a8a9a');
    },
    house: function (ctx, v, t, gy) {
      rect(ctx, 0, 0, v.w, v.h, '#8a5a32');
      for (var y = 0; y < gy; y += 8) rect(ctx, 0, y, v.w, 1, '#6a4222');
      var wx = v.ox + 40;
      rect(ctx, wx - 2, 38, 52, 40, '#5a3a1a');
      rect(ctx, wx, 40, 48, 22, '#8fd4ff');
      rect(ctx, wx, 62, 48, 14, '#1f8fb0');
      rect(ctx, wx + 23, 40, 2, 36, '#5a3a1a'); rect(ctx, wx, 57, 48, 2, '#5a3a1a');
      rect(ctx, v.ox + 130, 60, 70, 3, '#5a3a1a');
      rect(ctx, v.ox + 138, 46, 16, 14, '#9fe8fa'); rect(ctx, v.ox + 142, 50, 8, 5, '#ffd23f'); rect(ctx, v.ox + 144, 43, 4, 3, '#a8743a');
      rect(ctx, v.ox + 162, 50, 8, 10, '#6a3a8a'); rect(ctx, v.ox + 174, 52, 6, 8, '#3a8a5a'); rect(ctx, v.ox + 184, 49, 10, 11, '#c8a060');
      rect(ctx, 0, gy, v.w, v.h - gy, '#6a4222');
      for (var x = 0; x < v.w; x += 12) rect(ctx, x, gy, 1, v.h - gy, '#4a2a12');
      rect(ctx, 0, gy, v.w, 1, '#a8743a');
    },
    map: function (ctx, v, t) {
      rect(ctx, 0, 0, v.w, v.h, '#3a2a1a');
      var mx = v.ox + 14, my = 30 + (v.safeTop || 0), mw = 212, mh = Math.min(220, v.h - my - 90);
      rect(ctx, mx, my, mw, mh, '#e8d2a0');
      rect(ctx, mx + 3, my + 3, mw - 6, mh - 6, '#f2e0b4');
      for (var i = 0; i < 30; i++) rect(ctx, mx + 6 + (i * 37) % (mw - 12), my + 6 + (i * 53) % (mh - 12), 2, 1, '#d8c090');
      var ix = mx + 40, iy = my + mh - 50;
      for (var k = 0; k < 14; k++) rect(ctx, ix - 14 + Math.abs(k - 7), iy - 7 + k, 30 - Math.abs(k - 7) * 2, 1, '#9ac07a');
      rect(ctx, ix - 2, iy - 2, 3, 3, '#a83a2a');
      var ax = mx + mw - 50, ay = my + 44;
      for (var d = 0; d < 16; d++) {
        var u = d / 16;
        if (d % 2 === 0) rect(ctx, ix + (ax - ix) * u, iy + (ay - iy) * u + Math.sin(u * 6) * 8, 3, 2, '#8a5a32');
      }
      var p = Math.floor(t * 3) % 2;
      rect(ctx, ax - 5, ay - 5, 11, 2, p ? '#d02a2a' : '#a01a1a'); rect(ctx, ax - 1, ay - 9, 2, 11, p ? '#d02a2a' : '#a01a1a');
      txt(ctx, 'ATLANTIS?', ax, ay + 10, { color: '#8a2a1a', align: 'center' });
      var cx = mx + mw - 26, cy = my + mh - 26;
      rect(ctx, cx - 1, cy - 10, 3, 21, '#8a5a32'); rect(ctx, cx - 10, cy - 1, 21, 3, '#8a5a32');
      txt(ctx, 'N', cx - 2, cy - 19, { color: '#8a5a32' });
    },
    // ---- chapter 2
    town: function (ctx, v, t, gy) {
      sky(ctx, v, ['#58b8f0', '#9fdcff', '#e0f6ff'], gy);
      clouds(ctx, v, t, '#ffffff', 26);
      var walls = ['#e8d2a8', '#f2c0a0', '#c8e0b0', '#b8d0f0', '#f0e0a0'], roofs = ['#d24a3a', '#3a6ad2', '#4aa84a', '#a8643a', '#7a5acd'];
      var base = gy - 14, i, k, hx = -12;
      for (i = 0; hx < v.w; i++) {
        var w = 40 + (i * 13) % 16, hh = 34 + (i * 7) % 18;
        rect(ctx, hx, base - hh, w, hh, walls[i % 5]);
        for (k = 0; k < 10; k++) rect(ctx, hx - 3 + k, base - hh - 1 - k, w + 6 - k * 2, 1, roofs[i % 5]);
        rect(ctx, hx + 6, base - hh + 8, 7, 7, '#6fd6ff'); rect(ctx, hx + w - 13, base - hh + 8, 7, 7, '#6fd6ff');
        rect(ctx, hx + Math.round(w / 2) - 4, base - 12, 8, 12, '#6a3a1a');
        hx += w + 4;
      }
      var flags = ['#ff5a4e', '#ffe066', '#6fd6ff', '#7dff9a'];
      for (k = 0; k < v.w; k += 8) rect(ctx, k, base - 58 + Math.round(Math.sin(k * 0.05) * 3), 4, 3, flags[(k / 8) % 4]);
      for (i = 0; i < 3; i++) {
        var sx = v.ox + 14 + i * 78, aw = ['#e84a4a', '#3a8ad2', '#4aa84a'][i];
        for (k = 0; k < 44; k += 4) rect(ctx, sx + k, gy - 26, 4, 6, (k / 4) % 2 ? aw : '#f4f4f4');
        rect(ctx, sx, gy - 20, 44, 2, U.shadeColor(aw, -0.35));
        rect(ctx, sx + 2, gy - 18, 2, 18, '#6a4222'); rect(ctx, sx + 40, gy - 18, 2, 18, '#6a4222');
        rect(ctx, sx + 2, gy - 9, 40, 6, '#8a5a30'); rect(ctx, sx + 2, gy - 9, 40, 1, '#c89050');
        for (k = 0; k < 6; k++) rect(ctx, sx + 6 + k * 6, gy - 12, 3, 3, ['#ff4a5a', '#ff9a3c', '#ffe066', '#7fd65a', '#9fc4dc', '#ff4a5a'][k]);
      }
      rect(ctx, 0, gy, v.w, v.h - gy, '#8a8478');
      for (var y = gy + 1; y < gy + 44; y += 5) for (var x = (y % 2) * 4; x < v.w; x += 8) rect(ctx, x, y, 5, 3, '#a8a294');
      rect(ctx, 0, gy, v.w, 1, '#c4beb0');
    },
    junkyard: function (ctx, v, t, gy) {
      sky(ctx, v, ['#8aa0b4', '#b8c8d4', '#dce6ec'], gy);
      clouds(ctx, v, t, '#eef2f6', 22);
      var cx = v.ox + 196, k;
      rect(ctx, cx, gy - 118, 5, 118, '#e8b030');
      for (k = 0; k < 118; k += 10) rect(ctx, cx, gy - 118 + k, 5, 1, '#a87810');
      rect(ctx, cx - 70, gy - 122, 80, 5, '#e8b030');
      var sw = Math.round(Math.sin(t * 0.8) * 3);
      rect(ctx, cx - 56 + sw, gy - 117, 1, 44, '#3a3a44');
      rect(ctx, cx - 63 + sw, gy - 73, 15, 6, '#e84a5a'); rect(ctx, cx - 63 + sw, gy - 69, 3, 4, '#dfe8f1'); rect(ctx, cx - 51 + sw, gy - 69, 3, 4, '#dfe8f1');
      var piles = [[v.ox + 30, 42, 26], [v.ox + 100, 34, 18], [v.ox + 150, 30, 22], [v.ox - 20, 30, 18], [v.ox + 250, 40, 24]];
      for (var p = 0; p < piles.length; p++) {
        var px0 = piles[p][0], rw = piles[p][1], rh = piles[p][2];
        for (var yy = 0; yy < rh; yy++) {
          var half = Math.round(rw * Math.sqrt(1 - Math.pow(1 - yy / rh, 2)));
          rect(ctx, px0 - half, gy - rh + yy, half * 2, 1, yy < 2 ? '#8a8e96' : '#5a5e66');
        }
        rect(ctx, px0 - 10, gy - rh + 6, 14, 2, '#a8643a'); rect(ctx, px0 + 6, gy - rh + 3, 2, 10, '#c8d0d8');
        rect(ctx, px0 - 4, gy - rh + 12, 7, 7, '#2a2a30'); rect(ctx, px0 - 2, gy - rh + 14, 3, 3, '#8a8e96');
      }
      rect(ctx, v.ox + 60, gy - 12, 40, 10, '#6a4222'); rect(ctx, v.ox + 62, gy - 10, 36, 4, '#8a5a30');
      rect(ctx, 0, gy, v.w, v.h - gy, '#a08a6a');
      for (k = 0; k < 60; k++) rect(ctx, (k * 53) % v.w, gy + 2 + (k * 17) % 40, 2, 1, '#7a6448');
      rect(ctx, 0, gy, v.w, 1, '#c0aa88');
    },
    docks: function (ctx, v, t, gy) {
      sky(ctx, v, ['#030612', '#0a1430', '#1a2448'], gy - 18);
      for (var i = 0; i < 46; i++) {
        ctx.globalAlpha = 0.35 + 0.4 * Math.sin(t * 1.3 + i * 5);
        rect(ctx, (i * 61) % v.w, (i * 37) % Math.max(10, gy - 70), 1, 1, '#ffffff');
      }
      ctx.globalAlpha = 1;
      sunDisc(ctx, v.ox + 50, 38, 9, '#e8e8f0', '#ffffff');
      sea(ctx, v, gy - 18, '#0a1838', '#030612', t, '#3a4a8a');
      var wx = v.ox + 128, k;
      rect(ctx, wx, gy - 84, 124, 66, '#1a1e2a');
      for (k = 0; k < 14; k++) rect(ctx, wx - 4 + k * 2, gy - 85 - k, 132 - k * 4, 1, '#2a2e3a');
      for (k = 0; k < 124; k += 6) rect(ctx, wx + k, gy - 84, 1, 66, '#12141c');
      rect(ctx, wx + 46, gy - 50, 32, 32, '#0a0c12'); rect(ctx, wx + 46, gy - 50, 32, 2, '#ff5a3a');
      rect(ctx, wx + 50, gy - 20, 24, 2, Math.floor(t * 2) % 2 ? '#ffd860' : '#c8a040');
      for (k = 0; k < 3; k++) rect(ctx, wx + 10 + k * 40, gy - 72, 10, 6, (Math.floor(t * 0.7) + k) % 4 ? '#ffd860' : '#5a4a20');
      for (var l = 0; l < 3; l++) {
        var lx = v.ox + 24 + l * 92;
        ctx.globalAlpha = 0.14; ctx.fillStyle = '#ffd860';
        for (k = 0; k < 34; k++) ctx.fillRect(lx - 2 - k * 0.6, gy - 40 + k, 6 + k * 1.2, 1);
        ctx.globalAlpha = 1;
        rect(ctx, lx, gy - 42, 2, 42, '#2a2a3a'); rect(ctx, lx - 3, gy - 46, 8, 2, '#2a2a3a'); rect(ctx, lx - 2, gy - 44, 6, 3, '#ffe066');
      }
      rect(ctx, 0, gy, v.w, 7, '#5a3a1a');
      for (k = 0; k < v.w; k += 9) rect(ctx, k, gy, 1, 7, '#3a2410');
      rect(ctx, 0, gy, v.w, 1, '#8a5a30'); rect(ctx, 0, gy + 7, v.w, 2, '#2a1a0a');
      for (var pp = 6; pp < v.w; pp += 40) rect(ctx, pp, gy + 9, 4, 30, '#2a1a0a');
    },
    // ---- chapter 3
    workshop: function (ctx, v, t, gy) {             // Juno's workshop: pegboard of tools, a big engine, a light bulb
      rect(ctx, 0, 0, v.w, gy, '#5a4232');
      var k, x;
      for (x = 0; x < v.w; x += 10) rect(ctx, x, 0, 1, gy, '#4a3424');
      var bx = v.ox + 18;
      rect(ctx, bx, 34, 92, 54, '#c8a070'); rect(ctx, bx, 34, 92, 2, '#e0bc88');
      for (k = 0; k < 40; k++) rect(ctx, bx + 4 + (k % 10) * 9, 40 + Math.floor(k / 10) * 12, 1, 1, '#8a6a40');
      rect(ctx, bx + 8, 42, 3, 20, '#9aa6b4'); rect(ctx, bx + 6, 40, 7, 4, '#9aa6b4'); rect(ctx, bx + 8, 41, 3, 2, '#c8a070');
      rect(ctx, bx + 22, 44, 16, 8, '#d02a2a'); rect(ctx, bx + 28, 52, 4, 12, '#3a2410');
      rect(ctx, bx + 46, 42, 2, 22, '#c8d0d8'); rect(ctx, bx + 44, 62, 6, 3, '#3a2410');
      for (k = 0; k < 6; k++) rect(ctx, bx + 58 + k * 5, 44 + (k % 2) * 3, 2, 14, ['#ffd23f', '#3a8ad2', '#4aa84a'][k % 3]);
      rect(ctx, bx, gy - 30, 104, 5, '#8a5a30'); rect(ctx, bx, gy - 30, 104, 1, '#c89050');
      rect(ctx, bx + 4, gy - 25, 4, 25, '#5a3a1a'); rect(ctx, bx + 96, gy - 25, 4, 25, '#5a3a1a');
      rect(ctx, bx + 14, gy - 38, 12, 8, '#3a8aa0'); rect(ctx, bx + 32, gy - 36, 18, 6, '#6a6e7a'); rect(ctx, bx + 60, gy - 40, 6, 10, '#ffd23f');
      var ex = v.ox + 172, ey = gy - 62;                 // the engine
      rect(ctx, ex - 30, ey, 60, 48, '#4a4e5a'); rect(ctx, ex - 30, ey, 60, 3, '#7a7e8a');
      rect(ctx, ex - 24, ey + 10, 14, 30, '#3a3e48'); rect(ctx, ex - 4, ey + 10, 14, 30, '#3a3e48'); rect(ctx, ex + 16, ey + 10, 8, 30, '#3a3e48');
      var gr = Math.floor(t * 4) % 2;
      for (k = 0; k < 8; k++) {
        var ga = k / 8 * Math.PI * 2 + t * 1.5;
        rect(ctx, ex + 2 + Math.cos(ga) * 11 - 2, ey - 8 + Math.sin(ga) * 11 - 2, 4, 4, '#c8a040');
      }
      sunDisc(ctx, ex + 2, ey - 8, 8, '#a87810', '#c8a040'); rect(ctx, ex, ey - 10, 4, 4, '#4a4e5a');
      rect(ctx, ex - 40, ey + 20, 10, 3, '#9aa6b4'); rect(ctx, ex + 30, ey + 14, 14, 3, '#9aa6b4');
      if (gr) rect(ctx, ex + 42, ey + 12, 2, 2, '#ffe066');
      var lx = v.ox + 120, fl = 0.85 + 0.15 * Math.sin(t * 9);
      rect(ctx, lx, 0, 1, 22, '#2a2a30'); rect(ctx, lx - 3, 22, 7, 6, '#ffe066');
      ctx.globalAlpha = 0.12 * fl; ctx.fillStyle = '#ffe8a0';
      for (k = 0; k < 40; k++) ctx.fillRect(lx - 2 - k * 1.4, 28 + k * 3, 5 + k * 2.8, 3);
      ctx.globalAlpha = 1;
      rect(ctx, 0, gy, v.w, v.h - gy, '#6a6a72');
      for (k = 0; k < 30; k++) rect(ctx, (k * 47) % v.w, gy + 3 + (k * 13) % 40, 3 + k % 4, 1, '#58585f');
      rect(ctx, v.ox + 60, gy + 10, 14, 4, '#3a3a40'); rect(ctx, 0, gy, v.w, 1, '#8a8a92');
    },
    cave: function (ctx, v, t, gy) {                 // the sea cave: glowing crystals, drips, a pool
      rect(ctx, 0, 0, v.w, v.h, '#1a1824');
      var k;
      for (k = 0; k < 9; k++) {                       // stalactites
        var sx = (k * 61 + 13) % v.w, sl = 14 + (k * 17) % 26;
        for (var yy = 0; yy < sl; yy++) rect(ctx, sx - (sl - yy) * 0.18, yy, 1 + (sl - yy) * 0.36, 1, yy < 3 ? '#3a3648' : '#2a2838');
      }
      var cr = [[v.ox + 22, gy - 34, '#6fe8ff'], [v.ox + 214, gy - 48, '#c890ff'], [v.ox + 150, 40, '#6fe8ff'], [v.ox + 60, 58, '#c890ff']];
      for (k = 0; k < cr.length; k++) {
        var c0 = cr[k], gl = 0.1 + 0.06 * Math.sin(t * 2 + k);
        ctx.globalAlpha = gl; sunDisc(ctx, c0[0], c0[1] + 2, 11, c0[2], c0[2]); ctx.globalAlpha = gl * 0.6; sunDisc(ctx, c0[0], c0[1] + 2, 16, c0[2], c0[2]); ctx.globalAlpha = 1;
        for (var s = 0; s < 3; s++) {
          var cx = c0[0] - 5 + s * 5, ch = 10 + (s % 2) * 6;
          for (var r = 0; r < ch; r++) rect(ctx, cx - Math.round((ch - r) * 0.25), c0[1] - r + 6, 1 + Math.round((ch - r) * 0.5), 1, r > ch - 3 ? '#ffffff' : c0[2]);
        }
      }
      for (k = 0; k < 3; k++) {                       // drips
        var dy = (t * 40 + k * 70) % (gy - 20);
        rect(ctx, v.ox + 80 + k * 50, 20 + dy, 1, 2, '#9fe8fa');
      }
      sea(ctx, v, gy + 6, '#1a4a6a', '#0a1a2a', t, '#6fd6ff');
      rect(ctx, 0, gy, v.w, 6, '#4a4658'); rect(ctx, 0, gy, v.w, 1, '#6a6678');
      for (k = 0; k < v.w; k += 13) rect(ctx, k, gy + 2, 6, 2, '#3a3648');
    },
    reef: function (ctx, v, t, gy) {                 // underwater: rays of light, swaying kelp, bubbles
      var g = ctx.createLinearGradient(0, 0, 0, v.h);
      g.addColorStop(0, '#2a9ac8'); g.addColorStop(0.6, '#145a8a'); g.addColorStop(1, '#0a2a4a');
      ctx.fillStyle = g; ctx.fillRect(0, 0, v.w, v.h);
      var k;
      ctx.globalAlpha = 0.1; ctx.fillStyle = '#dff8ff';
      for (k = 0; k < 4; k++) {
        var rx = v.ox + 20 + k * 60 + Math.sin(t * 0.5 + k) * 8;
        for (var yy = 0; yy < gy; yy += 2) ctx.fillRect(rx + yy * 0.3, yy, 10 + yy * 0.08, 2);
      }
      ctx.globalAlpha = 1;
      for (k = 0; k < 7; k++) {                       // kelp
        var kx = (k * 43 + 10) % v.w, kh = 50 + (k * 23) % 50;
        for (var s = 0; s < kh; s += 2) rect(ctx, kx + Math.sin(t * 1.4 + s * 0.08 + k) * (s * 0.08), gy - s, 3, 2, s % 8 < 4 ? '#2f8a3a' : '#3fa04a');
      }
      for (k = 0; k < 14; k++) {                      // bubbles
        var by = gy - ((t * (16 + k % 4 * 6) + k * 47) % gy), bxx = (k * 71) % v.w + Math.sin(t * 2 + k) * 3;
        rect(ctx, bxx, by, 2, 2, '#bff6ff');
      }
      rect(ctx, 0, gy, v.w, v.h - gy, '#c8b88a');
      for (k = 0; k < 40; k++) rect(ctx, (k * 37) % v.w, gy + 2 + (k * 11) % 30, 2, 1, '#a8986a');
      rect(ctx, v.ox + 30, gy - 10, 26, 10, '#6a6a76'); rect(ctx, v.ox + 180, gy - 14, 34, 14, '#5a5a66');
      rect(ctx, v.ox + 190, gy - 22, 6, 8, '#ff7a9c'); rect(ctx, v.ox + 198, gy - 26, 5, 12, '#ff9a3c');
      rect(ctx, 0, gy, v.w, 1, '#e8d8aa');
    },
    cargo: function (ctx, v, t, gy) {                // Vex's cargo ship, the IRON GULL, at night
      sky(ctx, v, ['#030612', '#0a1430', '#1a2448'], gy - 30);
      var k;
      for (k = 0; k < 40; k++) {
        ctx.globalAlpha = 0.35 + 0.4 * Math.sin(t * 1.3 + k * 5);
        rect(ctx, (k * 67) % v.w, (k * 29) % Math.max(10, gy - 90), 1, 1, '#ffffff');
      }
      ctx.globalAlpha = 1;
      sea(ctx, v, gy - 30, '#0a1838', '#030612', t, '#3a4a8a');
      var mx = v.ox + 150, bob = Math.round(Math.sin(t * 1.1) * 1.5);
      rect(ctx, mx, gy - 150 + bob, 4, 150, '#3a2410');
      for (var s = 0; s < 50; s++) rect(ctx, mx + 5, gy - 140 + s + bob, 46 - Math.abs(s - 25) * 0.8, 1, '#3a3a4a');
      rect(ctx, mx + 16, gy - 122 + bob, 14, 12, '#e8e8f0'); rect(ctx, mx + 18, gy - 119 + bob, 3, 3, '#15101a'); rect(ctx, mx + 25, gy - 119 + bob, 3, 3, '#15101a');
      rect(ctx, mx + 18, gy - 113 + bob, 10, 2, '#15101a');
      var ang = Math.sin(t * 0.8) * 0.7 + Math.PI * 0.75;      // searchlight beam
      ctx.save();
      ctx.globalAlpha = 0.16; ctx.fillStyle = '#fff6b0';
      ctx.beginPath(); ctx.moveTo(mx + 2, gy - 150 + bob);
      ctx.lineTo(mx + 2 + Math.cos(ang - 0.14) * 300, gy - 150 + bob + Math.sin(ang - 0.14) * 300);
      ctx.lineTo(mx + 2 + Math.cos(ang + 0.14) * 300, gy - 150 + bob + Math.sin(ang + 0.14) * 300);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      rect(ctx, mx - 3, gy - 154 + bob, 10, 5, '#ffe066');
      for (k = 0; k < 4; k++) {                       // crates
        var cx = v.ox + 14 + k * 28, ch = 18 + (k % 2) * 10;
        rect(ctx, cx, gy - ch, 24, ch, '#3a2410'); rect(ctx, cx + 1, gy - ch + 1, 22, ch - 2, '#7a5028');
        rect(ctx, cx + 1, gy - ch + 1, 22, 1, '#a8743a'); rect(ctx, cx + 11, gy - ch + 1, 2, ch - 2, '#5a3a1a');
      }
      rect(ctx, v.ox + 30, gy - 40, 6, 6, Math.floor(t * 2) % 2 ? '#ffd860' : '#c8a040');
      rect(ctx, 0, gy, v.w, 7, '#4a3020');
      for (k = 0; k < v.w; k += 9) rect(ctx, k, gy, 1, 7, '#2a1a10');
      rect(ctx, 0, gy, v.w, 1, '#7a5030'); rect(ctx, 0, gy + 7, v.w, v.h - gy - 7, '#1a1008');
      for (k = 0; k < v.w; k += 12) rect(ctx, k, gy - 8, 2, 8, '#2a1a10');
      rect(ctx, 0, gy - 9, v.w, 2, '#4a3020');
    },
    black: function (ctx, v) { rect(ctx, 0, 0, v.w, v.h, '#02070d'); }
  };

  AD.stage = {
    groundY: function () { var v = AD.view; return Math.round(v.h - (v.safeBottom || 0) - BOX_H - 34); },
    has: function (name) { return !!BG[name]; },
    // cast: [[id, x (0..240 playfield), dir 0/1/2/3], ...]
    draw: function (ctx, bgName, cast, t, speaker) {
      var v = AD.view, gy = AD.stage.groundY();
      (BG[bgName] || BG.black)(ctx, v, t, gy);
      if (!cast) return;
      for (var i = 0; i < cast.length; i++) {
        var a = cast[i], id = a[0];
        if (!AD.CAST[id] || AD.CAST[id].none) continue;
        var talking = speaker === id;
        var bob = talking ? Math.round(Math.abs(Math.sin(t * 7)) * -2) : 0;
        var dir = a[2] === undefined ? 0 : a[2];
        ctx.globalAlpha = 0.35;
        rect(ctx, v.ox + a[1] - 9, gy - 2, 18, 3, '#02070d');
        ctx.globalAlpha = 1;
        AD.qdrawPerson(ctx, id, v.ox + a[1], gy + bob, dir, 0, { scale: 2 });
      }
    }
  };

  // ------------------------------------------------------------------ cutscene scene
  function skipRect() {
    var v = AD.view;
    return { x: v.ox + 240 - 58, y: (v.safeTop || 0) + 6, w: 52, h: 20 };
  }

  var CS = {};
  CS.enter = function (p) {
    this.p = p || {};
    this.script = (AD.CUTSCENES && AD.CUTSCENES[this.p.id]) || [];
    this.i = -1; this.t = 0; this.stepT = 0; this.fade = 1; this.bg = null; this.done = false; this.step = null;
    if (AD.input) AD.input.joystickEnabled = false;
    this.nextStep();
  };
  CS.nextStep = function () {
    this.i++;
    if (this.i >= this.script.length) { this.finish(); return; }
    var s = this.step = this.script[this.i], self = this;
    this.stepT = 0;
    if (s.card || s.bg !== this.bg) this.fade = 1;
    if (s.bg) this.bg = s.bg;
    if (s.say) AD.talk.start(s.say, function () { if (!self.done && AD.scene === CS) self.nextStep(); });
  };
  CS.finish = function () {
    if (this.done) return;
    this.done = true;
    AD.talk.skip();
    if (AD.qsave && this.p.id) { AD.qsave.markSeen(this.p.id); AD.qsave.write(); }
    AD.setScene(this.p.next || 'story', this.p.nextParams || {});
  };
  CS.update = function (dt) {
    if (this.done) return;
    this.t += dt; this.stepT += dt;
    this.fade = Math.max(0, this.fade - dt * 2.5);
    var I = AD.input;
    if (I.consumeTap(skipRect()) || I.keysPressed.has('Escape')) { sfx('back'); this.finish(); return; }
    var s = this.step;
    if (s && s.card) {
      var go = this.stepT > (s.time || 3) ||
        (this.stepT > 0.6 && (I.taps.length > 0 || I.keysPressed.has('Enter') || I.keysPressed.has('Space')));
      I.taps.length = 0;
      if (go) this.nextStep();
      return;
    }
    if (!AD.talk.active) { if (this.stepT > 1.2) this.nextStep(); return; }   // a step without dialogue
    AD.talk.update(dt);
  };
  CS.draw = function (ctx) {
    var v = AD.view, s = this.step;
    if (s && s.card) {
      rect(ctx, 0, 0, v.w, v.h, '#02070d');
      var cx = v.ox + 120, cy = Math.round(v.h * 0.42), a = U.clamp(this.stepT / 0.5, 0, 1);
      ctx.globalAlpha = a;
      rect(ctx, v.ox + 30, cy - 18, 180, 1, '#ffd23f');
      rect(ctx, v.ox + 30, cy + 34, 180, 1, '#ffd23f');
      var sc = AD.font.measure(s.card, 2) <= 220 ? 2 : 1;
      txt(ctx, s.card, cx, cy - 6, { color: '#ffe066', scale: sc, align: 'center', outline: '#3a2600' });
      if (s.sub) {
        var lines = AD.font.wrap(s.sub, 200, 1);
        for (var i = 0; i < lines.length; i++) txt(ctx, lines[i], cx, cy + 14 + i * 10, { color: '#9fe8fa', align: 'center' });
      }
      ctx.globalAlpha = 1;
    } else {
      AD.stage.draw(ctx, this.bg, s ? s.cast : null, this.t, AD.talk.speaker());
      AD.talk.draw(ctx);
    }
    if (this.fade > 0) { ctx.globalAlpha = this.fade; rect(ctx, 0, 0, v.w, v.h, '#02070d'); ctx.globalAlpha = 1; }
    AD.ui.button(ctx, skipRect(), 'SKIP', { style: 'normal', silent: true });
  };
  CS.exit = function () { AD.talk.active = false; };

  AD.scenes.cutscene = CS;
})(window.AD = window.AD || {});
