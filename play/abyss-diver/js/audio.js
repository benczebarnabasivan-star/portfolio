/* ABYSS DIVER - audio.js
 * ======================================================================
 *  TEMPORARY STUB - full API as no-ops. The audio module owner will
 *  overwrite this whole file with the real WebAudio implementation.
 * ======================================================================
 */
(function (AD) {
  'use strict';

  var state = { music: true, sfx: true, unlocked: false, ducked: false, track: null };

  AD.audio = {
    STUB: true,
    // call on first pointerdown/keydown (input.js calls it on every gesture; must stay idempotent)
    unlock: function () { state.unlocked = true; },
    // names: 'shoot','explode','hit','hurt','pearl','bigpearl','bubble','airpocket','repair','chest','log',
    // 'gate','upgrade','click','back','lowair','drown','implode','record','zone','crack','enemyshoot',
    // 'buy','deny','charge'   opts: {pitch (mult), vol (mult)}
    sfx: function (name, opts) { /* no-op stub */ },
    // key: 'title' | zone index number | null (fade out)
    music: function (key) { state.track = (key === undefined) ? null : key; },
    settings: function (s) {
      if (s) {
        if (typeof s.music === 'boolean') state.music = s.music;
        if (typeof s.sfx === 'boolean') state.sfx = s.sfx;
      }
      return { music: state.music, sfx: state.sfx };
    },
    duck: function (on) { state.ducked = !!on; }
  };
})(window.AD = window.AD || {});
