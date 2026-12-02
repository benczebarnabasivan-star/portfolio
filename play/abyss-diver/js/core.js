/* ABYSS DIVER - core.js
 * Constants, view info, math/color utilities, deterministic RNG, hashing,
 * event bus, scene manager, camera and time.
 */
(function (AD) {
  'use strict';

  AD.CONST = { W: 240, TILE: 8, COLS: 30, PX_PER_M: 8, CHUNK_ROWS: 32, DT: 1 / 60, VERSION: '1.0.0' };

  // Filled in by main.js on boot / resize. Sensible defaults so modules can read it early.
  AD.view = { w: 240, h: 400, ox: 0, safeTop: 0, safeBottom: 0, scale: 1 };

  AD.cam = { y: 0 };
  AD.time = 0;

  // ---------------------------------------------------------------- util
  var U = {};

  U.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  U.lerp = function (a, b, t) { return a + (b - a) * t; };
  U.invLerp = function (a, b, v) { return a === b ? 0 : (v - a) / (b - a); };
  U.approach = function (v, target, step) {
    if (v < target) { v += step; return v > target ? target : v; }
    if (v > target) { v -= step; return v < target ? target : v; }
    return v;
  };
  U.dist = function (ax, ay, bx, by) { var dx = bx - ax, dy = by - ay; return Math.sqrt(dx * dx + dy * dy); };
  U.dist2 = function (ax, ay, bx, by) { var dx = bx - ax, dy = by - ay; return dx * dx + dy * dy; };
  U.angleTo = function (ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); };
  U.wrapAngle = function (a) {
    var TAU = Math.PI * 2;
    a = a % TAU;
    if (a > Math.PI) a -= TAU;
    else if (a < -Math.PI) a += TAU;
    return a;
  };
  U.sign = function (v) { return v > 0 ? 1 : (v < 0 ? -1 : 0); };
  U.easeOutCubic = function (t) { t = U.clamp(t, 0, 1); var u = 1 - t; return 1 - u * u * u; };
  U.easeInOutSine = function (t) { t = U.clamp(t, 0, 1); return -(Math.cos(Math.PI * t) - 1) / 2; };
  U.easeOutBack = function (t) {
    t = U.clamp(t, 0, 1);
    var c1 = 1.70158, c3 = c1 + 1, u = t - 1;
    return 1 + c3 * u * u * u + c1 * u * u;
  };
  // a,b = {x,y,w,h} with x,y = CENTER
  U.rectsOverlap = function (a, b) {
    return Math.abs(a.x - b.x) * 2 < (a.w + b.w) && Math.abs(a.y - b.y) * 2 < (a.h + b.h);
  };

  // ---- colors
  var rgbCache = {};
  U.hexToRgb = function (hex) {
    var c = rgbCache[hex];
    if (c) return [c[0], c[1], c[2]];
    var h = String(hex || '#000000').replace('#', '');
    if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    var n = parseInt(h.substr(0, 6), 16);
    if (isNaN(n)) n = 0;
    c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    rgbCache[hex] = c;
    return [c[0], c[1], c[2]];
  };
  function hex2(v) {
    v = Math.round(U.clamp(v, 0, 255));
    return (v < 16 ? '0' : '') + v.toString(16);
  }
  U.rgbToHex = function (r, g, b) {
    if (Array.isArray(r)) { g = r[1]; b = r[2]; r = r[0]; }
    return '#' + hex2(r) + hex2(g) + hex2(b);
  };
  U.mixColor = function (hexA, hexB, t) {
    var a = U.hexToRgb(hexA), b = U.hexToRgb(hexB);
    t = U.clamp(t, 0, 1);
    return U.rgbToHex(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
  };
  // amt -1..1 : negative darkens toward black, positive lightens toward white
  U.shadeColor = function (hex, amt) {
    return amt < 0 ? U.mixColor(hex, '#000000', -amt) : U.mixColor(hex, '#ffffff', amt);
  };
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return [h, s, l];
  }
  function hue2rgb(p, q, t) {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  }
  function hslToRgb(h, s, l) {
    if (s === 0) return [l * 255, l * 255, l * 255];
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    var p = 2 * l - q;
    return [hue2rgb(p, q, h + 1 / 3) * 255, hue2rgb(p, q, h) * 255, hue2rgb(p, q, h - 1 / 3) * 255];
  }
  U.hueShift = function (hex, degrees) {
    var c = U.hexToRgb(hex);
    var hsl = rgbToHsl(c[0], c[1], c[2]);
    var h = hsl[0] + (degrees || 0) / 360;
    h = h - Math.floor(h);
    return U.rgbToHex(hslToRgb(h, hsl[1], hsl[2]));
  };
  U.fmtInt = function (n) {
    n = Math.round(Number(n) || 0);
    var neg = n < 0;
    var s = String(Math.abs(n));
    var out = '';
    while (s.length > 3) {
      out = ',' + s.substr(s.length - 3) + out;
      s = s.substr(0, s.length - 3);
    }
    return (neg ? '-' : '') + s + out;
  };

  // Extra helper (not in the contract but safe to use): create an offscreen canvas.
  U.makeCanvas = function (w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  };

  AD.util = U;

  // ---------------------------------------------------------------- RNG (mulberry32)
  AD.RNG = function (seed) {
    var s = (seed >>> 0) || 0x9e3779b9;
    var r = {
      seed: s,
      next: function () {
        s = (s + 0x6D2B79F5) >>> 0;
        var t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      },
      int: function (a, b) { // inclusive
        if (b < a) { var tmp = a; a = b; b = tmp; }
        return a + Math.floor(r.next() * (b - a + 1));
      },
      range: function (a, b) { return a + r.next() * (b - a); },
      pick: function (arr) { return (arr && arr.length) ? arr[Math.floor(r.next() * arr.length)] : undefined; },
      chance: function (p) { return r.next() < p; },
      weighted: function (items) {
        if (!items || !items.length) return undefined;
        var total = 0, i;
        for (i = 0; i < items.length; i++) total += Math.max(0, +items[i].w || 0);
        if (total <= 0) return items[0];
        var x = r.next() * total;
        for (i = 0; i < items.length; i++) {
          x -= Math.max(0, +items[i].w || 0);
          if (x < 0) return items[i];
        }
        return items[items.length - 1];
      },
      state: function () { return s; }
    };
    return r;
  };

  // Integer hash of any number of ints -> uint32 (deterministic, order-dependent).
  AD.hash = function () {
    var h = 0x811c9dc5 >>> 0;
    for (var i = 0; i < arguments.length; i++) {
      var v = arguments[i] | 0;
      h = Math.imul(h ^ (v & 0xffff), 0x01000193) >>> 0;
      h = Math.imul(h ^ ((v >>> 16) & 0xffff), 0x01000193) >>> 0;
      h ^= h >>> 13;
    }
    // final avalanche (murmur3 fmix32)
    h ^= h >>> 16;
    h = Math.imul(h, 0x85ebca6b) >>> 0;
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35) >>> 0;
    h ^= h >>> 16;
    return h >>> 0;
  };

  // ---------------------------------------------------------------- events
  var handlers = {};
  AD.on = function (name, fn) {
    if (typeof fn !== 'function') return;
    (handlers[name] || (handlers[name] = [])).push(fn);
  };
  AD.off = function (name, fn) {
    var list = handlers[name];
    if (!list) return;
    if (!fn) { handlers[name] = []; return; }
    var i = list.indexOf(fn);
    if (i >= 0) list.splice(i, 1);
  };
  AD.emit = function (name, data) {
    var list = handlers[name];
    if (!list || !list.length) return;
    var copy = list.slice();
    for (var i = 0; i < copy.length; i++) {
      try { copy[i](data, name); } catch (e) {
        if (typeof console !== 'undefined') console.error('[AD] event handler error for "' + name + '":', e);
        if (AD.reportError) AD.reportError(e, 'event ' + name);
      }
    }
  };
  AD.events = { on: AD.on, off: AD.off, emit: AD.emit };

  // ---------------------------------------------------------------- scenes
  AD.scenes = AD.scenes || {};
  AD.scene = null;
  AD.sceneName = null;
  AD.setScene = function (name, params) {
    var next = AD.scenes[name];
    if (!next) {
      if (typeof console !== 'undefined') console.error('[AD] unknown scene: ' + name);
      return false;
    }
    var prev = AD.scene, prevName = AD.sceneName;
    if (prev && typeof prev.exit === 'function') {
      try { prev.exit(); } catch (e) {
        if (typeof console !== 'undefined') console.error('[AD] scene exit error (' + prevName + '):', e);
        if (AD.reportError) AD.reportError(e, 'exit ' + prevName);
      }
    }
    AD.scene = next;
    AD.sceneName = name;
    // A fresh scene should not receive taps from the frame that switched to it.
    if (AD.input && AD.input.taps) AD.input.taps.length = 0;
    if (typeof next.enter === 'function') next.enter(params || {});
    AD.emit('scene:change', { name: name, from: prevName });
    return true;
  };
})(window.AD = window.AD || {});
