/* ABYSS DIVER - hud.js
 * In-game HUD: depth, oxygen bar, hull pips, shield pips, pearls, best depth, chain meter, pause button,
 * zone title banners, toasts (story logs / echoes / starter kit), tutorial hints, low-air + hurt vignettes,
 * and the dashed "YOUR BEST" line drawn in the world.
 */
(function (AD) {
  'use strict';

  var U = AD.util;

  var HULL_PAL = { o: '#10141c', r: '#ff5a4a', R: '#a8302a', w: '#ffc8c0', e: '#2a3444', E: '#1a2230' };
  var AIR_PAL = { o: '#0d2a3a', b: '#6fd6ff', w: '#ffffff', B: '#2b86c8' };

  function defineSprites() {
    if (!AD.sprites) return;
    AD.sprites.define('hud_hull', { w: 9, h: 8, palette: HULL_PAL, frames: [
      ['.oo...oo.', 'orro.orro', 'orwrorrRo', 'orrrrrrRo', '.orrrrRo.', '..orrRo..', '...oRo...', '....o....'],
      ['.oo...oo.', 'oeeo.oeeo', 'oeeeoeeEo', 'oeeeeeeEo', '.oeeeeEo.', '..oeeEo..', '...oEo...', '....o....']
    ] });
    AD.sprites.define('hud_air', { w: 7, h: 7, palette: AIR_PAL, frames: [
      ['..ooo..', '.obbbo.', 'obwbbbo', 'obbbbbo', 'obbbbBo', '.oBBBo.', '..ooo..']
    ] });
    AD.sprites.define('hud_shield', { w: 7, h: 7, palette: AIR_PAL, frames: [
      ['..bbb..', '.b...b.', 'bw....b', 'b.....b', 'b.....b', '.b...b.', '..bbb..']
    ] });
  }
  defineSprites();

  var banner = null;        // { title, sub, t0 }
  var toasts = [];          // queue of { title, text, color }
  var toastCur = null;      // { ..., t0, lines }
  var TOAST_TIME = 4.2;

  var H = {};

  H.reset = function () { banner = null; toasts.length = 0; toastCur = null; };

  H.banner = function (title, sub) { banner = { title: String(title || ''), sub: sub ? String(sub) : '', t0: AD.time || 0 }; };

  H.toast = function (title, text, color) {
    toasts.push({ title: String(title || ''), text: String(text || ''), color: color || '#9fe8fa' });
    if (toasts.length > 4) toasts.shift();
  };

  H.pauseRect = function () {
    var v = AD.view;
    return { x: v.ox + 240 - 21, y: v.safeTop + 2, w: 19, h: 17 };
  };

  function txt(ctx, s, x, y, o) { if (AD.font) return AD.font.draw(ctx, s, x, y, o); return 0; }

  function drawBar(ctx, x, y, w, h, frac, col, back) {
    ctx.fillStyle = '#02070d';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = back;
    ctx.fillRect(x, y, w, h);
    var fw = Math.round(w * U.clamp(frac, 0, 1));
    if (fw > 0) {
      ctx.fillStyle = col;
      ctx.fillRect(x, y, fw, h);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(x, y, fw, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x, y + h - 1, fw, 1);
    }
    ctx.fillStyle = 'rgba(2,7,13,0.55)';
    for (var i = 1; i < 10; i++) ctx.fillRect(x + Math.round(w * i / 10), y, 1, h);
  }

  function vignette(ctx, color, alpha) {
    var v = AD.view;
    ctx.fillStyle = color;
    for (var i = 0; i < 6; i++) {
      ctx.globalAlpha = alpha * (1 - i / 6);
      var s = 3;
      ctx.fillRect(0, i * s, v.w, s);
      ctx.fillRect(0, v.h - (i + 1) * s, v.w, s);
      ctx.fillRect(i * s, 0, s, v.h);
      ctx.fillRect(v.w - (i + 1) * s, 0, s, v.h);
    }
    ctx.globalAlpha = 1;
  }

  H.draw = function (ctx, game) {
    if (!game || !game.player) return;
    var v = AD.view, p = game.player, st = p.stats, t = AD.time || 0;
    var x0 = v.ox, top = v.safeTop + 3, cx = x0 + 120;

    // vignettes first (under the HUD text)
    var airFrac = st.maxO2 > 0 ? p.o2 / st.maxO2 : 1;
    if (game.state !== 'dying' && airFrac < 0.25) vignette(ctx, '#ff2030', 0.18 + 0.2 * (0.5 + 0.5 * Math.sin(t * 7)));
    if (game.hurtT > 0) vignette(ctx, '#ff2030', game.hurtT * 0.9);

    // readability band behind the HUD
    ctx.fillStyle = 'rgba(2,10,20,0.38)';
    ctx.fillRect(x0, 0, 240, top + 27);
    ctx.fillStyle = 'rgba(2,10,20,0.25)';
    ctx.fillRect(x0, top + 27, 240, 2);

    // depth
    var depth = Math.floor(game.depthM || 0);
    txt(ctx, U.fmtInt(depth) + 'm', cx, top, { color: '#ffffff', scale: 2, align: 'center', outline: '#04121f' });

    // oxygen
    var low = airFrac < 0.25, blinkOff = low && Math.floor(t * 6) % 2 === 0;
    var airCol = low ? '#ff4a4a' : (airFrac < 0.5 ? '#ffcc33' : '#5fe3ff');
    AD.sprites.draw(ctx, 'hud_air', 0, cx - 55, top + 20);
    drawBar(ctx, cx - 49, top + 18, 98, 5, airFrac, blinkOff ? '#ffffff' : airCol, '#0b2233');

    // hull + shield pips (top-left)
    var hx = x0 + 3, i;
    for (i = 0; i < st.maxHull; i++) {
      var full = i < p.hull;
      var pop = full && game.hurtT > 0 && i === p.hull ? 1 : 0;
      AD.sprites.draw(ctx, 'hud_hull', full ? 0 : 1, hx + 4 + i * 10, top + 4 - pop);
    }
    for (i = 0; i < (p.shieldCharges || 0); i++) AD.sprites.draw(ctx, 'hud_shield', 0, hx + 4 + (st.maxHull + i) * 10, top + 4);

    // pearls
    if (AD.ui && AD.ui.drawPearls) AD.ui.drawPearls(ctx, hx + 1, top + 13, game.pearls || 0, 'left');

    // pause button
    var pr = H.pauseRect();
    var pressed = AD.ui && AD.ui.pressed && AD.ui.pressed(pr);
    ctx.fillStyle = '#02070d'; ctx.fillRect(pr.x, pr.y + (pressed ? 1 : 0), pr.w, pr.h - (pressed ? 1 : 0));
    ctx.fillStyle = pressed ? '#2b4c68' : '#17344d'; ctx.fillRect(pr.x + 1, pr.y + 1 + (pressed ? 1 : 0), pr.w - 2, pr.h - 3);
    ctx.fillStyle = '#9fe8fa';
    ctx.fillRect(pr.x + 6, pr.y + 4 + (pressed ? 1 : 0), 2, 8); ctx.fillRect(pr.x + 11, pr.y + 4 + (pressed ? 1 : 0), 2, 8);

    // best depth + chain (top-right, under pause)
    var best = (AD.save && AD.save.data && AD.save.data.bestDepth) || 0;
    if (best > 0) txt(ctx, 'BEST ' + U.fmtInt(Math.max(best, Math.floor(game.maxDepthM || 0))) + 'm', x0 + 236, top + 18, { color: depth > best ? '#ffe066' : '#8fb3c8', align: 'right', shadow: '#02070d' });
    if (game.chain >= 2 && game.chainT > 0) {
      var ca = U.clamp(game.chainT / 0.6, 0, 1);
      txt(ctx, 'x' + game.chain + ' CHAIN', x0 + 236, top + 29, { color: '#ffe066', align: 'right', outline: '#3a2600', alpha: ca });
    }

    drawBanner(ctx, x0, t);
    drawToast(ctx, x0, top + 34, t);

    // boss health bar
    var b = game.boss;
    if (b && !b.dead) {
      var by = v.h - v.safeBottom - 14;
      var info = AD.BOSS_INFO && AD.BOSS_INFO[b.type];
      var bname = (info ? info.name : 'BOSS') + (b.level > 1 ? '  LV ' + b.level : '');
      ctx.fillStyle = 'rgba(2,10,20,0.6)';
      ctx.fillRect(x0, by - 14, 240, 24);
      txt(ctx, bname + (b.enraged ? '  - ENRAGED!' : ''), cx, by - 11, { color: b.enraged ? '#ff6a5a' : '#ffe066', align: 'center', outline: '#02070d' });
      drawBar(ctx, x0 + 14, by, 212, 6, b.hp / b.maxHp, b.flash > 0 ? '#ffffff' : (b.enraged ? '#ff3a3a' : '#ff6a5a'), '#2a0a10');
      return;
    }

    // tutorial hint
    if (game.hint && game.state === 'play') {
      var hy = v.h - v.safeBottom - 60;
      var ha = 0.65 + 0.35 * Math.sin(t * 5);
      txt(ctx, game.hint, cx, hy, { color: '#ffffff', align: 'center', outline: '#04121f', alpha: ha });
      if (game.hint2) txt(ctx, game.hint2, cx, hy + 11, { color: '#bff6ff', align: 'center', outline: '#04121f', alpha: ha });
    }
  };

  function drawBanner(ctx, x0, t) {
    if (!banner) return;
    var v = AD.view, el = t - banner.t0, DUR = 2.8;
    if (el > DUR) { banner = null; return; }
    var k = el < 0.35 ? U.easeOutBack(el / 0.35) : (el > DUR - 0.4 ? 1 - (el - (DUR - 0.4)) / 0.4 : 1);
    var y = Math.round(v.h * 0.26);
    var hw = Math.round(120 * U.clamp(k, 0, 1.1));
    if (hw <= 2) return;
    ctx.fillStyle = 'rgba(2,10,20,0.72)';
    ctx.fillRect(x0 + 120 - hw, y - 4, hw * 2, 34);
    ctx.fillStyle = '#9fe8fa';
    ctx.fillRect(x0 + 120 - hw, y - 4, hw * 2, 1);
    ctx.fillRect(x0 + 120 - hw, y + 29, hw * 2, 1);
    if (k > 0.6) {
      var a = U.clamp((k - 0.6) / 0.4, 0, 1);
      txt(ctx, banner.title.toUpperCase(), x0 + 120, y, { color: '#ffffff', scale: 2, align: 'center', outline: '#04121f', alpha: a });
      if (banner.sub) txt(ctx, banner.sub, x0 + 120, y + 18, { color: '#9fe8fa', align: 'center', alpha: a });
    }
  }

  function drawToast(ctx, x0, y, t) {
    if (!toastCur && toasts.length) {
      toastCur = toasts.shift();
      toastCur.t0 = t;
      toastCur.lines = AD.font ? AD.font.wrap(toastCur.text, 212, 1).slice(0, 4) : [toastCur.text];
    }
    if (!toastCur) return;
    var el = t - toastCur.t0;
    var dur = TOAST_TIME + toastCur.lines.length * 0.6;
    if (el > dur) { toastCur = null; return; }
    var a = el < 0.25 ? el / 0.25 : (el > dur - 0.4 ? (dur - el) / 0.4 : 1);
    var h = 18 + toastCur.lines.length * 10;
    ctx.globalAlpha = U.clamp(a, 0, 1);
    ctx.fillStyle = 'rgba(2,10,20,0.85)';
    ctx.fillRect(x0 + 6, y, 228, h);
    ctx.fillStyle = toastCur.color;
    ctx.fillRect(x0 + 6, y, 2, h);
    ctx.fillRect(x0 + 6, y, 228, 1);
    txt(ctx, toastCur.title, x0 + 12, y + 4, { color: toastCur.color });
    for (var i = 0; i < toastCur.lines.length; i++) txt(ctx, toastCur.lines[i], x0 + 12, y + 15 + i * 10, { color: '#e8f4ff' });
    ctx.globalAlpha = 1;
  }

  // World-space layer (called inside the world transform): dashed line at the player's best depth.
  H.drawWorld = function (ctx, game) {
    var best = game && game.bestAtStart;
    if (!best || best < 5) return;
    var y = Math.round(best * 8), camY = AD.cam.y, v = AD.view;
    if (y < camY - 12 || y > camY + v.h + 12) return;
    var t = AD.time || 0, beaten = (game.maxDepthM || 0) > best;
    ctx.fillStyle = beaten ? '#7dff9a' : '#ffe066';
    ctx.globalAlpha = 0.85;
    var off = Math.floor(t * 12) % 8;
    for (var x = -8 + off; x < 240; x += 8) ctx.fillRect(Math.max(0, x), y, Math.min(5, 240 - Math.max(0, x)), 1);
    ctx.globalAlpha = 1;
    txt(ctx, (beaten ? 'OLD BEST ' : 'YOUR BEST ') + U.fmtInt(best) + 'm', 236, y - 9, { color: beaten ? '#7dff9a' : '#ffe066', align: 'right', outline: '#04121f' });
  };

  AD.hud = H;
})(window.AD = window.AD || {});
