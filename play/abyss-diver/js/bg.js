/* ABYSS DIVER - bg.js
 * Everything behind the trench, drawn in canvas coords over the whole canvas (AD.bg.draw):
 *   depth gradient, a far parallax layer of jagged trench walls with zone props on their edges
 *   (coral, kelp, sponges, spires, crystals, vent chimneys, pillars, tendrils), god rays near the
 *   surface, fish schools / drifting jellies in the upper zones, now and then a huge creature swimming
 *   by far away, and marine snow + blinking glow motes deeper down.
 * AD.bg.drawSidePanels(ctx): landscape only, a rock frame left/right of the 240-px playfield that
 * continues the trench walls zone by zone (sky, island edge and a palm above the waterline).
 */
(function (AD) {
  'use strict';

  var U = AD.util;
  var TILE = 8;
  var FAR = 0.3;               // far walls + props
  var MID = 0.5;               // fish schools / jellies
  var STRIP = 4;               // far wall strip height (layer px)
  var CELL = 64;               // far prop cell height (layer px)
  var INK = '#02060c';

  function h01(a, b) { return AD.hash(a, b) / 4294967296; }
  function vnoise(x, seed) {
    var i = Math.floor(x), f = x - i;
    var a = h01(i, seed), b = h01(i + 1, seed);
    return a + (b - a) * f * f * (3 - 2 * f);
  }
  function water(m, key) { return AD.zoneColor ? AD.zoneColor(Math.max(0, m), key) : '#1f8fb0'; }
  function zoneAt(m) { return AD.zoneAt(Math.max(0, m)); }
  function mod(a, n) { return ((a % n) + n) % n; }
  // fillRect that accepts negative sizes
  function rect(ctx, x, y, w, h) {
    if (w < 0) { x += w; w = -w; }
    if (h < 0) { y += h; h = -h; }
    if (w > 0 && h > 0) ctx.fillRect(Math.round(x), Math.round(y), Math.round(w) || 1, Math.round(h) || 1);
  }
  // crisp pixel ellipse from horizontal spans
  function ellipse(ctx, cx, cy, rx, ry) {
    ry = Math.max(1, Math.round(ry));
    for (var yy = -ry; yy <= ry; yy++) {
      var w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (yy * yy) / (ry * ry + 0.5))));
      if (w > 0) ctx.fillRect(Math.round(cx - w), Math.round(cy + yy), w * 2, 1);
    }
  }
  function inGame() { return AD.sceneName === 'game' && AD.light && AD.light.glow; }

  // ------------------------------------------------------------------ far walls
  function wallW(ly, side) {
    var s = side < 0 ? 11 : 23;
    return 4 + 54 * (0.65 * vnoise(ly / 46, s) + 0.35 * vnoise(ly / 15, s + 5));
  }

  function drawFarWalls(ctx, v, camY, fill, rim) {
    var off = camY * FAR;
    var ly0 = Math.floor(off / STRIP) * STRIP;
    var L = v.ox, R = v.ox + 240;
    for (var ly = ly0; ly < off + v.h + STRIP; ly += STRIP) {
      var sy = Math.round(ly - off), k = Math.round(ly / STRIP);
      var jl = (AD.hash(k, 3) % 3) - 1, jr = (AD.hash(k, 4) % 3) - 1;
      var xl = L + Math.round(wallW(ly, -1)) + jl;
      var xr = R - Math.round(wallW(ly, 1)) - jr;
      ctx.fillStyle = fill;
      ctx.fillRect(0, sy, xl, STRIP);
      ctx.fillRect(xr, sy, v.w - xr, STRIP);
      ctx.fillStyle = rim;
      ctx.fillRect(xl - 1, sy, 1, STRIP);
      ctx.fillRect(xr, sy, 1, STRIP);
    }
  }

  // ------------------------------------------------------------------ far props (on the wall edges)
  var PROP_BY_ZONE = {
    reef: 'coral', kelp: 'kelp', twilight: 'sponge', midnight: 'spire',
    abyss: 'crystal', hadal: 'chimney', city: 'pillar', heart: 'tendril'
  };

  var PROPS = {
    coral: function (ctx, x, y, d, t, s) {
      rect(ctx, x, y - 2, d * 7, 4);
      for (var b = 0; b < 3; b++) {
        var bx = x + d * (1 + b * 3), hgt = 7 + ((s >> (b * 2)) & 3) * 3;
        rect(ctx, bx, y - hgt, 2, hgt);
        rect(ctx, bx + d * 2, y - hgt + 3, d * 2, 1);
        rect(ctx, bx - d, y - Math.round(hgt * 0.6), -d * 2, 1);
      }
    },
    kelp: function (ctx, x, y, d, t, s) {
      var len = 34 + (s & 31);
      for (var k = 0; k < len; k += 3) {
        var sw = Math.sin(t * 1.1 + k * 0.12 + (s & 7)) * k * 0.09;
        var xx = x + d * (2 + k * 0.12) + sw;
        rect(ctx, xx, y - k, 2, 3);
        if (k % 9 === 6) rect(ctx, xx + (k % 18 ? 2 : -3), y - k + 1, 3, 1);
      }
    },
    sponge: function (ctx, x, y, d, t, s) {
      for (var i = 0; i < 3; i++) {
        var hgt = 8 + ((s >> (i * 3)) & 7) * 2, tx = x + d * (1 + i * 4);
        rect(ctx, tx, y - hgt, d * 3, hgt);
        rect(ctx, tx - d, y - hgt, d * 5, 1);
      }
    },
    spire: function (ctx, x, y, d, t, s) {
      var len = 16 + (s & 15);
      for (var r = -4; r <= 4; r++) rect(ctx, x, y + r * 2, d * Math.round(len * (1 - Math.abs(r) / 5)), 2);
    },
    crystal: function (ctx, x, y, d, t, s) {
      for (var i = 0; i < 3; i++) {
        var len = 8 + ((s >> (i * 3)) & 7) * 2, lean = 0.3 + i * 0.35;
        for (var k = 0; k < len; k++) rect(ctx, x + d * Math.round(k * lean + i * 2), y - k, k < len - 2 ? 2 : 1, 1);
        if (inGame()) AD.light.glow(x + d * Math.round(len * lean + i * 2) - AD.view.ox, y - len + AD.cam.y, 4, '#b58cff', 0.25);
      }
    },
    chimney: function (ctx, x, y, d, t, s) {
      var hgt = 12 + (s & 15), cx = x + d * 4;
      rect(ctx, cx - 2, y - hgt, 5, hgt + 2);
      rect(ctx, cx - 3, y - hgt, 7, 2);
      var a = ctx.globalAlpha;
      for (var p = 0; p < 6; p++) {
        var ph = (t * 7 + p * 5 + (s & 15)) % 30;
        ctx.globalAlpha = a * (1 - ph / 30) * 0.8;
        rect(ctx, cx + Math.sin(t * 1.3 + p) * 2 - 1, y - hgt - 2 - ph, 3, 2);
      }
      ctx.globalAlpha = a;
    },
    pillar: function (ctx, x, y, d, t, s) {
      var hgt = 16 + (s & 15), px = x + d * 6;
      rect(ctx, px - 3, y, 7, 2);
      rect(ctx, px - 2, y - hgt, 5, hgt);
      rect(ctx, px - 3, y - hgt - 2, 7, 2);
      if (s & 64) {                                  // an arch between two pillars
        var px2 = px + d * 22;
        rect(ctx, px2 - 3, y, 7, 2);
        rect(ctx, px2 - 2, y - hgt, 5, hgt);
        for (var k = 0; k <= 22; k += 2) {
          var lift = Math.round(Math.sin(k / 22 * Math.PI) * 6);
          rect(ctx, px + d * k - 1, y - hgt - 3 - lift, 3, 3);
        }
      }
    },
    tendril: function (ctx, x, y, d, t, s) {
      var len = 18 + (s & 15), ex = x, ey = y;
      for (var k = 0; k < len; k += 2) {
        ex = x + d * k;
        ey = y + Math.sin(k * 0.22 + t * 1.5 + (s & 7)) * (2 + k * 0.12);
        rect(ctx, ex, ey, 2, 2);
      }
      var pulse = 0.5 + 0.5 * Math.sin(t * 2.2 + (s & 7));
      rect(ctx, ex - 1, ey - 1, 4, 4);
      if (inGame()) AD.light.glow(ex + 1 - AD.view.ox, ey + 1 + AD.cam.y, 5, '#ff4fa3', 0.2 + 0.3 * pulse);
    }
  };

  function drawFarProps(ctx, v, camY, t, color) {
    var off = camY * FAR;
    var c0 = Math.floor((off - 60) / CELL), c1 = Math.floor((off + v.h + 60) / CELL);
    ctx.fillStyle = color;
    for (var c = c0; c <= c1; c++) {
      var hh = AD.hash(c, 91);
      if ((hh & 255) > 150) continue;
      var side = ((hh >> 8) & 1) ? 1 : -1;
      var ly = c * CELL + 12 + ((hh >> 9) % 40);
      var sy = Math.round(ly - off);
      if (sy < -70 || sy > v.h + 70) continue;
      // the prop's zone = the world depth while it passes the middle of the screen (no popping)
      var m = ((ly - v.h * 0.4) / FAR + v.h * 0.4) / TILE;
      var fn = PROPS[PROP_BY_ZONE[zoneAt(m).zone.id]];
      if (!fn) continue;
      var x = side < 0 ? v.ox + Math.round(wallW(ly, -1)) : v.ox + 240 - Math.round(wallW(ly, 1));
      fn(ctx, x, sy, -side, t, hh >>> 12);
    }
  }

  // ------------------------------------------------------------------ god rays
  function drawRays(ctx, v, camY, t) {
    var k = U.clamp(1 - Math.max(0, camY / TILE) / 240, 0, 1);
    if (k <= 0) return;
    var top = Math.max(0, -camY);
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.setTransform(1, 0, -0.38, 1, 0, 0);
    var n = Math.max(6, Math.round(v.w / 36));
    for (var i = 0; i < n; i++) {
      var a = k * (0.045 + 0.035 * Math.sin(t * 0.6 + i * 1.9));
      if (a <= 0.005) continue;
      ctx.globalAlpha = a;
      var w = 6 + (i % 3) * 5 + Math.round(2 * Math.sin(t * 0.9 + i));
      var x = mod(i * 67 + t * 4 - camY * 0.05, v.w + 160) - 40;
      ctx.fillRect(Math.round(x + top * 0.38), top, w, v.h - top);
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------ mid layer life
  function drawSchools(ctx, v, camY, t, color, midM) {
    if (midM > 520) return;
    var off = camY * MID;
    var c0 = Math.floor(off / 150) - 1, c1 = Math.floor((off + v.h) / 150) + 1;
    ctx.fillStyle = color;
    for (var c = c0; c <= c1; c++) {
      var hh = AD.hash(c, 57);
      if ((hh & 3) === 0) continue;
      var dir = ((hh >> 2) & 1) ? 1 : -1;
      var speed = 8 + ((hh >> 3) & 7);
      var x = mod(t * speed + (hh >> 6) % 997, v.w + 160) - 80;
      if (dir < 0) x = v.w - x;
      var y = c * 150 + ((hh >> 12) % 100) - off;
      var n = 5 + ((hh >> 20) & 3);
      for (var f = 0; f < n; f++) {
        var fx = x + ((AD.hash(c, f) % 28) - 14) + Math.sin(t * 2 + f) * 1.5;
        var fy = y + ((AD.hash(c, f + 40) % 14) - 7) + Math.sin(t * 3 + f * 2);
        rect(ctx, fx - 1, fy, 3, 2);
        rect(ctx, fx - dir * 2, fy, 1, 2);
      }
    }
  }

  function drawJellies(ctx, v, camY, t, color, midM) {
    if (midM < 380 || midM > 900) return;
    var off = camY * MID;
    var c0 = Math.floor(off / 120) - 1, c1 = Math.floor((off + v.h) / 120) + 2;
    ctx.fillStyle = color;
    for (var c = c0; c <= c1; c++) {
      var hh = AD.hash(c, 73);
      if ((hh & 3) !== 0) continue;
      var x = v.ox + 30 + ((hh >> 4) % 180) + Math.sin(t * 0.3 + c) * 8;
      var y = c * 120 + ((hh >> 12) % 90) - off - mod(t * 3 + (hh & 63), 120);
      var pulse = Math.sin(t * 2 + c) > 0 ? 1 : 0;
      ellipse(ctx, x, y, 4 + pulse, 2);
      rect(ctx, x - 4, y + 1, 9, 1);
      for (var k = -3; k <= 3; k += 2) rect(ctx, x + k + Math.sin(t * 2 + k) * 0.8, y + 2, 1, 4 + (k & 1));
      if (inGame()) AD.light.glow(x - AD.view.ox, y + AD.cam.y, 6, '#6ad8ff', 0.25);
    }
  }

  // ------------------------------------------------------------------ distant giants
  var GIANT_BY_ZONE = {
    reef: 'whale', kelp: 'whale', twilight: 'manta', midnight: 'squid',
    abyss: 'squid', hadal: 'serpent', city: 'serpent', heart: 'serpent'
  };

  var GIANTS = {
    whale: function (ctx, x, y, d, ph) {
      ellipse(ctx, x, y, 30, 8);
      ellipse(ctx, x + d * 18, y - 1, 13, 8);
      for (var k = 0; k < 18; k++) {
        var hh = Math.max(1, Math.round(6 - k * 0.3));
        rect(ctx, x - d * (26 + k), y - hh + Math.round(Math.sin(ph * 1.4 - k * 0.15) * k * 0.12), 1, hh * 2);
      }
      var tx = x - d * 44, fl = Math.round(Math.sin(ph * 1.4 - 2.7) * 3);
      rect(ctx, tx, y + fl - 6, -d * 5, 5);
      rect(ctx, tx, y + fl + 1, -d * 5, 5);
      rect(ctx, x + d * 8, y + 6, -d * 9, 3);
    },
    manta: function (ctx, x, y, d, ph) {
      var W = 15 + Math.round(Math.sin(ph * 1.2) * 3);
      for (var yy = -W; yy <= W; yy++) {
        var half = Math.round(10 * Math.pow(1 - Math.abs(yy) / (W + 1), 0.8));
        rect(ctx, x - half + d * Math.round(Math.abs(yy) * 0.35), y + yy, half * 2, 1);
      }
      rect(ctx, x + d * 10, y - 3, d * 3, 2);
      rect(ctx, x + d * 10, y + 2, d * 3, 2);
      for (var k = 0; k < 22; k++) rect(ctx, x - d * (9 + k), y + Math.round(Math.sin(ph * 2 + k * 0.3) * 1.5), 1, 1);
    },
    squid: function (ctx, x, y, d, ph) {
      ellipse(ctx, x, y, 16, 6);
      rect(ctx, x + d * 14, y - 2, d * 5, 4);
      rect(ctx, x + d * 18, y - 5, d * 2, 10);
      for (var i = 0; i < 5; i++) {
        for (var k = 0; k < 30; k += 2) {
          rect(ctx, x - d * (14 + k), y + (i - 2) * 2 + Math.sin(ph * 2 + k * 0.25 + i) * k * 0.12, 2, 1);
        }
      }
    },
    serpent: function (ctx, x, y, d, ph) {
      for (var s = 17; s >= 0; s--) {
        var sx = x - d * s * 6, sy = y + Math.sin(ph * 1.2 - s * 0.5) * 6;
        var r = Math.max(2, Math.round(6 - s * 0.22));
        rect(ctx, sx - r, sy - r + 1, r * 2, r * 2 - 2);
        rect(ctx, sx - r + 1, sy - r, r * 2 - 2, r * 2);
      }
      rect(ctx, x + d * 5, y - 3 + Math.sin(ph * 1.2) * 6, d * 6, 4);
    }
  };

  function drawGiant(ctx, v, t, color, midM) {
    var P = 45, cyc = Math.floor(t / P), ph = t - cyc * P, D = 30;
    if (ph > D || AD.hash(cyc, 3) % 3 === 0) return;
    var fn = GIANTS[GIANT_BY_ZONE[zoneAt(midM).zone.id]];
    if (!fn) return;
    var d = (AD.hash(cyc, 4) & 1) ? 1 : -1;
    var span = v.w + 200;
    var x = d > 0 ? -100 + span * (ph / D) : v.w + 100 - span * (ph / D);
    var y = v.h * (0.2 + 0.5 * h01(cyc, 5)) + Math.sin(ph * 0.4) * 5;
    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = color;
    fn(ctx, x, y, d, ph);
    ctx.restore();
  }

  // ------------------------------------------------------------------ snow + motes
  function drawSnow(ctx, v, camY, t, midM) {
    var k = U.clamp((midM - 380) / 320, 0, 1);
    if (k <= 0) return;
    var z = zoneAt(midM).zone;
    ctx.fillStyle = z.id === 'heart' ? U.mixColor('#cfe8ff', z.rock.accent, 0.45) : '#cfe8ff';
    var n = Math.round(v.w * v.h / 2600);
    for (var i = 0; i < n; i++) {
      var near = (i & 1) === 1;
      var x = mod(i * 53.7 + Math.sin(t * 0.4 + i * 1.3) * 5, v.w);
      var y = mod(i * 97.3 + t * (2 + (i % 4)) - camY * (near ? 0.65 : 0.35), v.h);
      ctx.globalAlpha = k * (near ? 0.5 : 0.28) * (0.7 + (i % 3) * 0.15);
      ctx.fillRect(Math.round(x), Math.round(y), near && i % 5 === 0 ? 2 : 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  function drawMotes(ctx, v, camY, t, midM) {
    var z = zoneAt(midM).zone;
    if (!z.ambient || !z.ambient.glowMotes) return;
    var cols = [z.rock.accent, '#8ff0ff'];
    var game = inGame();
    for (var i = 0; i < 12; i++) {
      var blink = 0.5 + 0.5 * Math.sin(t * (0.8 + (i % 3) * 0.3) + i * 2.1);
      if (blink < 0.25) continue;
      var x = mod(i * 71.3 + Math.sin(t * 0.3 + i) * 10, v.w);
      var y = mod(i * 131.7 - camY * 0.45 + t * (1 + (i % 3)), v.h);
      var col = cols[i & 1];
      ctx.globalAlpha = blink;
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      if (game && x > v.ox && x < v.ox + 240) AD.light.glow(x - v.ox, y + camY, 4, col, 0.45 * blink);
    }
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------------ main draw
  var B = {};

  B.draw = function (ctx, camY, t) {
    var v = AD.view;
    camY = (typeof camY === 'number' && isFinite(camY)) ? camY : 0;
    t = t || 0;
    var topM = camY / TILE, botM = (camY + v.h) / TILE, midM = (camY + v.h * 0.4) / TILE;

    var g = ctx.createLinearGradient(0, 0, 0, v.h);
    g.addColorStop(0, water(topM));
    g.addColorStop(0.5, water((topM + botM) / 2));
    g.addColorStop(1, water(botM, 'waterBottom'));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, v.w, v.h);

    var wMid = water(midM);
    drawGiant(ctx, v, t, U.mixColor(wMid, INK, 0.2), midM);

    var fill = ctx.createLinearGradient(0, 0, 0, v.h);
    fill.addColorStop(0, U.mixColor(water(topM), INK, 0.3));
    fill.addColorStop(1, U.mixColor(water(botM, 'waterBottom'), INK, 0.3));
    drawFarWalls(ctx, v, camY, fill, U.mixColor(wMid, '#ffffff', 0.1));
    drawFarProps(ctx, v, camY, t, U.mixColor(wMid, INK, 0.42));

    drawRays(ctx, v, camY, t);
    var life = U.mixColor(wMid, INK, 0.34);
    drawSchools(ctx, v, camY, t, life, midM);
    drawJellies(ctx, v, camY, t, life, midM);
    drawSnow(ctx, v, camY, t, midM);
    drawMotes(ctx, v, camY, t, midM);
  };

  // ------------------------------------------------------------------ side panels (landscape)
  var texCache = {};

  function rockTex(zone, key) {
    var c = texCache[key];
    if (c) return c;
    var S = 64;
    c = U.makeCanvas(S, S);
    var g = c.getContext('2d'), R = zone.rock;
    var rng = AD.RNG(AD.hash(key.length, key.charCodeAt(0), key.charCodeAt(key.length - 1), 77));
    // block that wraps around the edges so the texture tiles seamlessly
    function blk(x, y, w, h, col) {
      g.fillStyle = col;
      for (var dx = 0; dx <= (x + w > S ? S : 0); dx += S) {
        for (var dy = 0; dy <= (y + h > S ? S : 0); dy += S) g.fillRect(x - dx, y - dy, w, h);
      }
    }
    g.fillStyle = R.base;
    g.fillRect(0, 0, S, S);
    var i, x, y;
    for (i = 0; i < 150; i++) blk(rng.int(0, S - 1), rng.int(0, S - 1), rng.int(1, 3), rng.int(1, 2), rng.chance(0.6) ? R.dark : R.light);
    switch (zone.tex) {
      case 'slate':
        for (y = 3; y < S; y += 8) for (x = 0; x < S; x += 4) blk(x, y + ((x >> 3) & 1), 4, 1, R.dark);
        break;
      case 'basalt':
        for (x = 0; x < S; x += 11) for (y = 0; y < S; y++) blk(x + ((y >> 4) & 1), y, 1, 1, R.outline);
        break;
      case 'brick':
        for (y = 0; y < S; y += 8) {
          blk(0, y, S, 1, R.dark);
          for (x = ((y >> 3) & 1) * 8; x < S; x += 16) blk(x, y, 1, 8, R.dark);
        }
        break;
      case 'crystal':
      case 'hadal':
      case 'flesh':
        for (i = 0; i < 7; i++) {
          x = rng.int(0, S - 1); y = rng.int(0, S - 1);
          for (var k = 0; k < 6; k++) blk(x + (zone.tex === 'flesh' ? k : 0), y + k, 1, 1, R.accent);
        }
        break;
      case 'moss':
        for (i = 0; i < 18; i++) blk(rng.int(0, S - 1), rng.int(0, S - 1), 3, 2, R.accent);
        break;
      default:
        for (i = 0; i < 40; i++) blk(rng.int(0, S - 1), rng.int(0, S - 1), 1, 1, R.light);
    }
    texCache[key] = c;
    return c;
  }

  var SKY = ['#5bb8f0', '#a8e2ff', '#e6f8ff'];

  function drawPalm(ctx, x, base, t) {
    ctx.fillStyle = '#7a5230';
    for (var k = 0; k < 30; k += 2) rect(ctx, x + Math.round(Math.sin(k / 30 * 1.4) * 5), base - k, 3, 2);
    var tx = x + 5, ty = base - 31, sway = Math.sin(t * 1.2) * 1.5;
    ctx.fillStyle = '#3e8f3a';
    for (var f = 0; f < 5; f++) {
      var ang = -2.8 + f * 1.4;
      for (var s = 0; s < 13; s += 2) rect(ctx, tx + Math.cos(ang) * s + sway, ty + Math.sin(ang) * s * 0.5 + (s * s) / 40, 2, 2);
    }
    ctx.fillStyle = '#6a4222';
    rect(ctx, tx - 1, ty + 1, 2, 2);
    rect(ctx, tx + 2, ty + 2, 2, 2);
  }

  function drawPanel(ctx, v, x0, w, camY, side, t) {
    if (w <= 0) return;
    var edge = side < 0 ? x0 + w : x0;            // the side touching the playfield
    var waterY = Math.round(-camY);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, 0, w, v.h);
    ctx.clip();

    // rock in 64-px bands, each styled by the zone at its depth (tiles line up with the playfield edge)
    var b0 = Math.floor(camY / 64), b1 = Math.floor((camY + v.h) / 64);
    var gx0 = side < 0 ? edge - Math.ceil(w / 64) * 64 : edge;
    for (var b = b0; b <= b1; b++) {
      var m = Math.max(0, (b * 64 + 32) / TILE);
      var za = zoneAt(m);
      var tex = rockTex(za.zone, za.index + ':' + za.tier);
      var by = Math.round(b * 64 - camY);
      for (var tx = gx0; tx < x0 + w; tx += 64) ctx.drawImage(tex, tx, by);
      var dk = (AD.zoneDark ? AD.zoneDark(m) : 0) * 0.78;
      if (dk > 0.02) {
        ctx.globalAlpha = dk;
        ctx.fillStyle = INK;
        ctx.fillRect(x0, by, w, 64);
        ctx.globalAlpha = 1;
      }
    }

    // sky, island edge and a palm above the waterline
    if (waterY > 0) {
      var sg = ctx.createLinearGradient(0, -260 - camY, 0, waterY);
      sg.addColorStop(0, SKY[0]);
      sg.addColorStop(0.75, SKY[1]);
      sg.addColorStop(1, SKY[2]);
      ctx.fillStyle = sg;
      ctx.fillRect(x0, 0, w, waterY);
      ctx.fillStyle = '#d9a86c'; ctx.fillRect(x0, waterY - 7, w, 7);
      ctx.fillStyle = '#f2d09a'; ctx.fillRect(x0, waterY - 7, w, 2);
      ctx.fillStyle = '#5fbf4a'; ctx.fillRect(x0, waterY - 9, w, 2);
      ctx.fillStyle = '#3e8f3a';
      for (var gx = x0; gx < x0 + w; gx += 3) ctx.fillRect(gx, waterY - 10 - ((gx >> 2) & 1), 1, 2);
      if (w > 50) drawPalm(ctx, side < 0 ? edge - Math.round(w * 0.45) : edge + Math.round(w * 0.45), waterY - 9, t);
    }

    // inner shadow toward the playfield + frame line
    for (var i = 0; i < 5; i++) {
      ctx.globalAlpha = 0.5 - i * 0.1;
      ctx.fillStyle = INK;
      ctx.fillRect(side < 0 ? edge - (i + 1) * 2 : edge + i * 2, Math.max(0, waterY), 2, v.h);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#16283a';
    ctx.fillRect(side < 0 ? edge - 1 : edge, 0, 1, v.h);
    ctx.restore();
  }

  B.drawSidePanels = function (ctx) {
    var v = AD.view;
    if (!v || v.ox <= 0) return;
    var camY = (AD.cam && isFinite(AD.cam.y)) ? AD.cam.y : 0, t = AD.time || 0;
    drawPanel(ctx, v, 0, v.ox, camY, -1, t);
    drawPanel(ctx, v, v.ox + 240, v.w - v.ox - 240, camY, 1, t);
  };

  AD.bg = B;
})(window.AD = window.AD || {});
