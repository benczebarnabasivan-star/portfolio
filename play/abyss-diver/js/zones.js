/* ABYSS DIVER - zones.js
 * The 8 ocean zones (palettes, spawn tables, pacing, decor, music) plus endless cycling:
 * after The Heart ends at 3300 m, zones 2..7 repeat forever (700 m each) with a rising tier.
 */
(function (AD) {
  'use strict';

  var U = AD.util;

  AD.ZONES = [
    {
      id: 'reef', name: 'Sunlit Reef', startM: 0, dark: 0.0,
      water: ['#3fc4d8', '#1f8fb0'],
      rock: { base: '#d9a86c', light: '#f2d09a', dark: '#a8744a', outline: '#4a2c1e', accent: '#ff7a9c' },
      tex: 'sand',
      hazard: { kind: 'coral', color: '#ff5a3c', tip: '#ffd08a' },
      enemies: [{ type: 'reeffish', w: 4 }, { type: 'jelly', w: 3 }, { type: 'crab', w: 2 }, { type: 'urchin', w: 2 }],
      density: 1.0, airEveryM: [45, 70], crackRate: 0.10, hazardRate: 0.05, chestRate: 0.30,
      decor: ['coral_fan', 'coral_branch', 'seagrass', 'shell', 'starfish_decor', 'seagrass'],
      ambient: { rays: true, snow: false, glowMotes: false },
      music: { root: 57, mode: 'lydian', bpm: 72 }
    },
    {
      id: 'kelp', name: 'Kelp Forest', startM: 200, dark: 0.15,
      water: ['#1f8fb0', '#15707e'],
      rock: { base: '#5f7d4e', light: '#8fb36a', dark: '#3e5634', outline: '#1c2a1a', accent: '#c7e36b' },
      tex: 'moss',
      hazard: { kind: 'spines', color: '#7a3b8f', tip: '#e0a8ff' },
      enemies: [{ type: 'eel', w: 3 }, { type: 'puffer', w: 3 }, { type: 'starfish', w: 2 }, { type: 'jelly', w: 2 }, { type: 'reeffish', w: 1 }],
      density: 1.1, airEveryM: [48, 72], crackRate: 0.12, hazardRate: 0.07, chestRate: 0.30,
      decor: ['kelp', 'kelp', 'seagrass', 'rock_small', 'shell'],
      ambient: { rays: true, snow: false, glowMotes: false },
      music: { root: 55, mode: 'dorian', bpm: 70 }
    },
    {
      id: 'twilight', name: 'Twilight Zone', startM: 450, dark: 0.45,
      water: ['#135a7a', '#0b2f55'],
      rock: { base: '#4f5d73', light: '#7c8ca3', dark: '#343f52', outline: '#131a26', accent: '#6ad8ff' },
      tex: 'slate',
      hazard: { kind: 'anemone', color: '#e05aa0', tip: '#ffc2e4' },
      enemies: [{ type: 'squid', w: 3 }, { type: 'lanternfish', w: 3 }, { type: 'barracuda', w: 2 }, { type: 'jelly_glow', w: 3 }],
      density: 1.2, airEveryM: [50, 75], crackRate: 0.14, hazardRate: 0.08, chestRate: 0.32,
      decor: ['tube_sponge', 'sea_pen', 'bones', 'tube_sponge'],
      ambient: { rays: false, snow: true, glowMotes: false },
      music: { root: 53, mode: 'aeolian', bpm: 66 }
    },
    {
      id: 'midnight', name: 'Midnight Zone', startM: 750, dark: 0.78,
      water: ['#0a2a4a', '#061528'],
      rock: { base: '#2c3140', light: '#4a5268', dark: '#1c1f2a', outline: '#07080d', accent: '#3fa9ff' },
      tex: 'basalt',
      hazard: { kind: 'spikes', color: '#1f7fbf', tip: '#8ff0ff' },
      enemies: [{ type: 'angler', w: 3 }, { type: 'gulper', w: 2 }, { type: 'vampsquid', w: 2 }, { type: 'lanternfish', w: 2 }],
      density: 1.3, airEveryM: [50, 75], crackRate: 0.15, hazardRate: 0.09, chestRate: 0.34,
      decor: ['glow_mushroom', 'tube_sponge', 'bones', 'sea_pen'],
      ambient: { rays: false, snow: true, glowMotes: true },
      music: { root: 50, mode: 'phrygian', bpm: 62 }
    },
    {
      id: 'abyss', name: 'The Abyss', startM: 1100, dark: 0.9,
      water: ['#07142a', '#050a18'],
      rock: { base: '#3b3448', light: '#5c5270', dark: '#262030', outline: '#0a070e', accent: '#b58cff' },
      tex: 'crystal',
      hazard: { kind: 'crystals', color: '#8a3fe0', tip: '#f0d8ff' },
      enemies: [{ type: 'isopod', w: 3 }, { type: 'mine', w: 3 }, { type: 'ghostjelly', w: 3 }, { type: 'angler', w: 1 }],
      density: 1.35, airEveryM: [48, 72], crackRate: 0.16, hazardRate: 0.10, chestRate: 0.36,
      decor: ['crystal', 'bones', 'glow_mushroom', 'crystal'],
      ambient: { rays: false, snow: true, glowMotes: true },
      music: { root: 48, mode: 'aeolian', bpm: 58 }
    },
    {
      id: 'hadal', name: 'Hadal Trench', startM: 1500, dark: 0.92,
      water: ['#0c0b16', '#140608'],
      rock: { base: '#3a2626', light: '#5a3a34', dark: '#221414', outline: '#0a0404', accent: '#ff8a2a' },
      tex: 'hadal',
      hazard: { kind: 'vent', color: '#ff6a00', tip: '#ffe28a' },
      enemies: [{ type: 'vent', w: 2 }, { type: 'frilled_shark', w: 3 }, { type: 'blobfish', w: 3 }, { type: 'isopod', w: 1 }],
      density: 1.4, airEveryM: [48, 70], crackRate: 0.16, hazardRate: 0.11, chestRate: 0.36,
      decor: ['vent_chimney', 'tubeworm', 'bones', 'tubeworm'],
      ambient: { rays: false, snow: true, glowMotes: true },
      music: { root: 46, mode: 'phrygian', bpm: 56 }
    },
    {
      id: 'city', name: 'Sunken City', startM: 2000, dark: 0.88,
      water: ['#062a2c', '#041a1e'],
      rock: { base: '#4d6360', light: '#78908a', dark: '#33433f', outline: '#0d1614', accent: '#5ff0c8' },
      tex: 'brick',
      hazard: { kind: 'runes', color: '#1fae84', tip: '#9dffe0' },
      enemies: [{ type: 'guardian', w: 3 }, { type: 'crystalcrab', w: 3 }, { type: 'sentinel_eel', w: 3 }, { type: 'ghostjelly', w: 1 }],
      density: 1.45, airEveryM: [46, 68], crackRate: 0.2, hazardRate: 0.10, chestRate: 0.4,
      decor: ['pillar', 'statue_head', 'glyph', 'pillar', 'bones'],
      ambient: { rays: false, snow: true, glowMotes: true },
      music: { root: 52, mode: 'dorian', bpm: 60 }
    },
    {
      id: 'heart', name: 'The Heart', startM: 2600, dark: 0.93,
      water: ['#2a0a22', '#16040f'],
      rock: { base: '#6a2440', light: '#a04468', dark: '#43142a', outline: '#150409', accent: '#ff4fa3' },
      tex: 'flesh',
      hazard: { kind: 'thorns', color: '#ff2d6f', tip: '#ffd0e0' },
      enemies: [{ type: 'tentacle', w: 3 }, { type: 'spore', w: 3 }, { type: 'hum_wisp', w: 3 }, { type: 'guardian', w: 1 }],
      density: 1.5, airEveryM: [45, 66], crackRate: 0.16, hazardRate: 0.12, chestRate: 0.36,
      decor: ['vein', 'eye_pod', 'tendril', 'tendril'],
      ambient: { rays: false, snow: true, glowMotes: true },
      music: { root: 45, mode: 'locrian', bpm: 54 }
    }
  ];

  var ENDLESS_START = 3300;
  var ENDLESS_LEN = 700;
  var ENDLESS_FIRST = 2;           // zones 2..7 repeat
  var ENDLESS_COUNT = AD.ZONES.length - ENDLESS_FIRST;
  AD.ENDLESS_START_M = ENDLESS_START;

  var ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  function roman(n) { return n < ROMAN.length ? ROMAN[n] : String(n); }

  // Deep copy of a zone with every '#rrggbb' color hue-shifted for endless tiers.
  function shiftColors(v, deg) {
    if (typeof v === 'string') return /^#[0-9a-f]{6}$/i.test(v) ? U.hueShift(v, deg) : v;
    if (Array.isArray(v)) return v.map(function (x) { return shiftColors(x, deg); });
    if (v && typeof v === 'object') {
      var o = {};
      for (var k in v) if (Object.prototype.hasOwnProperty.call(v, k)) o[k] = shiftColors(v[k], deg);
      return o;
    }
    return v;
  }

  var styleCache = {};
  // Zone object for (index, tier): tier 0 = the original, tier>0 = hue-shifted, denser copy.
  AD.zoneStyle = function (index, tier) {
    tier = tier || 0;
    var key = index + ':' + tier;
    var s = styleCache[key];
    if (s) return s;
    var base = AD.ZONES[index];
    if (!tier) { styleCache[key] = base; return base; }
    s = {};
    for (var k in base) if (Object.prototype.hasOwnProperty.call(base, k)) s[k] = base[k];
    var deg = (tier * 47) % 360;
    s.water = shiftColors(base.water, deg);
    s.rock = shiftColors(base.rock, deg);
    s.hazard = shiftColors(base.hazard, deg);
    s.density = base.density * (1 + 0.15 * tier);
    s.hazardRate = Math.min(0.2, base.hazardRate * (1 + 0.1 * tier));
    s.tier = tier;
    styleCache[key] = s;
    return s;
  };

  // -> { zone, index, tier, startM, endM, name }
  AD.zoneAt = function (depthM) {
    var m = depthM > 0 ? depthM : 0;
    var Z = AD.ZONES;
    if (m < ENDLESS_START) {
      var i = Z.length - 1;
      while (i > 0 && m < Z[i].startM) i--;
      return {
        zone: Z[i], index: i, tier: 0, startM: Z[i].startM,
        endM: i + 1 < Z.length ? Z[i + 1].startM : ENDLESS_START, name: Z[i].name
      };
    }
    var k = Math.floor((m - ENDLESS_START) / ENDLESS_LEN);
    var index = ENDLESS_FIRST + (k % ENDLESS_COUNT);
    var tier = 1 + Math.floor(k / ENDLESS_COUNT);
    var startM = ENDLESS_START + k * ENDLESS_LEN;
    var zone = AD.zoneStyle(index, tier);
    return { zone: zone, index: index, tier: tier, startM: startM, endM: startM + ENDLESS_LEN, name: zone.name + ' ' + roman(tier + 1) };
  };

  // Zone boundaries (gates) with startM in [m0, m1). Zone 0 at 0 m has no gate.
  AD.zoneStartsBetween = function (m0, m1) {
    var out = [], Z = AD.ZONES, i;
    for (i = 1; i < Z.length; i++) {
      if (Z[i].startM >= m0 && Z[i].startM < m1) out.push({ startM: Z[i].startM, index: i, tier: 0, name: Z[i].name });
    }
    var k = Math.max(0, Math.ceil((m0 - ENDLESS_START) / ENDLESS_LEN));
    while (ENDLESS_START + k * ENDLESS_LEN < m1) {
      var s = ENDLESS_START + k * ENDLESS_LEN;
      if (s >= m0) {
        var z = AD.zoneAt(s + 0.01);
        out.push({ startM: s, index: z.index, tier: z.tier, name: z.name });
      }
      k++;
    }
    return out;
  };

  function smooth(t) { t = U.clamp(t, 0, 1); return t * t * (3 - 2 * t); }

  // Water color at a depth: gradient inside the zone, blended into the next zone over the last 40 m.
  // key: 'waterTop' (default) | 'waterBottom' (slightly deeper tone) | 'rock' | 'accent'
  AD.zoneColor = function (depthM, key) {
    var z = AD.zoneAt(depthM);
    if (key === 'rock') return z.zone.rock.base;
    if (key === 'accent') return z.zone.rock.accent;
    var m = Math.max(0, depthM);
    var span = z.endM - z.startM;
    var c = U.mixColor(z.zone.water[0], z.zone.water[1], (m - z.startM) / span);
    var blendStart = z.endM - 40;
    if (m > blendStart) {
      var next = AD.zoneAt(z.endM + 0.01);
      c = U.mixColor(c, next.zone.water[0], smooth((m - blendStart) / 40));
    }
    if (key === 'waterBottom') c = U.shadeColor(c, -0.18);
    return c;
  };

  // Darkness (0..1) at a depth, smoothly blended near boundaries; deeper endless tiers get darker.
  AD.zoneDark = function (depthM) {
    var z = AD.zoneAt(depthM);
    var d = z.zone.dark + Math.min(0.05, z.tier * 0.02);
    var m = Math.max(0, depthM);
    if (m > z.endM - 40) {
      var next = AD.zoneAt(z.endM + 0.01);
      d = U.lerp(d, next.zone.dark + Math.min(0.05, next.tier * 0.02), smooth((m - (z.endM - 40)) / 40));
    }
    return U.clamp(d, 0, 0.97);
  };

  // Decor ids that attach to wall faces instead of floors (world.js uses this).
  AD.DECOR = {
    glyph: { layer: 'back', mount: 'wall' },
    vein: { layer: 'back', mount: 'wall' },
    barnacle: { layer: 'back', mount: 'wall' },
    wallweed: { layer: 'back', mount: 'wall' },
    seagrass: { layer: 'front', mount: 'floor' },
    kelp: { layer: 'back', mount: 'floor' }
  };
})(window.AD = window.AD || {});
