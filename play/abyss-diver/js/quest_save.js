/* ABYSS DIVER - quest_save.js
 * STORY MODE ("The Search for Atlantis") save, kept completely apart from the endless save:
 * its own localStorage key, coins, hero upgrades, sub upgrades + subs, finished levels and story items.
 * Also the shared story UI bits: the gold coin icon (AD.qui.coin / drawCoins) and stars.
 * Story Mode files: quest_save, quest_data, talk (dialogue + cutscenes), land (land levels), quest_menus.
 */
(function (AD) {
  'use strict';

  var KEY = 'abyssdiver.story.v1';

  function defaults() {
    return {
      v: 1,
      coins: 0,
      totalCoins: 0,
      hero: { hearts: 0, blaster: 0, rapid: 0, boots: 0, magnet: 0 },           // story shop levels
      perm: { hull: 0, oxygen: 0, engine: 0, torpedo: 0, magnet: 0, light: 0, starter: 0 }, // story sub upgrades
      skins: { owned: [], equipped: 'pip' },   // story subs: none until the sub is built (chapter 4)
      levels: {},                              // '1-2': { stars: 0..3, coins: best haul }
      items: [],                               // clues, gear, teammates, sub parts
      seen: []                                 // cutscenes already watched
    };
  }

  function isObj(o) { return o !== null && typeof o === 'object' && !Array.isArray(o); }
  function nat(v) { v = Math.floor(Number(v)); return isFinite(v) && v > 0 ? v : 0; }
  function strings(a) {
    var out = [];
    if (Array.isArray(a)) for (var i = 0; i < a.length; i++) if (typeof a[i] === 'string' && out.indexOf(a[i]) < 0) out.push(a[i]);
    return out;
  }

  function load() {
    var d = defaults(), raw = null, k, id;
    try { raw = window.localStorage ? window.localStorage.getItem(KEY) : null; } catch (e) { raw = null; }
    if (!raw) return d;
    try {
      var p = JSON.parse(raw);
      if (!isObj(p)) return d;
      d.coins = nat(p.coins);
      d.totalCoins = nat(p.totalCoins);
      var groups = ['hero', 'perm'];
      for (k = 0; k < groups.length; k++) {
        var g = groups[k];
        if (isObj(p[g])) for (id in d[g]) if (Object.prototype.hasOwnProperty.call(d[g], id)) d[g][id] = nat(p[g][id]);
      }
      if (isObj(p.skins)) {
        d.skins.owned = strings(p.skins.owned);
        if (typeof p.skins.equipped === 'string') d.skins.equipped = p.skins.equipped;
      }
      if (isObj(p.levels)) {
        for (id in p.levels) {
          if (Object.prototype.hasOwnProperty.call(p.levels, id) && isObj(p.levels[id])) {
            d.levels[id] = { stars: Math.min(3, nat(p.levels[id].stars)), coins: nat(p.levels[id].coins) };
          }
        }
      }
      d.items = strings(p.items);
      d.seen = strings(p.seen);
    } catch (e) {
      if (typeof console !== 'undefined') console.warn('[story save] could not load, starting fresh', e);
      d = defaults();
    }
    return d;
  }

  var Q = { KEY: KEY, defaults: defaults, data: load(), ok: true };

  Q.write = function () {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(Q.data));
      Q.ok = true;
    } catch (e) { Q.ok = false; }
    return Q.ok;
  };
  Q.reset = function () { Q.data = defaults(); Q.write(); return Q.data; };
  Q.has = function (item) { return Q.data.items.indexOf(item) >= 0; };
  Q.give = function (item) {           // true if new (does not write)
    if (Q.has(item)) return false;
    Q.data.items.push(item);
    return true;
  };
  Q.done = function (levelId) { return !!Q.data.levels[levelId]; };
  Q.stars = function (levelId) { var l = Q.data.levels[levelId]; return l ? l.stars : 0; };
  Q.seen = function (id) { return Q.data.seen.indexOf(id) >= 0; };
  Q.markSeen = function (id) { if (!Q.seen(id)) Q.data.seen.push(id); };

  AD.qsave = Q;
  if (AD.on) AD.on('app:hidden', function () { Q.write(); });

  // ------------------------------------------------------------------ shared story UI
  var COIN_ROWS = ['..ooo..', '.oyyyo.', 'oyywyYo', 'oyyyyYo', 'oyyyYYo', '.oYYYo.', '..ooo..'];
  var COIN_PAL = { o: '#5a3200', y: '#ffd23f', Y: '#d08a1a', w: '#fff6c8' };
  var STAR_ROWS = ['....o....', '...oyo...', '...oyo...', 'ooooyoooo', 'oyyywyyyo', '.oyyyyyo.', '..oyyyo..',
    '.oyyoyyo.', '.oyo.oyo.', '.oo...oo.'];
  var defined = false;
  function define() {
    if (defined || !AD.sprites) return;
    defined = true;
    AD.sprites.define('ui_coin', { w: 7, h: 7, palette: COIN_PAL, frames: [COIN_ROWS] });
    AD.sprites.define('ui_star', { w: 9, h: 10, palette: { o: '#5a3200', y: '#ffd23f', w: '#fff6c8' }, frames: [STAR_ROWS] });
    AD.sprites.define('ui_star_off', { w: 9, h: 10, palette: { o: '#1c2a38', y: '#2e4458', w: '#3e5870' }, frames: [STAR_ROWS] });
  }

  define();
  AD.qui = {
    define: define,
    // coin count; y = top of the text line; returns the total width
    drawCoins: function (ctx, x, y, amount, align, opts) {
      define();
      opts = opts || {};
      var scale = opts.scale || 1;
      var s = AD.util.fmtInt(amount || 0);
      var tw = AD.font ? AD.font.measure(s, scale) : s.length * 6 * scale;
      var total = 7 * scale + 2 * scale + tw;
      var lx = align === 'center' ? x - total / 2 : (align === 'right' ? x - total : x);
      lx = Math.round(lx);
      AD.sprites.draw(ctx, 'ui_coin', 0, lx + 3.5 * scale, y + 3.5 * scale, scale === 1 ? null : { scale: scale });
      if (AD.font) AD.font.draw(ctx, s, lx + 9 * scale, y, { color: opts.color || '#ffe066', scale: scale, shadow: '#000000' });
      return total;
    },
    // row of 3 stars centered on x (top at y)
    drawStars: function (ctx, cx, y, n, scale) {
      define();
      scale = scale || 1;
      for (var i = 0; i < 3; i++) {
        AD.sprites.draw(ctx, i < n ? 'ui_star' : 'ui_star_off', 0, Math.round(cx + (i - 1) * 11 * scale), Math.round(y + 5 * scale), scale === 1 ? null : { scale: scale });
      }
    }
  };
})(window.AD = window.AD || {});
