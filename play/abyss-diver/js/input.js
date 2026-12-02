/* ABYSS DIVER - input.js
 * Pointer / touch / mouse / keyboard input, virtual joystick, taps.
 * Touch: a FIXED stick that always sits in the same spot (bottom-center in portrait, the left side panel
 * in wide landscape); a finger put down near it / in the lower screen steers relative to its center,
 * so it never drifts. Mouse: a floating stick (press anywhere, drag). settings.joyFixed=false = floating.
 * All positions are in canvas LOGICAL px (the low-res buffer), converted from CSS px
 * using AD.view.scale and the letterbox offset (AD.view.cssOffX / cssOffY, set by main.js).
 */
(function (AD) {
  'use strict';

  var JOY_R = 20;          // knob clamp radius (logical px)
  var DEAD = 0.15;         // dead-zone fraction
  var FOLLOW = 1.6;        // floating stick only: base follows finger beyond FOLLOW * JOY_R
  var TAP_MOVE = 10;       // max movement for a tap (logical px)
  var TAP_TIME = 700;      // max duration for a tap (ms)

  var I = {
    joy: { x: 0, y: 0, mag: 0, active: false },
    taps: [],
    pointer: { x: -1000, y: -1000, down: false },
    pointers: [],               // extra: active pointers [{id,x,y}] (for multi-touch UI press states)
    keysPressed: new Set(),
    joystickEnabled: false,
    blockRects: [],
    JOY_RADIUS: JOY_R,
    wheel: 0,                   // extra: mouse-wheel delta (logical px) accumulated this frame
    lastType: 'mouse'           // extra: 'touch' | 'mouse' | 'pen' | 'key' - last input device used
  };

  var canvas = null;
  var held = {};              // key code -> true
  var ptrs = {};              // id -> pointer record
  var primaryId = null;
  var joyId = null;           // pointer id driving the joystick
  var stick = { bx: 0, by: 0, kx: 0, ky: 0, tx: 0, ty: 0, fade: 0, lastT: 0, fixed: false };
  var touchJoy = { x: 0, y: 0, mag: 0 };
  var unlockedOnce = false;

  function now() {
    return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  }

  function unlockAudio() {
    if (AD.audio && typeof AD.audio.unlock === 'function') {
      try { AD.audio.unlock(); } catch (e) { /* ignore */ }
      if (!unlockedOnce) { unlockedOnce = true; AD.emit('input:firstgesture'); }
    }
  }

  function toLogical(clientX, clientY) {
    var rect = canvas && canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : { left: 0, top: 0 };
    var v = AD.view;
    var s = v.scale || 1;
    return {
      x: (clientX - rect.left - (v.cssOffX || 0)) / s,
      y: (clientY - rect.top - (v.cssOffY || 0)) / s
    };
  }

  function inRect(x, y, r) {
    return r && x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
  }

  function blocked(x, y) {
    var br = I.blockRects;
    if (!br) return false;
    for (var i = 0; i < br.length; i++) if (inRect(x, y, br[i])) return true;
    return false;
  }

  function refreshPointerList() {
    var list = I.pointers;
    list.length = 0;
    for (var id in ptrs) {
      if (Object.prototype.hasOwnProperty.call(ptrs, id)) list.push(ptrs[id]);
    }
  }

  // ------------------------------------------------------------ fixed stick
  // Is the fixed stick used for this kind of pointer? (touch/pen, unless the setting turns it off)
  function fixedFor(type) {
    var st = AD.save && AD.save.data && AD.save.data.settings;
    if (st && st.joyFixed === false) return false;
    return type === 'touch' || type === 'pen';
  }

  // Where the fixed stick sits (canvas px): the middle of the left side panel when landscape leaves room
  // for it (so it never covers the trench), otherwise bottom-center of the playfield.
  I.stickCenter = function () {
    var v = AD.view;
    if (!v.portrait && v.ox >= JOY_R * 2 + 24) return { x: Math.round(v.ox / 2), y: Math.round(v.h * 0.66) };
    return { x: v.ox + 120, y: Math.round(v.h - (v.safeBottom || 0) - JOY_R - 26) };
  };

  // A finger put down here grabs the fixed stick: near it, or anywhere in the lower screen
  // (landscape with a side-panel stick: the left half).
  function inFixedZone(x, y, c) {
    var v = AD.view, dx = x - c.x, dy = y - c.y;
    if (dx * dx + dy * dy <= JOY_R * JOY_R * 9) return true;
    if (c.x < v.ox) return x < v.ox + 120;
    return y > v.h * 0.45;
  }

  // extra: true while the fixed stick is what the player sees/uses
  I.fixedActive = function () { return fixedFor(I.lastType); };

  // ------------------------------------------------------------ joystick math
  function updateTouchJoy() {
    if (joyId === null) { touchJoy.x = 0; touchJoy.y = 0; touchJoy.mag = 0; return; }
    if (stick.fixed) { var fc = I.stickCenter(); stick.bx = fc.x; stick.by = fc.y; }
    var dx = stick.tx - stick.bx, dy = stick.ty - stick.by;
    var d = Math.sqrt(dx * dx + dy * dy);
    // floating stick: the base follows the finger when dragged too far
    if (!stick.fixed && d > FOLLOW * JOY_R) {
      var pull = d - FOLLOW * JOY_R;
      stick.bx += dx / d * pull;
      stick.by += dy / d * pull;
      dx = stick.tx - stick.bx; dy = stick.ty - stick.by;
      d = Math.sqrt(dx * dx + dy * dy);
    }
    var c = Math.min(d, JOY_R);
    if (d > 0.0001) { stick.kx = stick.bx + dx / d * c; stick.ky = stick.by + dy / d * c; }
    else { stick.kx = stick.bx; stick.ky = stick.by; }
    var raw = c / JOY_R;
    if (raw < DEAD || d < 0.0001) { touchJoy.x = 0; touchJoy.y = 0; touchJoy.mag = 0; return; }
    var mag = (raw - DEAD) / (1 - DEAD);
    touchJoy.x = dx / d * mag;
    touchJoy.y = dy / d * mag;
    touchJoy.mag = mag;
  }

  function keyAxis() {
    var kx = 0, ky = 0;
    if (held.ArrowLeft || held.KeyA) kx -= 1;
    if (held.ArrowRight || held.KeyD) kx += 1;
    if (held.ArrowUp || held.KeyW) ky -= 1;
    if (held.ArrowDown || held.KeyS) ky += 1;
    return [kx, ky];
  }

  function recomputeJoy() {
    var j = I.joy;
    if (!I.joystickEnabled) {
      if (joyId !== null) releaseJoy();
      j.x = 0; j.y = 0; j.mag = 0; j.active = false;
      return;
    }
    var k = keyAxis();
    var x = touchJoy.x + k[0], y = touchJoy.y + k[1];
    var m = Math.sqrt(x * x + y * y);
    if (m > 1) { x /= m; y /= m; m = 1; }
    j.x = x; j.y = y; j.mag = m;
    j.active = joyId !== null || k[0] !== 0 || k[1] !== 0;
  }

  function releaseJoy() {
    joyId = null;
    touchJoy.x = 0; touchJoy.y = 0; touchJoy.mag = 0;
  }

  // ------------------------------------------------------------ pointer core
  function pDown(id, clientX, clientY, type, isPrimaryHint) {
    unlockAudio();
    I.lastType = type || 'mouse';
    var p = toLogical(clientX, clientY);
    var rec = { id: id, x: p.x, y: p.y, sx: p.x, sy: p.y, t0: now(), moved: 0, type: type };
    ptrs[id] = rec;
    if (primaryId === null || isPrimaryHint) primaryId = id;
    if (primaryId === id) { I.pointer.x = p.x; I.pointer.y = p.y; I.pointer.down = true; }
    if (I.joystickEnabled && joyId === null && !blocked(p.x, p.y)) {
      if (fixedFor(type)) {
        var c = I.stickCenter();
        if (inFixedZone(p.x, p.y, c)) {
          joyId = id;
          stick.fixed = true;
          stick.bx = stick.kx = c.x; stick.by = stick.ky = c.y;
          stick.tx = p.x; stick.ty = p.y;
          stick.fade = 1;
        }
      } else {
        joyId = id;
        stick.fixed = false;
        stick.bx = stick.kx = stick.tx = p.x;
        stick.by = stick.ky = stick.ty = p.y;
        stick.fade = 1;
      }
    }
    refreshPointerList();
    updateTouchJoy();
    recomputeJoy();
  }

  function pMove(id, clientX, clientY, type) {
    var p = toLogical(clientX, clientY);
    var rec = ptrs[id];
    if (!rec) {
      // hover (mouse without buttons)
      if (type === 'mouse' || type === undefined) {
        if (primaryId === null) { I.pointer.x = p.x; I.pointer.y = p.y; }
      }
      return;
    }
    rec.x = p.x; rec.y = p.y;
    var dx = p.x - rec.sx, dy = p.y - rec.sy;
    var d = Math.sqrt(dx * dx + dy * dy);
    if (d > rec.moved) rec.moved = d;
    if (primaryId === id) { I.pointer.x = p.x; I.pointer.y = p.y; }
    if (joyId === id) { stick.tx = p.x; stick.ty = p.y; updateTouchJoy(); recomputeJoy(); }
  }

  function pUp(id, clientX, clientY, cancelled) {
    var rec = ptrs[id];
    if (!rec) return;
    if (clientX !== undefined && clientX !== null) {
      var p = toLogical(clientX, clientY);
      rec.x = p.x; rec.y = p.y;
      var dx = p.x - rec.sx, dy = p.y - rec.sy;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > rec.moved) rec.moved = d;
    }
    if (!cancelled && rec.moved < TAP_MOVE && (now() - rec.t0) < TAP_TIME) {
      I.taps.push({ x: rec.sx, y: rec.sy });
    }
    delete ptrs[id];
    if (joyId === id) releaseJoy();
    if (primaryId === id) {
      primaryId = null;
      I.pointer.down = false;
      I.pointer.x = rec.x; I.pointer.y = rec.y;
      // promote another active pointer to primary
      for (var k in ptrs) {
        if (Object.prototype.hasOwnProperty.call(ptrs, k)) { primaryId = ptrs[k].id; I.pointer.down = true; I.pointer.x = ptrs[k].x; I.pointer.y = ptrs[k].y; break; }
      }
    }
    refreshPointerList();
    recomputeJoy();
    if (!cancelled) unlockAudio(); // iOS unlocks audio most reliably on touchend/pointerup
  }

  function releaseAll() {
    ptrs = {};
    primaryId = null;
    I.pointer.down = false;
    releaseJoy();
    held = {};
    refreshPointerList();
    recomputeJoy();
  }

  // ------------------------------------------------------------ DOM wiring
  var GAME_KEYS = {
    ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, Space: 1, Enter: 1, Escape: 1,
    KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1, KeyP: 1, Tab: 1, Backspace: 1
  };
  var KEY_FALLBACK = { // for very old browsers without e.code
    ' ': 'Space', 'Spacebar': 'Space', 'Esc': 'Escape', 'Up': 'ArrowUp', 'Down': 'ArrowDown',
    'Left': 'ArrowLeft', 'Right': 'ArrowRight'
  };
  function keyCode(e) {
    if (e.code) return e.code;
    var k = e.key || '';
    if (KEY_FALLBACK[k]) return KEY_FALLBACK[k];
    if (k.length === 1) return /[a-z]/i.test(k) ? 'Key' + k.toUpperCase() : (/[0-9]/.test(k) ? 'Digit' + k : k);
    return k;
  }

  function onKeyDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var code = keyCode(e);
    if (GAME_KEYS[code] && e.preventDefault) e.preventDefault();
    unlockAudio();
    I.lastType = 'key';
    if (code === 'NumpadEnter') code = 'Enter';
    if (!e.repeat && !held[code]) I.keysPressed.add(code);
    held[code] = true;
    recomputeJoy();
  }
  function onKeyUp(e) {
    var code = keyCode(e);
    if (code === 'NumpadEnter') code = 'Enter';
    held[code] = false;
    delete held[code];
    recomputeJoy();
  }

  function listen(target, type, fn, opts) {
    if (target && target.addEventListener) target.addEventListener(type, fn, opts || false);
  }

  I.init = function (cvs) {
    canvas = cvs;
    var W = window;
    var hasPointer = typeof W.PointerEvent !== 'undefined';
    var nonPassive = { passive: false };

    if (hasPointer) {
      listen(canvas, 'pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (e.preventDefault) e.preventDefault();
        try { if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        pDown(e.pointerId, e.clientX, e.clientY, e.pointerType || 'mouse', e.isPrimary && e.pointerType === 'mouse');
      }, nonPassive);
      listen(canvas, 'pointermove', function (e) {
        pMove(e.pointerId, e.clientX, e.clientY, e.pointerType);
      });
      listen(canvas, 'pointerup', function (e) {
        pUp(e.pointerId, e.clientX, e.clientY, false);
      });
      listen(canvas, 'pointercancel', function (e) {
        pUp(e.pointerId, null, null, true);
      });
      listen(canvas, 'lostpointercapture', function (e) {
        if (ptrs[e.pointerId]) pUp(e.pointerId, null, null, true);
      });
    } else {
      // Touch fallback (iOS 12 and older)
      var tstart = function (e) {
        if (e.preventDefault) e.preventDefault();
        var ts = e.changedTouches || [];
        for (var i = 0; i < ts.length; i++) pDown('t' + ts[i].identifier, ts[i].clientX, ts[i].clientY, 'touch', false);
      };
      var tmove = function (e) {
        if (e.preventDefault) e.preventDefault();
        var ts = e.changedTouches || [];
        for (var i = 0; i < ts.length; i++) pMove('t' + ts[i].identifier, ts[i].clientX, ts[i].clientY, 'touch');
      };
      var tend = function (e) {
        if (e.preventDefault) e.preventDefault();
        var ts = e.changedTouches || [];
        for (var i = 0; i < ts.length; i++) pUp('t' + ts[i].identifier, ts[i].clientX, ts[i].clientY, false);
      };
      var tcancel = function (e) {
        var ts = e.changedTouches || [];
        for (var i = 0; i < ts.length; i++) pUp('t' + ts[i].identifier, null, null, true);
      };
      listen(canvas, 'touchstart', tstart, nonPassive);
      listen(canvas, 'touchmove', tmove, nonPassive);
      listen(canvas, 'touchend', tend, nonPassive);
      listen(canvas, 'touchcancel', tcancel, nonPassive);
      // Mouse fallback
      var mouseDown = false;
      listen(canvas, 'mousedown', function (e) {
        if (e.button !== 0) return;
        mouseDown = true;
        pDown('m', e.clientX, e.clientY, 'mouse', true);
      });
      listen(W, 'mousemove', function (e) { pMove('m', e.clientX, e.clientY, 'mouse'); });
      listen(W, 'mouseup', function (e) {
        if (!mouseDown) return;
        mouseDown = false;
        pUp('m', e.clientX, e.clientY, false);
      });
    }

    listen(canvas, 'contextmenu', function (e) { if (e.preventDefault) e.preventDefault(); });
    listen(canvas, 'wheel', function (e) {
      if (e.preventDefault) e.preventDefault();
      var dy = e.deltaY || 0;
      if (e.deltaMode === 1) dy *= 16; else if (e.deltaMode === 2) dy *= 300;
      I.wheel += dy / (AD.view.scale || 1);
      var p = toLogical(e.clientX, e.clientY);
      if (primaryId === null) { I.pointer.x = p.x; I.pointer.y = p.y; }
    }, nonPassive);
    // Block page scrolling / pinch-zoom / double-tap zoom on iOS
    listen(document, 'touchmove', function (e) { if (e.preventDefault && e.cancelable !== false) e.preventDefault(); }, nonPassive);
    listen(document, 'gesturestart', function (e) { if (e.preventDefault) e.preventDefault(); }, nonPassive);
    listen(document, 'dblclick', function (e) { if (e.preventDefault) e.preventDefault(); }, nonPassive);

    listen(W, 'keydown', onKeyDown);
    listen(W, 'keyup', onKeyUp);
    listen(W, 'blur', releaseAll);
    listen(document, 'visibilitychange', function () { if (document.hidden) releaseAll(); });
  };

  // Called by main.js once per frame before update steps (keeps joy in sync with enable flag).
  I.update = function () {
    if (!I.joystickEnabled && joyId !== null) releaseJoy();
    recomputeJoy();
  };

  // Called by main.js after draw.
  I.endFrame = function () {
    I.taps.length = 0;
    I.keysPressed.clear();
    I.wheel = 0;
  };

  I.keyDown = function (code) { return !!held[code]; };

  I.consumeTap = function (rect) {
    var taps = I.taps;
    for (var i = 0; i < taps.length; i++) {
      if (inRect(taps[i].x, taps[i].y, rect)) { taps.splice(i, 1); return true; }
    }
    return false;
  };

  // extra: is any active pointer currently inside rect?
  I.anyPointerIn = function (rect) {
    var list = I.pointers;
    for (var i = 0; i < list.length; i++) if (inRect(list[i].x, list[i].y, rect)) return true;
    return false;
  };

  // extra: joystick base/knob position (canvas px) or null when not touching
  I.stickState = function () {
    return joyId === null ? null : { bx: stick.bx, by: stick.by, kx: stick.kx, ky: stick.ky };
  };

  // ------------------------------------------------------------ drawing
  function pixelDisc(g, cx, cy, r, color) {
    g.fillStyle = color;
    var r2 = r * r;
    for (var y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      var run0 = null;
      for (var x = Math.floor(cx - r); x <= Math.ceil(cx + r) + 1; x++) {
        var dx = x + 0.5 - cx, dy = y + 0.5 - cy;
        var inside = dx * dx + dy * dy <= r2;
        if (inside && run0 === null) run0 = x;
        else if (!inside && run0 !== null) { g.fillRect(run0, y, x - run0, 1); run0 = null; }
      }
      if (run0 !== null) g.fillRect(run0, y, Math.ceil(cx + r) + 2 - run0, 1);
    }
  }
  function pixelRing(g, cx, cy, r, thick, color) {
    g.fillStyle = color;
    var ro = r * r, ri = (r - thick) * (r - thick);
    for (var y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (var x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        var dx = x + 0.5 - cx, dy = y + 0.5 - cy;
        var d2 = dx * dx + dy * dy;
        if (d2 <= ro && d2 > ri) g.fillRect(x, y, 1, 1);
      }
    }
  }

  var spritesDefined = false;
  function defineJoySprites() {
    if (spritesDefined || !AD.sprites) return;
    spritesDefined = true;
    var RS = JOY_R * 2 + 12; // base canvas size (room for outer ring)
    AD.sprites.defineCanvas('ui_joy_base', RS, RS, 1, function (g) {
      var c = RS / 2;
      pixelDisc(g, c, c, JOY_R + 3, 'rgba(4,20,34,0.22)');
      pixelRing(g, c, c, JOY_R + 3, 1, 'rgba(0,0,0,0.3)');
      pixelRing(g, c, c, JOY_R + 2, 1, 'rgba(150,235,255,0.5)');
      pixelRing(g, c, c, JOY_R * 0.45, 1, 'rgba(150,235,255,0.12)');
      // direction chevrons
      g.fillStyle = 'rgba(190,245,255,0.5)';
      var o = JOY_R - 5;
      g.fillRect(c - 2, c - o, 4, 1); g.fillRect(c - 1, c - o - 1, 2, 1);          // up
      g.fillRect(c - 2, c + o - 1, 4, 1); g.fillRect(c - 1, c + o, 2, 1);          // down
      g.fillRect(c - o, c - 2, 1, 4); g.fillRect(c - o - 1, c - 1, 1, 2);          // left
      g.fillRect(c + o - 1, c - 2, 1, 4); g.fillRect(c + o, c - 1, 1, 2);          // right
    });
    var KS = 20;
    AD.sprites.defineCanvas('ui_joy_knob', KS, KS, 1, function (g) {
      var c = KS / 2;
      pixelDisc(g, c, c + 1, 8, 'rgba(0,0,0,0.3)');        // drop shadow
      pixelDisc(g, c, c, 8, '#0d3b52');                      // outline
      pixelDisc(g, c, c, 7, '#2b8fb0');                      // dark rim
      pixelDisc(g, c - 0.5, c - 0.5, 5.5, '#5cc8e6');        // body
      pixelDisc(g, c - 1.5, c - 1.5, 3.5, '#9fe8fa');        // light
      pixelDisc(g, c - 3, c - 3, 1.5, '#ffffff');            // specular
    });
  }

  I.drawJoystick = function (ctx) {
    defineJoySprites();
    if (!AD.sprites) return;
    var t = AD.time || 0;
    var dt = Math.min(0.1, Math.max(0, t - stick.lastT));
    stick.lastT = t;
    var holding = joyId !== null && I.joystickEnabled;
    if (holding) stick.fade = 1;
    else stick.fade = Math.max(0, stick.fade - dt * 6);
    // touch: the fixed stick always shows (faintly) in its spot so the thumb knows where to go
    if (I.joystickEnabled && fixedFor(I.lastType) && !(holding && !stick.fixed)) {
      var c = I.stickCenter();
      var kx = holding ? stick.kx : c.x, ky = holding ? stick.ky : c.y;
      var a = 0.3 + 0.3 * stick.fade;
      AD.sprites.draw(ctx, 'ui_joy_base', 0, c.x, c.y, { alpha: a });
      AD.sprites.draw(ctx, 'ui_joy_knob', 0, Math.round(kx), Math.round(ky), { alpha: a + 0.1 });
      return;
    }
    if (stick.fade <= 0) return;
    AD.sprites.draw(ctx, 'ui_joy_base', 0, stick.bx, stick.by, { alpha: 0.6 * stick.fade });
    AD.sprites.draw(ctx, 'ui_joy_knob', 0, stick.kx, stick.ky, { alpha: 0.7 * stick.fade });
  };

  AD.input = I;
})(window.AD = window.AD || {});
