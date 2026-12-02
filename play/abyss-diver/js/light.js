/* ABYSS DIVER - light.js
 * Darkness + light for the playfield. Every frame game.js calls begin(darkness, tint), queues lights
 * in WORLD coords and then render(ctx), which composites (canvas coords):
 *   1. a half-resolution darkness mask over the 240-px playfield, filled with the tint at `darkness`,
 *      with the lights cut out of it (destination-out) using banded, ordered-dithered sprites, so the
 *      light falloff looks like pixel art (and the 2x upscale gives chunky edges);
 *   2. additive colored glows on top (also in bright water, just softer there).
 * Lights may be queued at any time: fx.js queues particle glows during the world pass (before begin()),
 * explosions queue theirs during update. So only render() (or clear()) empties the queues, and every
 * queue is capped so nothing can grow while no game is drawing.
 */
(function (AD) {
  'use strict';

  var U = AD.util;
  var MASK = 2;                 // mask pixel = 2x2 screen pixels
  var DARK_MAX = 0.84;          // darkness 1 still leaves a faint hint of the scene
  var CAP_ADD = 96, CAP_CONE = 8, CAP_GLOW = 280, CAP_SPRITES = 420;
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  var WHITE = [255, 255, 255];

  var L = {
    darkness: 0,                // 0..1 of the current frame (fx.js reads it)
    color: '#000814'
  };

  var adds = [], cones = [], glows = [];
  var nAdd = 0, nCone = 0, nGlow = 0;
  var mask = null, mctx = null;
  var cache = {}, cacheCount = 0;

  function num(v, d) { return (typeof v === 'number' && isFinite(v)) ? v : d; }
  function slot(list, n) { var o = list[n]; if (!o) { o = {}; list[n] = o; } return o; }
  function dither(x, y) { return (BAYER[((y & 3) << 2) | (x & 3)] + 0.5) / 16; }

  // ------------------------------------------------------------------ queue
  L.begin = function (darkness, color) {
    L.darkness = U.clamp(num(darkness, 0), 0, 1);
    if (typeof color === 'string' && color.charAt(0) === '#') L.color = color;
  };

  // soft round light that cuts the darkness (world coords)
  L.add = function (x, y, radius, intensity) {
    x = num(x, NaN); y = num(y, NaN); radius = num(radius, 0);
    if (nAdd >= CAP_ADD || x !== x || y !== y || radius < 2) return;
    var o = slot(adds, nAdd++);
    o.x = x; o.y = y; o.r = Math.min(radius, 220); o.i = U.clamp(num(intensity, 1), 0, 1);
  };

  // headlight cone: apex at x,y pointing along angle; spread = half-angle (radians)
  L.cone = function (x, y, angle, spread, length, intensity) {
    x = num(x, NaN); y = num(y, NaN); length = num(length, 0);
    if (nCone >= CAP_CONE || x !== x || y !== y || length < 8) return;
    var o = slot(cones, nCone++);
    o.x = x; o.y = y; o.a = num(angle, 0);
    o.s = U.clamp(num(spread, 0.5), 0.1, 1.2);
    o.len = Math.min(length, 360); o.i = U.clamp(num(intensity, 1), 0, 1);
  };

  // additive colored glow (drawn even when darkness = 0)
  L.glow = function (x, y, radius, color, alpha) {
    x = num(x, NaN); y = num(y, NaN); radius = num(radius, 0); alpha = num(alpha, 0.5);
    if (nGlow >= CAP_GLOW || x !== x || y !== y || radius < 1.5 || alpha <= 0.01) return;
    var o = slot(glows, nGlow++);
    o.x = x; o.y = y; o.r = radius; o.a = Math.min(1, alpha);
    o.c = (typeof color === 'string' && color.charAt(0) === '#') ? color : '#ffffff';
  };

  L.clear = function () { nAdd = 0; nCone = 0; nGlow = 0; };

  // ------------------------------------------------------------------ sprites
  function remember(key, v) {
    if (cacheCount >= CAP_SPRITES) { cache = {}; cacheCount = 0; }
    cache[key] = v; cacheCount++;
    return v;
  }

  // Round falloff sprite (2r+1 square), alpha = (1-d)^power in `levels` dithered bands.
  function blob(key, r, rgb, levels, power) {
    var s = cache[key];
    if (s) return s;
    var size = r * 2 + 1;
    var c = U.makeCanvas(size, size), g = c.getContext('2d');
    var img = g.createImageData(size, size), d = img.data;
    for (var y = 0; y < size; y++) {
      for (var x = 0; x < size; x++) {
        var dx = x - r, dy = y - r;
        var dist = Math.sqrt(dx * dx + dy * dy) / (r + 0.5);
        if (dist >= 1) continue;
        var q = Math.floor(Math.pow(1 - dist, power) * levels + dither(x, y)) / levels;
        if (q <= 0) continue;
        var o = (y * size + x) * 4;
        d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; d[o + 3] = Math.min(255, Math.round(q * 255));
      }
    }
    g.putImageData(img, 0, 0);
    return remember(key, c);
  }

  // Headlight cone sprite (mask px): apex at (0, half), pointing +x.
  function coneSprite(len, spread) {
    var key = 'c' + len + ':' + Math.round(spread * 50);
    var s = cache[key];
    if (s) return s;
    var half = Math.ceil(len * Math.tan(Math.min(spread, 1.2))) + 1;
    var w = len + 1, h = half * 2 + 1;
    var c = U.makeCanvas(w, h), g = c.getContext('2d');
    var img = g.createImageData(w, h), d = img.data;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var dy = y - half;
        var dist = Math.sqrt(x * x + dy * dy) / len;
        if (dist >= 1) continue;
        var ang = Math.abs(Math.atan2(dy, x)) / spread;
        if (ang >= 1) continue;
        var a = Math.pow(1 - dist, 0.85) * (1 - ang * ang * ang);
        var q = Math.floor(a * 5 + dither(x, y)) / 5;
        if (q <= 0) continue;
        var o = (y * w + x) * 4;
        d[o] = 255; d[o + 1] = 255; d[o + 2] = 255; d[o + 3] = Math.min(255, Math.round(q * 255));
      }
    }
    g.putImageData(img, 0, 0);
    return remember(key, { c: c, oy: half });
  }

  // fewer distinct glow sizes = fewer cached sprites
  function glowBucket(r) {
    if (r <= 8) return Math.max(2, Math.round(r));
    if (r <= 16) return Math.round(r / 2) * 2;
    if (r <= 32) return Math.round(r / 4) * 4;
    return Math.min(96, Math.round(r / 8) * 8);
  }

  // ------------------------------------------------------------------ render
  L.render = function (ctx) {
    if (!ctx || !AD.view) { L.clear(); return; }
    var v = AD.view;
    var camY = AD.cam ? num(AD.cam.y, 0) : 0;
    var shx = AD.fx ? num(AD.fx.shakeX, 0) : 0, shy = AD.fx ? num(AD.fx.shakeY, 0) : 0;
    // world -> canvas, exactly like the world pass in game.js
    var ox = Math.round(v.ox + shx), oy = Math.round(-camY + shy);
    var dark = L.darkness * DARK_MAX;
    var i, o, s;

    if (dark > 0.01) {
      var mw = Math.ceil(240 / MASK), mh = Math.ceil(v.h / MASK);
      if (!mask || mask.width !== mw || mask.height !== mh) {
        mask = U.makeCanvas(mw, mh);
        mctx = mask.getContext('2d');
        mctx.imageSmoothingEnabled = false;
      }
      mctx.setTransform(1, 0, 0, 1, 0, 0);
      mctx.globalCompositeOperation = 'source-over';
      mctx.globalAlpha = 1;
      mctx.clearRect(0, 0, mw, mh);
      mctx.globalAlpha = dark;
      mctx.fillStyle = L.color;
      mctx.fillRect(0, 0, mw, mh);
      mctx.globalCompositeOperation = 'destination-out';
      var mx = ox - v.ox;                      // world x -> playfield x (shake included)
      for (i = 0; i < nAdd; i++) {
        o = adds[i];
        var r = Math.max(1, Math.round(o.r / MASK));
        var cx = Math.round((o.x + mx) / MASK), cy = Math.round((o.y + oy) / MASK);
        if (cx + r < 0 || cx - r > mw || cy + r < 0 || cy - r > mh || o.i <= 0.01) continue;
        s = blob('m' + r, r, WHITE, 5, 1.2);
        mctx.globalAlpha = o.i;
        mctx.drawImage(s, cx - r, cy - r);
      }
      for (i = 0; i < nCone; i++) {
        o = cones[i];
        if (o.i <= 0.01) continue;
        var cs = coneSprite(Math.max(4, Math.round(o.len / MASK)), o.s);
        var ca = Math.cos(o.a), sa = Math.sin(o.a);
        mctx.globalAlpha = o.i;
        mctx.setTransform(ca, sa, -sa, ca, Math.round((o.x + mx) / MASK), Math.round((o.y + oy) / MASK));
        mctx.drawImage(cs.c, 0, -cs.oy);
      }
      mctx.setTransform(1, 0, 0, 1, 0, 0);
      mctx.globalCompositeOperation = 'source-over';
      mctx.globalAlpha = 1;

      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(mask, 0, 0, mw, mh, v.ox, 0, mw * MASK, mh * MASK);
      ctx.restore();
    }

    if (nGlow > 0) {
      var k = 0.35 + 0.65 * L.darkness;        // softer in bright water
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < nGlow; i++) {
        o = glows[i];
        var gr = glowBucket(o.r);
        var gx = Math.round(o.x + ox), gy = Math.round(o.y + oy);
        var a = o.a * k;
        if (a < 0.02 || gx + gr < v.ox || gx - gr > v.ox + 240 || gy + gr < 0 || gy - gr > v.h) continue;
        s = blob('g' + o.c + gr, gr, U.hexToRgb(o.c), 4, 2);
        ctx.globalAlpha = Math.min(1, a);
        ctx.drawImage(s, gx - gr, gy - gr);
      }
      ctx.restore();
    }
    L.clear();
  };

  // nothing queued by one scene may leak into the next
  AD.on('scene:change', function () { L.clear(); L.darkness = 0; });

  AD.light = L;
})(window.AD = window.AD || {});
