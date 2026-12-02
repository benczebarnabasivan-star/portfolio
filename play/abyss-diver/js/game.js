/* ABYSS DIVER - game.js
 * The 'game' scene: one dive. Streams the world, spawns creatures/pickups/gates, runs the player,
 * torpedoes, enemy shots, oxygen + drowning, damage, kill chains, zone gates with the upgrade pick,
 * pause, the implosion sequence and the end-of-run save. Also AD.drawBackdrop (fallback water until bg.js).
 */
(function (AD) {
  'use strict';

  var U = AD.util;
  var TILE = 8;
  var G = null;               // current run (also AD.game)

  function fx(name, a, b, c, d, e) { if (AD.fx && typeof AD.fx[name] === 'function') return AD.fx[name](a, b, c, d, e); }
  function sfx(name, o) { if (AD.audio && AD.audio.sfx) AD.audio.sfx(name, o); }
  function music(k) { if (AD.audio && AD.audio.music) AD.audio.music(k); }
  function duck(on) { if (AD.audio && AD.audio.duck) AD.audio.duck(on); }
  function saveData() { return (AD.save && AD.save.data) || {}; }
  function txt(ctx, s, x, y, o) { if (AD.font) return AD.font.draw(ctx, s, x, y, o); return 0; }

  // ------------------------------------------------------------------ difficulty curve
  // Everything gets harder the deeper you go (and keeps going in the endless tiers).
  AD.difficulty = function (depthM, tier) {
    var m = Math.max(0, depthM || 0);
    tier = tier || 0;
    return {
      hp: 1 + m / 1800 + tier * 0.25,                        // creature HP (on top of the kit's +50% per tier)
      speed: 1 + Math.min(0.7, m / 3500) + 0.12 * tier,      // creature movement
      shot: 1 + Math.min(0.6, m / 4000) + 0.1 * tier,        // enemy bullet speed
      rate: 1 + Math.min(0.8, m / 3000) + 0.1 * tier,        // enemy attack frequency
      air: 1 + Math.min(1.2, m / 3000) + 0.1 * tier          // oxygen drain
    };
  };

  // ------------------------------------------------------------------ backdrop (fallback until bg.js)
  AD.drawBackdrop = function (ctx, camY, t) {
    if (AD.bg && typeof AD.bg.draw === 'function') { AD.bg.draw(ctx, camY, t); return; }
    var v = AD.view;
    var topM = Math.max(0, camY / TILE), botM = Math.max(0, (camY + v.h) / TILE);
    var g = ctx.createLinearGradient(0, 0, 0, v.h);
    g.addColorStop(0, AD.zoneColor ? AD.zoneColor(topM) : '#1f8fb0');
    g.addColorStop(1, AD.zoneColor ? AD.zoneColor(botM, 'waterBottom') : '#0b2f55');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, v.w, v.h);
    // god rays near the surface
    var ray = U.clamp(1 - topM / 140, 0, 1);
    if (ray > 0) {
      ctx.save();
      ctx.fillStyle = '#ffffff';
      for (var i = 0; i < 6; i++) {
        ctx.globalAlpha = ray * (0.05 + 0.03 * Math.sin(t * 0.7 + i * 1.7));
        var x = ((i * 71 + t * 5) % (v.w + 120)) - 60;
        ctx.setTransform(1, 0, -0.35, 1, 0, 0);
        ctx.fillRect(x + v.h * 0.35 * 0.5, -camY * 0.2 - 40, 8 + (i % 3) * 5, v.h + 80);
      }
      ctx.restore();
    }
    // marine snow deeper down
    var snow = U.clamp((topM - 250) / 400, 0, 0.6);
    if (snow > 0) {
      ctx.fillStyle = '#cfe8ff';
      for (var k = 0; k < 40; k++) {
        var sx = (k * 53.7 + Math.sin(t * 0.5 + k) * 6 + v.w * 4) % v.w;
        var sy = ((k * 97.3 - camY * 0.35 - t * (4 + (k % 4) * 2)) % v.h + v.h) % v.h;
        ctx.globalAlpha = snow * (0.3 + (k % 3) * 0.2);
        ctx.fillRect(Math.round(sx), Math.round(sy), 1, 1);
      }
      ctx.globalAlpha = 1;
    }
  };

  function drawSidePanels(ctx) {
    var v = AD.view;
    if (v.ox <= 0) return;
    if (AD.bg && typeof AD.bg.drawSidePanels === 'function') { AD.bg.drawSidePanels(ctx); return; }
    var rw = v.w - v.ox - 240;
    ctx.fillStyle = '#050c14';
    ctx.fillRect(0, 0, v.ox, v.h);
    ctx.fillRect(v.ox + 240, 0, rw, v.h);
    ctx.fillStyle = '#16283a';
    ctx.fillRect(v.ox - 1, 0, 1, v.h);
    ctx.fillRect(v.ox + 240, 0, 1, v.h);
  }

  // ------------------------------------------------------------------ helpers exposed on the run
  function spawnEnemy(type, x, y, extra) {
    var def = AD.ENEMIES && AD.ENEMIES[type];
    if (!def || !G || G.enemies.length > 150) return null;
    var e = {
      type: type, def: def, x: x, y: y, vx: 0, vy: 0, w: def.w || 10, h: def.h || 8,
      hp: def.hp || 1, maxHp: 0, t: 0, dead: false, flash: 0,
      tier: extra && typeof extra.tier === 'number' ? extra.tier : G.tier,
      facing: G.rng.chance(0.5) ? 1 : -1, spawnSide: extra && extra.side, state: null, extra: extra || null
    };
    // depth scaling (the kit keeps a maxHp that is already >= its own tier scaling)
    var dif = AD.difficulty(y / TILE, e.tier);
    e.hp = e.maxHp = (extra && extra.hp) ? extra.hp : Math.max(1, Math.round((def.hp || 1) * dif.hp * (1 + 0.5 * e.tier)));
    if (def.init) {
      try { def.init(e, G); } catch (err) { if (AD.reportError) AD.reportError(err, 'init ' + type); return null; }
    }
    if (!e.maxHp) e.maxHp = e.hp;
    G.enemies.push(e);
    return e;
  }

  function spawnPickup(type, x, y, extra) {
    if (!AD.Pickups || !G) return null;
    var pk = AD.Pickups.create(type, x, y, G);
    if (extra) {
      if (extra.vx) pk.vx = extra.vx;
      if (extra.vy) pk.vy = extra.vy;
      if (extra.id !== undefined && extra.id !== null) pk.id = extra.id;
      if (extra.text) pk.text = extra.text;
      if (extra.sealed) pk.sealed = true;
    }
    G.pickups.push(pk);
    return pk;
  }

  function spawnEnemyShot(x, y, vx, vy, o) {
    if (!G || G.eshots.length > 140) return null;
    o = o || {};
    var sm = G.shotMult || 1;
    var s = { x: x, y: y, vx: vx * sm, vy: vy * sm, r: o.r || 2, color: o.color || '#ff5ad0', life: o.life || 4,
      dmg: o.dmg || 1, sprite: o.sprite || null, dead: false, t: 0 };
    G.eshots.push(s);
    return s;
  }

  function addPearls(n) {
    var v = n * (G.stats.pearlMult || 1) + G.pearlFrac;
    var whole = Math.floor(v);
    G.pearlFrac = v - whole;
    G.pearls += whole;
    G.pearlStreak++;
    G.pearlStreakT = 0.6;
    sfx('pearl', { pitch: 1 + Math.min(12, G.pearlStreak) * 0.06 });
  }

  function addAir(n) {
    var p = G.player;
    p.o2 = Math.min(p.stats.maxO2, p.o2 + n + (p.stats.airBonus || 0));
    G.drownT = 0;
  }

  function addHull(n) {
    var p = G.player;
    if (p.hull >= p.stats.maxHull) return false;
    p.hull = Math.min(p.stats.maxHull, p.hull + n);
    return true;
  }

  function damagePlayer(amount, fromX, fromY) {
    var p = G && G.player;
    if (!p || !p.alive || G.state !== 'play' || p.iframes > 0) return false;
    if (AD.Player.absorbHit(p, G)) return false;
    p.hull -= amount || 1;
    p.iframes = p.stats.iframes;
    var dx = p.x - (fromX === undefined ? p.x : fromX), dy = p.y - (fromY === undefined ? p.y - 1 : fromY);
    var d = Math.sqrt(dx * dx + dy * dy) || 1;
    p.vx += dx / d * 120;
    p.vy += dy / d * 120;
    AD.Player.onHurt(p, G);
    fx('shake', 4, 0.3);
    fx('flash', '#ff2040', 0.18, 0.3);
    fx('hitstop', 0.07);
    fx('burst', p.x, p.y, { count: 12, colors: ['#ff6a5a', '#ffd0a0', '#ffffff'], speed: 90, life: 0.4, size: 1 });
    sfx('hurt');
    G.hurtT = 0.45;
    G.chain = 0;
    if (p.hull <= 0) die('hull');
    return true;
  }

  function drownHit() {
    var p = G.player;
    p.hull -= 1;
    AD.Player.onHurt(p, G);
    fx('shake', 3, 0.25);
    fx('flash', '#2040ff', 0.2, 0.25);
    fx('bubbles', p.x, p.y, 10, 6);
    sfx('drown');
    G.hurtT = 0.45;
    if (G.hint === null || G.hint === undefined) { G.hint = 'OUT OF AIR!'; G.hint2 = 'FIND BUBBLES FAST'; G.hintT = 2.5; }
    if (p.hull <= 0) die('air');
  }

  function enemyColor(e) { return (e.def && e.def.color) || '#ffb347'; }

  function killEnemy(e) {
    if (e.dead) return;
    e.dead = true;
    if (e.def.onDeath) { try { e.def.onDeath(e, G); } catch (err) { if (AD.reportError) AD.reportError(err, 'onDeath ' + e.type); } }
    G.kills++;
    G.chain++;
    G.chainT = 2.2;
    var pr = e.def.pearls || [1, 2];
    var n = G.rng.int(pr[0], pr[1]);
    if (G.chain >= 3) {
      n += Math.min(10, G.chain - 2);
      fx('text', e.x, e.y - 12, 'x' + G.chain + ' CHAIN!', '#ffe066', {});
    }
    for (var i = 0; i < n; i++) {
      spawnPickup('pearl', e.x, e.y, { vx: (Math.random() - 0.5) * 90, vy: -10 - Math.random() * 60 });
    }
    if (AD.fx && AD.fx.explosion) AD.fx.explosion(e.x, e.y, U.clamp((e.w || 10) / 10, 0.8, 2.5), enemyColor(e));
    else fx('burst', e.x, e.y, { count: 14, colors: ['#ffffff', enemyColor(e)], speed: 70, life: 0.4, size: 1 });
    fx('hitstop', 0.025);
    fx('shake', 1.5, 0.1);
    sfx('explode', { vol: 0.6 });
  }

  function hurtEnemy(e, dmg, fromX, fromY) {
    if (!e || e.dead || !G) return false;
    var before = e.hp;
    e.hp -= dmg;
    var ok = true;
    if (e.def.onHit) { try { ok = e.def.onHit(e, dmg, G); } catch (err) { if (AD.reportError) AD.reportError(err, 'onHit ' + e.type); } }
    if (ok === false) { if (e.hp < before) e.hp = before; return false; }
    if (!(e.flash > 0.02)) e.flash = 0.1;
    if (fromX !== undefined && (e.def.place || 'swim') === 'swim' && !e.def.heavy && G.world) {
      var a = Math.atan2(e.y - fromY, e.x - fromX);
      G.world.moveRect(e, Math.cos(a) * 2, Math.sin(a) * 2);
    }
    fx('burst', e.x, e.y, { count: 4, colors: ['#ffffff', '#ffe9a8'], speed: 50, life: 0.2, size: 1 });
    sfx('hit', { pitch: 0.9 + Math.random() * 0.3 });
    if (e.hp <= 0) killEnemy(e);
    return true;
  }

  function applyUpgrade(id, silent) {
    var u = AD.upgradeById(id), p = G.player;
    if (!u) return;
    if (!u.noLevel) G.runLevels[id] = (G.runLevels[id] || 0) + 1;
    G.stats = AD.computeStats(saveData(), G.runLevels);
    AD.Player.applyStats(p, G.stats);
    if (u.onPick) u.onPick(p, G);
    if (!silent) {
      sfx('upgrade');
      fx('burst', p.x, p.y, { count: 22, colors: ['#ffe066', '#ffffff', '#6fd6ff'], speed: 85, life: 0.55, size: 1, glow: true });
      fx('text', p.x, p.y - 16, u.name.toUpperCase(), '#ffe066', {});
    }
  }

  // ------------------------------------------------------------------ run flow
  function die(cause) {
    if (G.state === 'dying') return;
    var p = G.player;
    G.state = 'dying';
    G.cause = cause;
    G.dyingT = 1.6;
    G.dieX = p.x; G.dieY = p.y;
    AD.input.joystickEnabled = false;
    fx('shake', 6, 0.6);
    fx('flash', '#ffffff', 0.25, 0.6);
    fx('hitstop', 0.12);
    sfx('implode');
  }

  function implode() {
    var p = G.player;
    p.alive = false;
    var skin = AD.skinById(p.skin), body = (skin.palette && skin.palette.b) || '#ffc83d';
    if (AD.fx && AD.fx.explosion) AD.fx.explosion(p.x, p.y, 2.5, '#ff8a3a');
    fx('debris', p.x, p.y, body, 16);
    fx('bubbles', p.x, p.y, 24, 10);
    fx('shake', 7, 0.5);
  }

  function endRun() {
    var sd = saveData();
    var depth = Math.floor(G.maxDepthM);
    var prevBest = sd.bestDepth || 0;
    var newRecord = depth > prevBest;
    if (G.debugRun) {                       // test runs started deep (AD.debug.startAt) never touch the save
      var tr = { depth: depth, pearls: G.pearls, kills: G.kills, cause: G.cause, newRecord: false, best: prevBest,
        zoneName: G.zoneName + ' (TEST RUN)', zoneIndex: G.zoneIndex, tier: G.tier, logs: 0, totalPearls: sd.pearls || 0, time: G.time, bosses: G.bossesBeaten };
      AD.emit('run:end', tr);
      AD.setScene(AD.scenes.gameover ? 'gameover' : 'title', tr);
      return;
    }
    sd.pearls = (sd.pearls || 0) + G.pearls;
    sd.totalPearls = (sd.totalPearls || 0) + G.pearls;
    sd.bestDepth = Math.max(prevBest, depth);
    sd.runs = (sd.runs || 0) + 1;
    sd.totalKills = (sd.totalKills || 0) + G.kills;
    sd.deepestZone = Math.max(sd.deepestZone || 0, G.zoneIndex + G.tier * 6);
    if (G.tutorial) sd.seenTutorial = true;
    if (AD.save && AD.save.write) AD.save.write();
    var result = {
      depth: depth, pearls: G.pearls, kills: G.kills, cause: G.cause, newRecord: newRecord && depth > 0,
      best: sd.bestDepth, prevBest: prevBest, zoneName: G.zoneName, zoneIndex: G.zoneIndex, tier: G.tier,
      logs: G.logsFound.length, totalPearls: sd.pearls, time: G.time, bosses: G.bossesBeaten
    };
    AD.emit('run:end', result);
    AD.setScene(AD.scenes.gameover ? 'gameover' : (AD.scenes.title ? 'title' : 'game'), result);
  }

  function enterGate(g) {
    var p = G.player;
    AD.Player.onZone(p);
    var z = AD.zoneAt(g.y / TILE + 0.5);
    if (AD.hud) AD.hud.banner(z.name, U.fmtInt(Math.round(g.y / TILE)) + ' m');
    sfx('gate');
    fx('flash', '#bff6ff', 0.25, 0.25);
    AD.emit('zone:enter', { index: z.index, tier: z.tier, name: z.name, depthM: g.y / TILE });
    openPick('NEW ZONE!');
  }

  function openPick(title) {
    var p = G.player;
    var ch = AD.rollUpgradeChoices(G.rng, G.runLevels, { hull: p.hull, maxHull: p.stats.maxHull });
    if (!ch.length) return;
    G.choices = ch;
    G.pickTitle = title || 'NEW ZONE!';
    G.pickSel = 0;
    G.pickT = 0;
    G.state = 'pick';
    AD.input.joystickEnabled = false;
    duck(true);
  }

  // ------------------------------------------------------------------ boss arenas (every 1000 m)
  function startBoss(ar) {
    ar.started = true;
    var type = AD.bossForLevel ? AD.bossForLevel(ar.k) : null;
    var info = type && AD.BOSS_INFO ? AD.BOSS_INFO[type] : null;
    var e = null;
    if (type && info && AD.ENEMIES && AD.ENEMIES[type]) {
      var hp = Math.round(info.hp * (1 + 0.45 * (ar.k - 1)));
      e = spawnEnemy(type, ar.x, ar.y, { level: ar.k, hp: hp, arenaTop: ar.top, arenaBottom: ar.bottom, tier: 0, boss: true });
    }
    if (!e) { ar.done = true; G.world.setDoor(ar.k, 'bottom', false); return; }
    G.world.setDoor(ar.k, 'top', true);
    G.boss = e;
    G.bossArena = ar;
    G.bossBubbleT = 4;
    if (AD.hud) AD.hud.banner(info.name, 'BOSS INCOMING!  LEVEL ' + ar.k);
    fx('shake', 5, 0.6);
    fx('flash', '#ff2040', 0.3, 0.3);
    sfx('zone', { pitch: 0.6 });
    music('boss');
    AD.emit('boss:start', { type: type, level: ar.k });
  }

  function updateBoss(dt) {
    var ar = G.bossArena, b = G.boss;
    if (!ar) return;
    if (!b || b.dead) { bossDefeated(); return; }
    G.bossBubbleT -= dt;
    if (G.bossBubbleT <= 0) {
      G.bossBubbleT = 6.5;
      var bx = 30 + G.rng.range(0, 180), by = ar.top + 40 + G.rng.range(0, ar.bottom - ar.top - 80);
      if (!G.world.isSolidAt(bx, by)) spawnPickup(G.rng.chance(0.25) ? 'airpocket' : 'bubble', bx, by);
    }
  }

  function bossDefeated() {
    var ar = G.bossArena, p = G.player, i;
    ar.done = true;
    G.world.setDoor(ar.k, 'top', false);
    G.world.setDoor(ar.k, 'bottom', false);
    for (i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i];
      if (!e.dead && e.y > ar.top - 16 && e.y < ar.bottom + 16) hurtEnemy(e, 9999);
    }
    for (i = 0; i < 6; i++) {
      var ex = 30 + G.rng.range(0, 180), ey = ar.bottom - 4;
      if (AD.fx && AD.fx.explosion) AD.fx.explosion(ex, ey, 2, '#ffcc33');
    }
    p.hull = Math.min(p.stats.maxHull, p.hull + 1);
    fx('shake', 8, 0.8);
    fx('flash', '#ffffff', 0.35, 0.5);
    sfx('record');
    if (AD.hud) AD.hud.banner('BOSS DEFEATED!', '+1 HULL  -  THE WAY DOWN IS OPEN');
    G.bossesBeaten++;
    G.boss = null;
    G.bossArena = null;
    G.pendingPickT = 1.4;
    music(G.zoneIndex);
    AD.emit('boss:defeated', { level: ar.k });
  }

  function choose(i) {
    if (!G.choices || i < 0 || i >= G.choices.length) return;
    applyUpgrade(G.choices[i], false);
    G.choices = null;
    G.state = 'play';
    G.player.iframes = Math.max(G.player.iframes, 1.0);
    AD.input.joystickEnabled = true;
    duck(false);
  }

  function setPaused(on) {
    if (on && G.state === 'play') { G.state = 'pause'; AD.input.joystickEnabled = false; duck(true); sfx('click'); }
    else if (!on && G.state === 'pause') { G.state = 'play'; AD.input.joystickEnabled = true; duck(false); sfx('back'); }
  }

  function quitRun() {
    G.cause = 'quit';
    endRun();
  }

  // ------------------------------------------------------------------ per-frame systems
  function updateCamera(dt, snap) {
    var v = AD.view, p = G.player;
    var target = (G.state === 'dying' ? G.dieY : p.y) - v.h * 0.35;
    var ar = G.bossArena;
    if (ar && !ar.done && G.state !== 'dying') target = (ar.top + ar.bottom) / 2 - v.h / 2 - 10;
    if (snap) AD.cam.y = target;
    else AD.cam.y += (target - AD.cam.y) * Math.min(1, dt * 5);
    AD.cam.y = Math.max(AD.cam.y, -v.h * 0.42);
  }

  function handleSpawns() {
    var list = G.world.popSpawns();
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (s.kind === 'enemy') spawnEnemy(s.type, s.x, s.y, s);
      else if (s.kind === 'pickup') spawnPickup(s.type, s.x, s.y, s);
      else if (s.kind === 'log') {
        var have = AD.save && AD.save.hasLog ? AD.save.hasLog(s.id) : false;
        if (!have) spawnPickup('log', s.x, s.y, { id: s.id });
      } else if (s.kind === 'echo') spawnPickup('echo', s.x, s.y, { text: s.text });
      else if (s.kind === 'gate') G.gates.push({ y: s.y, zoneIndex: s.zoneIndex, tier: s.tier, name: s.name, passed: false });
      else if (s.kind === 'boss') G.arenas.push({ k: s.k, top: s.top, bottom: s.bottom, x: s.x, y: s.y, started: false, done: false });
    }
  }

  function overlapP(p, e) {
    return Math.abs(p.x - e.x) * 2 < p.w + e.w - 2 && Math.abs(p.y - e.y) * 2 < p.h + e.h - 2;
  }

  function updateEnemies(dt) {
    var p = G.player, camY = AD.cam.y, v = AD.view, list = G.enemies, i;
    for (i = 0; i < list.length; i++) {
      var e = list[i];
      if (e.dead) continue;
      if (e.y < camY - 220) { e.dead = true; e.gone = true; continue; }
      if (e.y > camY + v.h + 420) continue;           // asleep far below
      e.t += dt;
      try { if (e.def.update) e.def.update(e, dt, G); }
      catch (err) { if (AD.reportError) AD.reportError(err, 'enemy ' + e.type); e.dead = true; continue; }
      if (!e.def.selfMove) {
        e.x += e.vx * dt; e.y += e.vy * dt;
        if (e.flash > 0) e.flash -= dt;
      }
      if (!e.dead && e.def.contact !== false && !e.def.customContact && p.alive && p.iframes <= 0 && overlapP(p, e)) {
        damagePlayer(e.def.dmg || 1, e.x, e.y);
      }
      if (!e.dead && e.hp <= 0) killEnemy(e);
    }
    var n = 0;
    for (i = 0; i < list.length; i++) if (!list[i].dead) list[n++] = list[i];
    list.length = n;
  }

  function updateEShots(dt) {
    var p = G.player, list = G.eshots, i;
    for (i = 0; i < list.length; i++) {
      var s = list[i];
      if (s.dead) continue;
      s.t += dt;
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.life <= 0) { s.dead = true; continue; }
      if (G.world.isSolidAt(s.x, s.y)) {
        s.dead = true;
        fx('burst', s.x, s.y, { count: 4, colors: [s.color, '#ffffff'], speed: 30, life: 0.2, size: 1 });
        continue;
      }
      if (p.alive && p.iframes <= 0) {
        var ddx = Math.max(Math.abs(s.x - p.x) - p.w / 2, 0), ddy = Math.max(Math.abs(s.y - p.y) - p.h / 2, 0);
        if (ddx * ddx + ddy * ddy < s.r * s.r) {
          s.dead = true;
          damagePlayer(s.dmg, s.x - s.vx * 0.05, s.y - s.vy * 0.05);
        }
      }
    }
    var n = 0;
    for (i = 0; i < list.length; i++) if (!list[i].dead) list[n++] = list[i];
    list.length = n;
  }

  function updatePickups(dt) {
    var camY = AD.cam.y, list = G.pickups, i;
    for (i = 0; i < list.length; i++) {
      var pk = list[i];
      if (pk.dead) continue;
      if (pk.y < camY - 260) { pk.dead = true; continue; }
      AD.Pickups.update(pk, dt, G);
    }
    var n = 0;
    for (i = 0; i < list.length; i++) if (!list[i].dead) list[n++] = list[i];
    list.length = n;
  }

  function updateTutorial(dt) {
    if (G.hintT > 0) { G.hintT -= dt; if (G.hintT <= 0) { G.hint = null; G.hint2 = null; } }
    if (!G.tutorial) return;
    var j = AD.input.joy;
    if (G.tutStage === 0) {
      G.hint = (AD.input.fixedActive && AD.input.fixedActive()) ? 'HOLD THE STICK TO STEER' : 'DRAG ANYWHERE TO STEER';
      G.hint2 = 'SWIM DOWN - DEEPER = MORE POINTS';
      if (j && j.mag > 0.3) G.movedT += dt;
      if (G.movedT > 1.4) { G.tutStage = 1; G.hint = 'YOUR SUB FIRES BY ITSELF!'; G.hint2 = 'JUST DODGE AND DIVE'; G.hintT = 3.2; }
    } else if (G.tutStage === 1 && G.hintT <= 0) {
      G.tutStage = 2;
    } else if (G.tutStage === 2 && G.player.o2 < G.player.stats.maxO2 * 0.55) {
      G.tutStage = 3; G.hint = 'AIR IS RUNNING OUT!'; G.hint2 = 'GRAB BUBBLES ON THE WAY DOWN'; G.hintT = 4;
    }
  }

  function updatePlay(dt) {
    var p = G.player, v = AD.view;
    G.time += dt;
    AD.Player.update(p, dt, G);
    AD.Player.updateShots(G, dt);

    G.depthM = Math.max(0, p.y / TILE);
    if (G.depthM > G.maxDepthM) G.maxDepthM = G.depthM;
    var z = AD.zoneAt(G.depthM);
    if (z.index !== G.zoneIndex || z.tier !== G.tier) {
      G.zoneIndex = z.index; G.tier = z.tier;
      if (!G.bossArena) music(z.index);
    }
    G.zoneName = z.name;
    var dif = AD.difficulty(G.depthM, G.tier);
    G.speedMult = dif.speed; G.shotMult = dif.shot; G.rateMult = dif.rate;
    if (!G.recordShown && G.bestAtStart >= 10 && G.depthM > G.bestAtStart) {
      G.recordShown = true;
      fx('text', p.x, p.y - 18, 'NEW RECORD!', '#7dff9a', { big: true });
      fx('burst', p.x, p.y, { count: 30, colors: ['#7dff9a', '#ffe066', '#ffffff'], speed: 100, life: 0.7, size: 1, glow: true });
      sfx('record');
    }

    updateCamera(dt, false);
    G.world.ensure(AD.cam.y - 64, AD.cam.y + v.h + 96);
    G.world.prune(AD.cam.y - 320);
    handleSpawns();

    for (var i = 0; i < G.gates.length; i++) {
      var g = G.gates[i];
      if (!g.passed && p.y > g.y) {
        g.passed = true;
        enterGate(g);
        if (G.state !== 'play') return;
      }
    }

    // boss arenas
    for (var ai = 0; ai < G.arenas.length; ai++) {
      var ar = G.arenas[ai];
      if (ar.started) continue;
      if (p.y > ar.bottom) { ar.started = ar.done = true; G.world.setDoor(ar.k, 'bottom', false); }  // already below (debug starts)
      else if (p.y > ar.top + 56) startBoss(ar);
    }
    if (G.bossArena) updateBoss(dt);
    if (G.pendingPickT > 0) {
      G.pendingPickT -= dt;
      if (G.pendingPickT <= 0) { openPick('BOSS DEFEATED!'); if (G.state !== 'play') return; }
    }

    // oxygen
    var drain = p.stats.o2Drain * dif.air;
    if (G.depthM > 2) p.o2 = Math.max(0, p.o2 - drain * dt);
    if (p.o2 <= 0) {
      G.drownT += dt;
      if (G.drownT >= 2) { G.drownT = 0; drownHit(); if (G.state !== 'play') return; }
    } else G.drownT = 0;
    if (p.o2 < p.stats.maxO2 * 0.25) {
      G.lowAirT -= dt;
      if (G.lowAirT <= 0) { G.lowAirT = 1.2; sfx('lowair'); }
    } else G.lowAirT = 0;

    updateEnemies(dt);
    updateEShots(dt);
    updatePickups(dt);
    if (G.chainT > 0) { G.chainT -= dt; if (G.chainT <= 0) G.chain = 0; }
    if (G.pearlStreakT > 0) { G.pearlStreakT -= dt; if (G.pearlStreakT <= 0) G.pearlStreak = 0; }
    if (G.hurtT > 0) G.hurtT -= dt;
    updateTutorial(dt);
    if (AD.fx) AD.fx.update(dt);
  }

  // upgrade pick cards (canvas coords)
  function cardRects() {
    var v = AD.view, h = 50, gap = 8, w = 216;
    var top = Math.round(v.h * 0.5 - (3 * h + 2 * gap) / 2 + 8);
    var out = [];
    for (var i = 0; i < 3; i++) out.push({ x: v.ox + 12, y: top + i * (h + gap), w: w, h: h });
    return out;
  }

  function updatePick(dt) {
    G.pickT += dt;
    if (AD.fx) AD.fx.update(dt * 0.3);
    var I = AD.input, n = G.choices ? G.choices.length : 0;
    if (G.pickT < 0.35 || !n) return;
    var keys = ['Digit1', 'Digit2', 'Digit3'];
    for (var k = 0; k < n; k++) if (I.keysPressed.has(keys[k])) { choose(k); return; }
    if (I.keysPressed.has('ArrowUp') || I.keysPressed.has('KeyW')) G.pickSel = (G.pickSel + n - 1) % n;
    if (I.keysPressed.has('ArrowDown') || I.keysPressed.has('KeyS')) G.pickSel = (G.pickSel + 1) % n;
    if (I.keysPressed.has('Enter') || I.keysPressed.has('Space')) { choose(G.pickSel); return; }
    var rects = cardRects();
    for (var i = 0; i < n; i++) if (I.consumeTap(rects[i])) { choose(i); return; }
  }

  // ------------------------------------------------------------------ scene
  var S = {};

  S.enter = function (params) {
    params = params || {};
    var sd = saveData();
    var seed = (params.seed >>> 0) || ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0);
    G = AD.game = {
      seed: seed, rng: AD.RNG(AD.hash(seed, 77)), world: new AD.World(seed),
      enemies: [], pickups: [], shots: [], eshots: [], gates: [],
      time: 0, depthM: 0, maxDepthM: 0, zoneIndex: 0, tier: 0, zoneName: AD.ZONES[0].name,
      runLevels: {}, pearls: 0, pearlFrac: 0, kills: 0, logsFound: [], state: 'play',
      choices: null, pickSel: 0, pickT: 0, speedMult: 1, chain: 0, chainT: 0, pearlStreak: 0, pearlStreakT: 0,
      drownT: 0, lowAirT: 0, hurtT: 0, dyingT: 0, cause: null, recordShown: false,
      bestAtStart: sd.bestDepth || 0, tutorial: !sd.seenTutorial, tutStage: 0, movedT: 0,
      hint: null, hint2: null, hintT: 0,
      arenas: [], boss: null, bossArena: null, bossBubbleT: 0, pendingPickT: 0, bossesBeaten: 0, pickTitle: null,
      shotMult: 1, rateMult: 1,
      damagePlayer: damagePlayer, hurtEnemy: hurtEnemy, spawnEnemyShot: spawnEnemyShot, spawnEnemy: spawnEnemy,
      spawnPickup: spawnPickup, addPearls: addPearls, addAir: addAir, addHull: addHull
    };
    G.stats = AD.computeStats(sd, G.runLevels);
    G.player = AD.Player.create(G);
    if (AD.fx && AD.fx.clear) AD.fx.clear();
    if (AD.hud && AD.hud.reset) AD.hud.reset();
    if (G.stats.starter > 0) {
      var ch = AD.rollUpgradeChoices(G.rng, G.runLevels, { hull: G.player.hull, maxHull: G.player.stats.maxHull });
      if (ch.length) {
        applyUpgrade(ch[0], true);
        if (AD.hud) AD.hud.toast('STARTER KIT', AD.upgradeById(ch[0]).name + ' - ' + AD.upgradeById(ch[0]).desc, '#ffe066');
      }
    }
    var sub = AD.skinById(sd.skins && sd.skins.equipped);
    if (sub && sub.power && AD.hud) AD.hud.toast('SUB POWER: ' + sub.power.name.toUpperCase(), sub.power.desc, '#7dff9a');
    G.debugRun = !!params.startDepthM;
    if (params.startDepthM) { // debug / test hook
      G.player.y = params.startDepthM * TILE;
      G.world.ensure(G.player.y - 300, G.player.y + 300);
      var row = Math.floor(G.player.y / TILE), pr = G.world.profile(row);
      G.player.x = pr.pc * TILE;
      var keep = G.world.popSpawns().filter(function (s) {   // keep boss arenas + gates below the start
        return (s.kind === 'boss' && s.bottom > G.player.y) || (s.kind === 'gate' && s.y > G.player.y + 200);
      });
      G.world.queue = keep;
      G.gates.length = 0;
      G.bestAtStart = 0;
    }
    updateCamera(0, true);
    AD.input.joystickEnabled = true;
    AD.input.blockRects = [AD.hud ? AD.hud.pauseRect() : { x: 0, y: 0, w: 0, h: 0 }];
    if (AD.hud) AD.hud.banner(AD.zoneAt(G.player.y / TILE).name, 'HOW DEEP CAN YOU GO?');
    music(0);
    duck(false);
    AD.emit('run:start', { seed: seed });
  };

  S.exit = function () {
    AD.input.joystickEnabled = false;
    AD.input.blockRects = [];
    duck(false);
  };

  S.update = function (dt) {
    if (!G) return;
    var I = AD.input;
    if (AD.hud) I.blockRects[0] = AD.hud.pauseRect();
    if (G.state === 'play') {
      if (I.keysPressed.has('Escape') || I.keysPressed.has('KeyP')) {
        I.keysPressed['delete']('Escape'); I.keysPressed['delete']('KeyP');
        setPaused(true); return;
      }
      if (AD.hud && I.consumeTap(AD.hud.pauseRect())) { setPaused(true); return; }
      if (AD.fx && AD.fx.frozen > 0) return;    // hit-stop
      updatePlay(dt);
    } else if (G.state === 'pick') {
      updatePick(dt);
    } else if (G.state === 'pause') {
      if (I.keysPressed.has('Escape') || I.keysPressed.has('KeyP')) {
        I.keysPressed['delete']('Escape'); I.keysPressed['delete']('KeyP');
        setPaused(false);
      }
    } else if (G.state === 'dying') {
      var before = G.dyingT;
      G.dyingT -= dt;
      if (before > 1.0 && G.dyingT <= 1.0) implode();
      if (AD.fx) AD.fx.update(dt);
      updatePickups(dt);
      updateCamera(dt, false);
      if (G.dyingT <= 0) endRun();
    }
  };

  function drawEShots(ctx) {
    var list = G.eshots;
    for (var i = 0; i < list.length; i++) {
      var s = list[i], x = Math.round(s.x), y = Math.round(s.y), r = s.r;
      if (s.sprite && AD.sprites.has(s.sprite)) { AD.sprites.draw(ctx, s.sprite, Math.floor(s.t * 8), x, y); continue; }
      ctx.fillStyle = '#10141c';
      ctx.fillRect(x - r - 1, y - r, r * 2 + 3, r * 2 + 1);
      ctx.fillRect(x - r, y - r - 1, r * 2 + 1, r * 2 + 3);
      ctx.fillStyle = s.color;
      ctx.fillRect(x - r, y - r + 1, r * 2 + 1, r * 2 - 1);
      ctx.fillRect(x - r + 1, y - r, r * 2 - 1, r * 2 + 1);
      ctx.fillStyle = Math.floor(s.t * 12) % 2 ? '#ffffff' : U.mixColor(s.color, '#ffffff', 0.6);
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  }

  function drawDying(ctx) {
    if (G.dyingT <= 1.0) return;
    var k = (1.6 - G.dyingT) / 0.6;
    var p = G.player, skin = AD.skinById(p.skin);
    var jx = Math.round((Math.random() - 0.5) * 3 * k), jy = Math.round((Math.random() - 0.5) * 3 * k);
    var opts = { palette: skin.palette, key: 'skin_' + skin.id, flipX: p.facing < 0, scale: 1 - 0.3 * k };
    if (Math.floor(k * 14) % 2 === 0) opts.white = true;
    AD.sprites.draw(ctx, 'sub', 0, G.dieX + jx, G.dieY + jy, opts);
  }

  function drawPick(ctx) {
    var v = AD.view, t = AD.time || 0, rects = cardRects(), n = G.choices ? G.choices.length : 0;
    var k = U.clamp(G.pickT / 0.3, 0, 1);
    if (AD.ui && AD.ui.overlay) AD.ui.overlay(ctx, 0.6 * k, '#02070d');
    else { ctx.globalAlpha = 0.6 * k; ctx.fillStyle = '#02070d'; ctx.fillRect(0, 0, v.w, v.h); ctx.globalAlpha = 1; }
    var cx = v.ox + 120;
    txt(ctx, G.pickTitle || 'NEW ZONE!', cx, rects[0].y - 40, { color: '#9fe8fa', align: 'center', outline: '#02070d' });
    txt(ctx, 'CHOOSE AN UPGRADE', cx, rects[0].y - 28, { color: '#ffe066', scale: 2, align: 'center', outline: '#3a2600' });
    for (var i = 0; i < n; i++) {
      var id = G.choices[i], u = AD.upgradeById(id), r = rects[i];
      var slide = Math.round((1 - U.easeOutBack(U.clamp((G.pickT - i * 0.07) / 0.35, 0, 1))) * 60);
      var rr = { x: r.x + slide, y: r.y, w: r.w, h: r.h };
      var pressed = AD.ui && AD.ui.pressed && AD.ui.pressed(r);
      var sel = i === G.pickSel && AD.input.lastType === 'key';
      if (sel) { ctx.fillStyle = '#ffe066'; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 6); ctx.fillRect(rr.x - 2, rr.y - 2, rr.w + 4, rr.h + 4); ctx.globalAlpha = 1; }
      var inner = AD.ui.panel(ctx, { x: rr.x, y: rr.y + (pressed ? 1 : 0), w: rr.w, h: rr.h }, { style: 'dark' });
      AD.sprites.draw(ctx, u.icon, 0, inner.x + 11, inner.y + 13, { scale: 2 });
      txt(ctx, u.name.toUpperCase(), inner.x + 28, inner.y + 2, { color: '#ffffff', shadow: '#02070d' });
      var lv = AD.upgradeLevelText(id, G.runLevels);
      if (lv) txt(ctx, lv, inner.x + inner.w, inner.y + 2, { color: '#ffe066', align: 'right' });
      var lines = AD.font.wrap(u.desc, inner.w - 30, 1).slice(0, 2);
      for (var l = 0; l < lines.length; l++) txt(ctx, lines[l], inner.x + 28, inner.y + 14 + l * 10, { color: '#9fc4dc' });
      txt(ctx, String(i + 1), inner.x - 2, inner.y + inner.h - 7, { color: '#4f84a8' });
    }
    txt(ctx, 'TAP A CARD', cx, rects[2].y + rects[2].h + 10, { color: '#8fb3c8', align: 'center', alpha: 0.6 + 0.4 * Math.sin(t * 4) });
  }

  function drawPause(ctx) {
    var v = AD.view, cx = v.ox + 120;
    if (AD.ui.overlay) AD.ui.overlay(ctx, 0.65, '#02070d');
    var h = 150, y = Math.round(v.h / 2 - h / 2);
    var inner = AD.ui.panel(ctx, { x: v.ox + 30, y: y, w: 180, h: h }, { style: 'dark', title: 'PAUSED' });
    txt(ctx, U.fmtInt(Math.floor(G.depthM)) + 'm', cx, inner.y + 4, { color: '#ffffff', scale: 2, align: 'center', outline: '#02070d' });
    txt(ctx, G.zoneName, cx, inner.y + 22, { color: '#9fe8fa', align: 'center' });
    if (AD.ui.button(ctx, { x: v.ox + 50, y: inner.y + 38, w: 140, h: 30 }, 'RESUME', { style: 'primary', key: 'Enter', scale: 2 })) setPaused(false);
    if (AD.ui.button(ctx, { x: v.ox + 50, y: inner.y + 76, w: 140, h: 24 }, 'END DIVE', { style: 'danger' })) quitRun();
  }

  S.draw = function (ctx) {
    if (!G) return;
    var v = AD.view, camY = AD.cam.y, t = AD.time || 0, p = G.player, i;
    AD.drawBackdrop(ctx, camY, t);

    var sx = AD.fx ? (AD.fx.shakeX || 0) : 0, sy = AD.fx ? (AD.fx.shakeY || 0) : 0;
    ctx.save();
    ctx.translate(Math.round(v.ox + sx), Math.round(-camY + sy));
    ctx.beginPath();
    ctx.rect(-sx, camY - sy - 2, 240, v.h + 4);
    ctx.clip();
    G.world.drawBack(ctx, camY, v.h);
    G.world.drawTiles(ctx, camY, v.h);
    if (AD.hud && AD.hud.drawWorld) AD.hud.drawWorld(ctx, G);
    for (i = 0; i < G.pickups.length; i++) {
      var pk = G.pickups[i];
      if (pk.y > camY - 20 && pk.y < camY + v.h + 20) AD.Pickups.draw(ctx, pk, G);
    }
    for (i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i];
      if (e.dead || !e.def.draw || e.y < camY - 60 || e.y > camY + v.h + 60) continue;
      try { e.def.draw(ctx, e, G); } catch (err) { if (AD.reportError) AD.reportError(err, 'draw ' + e.type); e.dead = true; }
    }
    AD.Player.drawShots(ctx, G);
    drawEShots(ctx);
    if (G.state === 'dying') drawDying(ctx);
    else AD.Player.draw(ctx, p, G);
    if (AD.fx) AD.fx.draw(ctx);
    G.world.drawFront(ctx, camY, v.h);
    ctx.restore();

    // lighting (light.js, step 6)
    if (AD.light && AD.light.begin && AD.light.render) {
      AD.light.begin(AD.zoneDark ? AD.zoneDark(G.depthM) : 0, '#000814');
      AD.Player.addLights(p, G);
      for (i = 0; i < G.enemies.length; i++) { var le = G.enemies[i]; if (!le.dead && le.def.light) le.def.light(le, G); }
      for (i = 0; i < G.pickups.length; i++) AD.Pickups.addLights(G.pickups[i], G);
      for (i = 0; i < G.eshots.length; i++) AD.light.glow(G.eshots[i].x, G.eshots[i].y, 7, G.eshots[i].color, 0.6);
      if (G.world.addLights) G.world.addLights(camY, v.h);
      AD.light.render(ctx);
    }

    drawSidePanels(ctx);
    if (AD.hud) AD.hud.draw(ctx, G);
    if (G.state === 'pick') drawPick(ctx);
    else if (G.state === 'pause') drawPause(ctx);
    if (AD.fx && AD.fx.drawScreen) AD.fx.drawScreen(ctx);
    if (G.state === 'play') AD.input.drawJoystick(ctx);
  };

  AD.scenes.game = S;

  // pause automatically when the app goes to the background
  AD.on('app:hidden', function () { if (AD.sceneName === 'game' && G && G.state === 'play') setPaused(true); });

  AD.debug = AD.debug || {};
  AD.debug.startAt = function (m) { AD.setScene('game', { startDepthM: m }); };
})(window.AD = window.AD || {});
