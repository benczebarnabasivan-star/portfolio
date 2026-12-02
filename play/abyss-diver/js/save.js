/* ABYSS DIVER - save.js
 * Persistent progress in localStorage ('abyssdiver.save.v1').
 * Loaded data is merged over defaults (deep for perm / skins / settings) and sanitized.
 * Every storage access is wrapped in try/catch (private mode, quota, disabled storage).
 */
(function (AD) {
  'use strict';

  var KEY = 'abyssdiver.save.v1';

  function defaults() {
    return {
      v: 1,
      pearls: 0,
      bestDepth: 0,
      runs: 0,
      totalPearls: 0,
      totalKills: 0,
      deepestZone: 0,
      perm: { hull: 0, oxygen: 0, engine: 0, torpedo: 0, magnet: 0, light: 0, starter: 0 },
      skins: { owned: ['pip'], equipped: 'pip' },
      logs: [],
      seenTutorial: false,
      settings: { music: true, sfx: true, shake: true, joyLeftHanded: false, joyFixed: true }
    };
  }

  function isObj(o) { return o !== null && typeof o === 'object' && !Array.isArray(o); }
  function num(v, def) {
    v = Number(v);
    return (isFinite(v) && v >= 0) ? v : def;
  }

  // Merge `src` over `dst` where types match; nested plain objects merge recursively (known keys only).
  function mergeInto(dst, src, topLevel) {
    if (!isObj(src)) return dst;
    for (var k in src) {
      if (!Object.prototype.hasOwnProperty.call(src, k)) continue;
      var sv = src[k];
      if (!Object.prototype.hasOwnProperty.call(dst, k)) {
        // unknown top-level key from a newer version: keep it (forward compatible)
        if (topLevel && sv !== undefined) dst[k] = sv;
        continue;
      }
      var dv = dst[k];
      if (isObj(dv)) { if (isObj(sv)) mergeInto(dv, sv, false); }
      else if (Array.isArray(dv)) { if (Array.isArray(sv)) dst[k] = sv.slice(); }
      else if (typeof dv === 'number') dst[k] = num(sv, dv);
      else if (typeof dv === typeof sv) dst[k] = sv;
    }
    return dst;
  }

  function sanitize(d) {
    d.v = 1;
    d.pearls = Math.floor(num(d.pearls, 0));
    d.bestDepth = num(d.bestDepth, 0);
    d.runs = Math.floor(num(d.runs, 0));
    d.totalPearls = Math.floor(num(d.totalPearls, 0));
    d.totalKills = Math.floor(num(d.totalKills, 0));
    d.deepestZone = Math.floor(num(d.deepestZone, 0));
    var k;
    for (k in d.perm) if (Object.prototype.hasOwnProperty.call(d.perm, k)) d.perm[k] = Math.floor(num(d.perm[k], 0));
    // skins
    var owned = [];
    var src = Array.isArray(d.skins.owned) ? d.skins.owned : [];
    for (var i = 0; i < src.length; i++) {
      if (typeof src[i] === 'string' && owned.indexOf(src[i]) < 0) owned.push(src[i]);
    }
    if (owned.indexOf('pip') < 0) owned.unshift('pip');
    d.skins.owned = owned;
    if (typeof d.skins.equipped !== 'string' || owned.indexOf(d.skins.equipped) < 0) d.skins.equipped = 'pip';
    // logs: unique ids (numbers or strings), sorted when numeric
    var logs = [];
    var ls = Array.isArray(d.logs) ? d.logs : [];
    for (i = 0; i < ls.length; i++) {
      var id = ls[i];
      if (typeof id === 'string' && /^\d+$/.test(id)) id = parseInt(id, 10); // '2' and 2 are the same log
      if ((typeof id === 'number' && isFinite(id)) || typeof id === 'string') {
        if (logs.indexOf(id) < 0) logs.push(id);
      }
    }
    logs.sort(function (a, b) { return (typeof a === 'number' && typeof b === 'number') ? a - b : String(a) < String(b) ? -1 : 1; });
    d.logs = logs;
    d.seenTutorial = !!d.seenTutorial;
    for (k in d.settings) {
      if (Object.prototype.hasOwnProperty.call(d.settings, k) && typeof defaults().settings[k] === 'boolean') {
        d.settings[k] = !!d.settings[k];
      }
    }
    return d;
  }

  function storage() {
    try {
      var ls = window.localStorage;
      return ls || null;
    } catch (e) { return null; }
  }

  function load() {
    var d = defaults();
    var ls = storage();
    if (!ls) return d;
    try {
      var raw = ls.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (isObj(parsed)) mergeInto(d, parsed, true);
      }
    } catch (e) {
      if (typeof console !== 'undefined') console.warn('[save] could not load save, using defaults', e);
      d = defaults();
    }
    try { return sanitize(d); } catch (e2) { return defaults(); }
  }

  var S = {};
  S.KEY = KEY;
  S.defaults = defaults;
  S.data = load();
  S.ok = true;           // false after a failed write (storage unavailable / full)

  var timer = null;
  function writeNow() {
    if (timer) { clearTimeout(timer); timer = null; }
    var ls = storage();
    if (!ls) { S.ok = false; return false; }
    try {
      ls.setItem(KEY, JSON.stringify(S.data));
      S.ok = true;
      return true;
    } catch (e) {
      S.ok = false;
      if (typeof console !== 'undefined') console.warn('[save] write failed', e);
      return false;
    }
  }

  // write(): safe to call often. Writes immediately (so progress survives the app being killed).
  S.write = function () {
    try { sanitize(S.data); } catch (e) { /* keep going */ }
    return writeNow();
  };

  // extra: coalesced write (for rapid repeated changes, e.g. settings toggles)
  S.writeSoon = function (ms) {
    if (timer) return;
    try {
      timer = setTimeout(function () { timer = null; S.write(); }, ms || 400);
    } catch (e) { S.write(); }
  };

  // reset(): wipe progress. Keeps settings (music/sfx/...) unless `all` is true.
  S.reset = function (all) {
    var keep = S.data && S.data.settings;
    S.data = defaults();
    if (!all && isObj(keep)) mergeInto(S.data.settings, keep, false);
    sanitize(S.data);
    S.write();
    if (AD.emit) AD.emit('save:reset', {});
    return S.data;
  };

  // extra helpers
  S.hasLog = function (id) { return S.data.logs.indexOf(id) >= 0; };
  S.addLog = function (id) {        // returns true if newly added (does NOT write)
    if (S.hasLog(id)) return false;
    S.data.logs.push(id);
    sanitize(S.data);
    return true;
  };
  S.ownsSkin = function (id) { return S.data.skins.owned.indexOf(id) >= 0; };
  S.reload = function () { S.data = load(); return S.data; };

  AD.save = S;

  // Push audio preferences as soon as possible (audio.js loads before save.js).
  try {
    if (AD.audio && typeof AD.audio.settings === 'function') {
      AD.audio.settings({ music: S.data.settings.music, sfx: S.data.settings.sfx });
    }
  } catch (e) { /* ignore */ }

  // Safety net: persist when the app goes to the background.
  if (AD.on) AD.on('app:hidden', function () { S.write(); });
})(window.AD = window.AD || {});
