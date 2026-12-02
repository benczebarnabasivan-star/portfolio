/* ABYSS DIVER - sprites.js
 * Sprite registry: pixel-string sprites and procedural canvas sprites.
 * Sheets are built lazily into canvases (frames laid out horizontally).
 * Variants (palette swaps, white / tinted silhouettes) are cached per key.
 */
(function (AD) {
  'use strict';

  var defs = {};
  var warned = {};

  function makeCanvas(w, h) { return AD.util.makeCanvas(w, h); }

  function normFrame(def, frame) {
    var n = def.count;
    var f = Math.floor(frame || 0);
    if (!(f >= 0 && f < n)) f = ((f % n) + n) % n;
    if (!(f >= 0)) f = 0; // NaN guard
    return f;
  }

  // Paint pixel rows into ctx at (ox,oy), merging horizontal same-color runs.
  function paintRows(g, rows, w, h, palette, ox) {
    for (var y = 0; y < h; y++) {
      var row = rows[y];
      if (!row) continue;
      var x = 0;
      var len = Math.min(w, row.length);
      while (x < len) {
        var ch = row.charAt(x);
        if (ch === '.' || ch === ' ') { x++; continue; }
        var col = palette[ch];
        if (!col) { x++; continue; }
        var x0 = x;
        while (x < len && row.charAt(x) === ch) x++;
        g.fillStyle = col;
        g.fillRect(ox + x0, y, x - x0, 1);
      }
    }
  }

  function buildPixelSheet(def, palette) {
    var c = makeCanvas(def.w * def.count, def.h);
    var g = c.getContext('2d');
    for (var f = 0; f < def.count; f++) paintRows(g, def.frames[f], def.w, def.h, palette, f * def.w);
    return c;
  }

  function buildCanvasSheet(def) {
    var c = makeCanvas(def.w * def.count, def.h);
    var g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    for (var f = 0; f < def.count; f++) {
      g.save();
      g.translate(f * def.w, 0);
      g.beginPath();
      g.rect(0, 0, def.w, def.h);
      g.clip();
      try { def.drawFn(g, f); } catch (e) {
        if (typeof console !== 'undefined') console.error('[sprites] drawFn error for "' + def.name + '" frame ' + f + ':', e);
      }
      g.restore();
    }
    return c;
  }

  function baseSheet(def) {
    if (!def.sheet) {
      def.sheet = def.kind === 'canvas' ? buildCanvasSheet(def) : buildPixelSheet(def, def.palette);
    }
    return def.sheet;
  }

  function silhouette(src, color) {
    var c = makeCanvas(src.width, src.height);
    var g = c.getContext('2d');
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-over';
    return c;
  }

  function paletteKey(pal) {
    var keys = Object.keys(pal).sort();
    var s = '';
    for (var i = 0; i < keys.length; i++) s += keys[i] + pal[keys[i]] + ';';
    return s;
  }

  function variantSheet(def, opts) {
    var palKey = null;
    if (opts.palette && def.kind === 'pixels') palKey = opts.key ? String(opts.key) : paletteKey(opts.palette);
    var silColor = opts.white ? '#ffffff' : (opts.tint || null);
    if (!palKey && !silColor) return baseSheet(def);

    var vkey = silColor ? ('sil:' + silColor) : ('pal:' + palKey);
    var v = def.variants[vkey];
    if (v) return v;

    if (silColor) {
      v = silhouette(baseSheet(def), silColor);
    } else {
      var merged = {};
      var k;
      for (k in def.palette) if (Object.prototype.hasOwnProperty.call(def.palette, k)) merged[k] = def.palette[k];
      for (k in opts.palette) if (Object.prototype.hasOwnProperty.call(opts.palette, k)) merged[k] = opts.palette[k];
      v = buildPixelSheet(def, merged);
    }
    def.variants[vkey] = v;
    def.variantCount++;
    if (def.variantCount > 64) { // runaway protection (e.g. unique tint every frame)
      def.variants = {};
      def.variantCount = 0;
      def.variants[vkey] = v;
    }
    return v;
  }

  function register(name, def) {
    def.name = name;
    def.variants = {};
    def.variantCount = 0;
    def.sheet = null;
    defs[name] = def;
  }

  var S = {};

  // define(name, { w, h, palette:{char:'#hex'}, frames:[[rowStr,...],...], ox?, oy? })
  S.define = function (name, spec) {
    if (!spec || !spec.frames || !spec.frames.length) {
      if (typeof console !== 'undefined') console.error('[sprites] define("' + name + '") has no frames');
      return;
    }
    var frames = spec.frames;
    // allow a single frame given as an array of strings
    if (typeof frames[0] === 'string') frames = [frames];
    var w = spec.w || (frames[0][0] ? frames[0][0].length : 1);
    var h = spec.h || frames[0].length;
    register(name, {
      kind: 'pixels',
      w: w, h: h,
      ox: (spec.ox !== undefined) ? spec.ox : w / 2,
      oy: (spec.oy !== undefined) ? spec.oy : h / 2,
      palette: spec.palette || {},
      frames: frames,
      count: frames.length
    });
  };

  // defineCanvas(name, w, h, frameCount, drawFn(ctx, frameIndex), opts?{ox,oy})
  S.defineCanvas = function (name, w, h, frameCount, drawFn, opts) {
    opts = opts || {};
    register(name, {
      kind: 'canvas',
      w: Math.max(1, Math.ceil(w)), h: Math.max(1, Math.ceil(h)),
      ox: (opts.ox !== undefined) ? opts.ox : w / 2,
      oy: (opts.oy !== undefined) ? opts.oy : h / 2,
      count: Math.max(1, frameCount | 0),
      drawFn: drawFn || function () {}
    });
  };

  // draw(ctx, name, frame, x, y, opts) - pivot at (x,y)
  // opts: { flipX, flipY, alpha, rot, scale, palette + key, white, tint }
  S.draw = function (ctx, name, frame, x, y, opts) {
    var def = defs[name];
    if (!def) {
      if (!warned[name]) {
        warned[name] = true;
        if (typeof console !== 'undefined') console.warn('[sprites] missing sprite "' + name + '"');
      }
      // visible placeholder so missing art is obvious during development
      ctx.fillStyle = '#ff00ff';
      ctx.fillRect(Math.round(x) - 3, Math.round(y) - 3, 6, 6);
      return;
    }
    var f = normFrame(def, frame);
    var sheet = opts ? variantSheet(def, opts) : baseSheet(def);
    var sx = f * def.w, w = def.w, h = def.h;

    if (!opts) {
      ctx.drawImage(sheet, sx, 0, w, h, Math.round(x - def.ox), Math.round(y - def.oy), w, h);
      return;
    }
    var alpha = (opts.alpha === undefined || opts.alpha === null) ? 1 : opts.alpha;
    if (alpha <= 0) return;
    var scale = opts.scale || 1;
    var rot = opts.rot || 0;
    var fx = opts.flipX ? -1 : 1, fy = opts.flipY ? -1 : 1;
    var prevAlpha = 1;
    if (alpha < 1) { prevAlpha = ctx.globalAlpha; ctx.globalAlpha = prevAlpha * alpha; }

    if (!rot && scale === 1 && fx === 1 && fy === 1) {
      ctx.drawImage(sheet, sx, 0, w, h, Math.round(x - def.ox), Math.round(y - def.oy), w, h);
    } else {
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      if (rot) ctx.rotate(rot);
      ctx.scale(fx * scale, fy * scale);
      ctx.drawImage(sheet, sx, 0, w, h, -def.ox, -def.oy, w, h);
      ctx.restore();
    }
    if (alpha < 1) ctx.globalAlpha = prevAlpha;
  };

  S.get = function (name) {
    var def = defs[name];
    return def ? { w: def.w, h: def.h, frames: def.count, ox: def.ox, oy: def.oy } : null;
  };

  S.has = function (name) { return !!defs[name]; };

  // Extra: raw sheet access (canvas with frames laid out horizontally, each def.w wide).
  S.sheet = function (name) {
    var def = defs[name];
    if (!def) return null;
    return { canvas: baseSheet(def), w: def.w, h: def.h, frames: def.count };
  };

  // Extra: drop cached canvases (e.g. after a palette-dependent redefine).
  S.clearCache = function (name) {
    var list = name ? [name] : Object.keys(defs);
    for (var i = 0; i < list.length; i++) {
      var d = defs[list[i]];
      if (d) { d.sheet = null; d.variants = {}; d.variantCount = 0; }
    }
  };

  AD.sprites = S;
})(window.AD = window.AD || {});
