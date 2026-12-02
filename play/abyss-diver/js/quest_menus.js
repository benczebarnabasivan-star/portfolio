/* ABYSS DIVER - quest_menus.js  (STORY MODE menus)
 * Scenes: 'story' (the separate Story Mode menu: PLAY/CONTINUE, SHOP, SUBS, BACK), 'storymap' (chapters +
 * levels, level popup), 'storyresult' (clear / knocked out, stars, coins, clue found, NEXT), 'storyshop'
 * (hero upgrades bought with story coins) and 'storysubs' (story subs: locked until the sub is built).
 * AD.qStartLevel(id) plays the level's intro cutscene the first time, then the land level.
 */
(function (AD) {
  'use strict';

  var U = AD.util;
  function txt(ctx, s, x, y, o) { if (AD.font) return AD.font.draw(ctx, s, x, y, o); return 0; }
  function sfx(name, o) { if (AD.audio && AD.audio.sfx) AD.audio.sfx(name, o); }
  function Q() { return AD.qsave; }
  function qd() { return AD.qsave.data; }

  function chapterOf(id) {
    for (var i = 0; i < AD.CHAPTERS.length; i++) if (AD.CHAPTERS[i].levels.indexOf(id) >= 0) return AD.CHAPTERS[i];
    return null;
  }
  function unlocked(id) {
    var ch = chapterOf(id);
    if (!ch) return false;
    var i = ch.levels.indexOf(id);
    if (i > 0) return Q().done(ch.levels[i - 1]);
    for (var k = 0; k < AD.CHAPTERS.length && AD.CHAPTERS[k] !== ch; k++) {
      var prev = AD.CHAPTERS[k];
      if (prev.levels.length && !Q().done(prev.levels[prev.levels.length - 1])) return false;
    }
    return true;
  }
  function nextLevel() {
    for (var i = 0; i < AD.CHAPTERS.length; i++) {
      var ch = AD.CHAPTERS[i];
      for (var j = 0; j < ch.levels.length; j++) if (!Q().done(ch.levels[j])) return ch.levels[j];
    }
    return null;
  }
  // the chapter being played now (the one with the next unfinished level), else the last one with levels
  function currentChapter() {
    var nl = nextLevel(), ch = nl ? chapterOf(nl) : null;
    if (ch) return ch;
    for (var i = AD.CHAPTERS.length - 1; i >= 0; i--) if (AD.CHAPTERS[i].levels.length) return AD.CHAPTERS[i];
    return AD.CHAPTERS[0];
  }
  AD.qChapterOf = chapterOf;
  AD.qUnlocked = unlocked;

  AD.qStartLevel = function (id) {
    var def = AD.QLEVELS[id];
    if (!def) return;
    if (def.intro && !Q().seen(def.intro)) AD.setScene('cutscene', { id: def.intro, next: 'land', nextParams: { id: id } });
    else AD.setScene('land', { id: id });
  };

  function header(ctx, title, sub) {
    var v = AD.view, cx = v.ox + 120, top = v.safeTop || 0;
    txt(ctx, title, cx, top + 8, { color: '#ffe066', scale: 2, align: 'center', outline: '#3a2600' });
    AD.qui.drawCoins(ctx, cx, top + 27, qd().coins, 'center');
    if (sub) txt(ctx, sub, cx, top + 38, { color: '#8fb3c8', align: 'center' });
  }
  function dim(ctx, a) { var v = AD.view; ctx.globalAlpha = a; ctx.fillStyle = '#02070d'; ctx.fillRect(0, 0, v.w, v.h); ctx.globalAlpha = 1; }
  function backBtn(ctx, to) {
    var v = AD.view;
    if (AD.ui.button(ctx, { x: v.ox + 70, y: v.h - (v.safeBottom || 0) - 32, w: 100, h: 26 }, 'BACK', { style: 'normal', key: 'Escape' })) {
      AD.setScene(to, to === 'title' ? { swimIn: true } : {});
      return true;
    }
    return false;
  }
  function itemIcon(id) { return 'q_item_' + id; }

  // ------------------------------------------------------------------ story menu
  var M = { t: 0 };
  M.enter = function (p) {
    this.t = 0;
    this.fadeIn = (p && p.from === 'title') ? 1 : 0.4;
    if (AD.input) AD.input.joystickEnabled = false;
    if (AD.qDefineLandSprites) AD.qDefineLandSprites();
    AD.qperson('kai'); AD.qperson('grandma');
    if (AD.audio && AD.audio.music) AD.audio.music('story');
  };
  M.update = function (dt) { this.t += dt; this.fadeIn = Math.max(0, this.fadeIn - dt * 1.6); };
  M.draw = function (ctx) {
    var v = AD.view, t = AD.time || 0, cx = v.ox + 120, top = v.safeTop || 0, d = qd();
    AD.stage.draw(ctx, 'sunset', [['kai', 76, 2], ['grandma', 168, 3]], t, Math.floor(t / 3) % 2 ? 'kai' : null);
    ctx.globalAlpha = 0.35; ctx.fillStyle = '#1a0a2a'; ctx.fillRect(0, 0, v.w, top + 170); ctx.globalAlpha = 1;
    txt(ctx, 'STORY MODE', cx + 2, top + 13, { color: '#02070d', scale: 3, align: 'center' });
    txt(ctx, 'STORY MODE', cx, top + 11, { color: '#ffd23f', scale: 3, align: 'center', outline: '#5a3200' });
    txt(ctx, 'THE SEARCH FOR ATLANTIS', cx, top + 37, { color: '#9fe8fa', align: 'center', outline: '#02070d' });
    AD.qui.drawCoins(ctx, cx, top + 50, d.coins, 'center');
    // the current chapter's story items (clues, gear...)
    var ids = currentChapter().items || ['journal', 'map', 'lens'];
    for (var i = 0; i < ids.length; i++) {
      var ix = cx - 30 + i * 30, iy = top + 72, have = Q().has(ids[i]);
      ctx.fillStyle = '#02070d'; ctx.fillRect(ix - 11, iy - 11, 22, 22);
      ctx.fillStyle = have ? '#3a2a5a' : '#1a1a2a'; ctx.fillRect(ix - 10, iy - 10, 20, 20);
      if (have) AD.sprites.draw(ctx, itemIcon(ids[i]), 0, ix, iy);
      else txt(ctx, '?', ix, iy - 3, { color: '#4a5a6a', align: 'center' });
    }
    var any = nextLevel() !== '1-1';
    var pulse = Math.sin(t * 4) > 0.3;
    if (AD.ui.button(ctx, { x: cx - 80, y: top + 94, w: 160, h: 34 }, any ? 'CONTINUE' : 'PLAY', { style: 'primary', key: 'Enter', scale: 2, selected: pulse })) {
      AD.setScene('storymap', {}); return;
    }
    if (AD.ui.button(ctx, { x: cx - 112, y: top + 136, w: 110, h: 26 }, 'SHOP', { style: 'normal', icon: 'ui_coin' })) { AD.setScene('storyshop', {}); return; }
    if (AD.ui.button(ctx, { x: cx + 2, y: top + 136, w: 110, h: 26 }, 'SUBS', { style: 'normal', icon: 'icon_hull' })) { AD.setScene('storysubs', {}); return; }
    if (backBtn(ctx, 'title')) return;
    if (this.fadeIn > 0) dim(ctx, this.fadeIn);
  };
  AD.scenes.story = M;

  // ------------------------------------------------------------------ level map
  var MP = { popup: null, t: 0 };
  MP.enter = function () {
    this.popup = null; this.t = 0;
    if (AD.input) AD.input.joystickEnabled = false;
    if (AD.qDefineLandSprites) AD.qDefineLandSprites();
    if (AD.ui.scrollTo) AD.ui.scrollTo('qmap', 0);
  };
  MP.update = function (dt) { this.t += dt; };
  MP.draw = function (ctx) {
    var v = AD.view, t = AD.time || 0, top = v.safeTop || 0, x0 = v.ox, nl = nextLevel(), self = this;
    AD.stage.draw(ctx, 'map', null, t);
    dim(ctx, 0.55);
    header(ctx, 'LEVELS', 'TAP A LEVEL TO PLAY');
    var list = { x: x0 + 6, y: top + 50, w: 228, h: v.h - (v.safeBottom || 0) - (top + 50) - 40 };
    var rows = [];
    for (var c = 0; c < AD.CHAPTERS.length; c++) {
      var ch = AD.CHAPTERS[c];
      rows.push({ kind: 'chapter', ch: ch });
      for (var l = 0; l < ch.levels.length; l++) rows.push({ kind: 'level', id: ch.levels[l] });
    }
    var rowH = function (r) { return r.kind === 'chapter' ? 26 : 44; };
    var contentH = 0, i;
    for (i = 0; i < rows.length; i++) contentH += rowH(rows[i]);
    if (!this.popup) this.sy = AD.ui.scroll('qmap', list, contentH);   // the list stays put under the popup
    var sy = this.sy || 0;
    ctx.save();
    ctx.beginPath(); ctx.rect(list.x - 2, list.y, list.w + 4, list.h); ctx.clip();
    var y = list.y - sy;
    for (i = 0; i < rows.length; i++) {
      var r = rows[i], h = rowH(r);
      if (y + h >= list.y && y <= list.y + list.h) {
        if (r.kind === 'chapter') {
          var soon = r.ch.soon;
          txt(ctx, 'CHAPTER ' + r.ch.id + ': ' + r.ch.name, list.x + 2, y + 8, { color: soon ? '#6f7f8f' : '#ffd23f', outline: '#02070d' });
          txt(ctx, soon ? 'COMING SOON' : r.ch.desc.toUpperCase(), list.x + 2, y + 17, { color: soon ? '#4a5a6a' : '#9fc4dc' });
        } else {
          var def = AD.QLEVELS[r.id], open = unlocked(r.id), done = Q().done(r.id);
          var card = { x: list.x, y: y, w: list.w - 4, h: h - 4 };
          if (r.id === nl) { ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 5); ctx.fillStyle = '#ffe066'; ctx.fillRect(card.x - 1, card.y - 1, card.w + 2, card.h + 2); ctx.globalAlpha = 1; }
          var inner = AD.ui.panel(ctx, card, { style: 'dark' });
          txt(ctx, r.id, inner.x + 2, inner.y + 2, { color: open ? '#9fe8fa' : '#4a5a6a', scale: 2 });
          txt(ctx, def.name, inner.x + 42, inner.y + 2, { color: open ? '#ffffff' : '#4a5a6a', shadow: '#02070d' });
          txt(ctx, def.goal.text, inner.x + 42, inner.y + 14, { color: open ? '#8fb3c8' : '#3a4a5a' });
          if (done) AD.qui.drawStars(ctx, inner.x + inner.w - 18, inner.y + 3, Q().stars(r.id), 1);
          else if (!open) txt(ctx, 'LOCKED', inner.x + inner.w, inner.y + 3, { color: '#4a5a6a', align: 'right' });
          else txt(ctx, 'NEW!', inner.x + inner.w, inner.y + 3, { color: '#7dff9a', align: 'right' });
          var vis = { x: card.x, y: Math.max(card.y, list.y), w: card.w, h: Math.min(card.y + card.h, list.y + list.h) - Math.max(card.y, list.y) };
          if (!this.popup && vis.h > 8 && AD.input.consumeTap(vis)) {
            if (open) { this.popup = r.id; sfx('click'); } else sfx('deny');
          }
        }
      }
      y += h;
    }
    ctx.restore();
    if (AD.ui.drawScrollbar && !this.popup) AD.ui.drawScrollbar(ctx, 'qmap', list, contentH);
    if (this.popup) { drawPopup(ctx, this.popup, function () { self.popup = null; }); return; }
    if (!this.popup && nl && AD.input.keysPressed.has('Enter')) { this.popup = nl; return; }
    backBtn(ctx, 'story');
  };

  function drawPopup(ctx, id, close) {
    var v = AD.view, cx = v.ox + 120, def = AD.QLEVELS[id];
    AD.ui.overlay(ctx, 0.6, '#02070d');
    var h = 170, y = Math.round(v.h / 2 - h / 2);
    var inner = AD.ui.panel(ctx, { x: v.ox + 16, y: y, w: 208, h: h }, { style: 'dark', title: 'LEVEL ' + id });
    txt(ctx, def.name, cx, inner.y + 2, { color: '#ffffff', scale: 2, align: 'center', outline: '#02070d' });
    txt(ctx, 'GOAL', cx, inner.y + 22, { color: '#8fb3c8', align: 'center' });
    txt(ctx, def.goal.text, cx, inner.y + 32, { color: '#ffe066', align: 'center' });
    AD.qui.drawStars(ctx, cx, inner.y + 46, Q().stars(id), 1);
    txt(ctx, def.starText || 'STARS: FINISH - 60% COINS - LOSE MAX 1 HEART', cx, inner.y + 60, { color: '#6f9ab4', align: 'center' });
    if (AD.ui.button(ctx, { x: cx - 70, y: inner.y + 74, w: 140, h: 32 }, 'PLAY!', { style: 'primary', key: 'Enter', scale: 2 })) { AD.qStartLevel(id); return; }
    if (AD.ui.button(ctx, { x: cx - 50, y: inner.y + 114, w: 100, h: 22 }, 'CANCEL', { style: 'normal', key: 'Escape' })) close();
  }
  AD.scenes.storymap = MP;

  // ------------------------------------------------------------------ result
  var R = { p: null, t: 0 };
  R.enter = function (p) {
    this.p = p || {}; this.t = 0;
    if (AD.input) AD.input.joystickEnabled = false;
    if (AD.qDefineLandSprites) AD.qDefineLandSprites();
    if (this.p.won) sfx('record');
  };
  R.update = function (dt) { this.t += dt; };
  function afterWin(id) {
    var ch = chapterOf(id);
    if (!ch) { AD.setScene('storymap', {}); return; }
    var i = ch.levels.indexOf(id);
    if (i + 1 < ch.levels.length) { AD.qStartLevel(ch.levels[i + 1]); return; }
    if (ch.end && !Q().seen(ch.end)) { AD.setScene('cutscene', { id: ch.end, next: 'storymap' }); return; }
    AD.setScene('storymap', {});
  }
  var BG_FOR = { '1-1': 'pier', '1-2': 'cliffs', '1-3': 'lighthouse', '2-1': 'town', '2-2': 'junkyard', '2-3': 'docks' };
  R.draw = function (ctx) {
    var v = AD.view, t = AD.time || 0, p = this.p, cx = v.ox + 120, top = v.safeTop || 0, k = this.t;
    var def = AD.QLEVELS[p.id] || { name: '' };
    AD.stage.draw(ctx, def.bg || BG_FOR[p.id] || 'sunset', null, t);
    dim(ctx, 0.6);
    var y = top + Math.round(v.h * 0.07);
    if (p.won) {
      txt(ctx, 'LEVEL CLEAR!', cx, y, { color: '#ffe066', scale: 3, align: 'center', outline: '#3a2600' });
      txt(ctx, p.id + '  ' + def.name, cx, y + 28, { color: '#9fe8fa', align: 'center' });
      for (var s = 0; s < 3; s++) {
        var on = s < p.stars && k > 0.4 + s * 0.35;
        var pop = on ? U.easeOutBack(U.clamp((k - 0.4 - s * 0.35) / 0.3, 0, 1)) : 1;
        AD.sprites.draw(ctx, on ? 'ui_star' : 'ui_star_off', 0, cx + (s - 1) * 30, y + 56, { scale: 2 * pop || 0.01 });
      }
    } else {
      txt(ctx, 'KNOCKED OUT!', cx, y, { color: '#ff6a5a', scale: 3, align: 'center', outline: '#02070d' });
      txt(ctx, p.id + '  ' + def.name, cx, y + 28, { color: '#9fe8fa', align: 'center' });
      txt(ctx, p.loseText || 'THE CRABS WIN THIS TIME...', cx, y + 50, { color: '#ffffff', align: 'center' });
    }
    var py = y + 80;
    var inner = AD.ui.panel(ctx, { x: v.ox + 30, y: py, w: 180, h: 30 }, { style: 'dark' });
    txt(ctx, p.won ? 'COINS FOUND' : 'COINS KEPT', inner.x + 2, inner.y + 5, { color: '#9fc4dc' });
    AD.qui.drawCoins(ctx, inner.x + inner.w - 2, inner.y + 5, Math.floor((p.coins || 0) * U.clamp(k / 0.8, 0, 1)), 'right');
    var by = py + 40;
    if (p.won && p.item && AD.QITEMS[p.item]) {
      var it = AD.QITEMS[p.item], ch = AD.ui.panel(ctx, { x: v.ox + 14, y: by, w: 212, h: 70 }, { style: 'dark', title: it.found || 'CLUE FOUND!', titleColor: '#ffe066' });
      var glow = 0.5 + 0.5 * Math.sin(t * 4);
      ctx.fillStyle = U.mixColor('#3a2a5a', '#6a4a9a', glow); ctx.fillRect(ch.x, ch.y, 30, 30);
      AD.sprites.draw(ctx, itemIcon(p.item), 0, ch.x + 15, ch.y + 15, { scale: 1 });
      txt(ctx, it.name, ch.x + 36, ch.y + 1, { color: '#ffffff' });
      txt(ctx, it.kind, ch.x + 36, ch.y + 11, { color: '#ffd23f' });
      var lines = AD.font.wrap(it.desc, ch.w - 40, 1).slice(0, 2);
      for (var l = 0; l < lines.length; l++) txt(ctx, lines[l], ch.x + 36, ch.y + 22 + l * 9, { color: '#9fc4dc' });
      by += 80;
    }
    by = Math.max(by, v.h - (v.safeBottom || 0) - 110);
    if (k < 0.6) return;
    if (p.won) {
      var ch2 = chapterOf(p.id), last = ch2 && ch2.levels.indexOf(p.id) === ch2.levels.length - 1;
      if (AD.ui.button(ctx, { x: cx - 80, y: by, w: 160, h: 34 }, last ? 'FINISH CHAPTER' : 'NEXT LEVEL', { style: 'primary', key: 'Enter', scale: last ? 1 : 2 })) { afterWin(p.id); return; }
    } else if (AD.ui.button(ctx, { x: cx - 80, y: by, w: 160, h: 34 }, 'TRY AGAIN', { style: 'primary', key: 'Enter', scale: 2 })) { AD.setScene('land', { id: p.id }); return; }
    if (AD.ui.button(ctx, { x: cx - 112, y: by + 42, w: 110, h: 24 }, 'LEVELS', { style: 'normal', key: 'Escape' })) { AD.setScene('storymap', {}); return; }
    if (AD.ui.button(ctx, { x: cx + 2, y: by + 42, w: 110, h: 24 }, 'SHOP', { style: 'normal', icon: 'ui_coin' })) { AD.setScene('storyshop', {}); }
  };
  AD.scenes.storyresult = R;

  // ------------------------------------------------------------------ story shop (hero upgrades)
  var SH = { flash: {} };
  SH.enter = function () {
    this.flash = {};
    if (AD.input) AD.input.joystickEnabled = false;
    if (AD.ui.scrollTo) AD.ui.scrollTo('qshop', 0);
  };
  SH.update = function () {};
  SH.draw = function (ctx) {
    var v = AD.view, t = AD.time || 0, d = qd(), top = v.safeTop || 0, x0 = v.ox, ups = AD.HERO_UPS;
    AD.stage.draw(ctx, 'house', [['grandma', 190, 3]], t);
    dim(ctx, 0.5);
    header(ctx, 'STORY SHOP', 'UPGRADES FOR KAI - STORY MODE ONLY');
    var list = { x: x0 + 6, y: top + 50, w: 228, h: v.h - (v.safeBottom || 0) - (top + 50) - 40 };
    var rowH = 48, contentH = ups.length * rowH + 30;
    var sy = AD.ui.scroll('qshop', list, contentH);
    ctx.save();
    ctx.beginPath(); ctx.rect(list.x - 2, list.y, list.w + 4, list.h); ctx.clip();
    for (var i = 0; i < ups.length; i++) {
      var u = ups[i], y = list.y + i * rowH - sy;
      if (y + rowH < list.y || y > list.y + list.h) continue;
      var lvl = Math.min(d.hero[u.id] || 0, u.costs.length), max = u.costs.length, cost = lvl < max ? u.costs[lvl] : 0;
      var inner = AD.ui.panel(ctx, { x: list.x, y: y, w: list.w - 4, h: rowH - 4 }, { style: 'dark' });
      AD.sprites.draw(ctx, u.icon, 0, inner.x + 10, inner.y + 13, { scale: 2 });
      txt(ctx, u.name.toUpperCase(), inner.x + 25, inner.y + 1, { color: '#ffffff', shadow: '#02070d' });
      txt(ctx, AD.font.wrap(u.desc, inner.w - 90, 1)[0] || '', inner.x + 25, inner.y + 12, { color: '#9fc4dc' });
      for (var k = 0; k < max; k++) {
        ctx.fillStyle = '#02070d'; ctx.fillRect(inner.x + 25 + k * 9, inner.y + 25, 7, 6);
        ctx.fillStyle = k < lvl ? '#ffe066' : '#1c3448'; ctx.fillRect(inner.x + 26 + k * 9, inner.y + 26, 5, 4);
      }
      var btn = { x: inner.x + inner.w - 60, y: inner.y + 5, w: 60, h: 26 };
      var visible = btn.y >= list.y && btn.y + btn.h <= list.y + list.h;
      if (lvl >= max) txt(ctx, 'MAX', btn.x + 30, btn.y + 9, { color: '#7dff9a', align: 'center', outline: '#02070d' });
      else if (visible) {
        var can = d.coins >= cost;
        if (AD.ui.button(ctx, btn, U.fmtInt(cost), { style: can ? 'primary' : 'disabled', icon: 'ui_coin' }) && can) {
          d.coins -= cost;
          d.hero[u.id] = lvl + 1;
          Q().write();
          sfx('buy');
          this.flash[u.id] = t;
        }
      }
      var ft = this.flash[u.id];
      if (ft !== undefined && t - ft < 0.5) {
        ctx.globalAlpha = 0.5 * (1 - (t - ft) / 0.5); ctx.fillStyle = '#ffe066'; ctx.fillRect(list.x, y, list.w - 4, rowH - 4); ctx.globalAlpha = 1;
      }
    }
    txt(ctx, 'SUB UPGRADES UNLOCK IN CHAPTER 4', list.x + list.w / 2, list.y + ups.length * rowH + 8 - sy, { color: '#6f9ab4', align: 'center' });
    ctx.restore();
    if (AD.ui.drawScrollbar) AD.ui.drawScrollbar(ctx, 'qshop', list, contentH);
    backBtn(ctx, 'story');
  };
  AD.scenes.storyshop = SH;

  // ------------------------------------------------------------------ story subs (locked until chapter 4)
  var SB = {};
  SB.enter = function () { if (AD.input) AD.input.joystickEnabled = false; };
  SB.update = function () {};
  SB.draw = function (ctx) {
    var v = AD.view, t = AD.time || 0, top = v.safeTop || 0, cx = v.ox + 120;
    AD.drawBackdrop(ctx, 40 * 8, t);
    dim(ctx, 0.45);
    header(ctx, 'STORY SUBS', 'SEPARATE FROM YOUR ENDLESS SUBS');
    var owned = qd().skins.owned;
    for (var i = 0; i < AD.SKINS.length; i++) {
      var s = AD.SKINS[i], col = i % 2, row = Math.floor(i / 2);
      var x = v.ox + 62 + col * 116, y = top + 70 + row * 34;
      if (y > v.h - 150) break;
      var have = owned.indexOf(s.id) >= 0;
      AD.sprites.draw(ctx, 'sub', 0, x, y, have ? { palette: s.palette, key: 'skin_' + s.id, scale: 2 } : { tint: '#0c1a29', scale: 2, alpha: 0.8 });
    }
    if (!owned.length) {
      var py = Math.max(top + 150, v.h - (v.safeBottom || 0) - 150);
      var inner = AD.ui.panel(ctx, { x: v.ox + 20, y: py, w: 200, h: 92 }, { style: 'dark', title: 'NO SUBMARINE YET!' });
      var lines = ['In Chapter 4 you put together', 'your very own submarine.', 'Then you can buy and upgrade', 'story subs here with coins!'];
      for (var l = 0; l < lines.length; l++) txt(ctx, lines[l], cx, inner.y + 2 + l * 11, { color: l < 2 ? '#ffffff' : '#9fc4dc', align: 'center' });
      var bob = Math.round(Math.sin(t * 3) * 2);
      ctx.fillStyle = '#ffd23f'; ctx.fillRect(cx - 5, py - 20 + bob, 10, 8);
      ctx.fillStyle = '#5a3200'; ctx.fillRect(cx - 3, py - 26 + bob, 6, 1); ctx.fillRect(cx - 4, py - 25 + bob, 1, 5); ctx.fillRect(cx + 3, py - 25 + bob, 1, 5); ctx.fillRect(cx - 1, py - 17 + bob, 2, 3);
    }
    backBtn(ctx, 'story');
  };
  AD.scenes.storysubs = SB;
})(window.AD = window.AD || {});
