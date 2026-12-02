/* ABYSS DIVER - upgrades.js
 * In-run upgrades (picked at zone gates), permanent shop upgrades (capped), sub skins (cosmetic),
 * stat computation and upgrade rolls, plus their 11x11 pixel icons.
 */
(function (AD) {
  'use strict';

  AD.baseStats = function () {
    return {
      maxHull: 3, maxO2: 100, o2Drain: 2.3, speed: 96, accel: 420, fireRate: 2.6, torpSpeed: 220, torpDmg: 1,
      range: 112, multishot: 1, spread: 0.2, pierce: 0, homing: 0, splash: 0, magnet: 28, light: 70,
      pearlMult: 1, rearGun: 0, shield: 0, burst: 0, airBonus: 0, iframes: 1.2, starter: 0
    };
  };

  // apply(stats, level) applies the FULL effect of `level` levels (called once per id).
  // onPick(player, game) optional immediate effect when picked in a run.
  AD.UPGRADES = [
    { id: 'twin', name: 'Twin Torpedoes', desc: '+1 torpedo per volley', icon: 'icon_twin', max: 2, w: 3,
      apply: function (s, l) { s.multishot += l; } },
    { id: 'rapid', name: 'Rapid Loader', desc: 'Fire 25% faster', icon: 'icon_rapid', max: 3, w: 4,
      apply: function (s, l) { s.fireRate *= Math.pow(1.25, l); } },
    { id: 'heavy', name: 'Heavy Warheads', desc: '+1 torpedo damage', icon: 'icon_heavy', max: 2, w: 3,
      apply: function (s, l) { s.torpDmg += l; s.fireRate *= Math.pow(0.92, l); } },
    { id: 'homing', name: 'Homing Tips', desc: 'Torpedoes curve toward creatures', icon: 'icon_homing', max: 2, w: 3,
      apply: function (s, l) { s.homing += 3 * l; } },
    { id: 'boom', name: 'Big Boom', desc: 'Torpedoes explode in an area', icon: 'icon_boom', max: 2, w: 3,
      apply: function (s, l) { s.splash += 14 * l; } },
    { id: 'pierce', name: 'Piercing Nose', desc: 'Torpedoes pass through 1 more creature', icon: 'icon_pierce', max: 2, w: 2,
      apply: function (s, l) { s.pierce += l; } },
    { id: 'sonar', name: 'Long Sonar', desc: '+25% targeting range', icon: 'icon_sonar', max: 3, w: 3,
      apply: function (s, l) { s.range += 28 * l; } },
    { id: 'magnet', name: 'Pearl Magnet', desc: 'Pull pearls from further away', icon: 'icon_magnet', max: 3, w: 3,
      apply: function (s, l) { s.magnet += 30 * l; } },
    { id: 'recycler', name: 'Air Recycler', desc: 'Oxygen drains 15% slower', icon: 'icon_recycler', max: 3, w: 4,
      apply: function (s, l) { s.o2Drain *= Math.pow(0.85, l); } },
    { id: 'lungs', name: 'Big Lungs', desc: '+30 max oxygen and refill', icon: 'icon_lungs', max: 3, w: 3,
      apply: function (s, l) { s.maxO2 += 30 * l; },
      onPick: function (p) { p.o2 = p.stats ? p.stats.maxO2 : p.o2 + 30; } },
    { id: 'patch', name: 'Hull Patch', desc: 'Repair 1 hull', icon: 'icon_patch', max: 99, w: 2, noLevel: true,
      apply: function () {},
      onPick: function (p) { if (p.stats) p.hull = Math.min(p.stats.maxHull, p.hull + 1); } },
    { id: 'hull', name: 'Reinforced Hull', desc: '+1 max hull', icon: 'icon_hull', max: 3, w: 3,
      apply: function (s, l) { s.maxHull += l; },
      onPick: function (p) { p.hull += 1; } },
    { id: 'turbo', name: 'Turbo Prop', desc: 'Swim faster', icon: 'icon_turbo', max: 3, w: 3,
      apply: function (s, l) { s.speed += 14 * l; s.accel += 60 * l; } },
    { id: 'lamp', name: 'Headlamp+', desc: 'See further in the dark', icon: 'icon_lamp', max: 2, w: 2,
      apply: function (s, l) { s.light += 30 * l; } },
    { id: 'shield', name: 'Bubble Shield', desc: 'Block 1 hit, recharges each zone', icon: 'icon_shield', max: 2, w: 2,
      apply: function (s, l) { s.shield += l; },
      onPick: function (p) { p.shieldCharges = (p.shieldCharges || 0) + 1; } },
    { id: 'shock', name: 'Shock Burst', desc: 'Getting hit zaps nearby creatures', icon: 'icon_shock', max: 2, w: 2,
      apply: function (s, l) { s.burst += l; } },
    { id: 'clam', name: 'Lucky Clam', desc: '+25% pearls', icon: 'icon_clam', max: 3, w: 3,
      apply: function (s, l) { s.pearlMult += 0.25 * l; } },
    { id: 'rear', name: 'Rear Gun', desc: 'Also fire a torpedo backward', icon: 'icon_rear', max: 1, w: 2,
      apply: function (s, l) { s.rearGun += l; } }
  ];

  AD.PERMS = [
    { id: 'hull', name: 'Tough Hull', desc: '+1 hull every dive', icon: 'perm_hull', costs: [150, 400, 900],
      apply: function (s, l) { s.maxHull += l; } },
    { id: 'oxygen', name: 'Oxygen Tank', desc: '+15 oxygen, 5% slower drain', icon: 'perm_oxygen', costs: [100, 250, 500, 900],
      apply: function (s, l) { s.maxO2 += 15 * l; s.o2Drain *= Math.pow(0.95, l); } },
    { id: 'engine', name: 'Engine', desc: 'Swim a bit faster', icon: 'perm_engine', costs: [120, 350, 800],
      apply: function (s, l) { s.speed += 8 * l; s.accel += 40 * l; } },
    { id: 'torpedo', name: 'Torpedo Bay', desc: 'Fire 12% faster', icon: 'perm_torpedo', costs: [150, 450, 1000],
      apply: function (s, l) { s.fireRate *= Math.pow(1.12, l); } },
    { id: 'magnet', name: 'Magnet Coil', desc: 'Pull pearls further', icon: 'perm_magnet', costs: [80, 220, 500],
      apply: function (s, l) { s.magnet += 16 * l; } },
    { id: 'light', name: 'Floodlight', desc: 'Brighter headlight', icon: 'perm_light', costs: [80, 220, 500],
      apply: function (s, l) { s.light += 20 * l; } },
    { id: 'starter', name: 'Starter Kit', desc: 'Start every dive with 1 random upgrade', icon: 'perm_starter', costs: [1200],
      apply: function (s, l) { s.starter += l; } }
  ];

  // Skins swap the sub sprite's palette chars: b body, l light, d dark, x stripe, m metal, n metal dark, w glass.
  // Every sub also has a passive POWER (applied by computeStats for the equipped sub; pricier = stronger).
  AD.SKINS = [
    { id: 'pip', name: 'Classic PIP', cost: 0, desc: 'The little yellow rescue sub.',
      power: { name: 'Extra Air', desc: '+15 max oxygen', icon: 'icon_lungs', apply: function (s) { s.maxO2 += 15; } },
      palette: {} },
    { id: 'coral', name: 'Coral Crush', cost: 300, desc: 'Bright as a reef at noon.',
      power: { name: 'Lucky Finder', desc: '+20% pearls', icon: 'icon_clam', apply: function (s) { s.pearlMult += 0.2; } },
      palette: { b: '#ff5a4e', l: '#ff9e8a', d: '#b8302e', x: '#ffe0a0' } },
    { id: 'deep', name: 'Deep Blue', cost: 400, desc: 'Blends into the big blue.',
      power: { name: 'Deep Breath', desc: 'Oxygen drains 12% slower', icon: 'icon_recycler', apply: function (s) { s.o2Drain *= 0.88; } },
      palette: { b: '#3a7bd5', l: '#7fb2ff', d: '#244f96', x: '#ffd24a' } },
    { id: 'mint', name: 'Mint Chip', cost: 500, desc: 'Cool, fresh, fast.',
      power: { name: 'Speedy', desc: 'Swim 15% faster', icon: 'icon_turbo', apply: function (s) { s.speed *= 1.15; s.accel *= 1.15; } },
      palette: { b: '#6fe3b0', l: '#b8ffd9', d: '#3a9e78', x: '#ff7ab6' } },
    { id: 'shark', name: 'Shark Bite', cost: 800, desc: 'The fish get out of the way.',
      power: { name: 'Quick Bite', desc: 'Fire 20% faster', icon: 'icon_rapid', apply: function (s) { s.fireRate *= 1.2; } },
      palette: { b: '#8a96a3', l: '#c3ccd6', d: '#56606b', x: '#ffffff', w: '#ffdf6b' } },
    { id: 'puffer', name: 'Puffer Punch', cost: 900, desc: 'Round, orange, unstoppable.',
      power: { name: 'Thick Skin', desc: '+1 max hull', icon: 'icon_hull', apply: function (s) { s.maxHull += 1; } },
      palette: { b: '#ff9a3c', l: '#ffd08a', d: '#c8621e', x: '#6b3a1e' } },
    { id: 'stealth', name: 'Stealth', cost: 1500, desc: 'Silent running. Red lights only.',
      power: { name: 'Ghost Shield', desc: 'Shield blocks 1 hit, refills each zone', icon: 'icon_shield', apply: function (s) { s.shield += 1; } },
      palette: { b: '#2b2f36', l: '#4a505a', d: '#15181c', x: '#ff2a3a', w: '#ff6a6a', m: '#3a3f48', n: '#1a1d22' } },
    { id: 'brass', name: 'Bathysphere', cost: 2000, desc: 'Old-school brass explorer.',
      power: { name: 'Iron Hull', desc: '+1 max hull and +20 oxygen', icon: 'icon_patch', apply: function (s) { s.maxHull += 1; s.maxO2 += 20; } },
      palette: { b: '#c9a24a', l: '#f0d88a', d: '#8a6a2a', x: '#5a3a18', m: '#8a6a2a', n: '#5a3a18' } },
    { id: 'whale', name: 'Blue Whale', cost: 2500, desc: 'Gentle giant energy.',
      power: { name: 'Big Gulp', desc: 'Bubbles give +8 air, huge magnet', icon: 'icon_magnet', apply: function (s) { s.airBonus += 8; s.magnet += 40; } },
      palette: { b: '#4a6fa5', l: '#9ec3e6', d: '#2e4a75', x: '#e8f0ff' } },
    { id: 'gold', name: 'Golden Legend', cost: 5000, desc: 'For true abyss divers. It sparkles.', sparkle: true,
      power: { name: 'Legend', desc: '+1 torpedo damage, +25% pearls', icon: 'icon_heavy', apply: function (s) { s.torpDmg += 1; s.pearlMult += 0.25; } },
      palette: { b: '#ffd700', l: '#fff6a8', d: '#c9a000', x: '#ffffff', m: '#fff0a0', n: '#c9a000' } }
  ];

  function byId(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  AD.upgradeById = function (id) { return byId(AD.UPGRADES, id); };
  AD.permById = function (id) { return byId(AD.PERMS, id); };
  AD.skinById = function (id) { return byId(AD.SKINS, id) || AD.SKINS[0]; };

  AD.computeStats = function (saveData, runLevels) {
    var s = AD.baseStats(), i, lvl;
    var perm = (saveData && saveData.perm) || {};
    for (i = 0; i < AD.PERMS.length; i++) {
      lvl = Math.min(perm[AD.PERMS[i].id] || 0, AD.PERMS[i].costs.length);
      if (lvl > 0) AD.PERMS[i].apply(s, lvl);
    }
    // the equipped sub's passive power (every real save has a sub equipped)
    if (saveData && saveData.skins) {
      var sub = AD.skinById(saveData.skins.equipped);
      if (sub && sub.power && sub.power.apply) sub.power.apply(s);
    }
    runLevels = runLevels || {};
    for (i = 0; i < AD.UPGRADES.length; i++) {
      lvl = Math.min(runLevels[AD.UPGRADES[i].id] || 0, AD.UPGRADES[i].max);
      if (lvl > 0) AD.UPGRADES[i].apply(s, lvl);
    }
    s.fireRate = Math.min(s.fireRate, 9);
    s.multishot = Math.min(s.multishot, 5);
    s.o2Drain = Math.max(0.8, s.o2Drain);
    return s;
  };

  // 3 distinct weighted choices, never a maxed upgrade. ctx {hull, maxHull} makes Hull Patch show up when damaged.
  AD.rollUpgradeChoices = function (rng, runLevels, ctx) {
    runLevels = runLevels || {};
    var pool = [];
    for (var i = 0; i < AD.UPGRADES.length; i++) {
      var u = AD.UPGRADES[i];
      if ((runLevels[u.id] || 0) >= u.max) continue;
      var w = u.w;
      if (u.id === 'patch') {
        if (ctx && ctx.hull >= ctx.maxHull) continue;
        if (ctx && ctx.hull <= 1) w = 8;
      }
      pool.push({ id: u.id, w: w });
    }
    var out = [];
    while (out.length < 3 && pool.length) {
      var pick = rng.weighted(pool);
      out.push(pick.id);
      pool.splice(pool.indexOf(pick), 1);
    }
    return out;
  };

  // ------------------------------------------------------------------ icons (11x11)
  var PAL = {
    o: '#0d1b2a', w: '#ffffff', s: '#dfe8f1', S: '#7b8ea3', y: '#ffd23f', Y: '#d08a1a', r: '#ff5a4a', R: '#a8302a',
    b: '#6fd6ff', B: '#2b86c8', g: '#7de36a', G: '#2f9a45', p: '#ff9ad5', P: '#c8559a', e: '#f6ead0', E: '#c8b48a'
  };
  var ICONS = {
    twin: ['...........', '.oooooooo..', 'oSsssssrro.', 'oSSSSSSRRo.', '.oooooooo..', '...........',
      '..oooooooo.', '.oSsssssrro', '.oSSSSSSRRo', '..oooooooo.', '...........'],
    rapid: ['...........', '...........', '....oooooo.', 'bb.oSsssrro', '...oSSSSRRo', 'bbb.oooooo.',
      '...........', '.bb.oooooo.', '...oSsssrro', 'bb.oSSSSRRo', '....oooooo.'],
    heavy: ['....ooo....', '...orrro...', '..orwrrRo..', '..orrrrRo..', '..ooooooo..', '..osssSSo..',
      '..osssSSo..', '..osssSSo..', '.ooosSSooo.', '.oSSo.oSSo.', '.ooo...ooo.'],
    homing: ['....ooo....', '..oorrroo..', '.orr...rro.', '.or..o..ro.', 'or..oro..ro', 'or.orwro.ro',
      'or..oro..ro', '.or..o..ro.', '.orr...rro.', '..oorrroo..', '....ooo....'],
    boom: ['....o.o....', '..o.oyo.o..', '...oyyyo...', '.ooyrrryoo.', 'oyyrrwrryyo', '.oyrwwwryo.',
      'oyyrrwrryyo', '.ooyrrryoo.', '...oyyyo...', '..o.oyo.o..', '....o.o....'],
    pierce: ['......ooo..', '......oSo..', '......oSo..', '.ooooooSooo', 'osssssssrro', 'oSSSSSSSRRo',
      '.ooooooSooo', '......oSo..', '......oSo..', '......ooo..', '...........'],
    sonar: ['...ooo.....', '.....bo....', '..oo..bo...', '....bo.bo..', 'oo...bo.bo.', 'wbo..bo.bo.',
      'oo...bo.bo.', '....bo.bo..', '..oo..bo...', '.....bo....', '...ooo.....'],
    magnet: ['...........', '.ooo...ooo.', '.oso...oso.', '.oro...oro.', '.oro...oro.', '.orro.orro.',
      '..orrrrro..', '...ooooo...', '...........', '....oeo....', '.....o.....'],
    recycler: ['...ooooo...', '..obbbbbo..', '.obwwbbbbo.', 'obwbbgggbbo', 'obbbgbbbgbo', 'obbbgbbbbbo',
      'obbbgbbbgbo', 'obbbbgggbbo', '.obbbbbbBo.', '..oBBBBBo..', '...ooooo...'],
    lungs: ['...ooooo...', '..obbbbbo..', '.obwwbbbbo.', 'obwbbbbbbbo', 'obbbbwbbbbo', 'obbbwwwbbbo',
      'obbbbwbbbbo', 'obbbbbbbbBo', '.obbbbbbBo.', '..oBBBBBo..', '...ooooo...'],
    patch: ['...........', '.ooo...ooo.', 'orrro.orrro', 'orwrrorrrro', 'orrrrwrrrro', 'orrrwwwrrro',
      '.orrrwrrro.', '..orrrrro..', '...orrro...', '....oro....', '.....o.....'],
    hull: ['ooooooooooo', 'owssssssSSo', 'osssbbbsSSo', 'ossbbwbbSSo', 'ossbbbbbSSo', 'osssbbbsSSo',
      '.osssbsSSo.', '.osssssSSo.', '..ossssSo..', '...ossSo...', '....ooo....'],
    turbo: ['.....oooo..', '....oyyyo..', '...oyyyo...', '..oyyyo....', '.oyyyyyyoo.', '.oooyyyyyo.',
      '...oyyyoo..', '..oyyyo....', '.oyyoo.....', '.oyo.......', '.oo........'],
    lamp: ['...........', 'y....o....y', '.y..oyo..y.', '...oyyyo...', '..oywyyyo..', 'yyoyyyyyoyy',
      '..oyyyyyo..', '...oyyyo...', '.y..oSo..y.', 'y...oSo...y', '....ooo....'],
    shield: ['...bbbbb...', '.bw.....bb.', '.b..ooo..b.', 'b..oyyyo..b', 'b.oyyyyyo.b', 'b.oyyyyyo.b',
      'b..oyyyo..b', '.b..ooo..b.', '.bb.....bb.', '...bbbbb...', '...........'],
    shock: ['...b.b.b...', '.b..bbb..b.', '..bbwwwbb..', '.bw.....wb.', 'bbw..w..wbb', '.bw.www.wb.',
      'bbw..w..wbb', '.bw.....wb.', '..bbwwwbb..', '.b..bbb..b.', '...b.b.b...'],
    clam: ['...........', '...ooooo...', '..oeeeeeo..', '.oewweeeEo.', '.oeweeeeEo.', '.oeeeeeEEo.',
      '.oeeeeEEEo.', '..oeEEEEo..', 'ooooooooooo', 'oPpPpPpPpPo', '.ooooooooo.'],
    rear: ['.....o.....', '....oro....', '....oRo....', '....oso....', '....oso....', '....oSo....',
      '....ooo....', '...........', '..y.....y..', '...y...y...', '....yyy....'],
    starter: ['...o...o...', '..oyo.oyo..', '...oyoyo...', 'ooooooooooo', 'orrrryrrrro', 'ooooooooooo',
      '.orrryrrro.', '.orwryrrro.', '.orrryrrRo.', '.oRRRyRRRo.', '.ooooooooo.']
  };
  var PERM_ICON = { hull: 'hull', oxygen: 'lungs', engine: 'turbo', torpedo: 'rapid', magnet: 'magnet', light: 'lamp', starter: 'starter' };

  function defineIcons() {
    if (!AD.sprites) return;
    for (var k in ICONS) {
      if (Object.prototype.hasOwnProperty.call(ICONS, k)) AD.sprites.define('icon_' + k, { w: 11, h: 11, palette: PAL, frames: [ICONS[k]] });
    }
    for (var p in PERM_ICON) {
      if (Object.prototype.hasOwnProperty.call(PERM_ICON, p)) AD.sprites.define('perm_' + p, { w: 11, h: 11, palette: PAL, frames: [ICONS[PERM_ICON[p]]] });
    }
  }
  defineIcons();

  // "LV 2/3" label for the level an upgrade would reach if picked ('' for one-shot upgrades).
  AD.upgradeLevelText = function (id, runLevels) {
    var u = AD.upgradeById(id);
    if (!u || u.noLevel) return '';
    var l = (runLevels && runLevels[id]) || 0;
    return 'LV ' + (l + 1) + '/' + u.max;
  };
})(window.AD = window.AD || {});
