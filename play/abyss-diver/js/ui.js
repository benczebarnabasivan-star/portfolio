/* ABYSS DIVER - ui.js
 * Immediate-mode pixel UI: bevel buttons, panels, pearl counter, drag-scroll lists.
 * All rects are {x,y,w,h} top-left in canvas logical px. Call from scene draw().
 */
(function (AD) {
  'use strict';

  var STYLES = {
    primary:  { face: '#25c2d4', light: '#8ff1ff', shade: '#1791a8', depth: '#0c5a6e', outline: '#041c26', text: '#ffffff', tshadow: '#0b4f61', sub: '#dcfbff' },
    normal:   { face: '#4b5c7a', light: '#8193b3', shade: '#3a4863', depth: '#232c40', outline: '#0a0e17', text: '#eef4ff', tshadow: '#1b2233', sub: '#b8c6de' },
    danger:   { face: '#ef6a5c', light: '#ffb6a6', shade: '#c4473f', depth: '#7a2429', outline: '#26080b', text: '#ffffff', tshadow: '#7a2429', sub: '#ffe0d8' },
    gold:     { face: '#f5b52e', light: '#ffe48a', shade: '#d08a1a', depth: '#7a4a0a', outline: '#2a1600', text: '#ffffff', tshadow: '#7a4a0a', sub: '#fff0c8' },
    disabled: { face: '#2c3442', light: '#3f4859', shade: '#262d39', depth: '#171c25', outline: '#080b10', text: '#6d788b', tshadow: null, sub: '#586274' }
  };
  var SELECT_COLOR = '#ffe066';

  function sfx(name) {
    if (AD.audio && typeof AD.audio.sfx === 'function') {
      try { AD.audio.sfx(name); } catch (e) { /* ignore */ }
    }
  }

  function inRect(x, y, r) { return x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h; }

  // Rounded (1-px corner cut) filled rect in pixel style.
  function roundRect(ctx, x, y, w, h, color) {
    if (w <= 0 || h <= 0) return;
    ctx.fillStyle = color;
    if (w < 3 || h < 3) { ctx.fillRect(x, y, w, h); return; }
    ctx.fillRect(x + 1, y, w - 2, h);
    ctx.fillRect(x, y + 1, 1, h - 2);
    ctx.fillRect(x + w - 1, y + 1, 1, h - 2);
  }

  var UI = {};
  UI.STYLES = STYLES;
  UI.roundRect = roundRect;

  UI.pressed = function (rect) {
    var I = AD.input;
    if (!I) return false;
    if (I.anyPointerIn) return I.anyPointerIn(rect);
    return !!(I.pointer && I.pointer.down && inRect(I.pointer.x, I.pointer.y, rect));
  };

  function hovered(rect) {
    var I = AD.input;
    return !!(I && I.lastType === 'mouse' && I.pointer && !I.pointer.down && inRect(I.pointer.x, I.pointer.y, rect));
  }

  // button(ctx, rect, label, opts) -> true if tapped (or its key pressed) this frame.
  // opts: { style:'primary'|'normal'|'danger'|'disabled', icon:spriteName, iconFrame, sub:'second line',
  //         selected:bool, key:'Enter', scale: label font scale (extra, default 1), silent:bool (extra) }
  // A 'disabled' button never returns true; a tap on it is consumed and plays 'deny'.
  UI.button = function (ctx, rect, label, opts) {
    opts = opts || {};
    var styleName = opts.style || 'normal';
    var st = STYLES[styleName] || STYLES.normal;
    var disabled = styleName === 'disabled';
    var I = AD.input;
    var x = Math.round(rect.x), y = Math.round(rect.y), w = Math.round(rect.w), h = Math.round(rect.h);
    var r = { x: x, y: y, w: w, h: h };

    // ---- interaction
    var tapped = false;
    if (I) {
      if (I.consumeTap && I.consumeTap(r)) tapped = true;
      if (!tapped && opts.key && I.keysPressed && I.keysPressed.has(opts.key)) {
        I.keysPressed['delete'](opts.key);
        tapped = true;
      }
    }
    if (tapped) {
      if (disabled) { tapped = false; if (!opts.silent) sfx('deny'); }
      else if (!opts.silent) sfx('click');
    }
    var down = !disabled && (UI.pressed(r) || (opts.key && I && I.keyDown && I.keyDown(opts.key)));
    var hover = !disabled && !down && hovered(r);

    // ---- drawing
    var depth = h >= 18 ? 2 : 1;
    var off = down ? 1 : 0;            // face shifts 1px down when pressed
    var faceH = h - depth;             // face height (unpressed)

    // selection glow (pulsing), drawn outside the button
    if (opts.selected) {
      var pulse = 0.55 + 0.45 * Math.sin((AD.time || 0) * 6);
      var pa = ctx.globalAlpha;
      ctx.globalAlpha = pa * (0.5 + 0.5 * pulse);
      roundRect(ctx, x - 2, y - 2 + off, w + 4, h + 4 - off, SELECT_COLOR);
      ctx.globalAlpha = pa;
    }

    // outline + depth
    roundRect(ctx, x, y + off, w, h - off, st.outline);
    roundRect(ctx, x + 1, y + 1 + off, w - 2, h - 2 - off, st.depth);
    // face
    var fy = y + 1 + off, fh = faceH - 2; // face keeps its height; the depth band shrinks when pressed
    var face = hover ? AD.util.mixColor(st.face, st.light, 0.25) : st.face;
    ctx.fillStyle = face;
    ctx.fillRect(x + 1, fy, w - 2, fh);
    // lower half shade band
    ctx.fillStyle = st.shade;
    ctx.fillRect(x + 1, fy + Math.ceil(fh * 0.62), w - 2, fh - Math.ceil(fh * 0.62));
    // bevel highlight (top + left), dark right edge
    ctx.fillStyle = st.light;
    ctx.fillRect(x + 2, fy, w - 4, 1);
    ctx.fillRect(x + 1, fy + 1, 1, Math.max(0, fh - 2));
    ctx.fillStyle = st.shade;
    ctx.fillRect(x + w - 2, fy + 1, 1, Math.max(0, fh - 2));
    // sparkle pixel on top-left for primary
    if (styleName === 'primary') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 3, fy + 1, 2, 1);
    }

    // ---- content
    var scale = opts.scale || 1;
    var font = AD.font;
    var cx0 = x + 1, cw = w - 2;          // content horizontal span
    var iconW = 0;
    if (opts.icon && AD.sprites && AD.sprites.has(opts.icon)) {
      var info = AD.sprites.get(opts.icon);
      iconW = info.w;
      var hasLabel = label !== undefined && label !== null && String(label).length > 0;
      var ix = hasLabel ? (x + 5 + info.w / 2) : (x + w / 2);
      var iy = fy + fh / 2;
      var iopts = disabled ? { alpha: 0.45 } : null;
      AD.sprites.draw(ctx, opts.icon, opts.iconFrame || 0, Math.round(ix), Math.round(iy), iopts);
      if (hasLabel) { cx0 = x + 5 + info.w + 2; cw = w - (cx0 - x) - 3; }
    }
    if (font && label !== undefined && label !== null && String(label).length) {
      var text = String(label);
      var lineH = 7 * scale;
      var subH = opts.sub ? 9 : 0;
      var blockH = lineH + (opts.sub ? subH + 1 : 0);
      var ty = Math.round(fy + (fh - blockH) / 2);
      var tx = Math.round(cx0 + cw / 2);
      font.draw(ctx, text, tx, ty, { color: st.text, scale: scale, align: 'center', shadow: st.tshadow });
      if (opts.sub) {
        font.draw(ctx, String(opts.sub), tx, ty + lineH + 2, { color: st.sub, scale: 1, align: 'center' });
      }
    }
    return tapped;
  };

  // panel(ctx, rect, opts) -> inner content rect {x,y,w,h}
  // opts: { style:'dark'|'light', title, alpha (extra), titleColor (extra) }
  UI.panel = function (ctx, rect, opts) {
    opts = opts || {};
    var light = opts.style === 'light';
    var x = Math.round(rect.x), y = Math.round(rect.y), w = Math.round(rect.w), h = Math.round(rect.h);
    var c = light
      ? { out: '#1b2a38', rim: '#7f9bb0', hi: '#ffffff', fill: '#dce8ef', fill2: '#c8d8e2', bar: '#9cb6c8', title: '#10202c', rivet: '#6c889c' }
      : { out: '#02070d', rim: '#2b4c68', hi: '#4f84a8', fill: '#0c1a29', fill2: '#0a1522', bar: '#17344d', title: '#9fe8fa', rivet: '#3e6a8a' };
    var pa = ctx.globalAlpha;
    var a = opts.alpha === undefined ? (light ? 1 : 0.94) : opts.alpha;
    ctx.globalAlpha = pa * a;
    roundRect(ctx, x, y, w, h, c.out);
    roundRect(ctx, x + 1, y + 1, w - 2, h - 2, c.rim);
    ctx.fillStyle = c.fill;
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    // subtle lower gradient band
    ctx.fillStyle = c.fill2;
    ctx.fillRect(x + 2, y + 2 + Math.floor((h - 4) * 0.55), w - 4, Math.ceil((h - 4) * 0.45));
    ctx.globalAlpha = pa;
    // top highlight
    ctx.fillStyle = c.hi;
    ctx.fillRect(x + 3, y + 1, w - 6, 1);
    // rivets in the corners
    ctx.fillStyle = c.rivet;
    if (w >= 16 && h >= 16) {
      ctx.fillRect(x + 3, y + 3, 2, 2);
      ctx.fillRect(x + w - 5, y + 3, 2, 2);
      ctx.fillRect(x + 3, y + h - 5, 2, 2);
      ctx.fillRect(x + w - 5, y + h - 5, 2, 2);
    }
    var inner = { x: x + 6, y: y + 6, w: w - 12, h: h - 12 };
    if (opts.title && AD.font) {
      var barH = 13;
      ctx.fillStyle = c.bar;
      ctx.fillRect(x + 2, y + 2, w - 4, barH);
      ctx.fillStyle = c.rim;
      ctx.fillRect(x + 2, y + 2 + barH, w - 4, 1);
      ctx.fillStyle = c.hi;
      ctx.fillRect(x + 3, y + 2, w - 6, 1);
      AD.font.draw(ctx, String(opts.title), Math.round(x + w / 2), y + 5, {
        color: opts.titleColor || c.title, align: 'center', shadow: light ? null : '#02070d'
      });
      inner.y = y + 2 + barH + 5;
      inner.h = h - (inner.y - y) - 6;
    }
    return inner;
  };

  // ------------------------------------------------------------ pearls
  var PEARL_ROWS = [
    '..aaa..',
    '.abwbba',
    'abwbbca',
    'abbbbca',
    'abbbcca',
    '.acccda',
    '..aaa..'
  ];
  var PEARL_PAL = { a: '#3e3350', b: '#f3ecfb', w: '#ffffff', c: '#c5b6dd', d: '#9a88b8' };
  var pearlDefined = false;
  function definePearl() {
    if (pearlDefined || !AD.sprites) return;
    pearlDefined = true;
    AD.sprites.defineCanvas('ui_pearl', 7, 7, 1, function (g) {
      for (var y = 0; y < 7; y++) {
        var row = PEARL_ROWS[y];
        for (var x = 0; x < 7; x++) {
          var ch = row.charAt(x);
          if (ch === '.' || !PEARL_PAL[ch]) continue;
          g.fillStyle = PEARL_PAL[ch];
          g.fillRect(x, y, 1, 1);
        }
      }
    });
  }
  definePearl();

  // pearlIcon(ctx, x, y, scale) - icon with its TOP-LEFT at (x,y)
  UI.pearlIcon = function (ctx, x, y, scale) {
    definePearl();
    scale = scale || 1;
    if (scale === 1) AD.sprites.draw(ctx, 'ui_pearl', 0, Math.round(x) + 3.5, Math.round(y) + 3.5);
    else AD.sprites.draw(ctx, 'ui_pearl', 0, Math.round(x + 3.5 * scale), Math.round(y + 3.5 * scale), { scale: scale });
  };

  // drawPearls(ctx, x, y, amount, align, opts) - y = top of the text line. Returns total width.
  // opts (extra): { color:'#hex', scale }
  UI.drawPearls = function (ctx, x, y, amount, align, opts) {
    opts = opts || {};
    var scale = opts.scale || 1;
    var txt = AD.util.fmtInt(amount || 0);
    var tw = AD.font ? AD.font.measure(txt, scale) : txt.length * 6 * scale;
    var iw = 7 * scale, gap = 2 * scale;
    var total = iw + gap + tw;
    var lx = x;
    if (align === 'center') lx = x - total / 2;
    else if (align === 'right') lx = x - total;
    lx = Math.round(lx);
    UI.pearlIcon(ctx, lx, y, scale);
    if (AD.font) AD.font.draw(ctx, txt, lx + iw + gap, y, { color: opts.color || '#f3ecfb', scale: scale, shadow: '#000000' });
    return total;
  };

  // ------------------------------------------------------------ scrolling
  var scrollStates = {};
  UI.scroll = function (id, rect, contentH) {
    var s = scrollStates[id];
    var t = AD.time || 0;
    if (!s) {
      s = scrollStates[id] = { y: 0, v: 0, drag: false, anchor: 0, start: 0, lastY: 0, lastT: t, prevT: t };
    }
    var dt = Math.min(0.1, Math.max(0, t - s.prevT));
    s.prevT = t;
    var max = Math.max(0, (contentH || 0) - rect.h);
    var I = AD.input;
    var p = I && I.pointer;

    if (p && p.down) {
      if (!s.pressSeen) {
        // a new press: only presses that START inside the list scroll it
        s.pressSeen = true;
        if (inRect(p.x, p.y, rect)) {
          s.drag = true; s.anchor = p.y; s.start = s.y; s.v = 0; s.lastY = p.y; s.lastT = t;
        }
      }
      if (s.drag) {
        var target = s.start - (p.y - s.anchor);
        // rubber band beyond the ends
        if (target < 0) target = target * 0.4;
        else if (target > max) target = max + (target - max) * 0.4;
        if (t > s.lastT) {
          var inst = -(p.y - s.lastY) / (t - s.lastT);
          s.v = s.v * 0.6 + inst * 0.4;
          s.lastT = t; s.lastY = p.y;
        }
        s.y = target;
      }
    } else {
      s.pressSeen = false;
      if (s.drag) { s.drag = false; if (Math.abs(s.v) < 20) s.v = 0; }
      // momentum
      if (s.v !== 0) {
        s.y += s.v * dt;
        s.v *= Math.exp(-4.5 * dt);
        if (Math.abs(s.v) < 5) s.v = 0;
      }
      // mouse wheel / keys
      if (I && I.wheel && p && inRect(p.x, p.y, rect)) { s.y += I.wheel; s.v = 0; }
      if (I && I.keyDown) {
        if (I.keyDown('PageDown')) s.y += 400 * dt;
        if (I.keyDown('PageUp')) s.y -= 400 * dt;
      }
      // spring back into range
      if (s.y < 0) { s.y = s.y * Math.exp(-14 * dt); if (s.y > -0.3) s.y = 0; if (s.v < 0) s.v = 0; }
      else if (s.y > max) { s.y = max + (s.y - max) * Math.exp(-14 * dt); if (s.y - max < 0.3) s.y = max; if (s.v > 0) s.v = 0; }
    }
    s.max = max;
    return Math.round(s.y);
  };

  // extra: reset or set a scroll position
  UI.scrollTo = function (id, y) {
    var s = scrollStates[id];
    if (s) { s.y = y || 0; s.v = 0; s.drag = false; }
    else scrollStates[id] = { y: y || 0, v: 0, drag: false, anchor: 0, start: 0, lastY: 0, lastT: AD.time || 0, prevT: AD.time || 0 };
  };

  // extra: thin scrollbar at the right edge of rect (call after drawing the list)
  UI.drawScrollbar = function (ctx, id, rect, contentH) {
    var s = scrollStates[id];
    if (!s || contentH <= rect.h) return;
    var trackH = rect.h - 4;
    var barH = Math.max(10, Math.round(trackH * rect.h / contentH));
    var max = Math.max(1, contentH - rect.h);
    var yy = AD.util.clamp(s.y / max, 0, 1);
    var bx = Math.round(rect.x + rect.w - 3), by = Math.round(rect.y + 2 + (trackH - barH) * yy);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(bx, rect.y + 2, 2, trackH);
    ctx.fillStyle = '#6fd6ec';
    ctx.fillRect(bx, by, 2, barH);
  };

  // extra helpers
  UI.fadeIn = function (t, dur) { return AD.util.clamp(t / (dur || 0.3), 0, 1); };
  UI.overlay = function (ctx, alpha, color) {
    if (alpha <= 0) return;
    var pa = ctx.globalAlpha;
    ctx.globalAlpha = pa * Math.min(1, alpha);
    ctx.fillStyle = color || '#000000';
    ctx.fillRect(0, 0, AD.view.w, AD.view.h);
    ctx.globalAlpha = pa;
  };
  UI.inRect = inRect;

  AD.ui = UI;
})(window.AD = window.AD || {});
