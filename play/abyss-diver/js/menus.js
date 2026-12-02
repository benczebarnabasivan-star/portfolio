/* ABYSS DIVER - menus.js
 * Scenes: 'title' (logo, PIP, best, DIVE!, UPGRADES, SUBS), 'shop' (permanent upgrades bought with pearls),
 * 'skins' (buy / equip sub skins) and 'gameover' (cause, big depth count-up, record, stats).
 */
(function (AD) {
  'use strict';

  var U = AD.util;

  function txt(ctx, s, x, y, o) { if (AD.font) return AD.font.draw(ctx, s, x, y, o); return 0; }
  function sd() { return (AD.save && AD.save.data) || {}; }
  function sfx(name, o) { if (AD.audio && AD.audio.sfx) AD.audio.sfx(name, o); }
  function save() { if (AD.save && AD.save.write) AD.save.write(); }

  // simple rising bubbles for menu backgrounds
  function Bubbles(n) {
    this.list = [];
    for (var i = 0; i < n; i++) this.list.push({ x: Math.random(), y: Math.random(), s: 0.5 + Math.random(), r: Math.random() < 0.7 ? 2 : (Math.random() < 0.7 ? 3 : 5) });
  }
  Bubbles.prototype.draw = function (ctx, dt) {
    var v = AD.view;
    for (var i = 0; i < this.list.length; i++) {
      var b = this.list[i];
      b.y -= dt * 0.05 * b.s;
      if (b.y < -0.05) { b.y = 1.05; b.x = Math.random(); }
      var x = Math.round(b.x * v.w + Math.sin((AD.time || 0) * 2 + i) * 2), y = Math.round(b.y * v.h);
      AD.sprites.draw(ctx, 'pk_bub' + b.r, 0, x, y, { alpha: 0.7 });
    }
  };

  function drawLogo(ctx, cx, y, t) {
    var words = [['ABYSS', '#9fe8fa', '#0b3a55'], ['DIVER', '#ffd23f', '#5a3200']];
    for (var w = 0; w < 2; w++) {
      var word = words[w][0], scale = 4, adv = 6 * scale;
      var total = word.length * adv - scale;
      var x0 = Math.round(cx - total / 2);
      for (var i = 0; i < word.length; i++) {
        var yy = y + w * 34 + Math.round(Math.sin(t * 2.2 + i * 0.6 + w) * 2);
        txt(ctx, word.charAt(i), x0 + i * adv + 2, yy + 3, { color: '#02070d', scale: scale });
        txt(ctx, word.charAt(i), x0 + i * adv, yy, { color: words[w][1], scale: scale, outline: words[w][2] });
      }
    }
  }

  function header(ctx, title, sub) {
    var v = AD.view, cx = Math.round(v.w / 2), top = v.safeTop;
    txt(ctx, title, cx, top + 8, { color: '#ffe066', scale: 2, align: 'center', outline: '#3a2600' });
    AD.ui.drawPearls(ctx, cx, top + 27, sd().pearls || 0, 'center', { scale: 1 });
    if (sub) txt(ctx, sub, cx, top + 38, { color: '#8fb3c8', align: 'center' });
  }

  function dimBackdrop(ctx, depthM, t) {
    var v = AD.view;
    AD.drawBackdrop(ctx, depthM * 8, t);
    ctx.globalAlpha = 0.4; ctx.fillStyle = '#02070d'; ctx.fillRect(0, 0, v.w, v.h); ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------------ title
  // STORY MODE makes PIP swim away to the right (the menu fades out) and leads into the Story menu;
  // coming back (params.swimIn) PIP swims in from the left.
  var T = { bubbles: null, last: 0, t: 0, swim: null, trail: [] };
  var SWIM_OUT = 1.35, SWIM_IN = 0.9;

  T.enter = function (p) {
    this.bubbles = new Bubbles(26);
    this.last = AD.time || 0;
    this.t = 0;
    this.trail = [];
    this.swim = (p && p.swimIn) ? { mode: 'in', t: 0 } : null;
    if (AD.input) AD.input.joystickEnabled = false;
    if (AD.audio && AD.audio.music) AD.audio.music('title');
  };

  T.update = function (dt) {
    this.t += dt;
    var s = this.swim;
    if (!s) return;
    s.t += dt;
    if (s.mode === 'in' && s.t >= SWIM_IN) this.swim = null;
    else if (s.mode === 'out' && s.t >= SWIM_OUT) { this.swim = null; AD.setScene('story', { from: 'title' }); }
  };

  function drawPip(ctx, skinId, x, y, frame, scale, rot) {
    var skin = AD.skinById(skinId);
    AD.sprites.draw(ctx, 'sub', frame, x, y, { palette: skin.palette, key: 'skin_' + skin.id, scale: scale, rot: rot || 0 });
  }

  T.draw = function (ctx) {
    var v = AD.view, t = AD.time || 0, dt = Math.min(0.1, t - this.last);
    this.last = t;
    var cx = Math.round(v.w / 2), top = v.safeTop, data = sd(), s = this.swim, i;
    AD.drawBackdrop(ctx, 60 * 8 * (0.1 + 0.05 * Math.sin(t * 0.2)), t);
    this.bubbles.draw(ctx, dt);

    // swim animation: PIP position + how visible the menu is
    var pipX = cx, rot = 0, ui = 1, dark = 0;
    if (s && s.mode === 'out') {
      var a = s.t;
      if (a < 0.28) { pipX = cx - Math.round(U.easeOutCubic(a / 0.28) * 10); rot = -0.12 * (a / 0.28); }
      else {
        var k2 = (a - 0.28) / 0.8;
        pipX = cx - 10 + Math.round(k2 * k2 * (v.w - cx + 90));
        rot = 0.08;
        if (Math.random() < 0.8) this.trail.push({ x: pipX - 36, y: 0, t: 0, r: Math.random() < 0.5 ? 2 : 3 });
      }
      ui = U.clamp(1 - a / 0.45, 0, 1);
      dark = U.clamp((a - 0.95) / 0.4, 0, 1);
    } else if (s && s.mode === 'in') {
      pipX = Math.round(-60 + (cx + 60) * U.easeOutCubic(s.t / SWIM_IN));
      ui = U.clamp(s.t / SWIM_IN, 0, 1);
    }

    var extra = Math.max(0, v.h - 400) * 0.25;
    var logoY = top + 10 + Math.round(extra * 0.5);
    ctx.globalAlpha = ui;
    drawLogo(ctx, cx, logoY, t);
    ctx.globalAlpha = 1;

    // layout from the bottom up: UPGRADES/SUBS row, STORY MODE, DIVE!, best depth
    var bot = v.h - v.safeBottom - 8;
    var rowY = bot - 30, storyY = rowY - 42, diveY = storyY - 44, bestY = diveY - 42;
    var pipY = Math.round((logoY + 70 + bestY) / 2 + Math.sin(t * 1.6) * 4);

    var skin = data.skins ? data.skins.equipped : 'pip';
    if (AD.sprites && AD.skinById) drawPip(ctx, skin, pipX, pipY, Math.floor(t * (s && s.mode === 'out' ? 24 : 12)) % 3, 3, rot);
    for (i = 0; i < 5; i++) {
      var k = ((t * 0.9 + i / 5) % 1);
      AD.sprites.draw(ctx, k < 0.5 ? 'pk_bub2' : 'pk_bub3', 0, Math.round(pipX - 42 - k * 30 + Math.sin(t * 3 + i) * 2), Math.round(pipY + 3 - k * 16), { alpha: 1 - k });
    }
    for (i = 0; i < this.trail.length; i++) {
      var b = this.trail[i];
      b.t += dt;
      if (b.t > 0.8) { this.trail.splice(i--, 1); continue; }
      AD.sprites.draw(ctx, 'pk_bub' + b.r, 0, Math.round(b.x - b.t * 20), Math.round(pipY + 4 - b.t * 26 + Math.sin(b.t * 12) * 2), { alpha: 1 - b.t / 0.8 });
    }

    ctx.globalAlpha = ui;
    if (data.bestDepth > 0) {
      txt(ctx, 'BEST DIVE', cx, bestY, { color: '#9fe8fa', align: 'center', outline: '#04121f' });
      txt(ctx, U.fmtInt(data.bestDepth) + 'm', cx, bestY + 11, { color: '#ffffff', scale: 2, align: 'center', outline: '#04121f' });
    } else {
      txt(ctx, 'HOW DEEP CAN YOU GO?', cx, bestY + 6, { color: '#ffffff', align: 'center', outline: '#04121f' });
    }
    AD.ui.drawPearls(ctx, cx, bestY + 29, data.pearls || 0, 'center');
    ctx.globalAlpha = 1;

    if (s) {                                   // buttons fade with the menu and can't be pressed mid-swim
      ctx.globalAlpha = ui;
      AD.ui.button(ctx, { x: cx - 75, y: diveY, w: 150, h: 36 }, 'DIVE!', { style: 'primary', scale: 2, silent: true });
      AD.ui.button(ctx, { x: cx - 75, y: storyY, w: 150, h: 36 }, 'STORY MODE', { style: 'gold', scale: 2, sub: 'FIND ATLANTIS', silent: true });
      AD.ui.button(ctx, { x: cx - 112, y: rowY, w: 110, h: 26 }, 'UPGRADES', { style: 'normal', icon: 'perm_torpedo', silent: true });
      AD.ui.button(ctx, { x: cx + 2, y: rowY, w: 110, h: 26 }, 'SUBS', { style: 'normal', icon: 'icon_hull', silent: true });
      ctx.globalAlpha = 1;
      if (AD.input) AD.input.taps.length = 0;
      if (dark > 0) { ctx.globalAlpha = dark; ctx.fillStyle = '#02070d'; ctx.fillRect(0, 0, v.w, v.h); ctx.globalAlpha = 1; }
      return;
    }

    var pulse = Math.sin(t * 4) > 0.3;
    if (AD.ui.button(ctx, { x: cx - 75, y: diveY, w: 150, h: 36 }, 'DIVE!', { style: 'primary', key: 'Enter', scale: 2, selected: pulse })) {
      AD.setScene('game', {}); return;
    }
    if (AD.input && AD.input.keysPressed && AD.input.keysPressed.has('Space')) { AD.setScene('game', {}); return; }
    if (AD.ui.button(ctx, { x: cx - 75, y: storyY, w: 150, h: 36 }, 'STORY MODE', { style: 'gold', key: 'KeyM', scale: 2, sub: 'FIND ATLANTIS' })) {
      this.swim = { mode: 'out', t: 0 };
      this.trail = [];
      if (AD.audio && AD.audio.sfx) AD.audio.sfx('bubbles');
      return;
    }

    var affordable = cheapestPerm(data) <= (data.pearls || 0);
    if (AD.ui.button(ctx, { x: cx - 112, y: rowY, w: 110, h: 26 }, 'UPGRADES', { style: 'normal', icon: 'perm_torpedo', selected: affordable && Math.sin(t * 3) > 0.6 })) {
      AD.setScene('shop', {}); return;
    }
    if (AD.ui.button(ctx, { x: cx + 2, y: rowY, w: 110, h: 26 }, 'SUBS', { style: 'normal', icon: 'icon_hull' })) {
      AD.setScene('skins', {}); return;
    }
  };

  function cheapestPerm(data) {
    var best = Infinity, perm = data.perm || {};
    for (var i = 0; i < AD.PERMS.length; i++) {
      var p = AD.PERMS[i], lv = perm[p.id] || 0;
      if (lv < p.costs.length) best = Math.min(best, p.costs[lv]);
    }
    return best;
  }

  AD.scenes.title = T;

  // ------------------------------------------------------------------ shop (permanent upgrades)
  var SH = { flash: {} };

  SH.enter = function () {
    this.flash = {};
    if (AD.input) AD.input.joystickEnabled = false;
    if (AD.ui.scrollTo) AD.ui.scrollTo('shop', 0);
  };
  SH.update = function () {};

  SH.draw = function (ctx) {
    var v = AD.view, t = AD.time || 0, data = sd(), cx = Math.round(v.w / 2), top = v.safeTop, x0 = v.ox;
    if (!data.perm) data.perm = {};
    dimBackdrop(ctx, 300, t);
    header(ctx, 'UPGRADES', 'KEEP THEM FOREVER - EVERY DIVE');

    var list = { x: x0 + 6, y: top + 50, w: 228, h: v.h - v.safeBottom - (top + 50) - 40 };
    var rowH = 48, contentH = AD.PERMS.length * rowH;
    var sy = AD.ui.scroll('shop', list, contentH);
    ctx.save();
    ctx.beginPath(); ctx.rect(list.x - 2, list.y, list.w + 4, list.h); ctx.clip();
    for (var i = 0; i < AD.PERMS.length; i++) {
      var perm = AD.PERMS[i], y = list.y + i * rowH - sy;
      if (y + rowH < list.y || y > list.y + list.h) continue;
      var lvl = Math.min(data.perm[perm.id] || 0, perm.costs.length), max = perm.costs.length;
      var cost = lvl < max ? perm.costs[lvl] : 0;
      var inner = AD.ui.panel(ctx, { x: list.x, y: y, w: list.w - 4, h: rowH - 4 }, { style: 'dark' });
      AD.sprites.draw(ctx, perm.icon, 0, inner.x + 10, inner.y + 13, { scale: 2 });
      txt(ctx, perm.name.toUpperCase(), inner.x + 25, inner.y + 1, { color: '#ffffff', shadow: '#02070d' });
      var desc = AD.font.wrap(perm.desc, inner.w - 90, 1);
      txt(ctx, desc[0] || '', inner.x + 25, inner.y + 12, { color: '#9fc4dc' });
      for (var k = 0; k < max; k++) {
        ctx.fillStyle = '#02070d'; ctx.fillRect(inner.x + 25 + k * 9, inner.y + 25, 7, 6);
        ctx.fillStyle = k < lvl ? '#ffe066' : '#1c3448'; ctx.fillRect(inner.x + 26 + k * 9, inner.y + 26, 5, 4);
      }
      var btn = { x: inner.x + inner.w - 60, y: inner.y + 5, w: 60, h: 26 };
      var visible = btn.y >= list.y && btn.y + btn.h <= list.y + list.h;
      if (lvl >= max) {
        txt(ctx, 'MAX', btn.x + 30, btn.y + 9, { color: '#7dff9a', align: 'center', outline: '#02070d' });
      } else if (visible) {
        var can = (data.pearls || 0) >= cost;
        if (AD.ui.button(ctx, btn, U.fmtInt(cost), { style: can ? 'primary' : 'disabled', icon: 'ui_pearl' }) && can) {
          data.pearls -= cost;
          data.perm[perm.id] = lvl + 1;
          save();
          sfx('buy');
          this.flash[perm.id] = t;
        }
      }
      var ft = this.flash[perm.id];
      if (ft !== undefined && t - ft < 0.5) {
        ctx.globalAlpha = 0.5 * (1 - (t - ft) / 0.5);
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(list.x, y, list.w - 4, rowH - 4);
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
    if (AD.ui.drawScrollbar) AD.ui.drawScrollbar(ctx, 'shop', list, contentH);

    if (AD.ui.button(ctx, { x: cx - 50, y: v.h - v.safeBottom - 32, w: 100, h: 26 }, 'BACK', { style: 'normal', key: 'Escape' })) AD.setScene('title', {});
  };

  AD.scenes.shop = SH;

  // ------------------------------------------------------------------ subs (skins)
  var SK = { sel: null };

  function owns(data, id) { return id === 'pip' || (data.skins && data.skins.owned && data.skins.owned.indexOf(id) >= 0); }

  SK.enter = function () {
    var data = sd();
    if (!data.skins) data.skins = { owned: ['pip'], equipped: 'pip' };
    this.sel = data.skins.equipped || 'pip';
    if (AD.input) AD.input.joystickEnabled = false;
    if (AD.ui.scrollTo) AD.ui.scrollTo('skins', 0);
  };
  SK.update = function () {};

  SK.draw = function (ctx) {
    var v = AD.view, t = AD.time || 0, data = sd(), cx = Math.round(v.w / 2), top = v.safeTop, x0 = v.ox;
    dimBackdrop(ctx, 120, t);
    header(ctx, 'SUBS', 'EVERY SUB HAS A SPECIAL POWER');

    var panelH = 94;
    var list = { x: x0 + 6, y: top + 50, w: 228, h: v.h - v.safeBottom - (top + 50) - panelH - 38 };
    var cw = 112, ch = 60, rows = Math.ceil(AD.SKINS.length / 2), contentH = rows * (ch + 2);
    var sy = AD.ui.scroll('skins', list, contentH);
    ctx.save();
    ctx.beginPath(); ctx.rect(list.x - 2, list.y, list.w + 4, list.h); ctx.clip();
    for (var i = 0; i < AD.SKINS.length; i++) {
      var s = AD.SKINS[i], col = i % 2, row = Math.floor(i / 2);
      var r = { x: list.x + col * (cw + 2), y: list.y + row * (ch + 2) - sy, w: cw, h: ch };
      if (r.y + r.h < list.y || r.y > list.y + list.h) continue;
      var selected = this.sel === s.id, have = owns(data, s.id), equipped = data.skins.equipped === s.id;
      if (selected) { ctx.fillStyle = '#ffe066'; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 6); ctx.fillRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2); ctx.globalAlpha = 1; }
      AD.ui.panel(ctx, r, { style: 'dark' });
      if (s.power) AD.sprites.draw(ctx, s.power.icon, 0, r.x + r.w - 10, r.y + 10, {});
      AD.Player.drawSkinPreview(ctx, s.id, r.x + r.w / 2, r.y + 22, selected ? Math.floor(t * 12) % 3 : 0, 2);
      txt(ctx, s.name.toUpperCase(), r.x + r.w / 2, r.y + 38, { color: '#ffffff', align: 'center' });
      if (equipped) txt(ctx, 'EQUIPPED', r.x + r.w / 2, r.y + 48, { color: '#7dff9a', align: 'center' });
      else if (have) txt(ctx, 'OWNED', r.x + r.w / 2, r.y + 48, { color: '#8fb3c8', align: 'center' });
      else AD.ui.drawPearls(ctx, r.x + r.w / 2, r.y + 48, s.cost, 'center', { color: (data.pearls || 0) >= s.cost ? '#ffe066' : '#6f7f8f' });
      var vis = { x: r.x, y: Math.max(r.y, list.y), w: r.w, h: Math.min(r.y + r.h, list.y + list.h) - Math.max(r.y, list.y) };
      if (vis.h > 8 && AD.input.consumeTap(vis)) { this.sel = s.id; sfx('click'); }
    }
    ctx.restore();
    if (AD.ui.drawScrollbar) AD.ui.drawScrollbar(ctx, 'skins', list, contentH);

    // selected sub panel
    var sel = AD.skinById(this.sel);
    var py = list.y + list.h + 4;
    var inner = AD.ui.panel(ctx, { x: x0 + 6, y: py, w: 228, h: panelH }, { style: 'dark' });
    AD.Player.drawSkinPreview(ctx, sel.id, inner.x + 34, inner.y + 26, Math.floor(t * 12) % 3, 2);
    txt(ctx, sel.name.toUpperCase(), inner.x + 72, inner.y + 2, { color: '#ffe066', shadow: '#02070d' });
    if (sel.power) {
      AD.sprites.draw(ctx, sel.power.icon, 0, inner.x + 77, inner.y + 17, {});
      txt(ctx, 'POWER: ' + sel.power.name.toUpperCase(), inner.x + 85, inner.y + 14, { color: '#7dff9a', shadow: '#02070d' });
      var plines = AD.font.wrap(sel.power.desc.toUpperCase(), inner.w - 72, 1).slice(0, 2);
      for (var pl = 0; pl < plines.length; pl++) txt(ctx, plines[pl], inner.x + 72, inner.y + 25 + pl * 9, { color: '#d6f6ff' });
    }
    var btn = { x: inner.x + 72, y: inner.y + inner.h - 26, w: inner.w - 72, h: 24 };
    if (data.skins.equipped === sel.id) {
      AD.ui.button(ctx, btn, 'EQUIPPED', { style: 'disabled', silent: true });
    } else if (owns(data, sel.id)) {
      if (AD.ui.button(ctx, btn, 'EQUIP', { style: 'primary', key: 'Enter' })) { data.skins.equipped = sel.id; save(); sfx('upgrade'); }
    } else {
      var can = (data.pearls || 0) >= sel.cost;
      if (AD.ui.button(ctx, btn, 'BUY ' + U.fmtInt(sel.cost), { style: can ? 'primary' : 'disabled', icon: 'ui_pearl', key: 'Enter' }) && can) {
        data.pearls -= sel.cost;
        if (data.skins.owned.indexOf(sel.id) < 0) data.skins.owned.push(sel.id);
        data.skins.equipped = sel.id;
        save();
        sfx('buy');
      }
    }

    if (AD.ui.button(ctx, { x: cx - 50, y: v.h - v.safeBottom - 32, w: 100, h: 26 }, 'BACK', { style: 'normal', key: 'Escape' })) AD.setScene('title', {});
  };

  AD.scenes.skins = SK;

  // ------------------------------------------------------------------ game over
  var TIPS = [
    'TIP: AIR BUBBLES ARE ALWAYS BELOW YOU!',
    'TIP: FAST KILLS GIVE CHAIN BONUSES!',
    'TIP: TORPEDOES BREAK CRACKED ROCK.',
    'TIP: RAM A TREASURE CHEST TO OPEN IT.',
    'TIP: SPIKY ROCKS HURT - AVOID THEM!',
    'TIP: THE DASHED LINE IS YOUR BEST.',
    'TIP: SPEND PEARLS ON UPGRADES!',
    'TIP: A BOSS WAITS EVERY 1000 M.'
  ];

  var O = { r: null, t: 0, bubbles: null, last: 0, tip: '' };

  O.enter = function (result) {
    this.r = result || { depth: 0, pearls: 0, kills: 0, cause: 'hull' };
    this.t = 0;
    this.last = AD.time || 0;
    this.bubbles = new Bubbles(this.r.newRecord ? 40 : 16);
    this.tip = TIPS[Math.floor(Math.random() * TIPS.length)];
    if (AD.input) AD.input.joystickEnabled = false;
    if (AD.audio && AD.audio.music) AD.audio.music(null);
    if (this.r.newRecord && AD.audio && AD.audio.sfx) AD.audio.sfx('record');
  };

  O.update = function (dt) { this.t += dt; };

  O.draw = function (ctx) {
    var v = AD.view, t = AD.time || 0, dt = Math.min(0.1, t - this.last), r = this.r;
    this.last = t;
    var cx = Math.round(v.w / 2), top = v.safeTop;
    AD.drawBackdrop(ctx, Math.max(0, r.depth * 8 - 100), t);
    ctx.globalAlpha = 0.35; ctx.fillStyle = '#02070d'; ctx.fillRect(0, 0, v.w, v.h); ctx.globalAlpha = 1;
    this.bubbles.draw(ctx, dt);

    var titles = { hull: ['HULL CRUSHED!', '#ff6a5a'], air: ['OUT OF AIR!', '#6fd6ff'], quit: ['DIVE ENDED', '#9fe8fa'] };
    var tt = titles[r.cause] || titles.hull;
    var y = top + Math.round(v.h * 0.06);
    txt(ctx, tt[0], cx, y, { color: tt[1], scale: 2, align: 'center', outline: '#02070d' });

    var k = U.easeOutCubic(this.t / 1.3);
    var shown = Math.floor(r.depth * k);
    txt(ctx, 'YOU REACHED', cx, y + 26, { color: '#9fe8fa', align: 'center' });
    var dstr = U.fmtInt(shown) + 'm';
    var sc = AD.font.measure(dstr, 5) <= 220 ? 5 : 4;
    txt(ctx, dstr, cx, y + 40, { color: '#ffffff', scale: sc, align: 'center', outline: '#02070d' });
    if (r.zoneName) txt(ctx, r.zoneName.toUpperCase(), cx, y + 40 + 7 * sc + 6, { color: '#8fb3c8', align: 'center' });

    var ry = y + 40 + 7 * sc + 20;
    if (r.newRecord && this.t > 1.2) {
      var flash = Math.floor(t * 5) % 2 === 0;
      ctx.fillStyle = flash ? '#ffe066' : '#ffb800';
      ctx.fillRect(v.ox + 30, ry - 3, 180, 20);
      ctx.fillStyle = '#3a2600';
      ctx.fillRect(v.ox + 30, ry + 16, 180, 2);
      txt(ctx, 'NEW RECORD!', cx, ry, { color: '#3a2600', scale: 2, align: 'center' });
    } else if (!r.newRecord) {
      txt(ctx, 'BEST: ' + U.fmtInt(r.best || 0) + 'm', cx, ry + 3, { color: '#ffe066', align: 'center', outline: '#02070d' });
    }

    var py = ry + 26, ph = 62;
    var inner = AD.ui.panel(ctx, { x: v.ox + 20, y: py, w: 200, h: ph }, { style: 'dark' });
    txt(ctx, 'PEARLS', inner.x + 2, inner.y + 2, { color: '#9fc4dc' });
    AD.ui.drawPearls(ctx, inner.x + inner.w - 2, inner.y + 2, r.pearls || 0, 'right');
    txt(ctx, 'CREATURES ZAPPED', inner.x + 2, inner.y + 14, { color: '#9fc4dc' });
    txt(ctx, U.fmtInt(r.kills || 0), inner.x + inner.w - 2, inner.y + 14, { color: '#ffffff', align: 'right' });
    txt(ctx, 'TOTAL PEARLS', inner.x + 2, inner.y + 26, { color: '#9fc4dc' });
    AD.ui.drawPearls(ctx, inner.x + inner.w - 2, inner.y + 26, r.totalPearls || 0, 'right');
    if (r.bosses) txt(ctx, 'BOSSES BEATEN: ' + r.bosses, inner.x + 2, inner.y + 38, { color: '#ff6a5a' });
    else if (r.logs) txt(ctx, 'STORY LOGS FOUND: ' + r.logs, inner.x + 2, inner.y + 38, { color: '#ff9a2a' });

    var by = Math.max(py + ph + 10, v.h - v.safeBottom - 100);
    if (this.t > 0.6) {
      if (AD.ui.button(ctx, { x: cx - 80, y: by, w: 160, h: 34 }, 'DIVE AGAIN', { style: 'primary', key: 'Enter', scale: 2 })) { AD.setScene('game', {}); return; }
      if (AD.ui.button(ctx, { x: cx - 112, y: by + 42, w: 110, h: 24 }, 'UPGRADES', { style: 'normal', icon: 'perm_torpedo' })) { AD.setScene('shop', {}); return; }
      if (AD.ui.button(ctx, { x: cx + 2, y: by + 42, w: 110, h: 24 }, 'MENU', { style: 'normal', key: 'Escape' })) { AD.setScene('title', {}); return; }
    }
    txt(ctx, this.tip, cx, v.h - v.safeBottom - 14, { color: '#6f9ab4', align: 'center' });
  };

  AD.scenes.gameover = O;
})(window.AD = window.AD || {});
