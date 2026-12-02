/* ABYSS DIVER - main.js
 * Boot: low-res buffer (AD.ctx) + full-res display canvas (#screen), view sizing & safe areas,
 * fixed-step main loop, on-screen error reporting, app visibility, service worker, first scene.
 */
(function (AD) {
  'use strict';

  var DT = AD.CONST.DT;
  var MAX_STEPS = 5;

  var screen = null, sctx = null;     // display canvas (device px)
  var buffer = null;                  // low-res buffer canvas (logical px)
  var safeProbe = null;
  var booted = false;
  var dest = { x: 0, y: 0, w: 1, h: 1 }; // where the buffer lands on the display (device px)

  // ------------------------------------------------------------ errors
  var errState = { msg: '', count: 0, until: 0, logged: {} };
  AD.reportError = function (e, where) {
    var msg = (e && e.message) ? e.message : String(e);
    var loc = '';
    var stack = e && e.stack ? String(e.stack) : '';
    var m = stack.match(/([A-Za-z0-9_\-]+\.js):(\d+)(?::\d+)?/);
    if (m) loc = ' @' + m[1] + ':' + m[2];
    var full = (where ? '[' + where + '] ' : '') + msg + loc;
    if (!errState.logged[full]) {
      errState.logged[full] = true;
      if (typeof console !== 'undefined') console.error('[AD] ' + full + '\n' + stack);
    }
    if (errState.msg === full) errState.count++;
    else { errState.msg = full; errState.count = 1; }
    errState.until = (AD.time || 0) + 8;
    AD.lastError = { message: msg, where: where || '', stack: stack, text: full };
    try { AD.emit('app:error', AD.lastError); } catch (e2) { /* ignore */ }
  };

  function drawError(ctx) {
    if (!errState.msg || (AD.time || 0) > errState.until) return;
    var v = AD.view;
    var text = 'ERROR' + (errState.count > 1 ? ' x' + errState.count : '') + ': ' + errState.msg;
    try {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      if (AD.font) {
        var lines = AD.font.wrap(text, v.w - 10, 1).slice(0, 8);
        var bh = lines.length * AD.font.LINE + 6;
        var by = v.h - bh - Math.max(2, v.safeBottom);
        ctx.fillStyle = 'rgba(60,0,8,0.88)';
        ctx.fillRect(0, by, v.w, bh);
        ctx.fillStyle = '#ff4d5e';
        ctx.fillRect(0, by, v.w, 1);
        for (var i = 0; i < lines.length; i++) {
          AD.font.draw(ctx, lines[i], 5, by + 4 + i * AD.font.LINE, { color: i === 0 ? '#ffd0d4' : '#ffffff' });
        }
      } else {
        ctx.fillStyle = 'rgba(60,0,8,0.88)';
        ctx.fillRect(0, v.h - 30, v.w, 30);
        ctx.fillStyle = '#fff';
        ctx.font = '8px monospace';
        ctx.fillText(text.substr(0, 60), 4, v.h - 16);
      }
    } catch (e) { /* never throw from the error painter */ }
  }

  // ------------------------------------------------------------ view
  function readSafe() {
    var out = { top: 0, bottom: 0, left: 0, right: 0 };
    if (!safeProbe || typeof window.getComputedStyle !== 'function') return out;
    try {
      var cs = window.getComputedStyle(safeProbe);
      out.top = parseFloat(cs.getPropertyValue('padding-top')) || 0;
      out.bottom = parseFloat(cs.getPropertyValue('padding-bottom')) || 0;
      out.left = parseFloat(cs.getPropertyValue('padding-left')) || 0;
      out.right = parseFloat(cs.getPropertyValue('padding-right')) || 0;
    } catch (e) { /* ignore */ }
    return out;
  }

  function setSmoothing(ctx) {
    ctx.imageSmoothingEnabled = false;
    ctx.webkitImageSmoothingEnabled = false;
    ctx.mozImageSmoothingEnabled = false;
    ctx.msImageSmoothingEnabled = false;
  }

  function computeView() {
    var iw = Math.max(1, window.innerWidth || 240);
    var ih = Math.max(1, window.innerHeight || 400);
    var dpr = window.devicePixelRatio || 1;
    var U = AD.util;
    var v = AD.view;
    var oldW = v.w, oldH = v.h;
    var w, h, ox;
    var ar = iw / ih;
    if (ar <= 0.75) {
      w = 240;
      h = Math.round(240 / ar);
      if (h < 360) {
        // squarer portrait screens (iPad 3:4): keep a playable height, widen with side panels
        h = 360;
        w = Math.max(240, Math.round(360 * ar));
      } else if (h > 560) {
        h = 560;
      }
    } else {
      h = 400;
      w = Math.max(240, Math.round(400 * ar));
    }
    ox = Math.floor((w - 240) / 2);
    // display canvas in device px
    var dw = Math.max(1, Math.round(iw * dpr)), dh = Math.max(1, Math.round(ih * dpr));
    if (screen.width !== dw) screen.width = dw;
    if (screen.height !== dh) screen.height = dh;
    if (screen.style) { screen.style.width = iw + 'px'; screen.style.height = ih + 'px'; }
    // fit the whole buffer, letterbox the rest
    var devScale = Math.min(dw / w, dh / h);
    dest.w = Math.round(w * devScale);
    dest.h = Math.round(h * devScale);
    dest.x = Math.floor((dw - dest.w) / 2);
    dest.y = Math.floor((dh - dest.h) / 2);

    v.w = w; v.h = h; v.ox = ox;
    v.scale = (dest.w / dpr) / w;          // CSS px per logical px
    v.cssOffX = dest.x / dpr;              // letterbox offset (CSS px) - used by input.js
    v.cssOffY = dest.y / dpr;
    v.dpr = dpr;
    var safe = readSafe();
    v.safeTop = Math.max(0, Math.ceil((safe.top - v.cssOffY) / v.scale));
    v.safeBottom = Math.max(0, Math.ceil((safe.bottom - v.cssOffY) / v.scale));
    v.safeLeft = Math.max(0, Math.ceil((safe.left - v.cssOffX) / v.scale));
    v.safeRight = Math.max(0, Math.ceil((safe.right - v.cssOffX) / v.scale));
    v.portrait = iw / ih <= 0.75;

    if (buffer.width !== w || buffer.height !== h) {
      buffer.width = w;
      buffer.height = h;
    }
    setSmoothing(AD.ctx);
    setSmoothing(sctx);
    sctx.fillStyle = '#000';
    sctx.fillRect(0, 0, dw, dh);
    return oldW !== w || oldH !== h;
  }

  var resizeTimer = null;
  function onResize() {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      resizeTimer = null;
      try {
        computeView();
        AD.emit('view:resize', AD.view);
      } catch (e) { AD.reportError(e, 'resize'); }
    }, 80);
  }

  // ------------------------------------------------------------ placeholder scene
  AD.scenes.placeholder = {
    enter: function () {
      this.x = 120; this.y = 200; this.vx = 0; this.vy = 0; this.taps = 0; this.t = 0;
      if (AD.input) AD.input.joystickEnabled = true;
    },
    exit: function () { if (AD.input) AD.input.joystickEnabled = false; },
    update: function (dt) {
      this.t += dt;
      var j = AD.input ? AD.input.joy : { x: 0, y: 0 };
      this.vx += j.x * 420 * dt;
      this.vy += j.y * 420 * dt;
      var drag = Math.exp(-2.6 * dt);
      this.vx *= drag; this.vy *= drag;
      var sp = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
      if (sp > 96) { this.vx *= 96 / sp; this.vy *= 96 / sp; }
      this.x += this.vx * dt; this.y += this.vy * dt;
      var v = AD.view;
      if (this.x < 5) { this.x = 5; this.vx = 0; }
      if (this.x > 235) { this.x = 235; this.vx = 0; }
      if (this.y < 5) { this.y = 5; this.vy = 0; }
      if (this.y > v.h - 5) { this.y = v.h - 5; this.vy = 0; }
    },
    draw: function (ctx) {
      var v = AD.view;
      var g = ctx.createLinearGradient(0, 0, 0, v.h);
      g.addColorStop(0, '#1d6f9a');
      g.addColorStop(1, '#04121f');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, v.w, v.h);
      // playfield frame (landscape)
      if (v.ox > 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(0, 0, v.ox, v.h);
        ctx.fillRect(v.ox + 240, 0, v.w - v.ox - 240, v.h);
      }
      var cx = v.ox + 120;
      if (AD.font) {
        var bob = Math.round(Math.sin(this.t * 2) * 2);
        AD.font.draw(ctx, 'ABYSS DIVER', cx, 40 + v.safeTop + bob, { scale: 3, align: 'center', color: '#9fe8fa', shadow: '#06283a' });
        AD.font.draw(ctx, 'engine skeleton - drag anywhere', cx, 76 + v.safeTop, { align: 'center', color: '#d6f6ff' });
        AD.font.draw(ctx, 'v' + AD.CONST.VERSION + '  ' + v.w + 'x' + v.h, cx, 88 + v.safeTop, { align: 'center', color: '#6fb6d0' });
      }
      // the "sub"
      var sx = Math.round(v.ox + this.x), sy = Math.round(this.y);
      ctx.fillStyle = '#041018'; ctx.fillRect(sx - 6, sy - 5, 12, 10);
      ctx.fillStyle = '#ffcc33'; ctx.fillRect(sx - 5, sy - 4, 10, 8);
      ctx.fillStyle = '#fff3a8'; ctx.fillRect(sx - 4, sy - 3, 3, 2);
      if (AD.ui) {
        var r = { x: cx - 50, y: v.h - 48 - v.safeBottom, w: 100, h: 28 };
        if (AD.ui.button(ctx, r, 'TAP ME', { style: 'primary', key: 'Enter', sub: null })) this.taps++;
        AD.ui.drawPearls(ctx, cx, r.y - 14, this.taps, 'center');
      }
      if (AD.input) AD.input.drawJoystick(ctx);
    }
  };

  // ------------------------------------------------------------ loop
  var last = 0, acc = 0, t0 = 0;
  var fps = { frames: 0, acc: 0, value: 0, show: false };

  function nowMs() {
    return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  }

  function frame(ts) {
    requestAnimationFrame(frame);
    var t = (typeof ts === 'number' && ts > 0) ? ts : nowMs();
    var dtReal = (t - last) / 1000;
    last = t;
    if (!(dtReal >= 0)) dtReal = 0;
    if (dtReal > 0.25) dtReal = 0.25;       // tab switch / hitch guard
    AD.time = (t - t0) / 1000;
    acc += dtReal;

    fps.frames++; fps.acc += dtReal;
    if (fps.acc >= 0.5) { fps.value = Math.round(fps.frames / fps.acc); fps.frames = 0; fps.acc = 0; }

    var scene = AD.scene;
    if (AD.input && AD.input.update) AD.input.update();

    // fixed-step updates
    var steps = 0;
    while (acc >= DT && steps < MAX_STEPS) {
      acc -= DT;
      steps++;
      scene = AD.scene;
      if (scene && scene.update) {
        try { scene.update(DT); } catch (e) { AD.reportError(e, 'update ' + AD.sceneName); break; }
      }
    }
    if (acc >= DT) acc = acc % DT;          // drop excess time instead of spiralling

    // draw
    var ctx = AD.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, AD.view.w, AD.view.h);
    scene = AD.scene;
    if (scene && scene.draw) {
      try {
        ctx.save();
        scene.draw(ctx);
        ctx.restore();
      } catch (e) {
        AD.reportError(e, 'draw ' + AD.sceneName);
        // reset any leaked canvas state (unbalanced save/restore)
        buffer.width = buffer.width;
        setSmoothing(ctx);
      }
    }
    if (fps.show && AD.font) {
      AD.font.draw(ctx, fps.value + ' FPS', AD.view.w - 2, AD.view.safeTop + 2, { align: 'right', color: '#7dff9a', shadow: '#000' });
    }
    drawError(ctx);

    // present
    try {
      sctx.drawImage(buffer, 0, 0, AD.view.w, AD.view.h, dest.x, dest.y, dest.w, dest.h);
    } catch (e) { AD.reportError(e, 'present'); }

    // Only drop this frame's taps/keys once an update step has seen them: on high-refresh screens
    // (or accumulator jitter at 60 Hz) some frames run no fixed step at all.
    if (steps > 0) {
      if (AD.input && AD.input.endFrame) AD.input.endFrame();
      else if (AD.input) { AD.input.taps.length = 0; if (AD.input.keysPressed) AD.input.keysPressed.clear(); }
    }
  }

  // ------------------------------------------------------------ boot
  function startScene() {
    var want = null;
    try {
      if (window.AD_START_SCENE) want = window.AD_START_SCENE;
      var hash = (window.location && window.location.hash) || '';
      var m = hash.match(/scene=([a-z_]+)/i);
      if (m) want = m[1];
      fps.show = /fps/i.test(hash);
    } catch (e) { /* ignore */ }
    if (want && AD.scenes[want]) return want;
    if (AD.scenes.title) return 'title';
    return 'placeholder';
  }

  function registerSW() {
    try {
      if (window.__SMOKE__) return;
      var proto = window.location && window.location.protocol;
      if ((proto === 'http:' || proto === 'https:') && typeof navigator !== 'undefined' && navigator.serviceWorker) {
        navigator.serviceWorker.register('sw.js').then(null, function (err) {
          if (typeof console !== 'undefined') console.warn('[AD] service worker registration failed', err);
        });
      }
    } catch (e) { /* ignore */ }
  }

  function boot() {
    if (booted) return;
    booted = true;
    screen = document.getElementById('screen');
    if (!screen) {
      screen = document.createElement('canvas');
      screen.id = 'screen';
      document.body.appendChild(screen);
    }
    sctx = screen.getContext('2d', { alpha: false }) || screen.getContext('2d');
    buffer = document.createElement('canvas');
    buffer.width = AD.view.w;
    buffer.height = AD.view.h;
    AD.ctx = buffer.getContext('2d');
    AD.buffer = buffer;
    AD.screen = screen;
    safeProbe = document.getElementById('safe');

    computeView();
    if (AD.input && AD.input.init) AD.input.init(screen);

    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', function () {
      onResize();
      // iOS reports the final size late after rotation
      setTimeout(onResize, 350);
    });
    if (window.visualViewport && window.visualViewport.addEventListener) {
      window.visualViewport.addEventListener('resize', onResize);
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) AD.emit('app:hidden');
      else { last = nowMs(); acc = 0; AD.emit('app:visible'); }
    });
    window.addEventListener('pagehide', function () { AD.emit('app:hidden'); });

    registerSW();

    t0 = nowMs();
    last = t0;
    AD.time = 0;
    AD.emit('app:boot', AD.view);
    try {
      AD.setScene(startScene(), {});
    } catch (e) {
      AD.reportError(e, 'enter ' + AD.sceneName);
    }
    requestAnimationFrame(frame);
  }

  AD.boot = boot;
  // Boot on DOMContentLoaded (scripts sit at the end of <body>, so it has not fired yet).
  document.addEventListener('DOMContentLoaded', boot);
  if (document.readyState && document.readyState !== 'loading') {
    // loaded late (e.g. injected): DOMContentLoaded may already be gone
    setTimeout(boot, 0);
  }
  // Last-resort global error hooks (errors in event handlers / timers)
  window.addEventListener('error', function (ev) {
    if (ev && ev.error) AD.reportError(ev.error, 'global');
    else if (ev && ev.message) AD.reportError(new Error(ev.message + (ev.filename ? ' @' + String(ev.filename).split('/').pop() + ':' + ev.lineno : '')), 'global');
  });
  window.addEventListener('unhandledrejection', function (ev) {
    AD.reportError((ev && ev.reason) || new Error('unhandled rejection'), 'promise');
  });
})(window.AD = window.AD || {});
