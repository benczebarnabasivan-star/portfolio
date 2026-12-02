/* ABYSS DIVER - pickups.js
 * Collectibles: pearl (+1), bigpearl (+5), bubble (+22 air), airpocket (+55 air), repair (+1 hull),
 * chest (breakable by torpedoes or ramming -> pearl fountain), log (story recorder), echo (endless fragment).
 * Pearls are pulled by the magnet; dropped pearls fly out with velocity and settle.
 */
(function (AD) {
  'use strict';

  var U = AD.util;

  function fx(name, a, b, c, d, e) { if (AD.fx && typeof AD.fx[name] === 'function') return AD.fx[name](a, b, c, d, e); }
  function sfx(name, o) { if (AD.audio && AD.audio.sfx) AD.audio.sfx(name, o); }

  // ------------------------------------------------------------------ sprites
  var PEARL_PAL = { a: '#3e3350', b: '#f3ecfb', w: '#ffffff', c: '#c5b6dd', d: '#9a88b8' };
  var BIG_PAL = { a: '#4a2a40', b: '#ffd6ec', w: '#ffffff', c: '#f0a8cc', d: '#c0709a' };
  var KIT_PAL = { o: '#10141c', S: '#8d9aa8', s: '#c9d4de', r: '#e8483b', R: '#a82828', w: '#ffffff' };
  var CHEST_PAL = { o: '#1a0d05', b: '#8a4a22', B: '#5a2e14', l: '#b86a34', g: '#ffcc33', G: '#c08a10', k: '#1a0d05', y: '#ffe98a', w: '#ffffff' };
  var LOG_PAL = { o: '#10141c', y: '#ff9a2a', Y: '#c0621a', r: '#ff3030', R: '#5a1010', k: '#2a2f38' };

  function defineSprites() {
    if (!AD.sprites) return;
    AD.sprites.define('pk_pearl', { w: 7, h: 7, palette: PEARL_PAL, frames: [
      ['..aaa..', '.abwbba', 'abwbbca', 'abbbbca', 'abbbcca', '.acccda', '..aaa..'],
      ['..aaa..', '.abbbba', 'abbbwca', 'abbwbca', 'abbbcca', '.acccda', '..aaa..']
    ] });
    AD.sprites.define('pk_bigpearl', { w: 11, h: 11, palette: BIG_PAL, frames: [
      ['...aaaaa...', '..abbbbba..', '.abwwbbbca.', 'abwwbbbbbca', 'abwbbbbbbca', 'abbbbbbbcca',
        'abbbbbbbcca', 'abbbbbbccda', '.abbbcccda.', '..acccdda..', '...aaaaa...'],
      ['...aaaaa...', '..abbbbba..', '.abbbbbbca.', 'abbbbbwwbca', 'abbbbbwbbca', 'abbbbbbbcca',
        'abbbbbbbcca', 'abbbbbbccda', '.abbbcccda.', '..acccdda..', '...aaaaa...']
    ] });
    AD.sprites.define('pk_repair', { w: 11, h: 9, palette: KIT_PAL, frames: [
      ['...ooooo...', '...oS.So...', 'ooooooooooo', 'orrrrwrrrro', 'orrrwwwrrro', 'orrrrwrrrro', 'oRRRRRRRRRo', 'ooooooooooo', '...........']
    ] });
    AD.sprites.define('pk_chest', { w: 15, h: 12, palette: CHEST_PAL, frames: [
      ['..ooooooooooo..', '.olllllllllllo.', 'oblllllllllllbo', 'obbbbbbbbbbbbbo', 'oggggggGgggggGo', 'obbbbbgkgbbbbbo',
        'oBbbbbgggbbbbBo', 'oBbbbbbbbbbbbBo', 'oggggggggggggGo', 'oBBBBBBBBBBBBBo', 'ooooooooooooooo', '...............'],
      ['.ooooooooooooo.', '.oBBBBBBBBBBBo.', '.olllllllllllo.', 'ooooooooooooooo', 'oyyyyywyyyyyyyo', 'obbbbbbbbbbbbbo',
        'oBbbbbbbbbbbbBo', 'oBbbbbbbbbbbbBo', 'oggggggggggggGo', 'oBBBBBBBBBBBBBo', 'ooooooooooooooo', '...............']
    ] });
    AD.sprites.define('pk_log', { w: 11, h: 12, palette: LOG_PAL, frames: [
      ['.....o.....', '....oro....', '.....o.....', '..ooooooo..', '.oyyyyyyyo.', 'oyykkkkkyyo',
        'oyyyyyyyyyo', 'oyykkkkkyyo', 'oyyyyyyyyyo', 'oYYYYYYYYYo', '.ooooooooo.', '...........'],
      ['.....o.....', '....oRo....', '.....o.....', '..ooooooo..', '.oyyyyyyyo.', 'oyykkkkkyyo',
        'oyyyyyyyyyo', 'oyykkkkkyyo', 'oyyyyyyyyyo', 'oYYYYYYYYYo', '.ooooooooo.', '...........']
    ] });
    // soft bubble rings of several radii (drawn procedurally once)
    for (var r = 2; r <= 9; r++) defineBubble(r);
  }

  function defineBubble(r) {
    var size = r * 2 + 3;
    AD.sprites.defineCanvas('pk_bub' + r, size, size, 1, function (g) {
      var c = size / 2;
      for (var y = 0; y < size; y++) {
        for (var x = 0; x < size; x++) {
          var dx = x + 0.5 - c, dy = y + 0.5 - c, d = Math.sqrt(dx * dx + dy * dy);
          if (d > r + 0.5) continue;
          if (d > r - 0.6) { g.fillStyle = '#d8fbff'; g.fillRect(x, y, 1, 1); }
          else { g.fillStyle = 'rgba(111,214,255,0.28)'; g.fillRect(x, y, 1, 1); }
        }
      }
      // shine
      g.fillStyle = '#ffffff';
      g.fillRect(Math.round(c - r * 0.5), Math.round(c - r * 0.55), Math.max(1, Math.round(r * 0.35)), 1);
      if (r >= 4) g.fillRect(Math.round(c - r * 0.6), Math.round(c - r * 0.35), 1, 1);
    });
  }
  defineSprites();

  // ------------------------------------------------------------------ logic
  var RADIUS = { pearl: 4, bigpearl: 6, bubble: 7, airpocket: 10, repair: 6, chest: 8, log: 7, echo: 7 };

  var P = {};

  P.create = function (type, x, y, game) {
    return {
      type: type, x: x, y: y, vx: 0, vy: 0, w: 4, h: 4, t: 0, dead: false,
      phase: Math.random() * 6.28, r: RADIUS[type] || 5,
      hp: type === 'chest' ? 2 : 0, opened: false, shakeT: 0, fadeT: 0, id: null, text: null
    };
  };

  P.update = function (pk, dt, game) {
    pk.t += dt;
    if (pk.shakeT > 0) pk.shakeT -= dt;
    if (pk.opened) {
      pk.fadeT += dt;
      if (pk.fadeT > 4) pk.dead = true;
      return;
    }
    // flying (dropped pearls)
    if (pk.vx || pk.vy) {
      var drag = Math.exp(-3.2 * dt);
      pk.vx *= drag; pk.vy = pk.vy * drag + 20 * dt;
      if (game.world) {
        var hit = game.world.moveRect(pk, pk.vx * dt, pk.vy * dt);
        if (hit.hitX) pk.vx *= -0.4;
        if (hit.hitY) pk.vy *= -0.4;
      } else { pk.x += pk.vx * dt; pk.y += pk.vy * dt; }
      if (Math.abs(pk.vx) + Math.abs(pk.vy) < 3) { pk.vx = 0; pk.vy = 0; }
    }
    var p = game.player;
    if (!p || !p.alive || game.state !== 'play') return;
    var dx = p.x - pk.x, dy = p.y - pk.y, d2 = dx * dx + dy * dy;

    if ((pk.type === 'pearl' || pk.type === 'bigpearl') && pk.t > 0.3) {
      var m = (game.stats && game.stats.magnet) || 28;
      if (d2 < m * m) {
        var d = Math.sqrt(d2) || 1;
        var pull = 70 + 260 * (1 - d / m);
        pk.x += dx / d * pull * dt;
        pk.y += dy / d * pull * dt;
        pk.vx = 0; pk.vy = 0;
      }
    }
    if (pk.type === 'chest') {
      if (Math.abs(dx) * 2 < p.w + 14 && Math.abs(dy) * 2 < p.h + 11) openChest(pk, game);
      return;
    }
    var cr = pk.r + 6;
    if (d2 < cr * cr && pk.t > 0.12) P.collect(pk, game);
  };

  function openChest(pk, game) {
    if (pk.opened) return;
    pk.opened = true;
    pk.fadeT = 0;
    var depth = Math.max(0, pk.y / 8);
    var n = 8 + Math.floor(Math.random() * 9) + Math.floor(depth / 250);
    for (var i = 0; i < n; i++) {
      var a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, sp = 50 + Math.random() * 90;
      var type = i === 0 && Math.random() < 0.35 ? 'bigpearl' : 'pearl';
      if (game.spawnPickup) game.spawnPickup(type, pk.x, pk.y - 4, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp });
    }
    if (Math.random() < 0.2 && game.spawnPickup) game.spawnPickup('repair', pk.x, pk.y - 6, { vx: 0, vy: -40 });
    fx('burst', pk.x, pk.y - 3, { count: 22, colors: ['#ffe98a', '#ffcc33', '#ffffff'], speed: 90, life: 0.6, size: 1, glow: true });
    fx('text', pk.x, pk.y - 12, 'TREASURE!', '#ffcc33', {});
    fx('shake', 2, 0.15);
    sfx('chest');
  }

  // torpedo hit (called by player.js)
  P.hit = function (pk, dmg, game) {
    if (pk.type !== 'chest' || pk.opened || pk.dead) return;
    pk.hp -= dmg || 1;
    pk.shakeT = 0.18;
    fx('burst', pk.x, pk.y, { count: 5, colors: ['#b86a34', '#ffcc33'], speed: 40, life: 0.3, size: 1 });
    if (pk.hp <= 0) openChest(pk, game);
  };

  P.collect = function (pk, game) {
    if (pk.dead) return;
    pk.dead = true;
    var add;
    switch (pk.type) {
      case 'pearl':
        if (game.addPearls) game.addPearls(1, pk.x, pk.y);
        fx('burst', pk.x, pk.y, { count: 3, colors: ['#ffffff', '#f3ecfb'], speed: 30, life: 0.25, size: 1 });
        break;
      case 'bigpearl':
        if (game.addPearls) game.addPearls(5, pk.x, pk.y);
        fx('burst', pk.x, pk.y, { count: 10, colors: ['#ffd6ec', '#ffffff'], speed: 60, life: 0.4, size: 1, glow: true });
        fx('text', pk.x, pk.y - 8, '+5', '#ffd6ec', {});
        sfx('bigpearl');
        break;
      case 'bubble':
      case 'airpocket':
        add = pk.type === 'bubble' ? 22 : 55;
        if (game.addAir) game.addAir(add);
        fx('bubbles', pk.x, pk.y, pk.type === 'bubble' ? 8 : 16, pk.r);
        fx('text', pk.x, pk.y - 10, '+' + add + ' AIR', '#9ff0ff', {});
        sfx(pk.type === 'bubble' ? 'bubble' : 'airpocket');
        break;
      case 'repair':
        if (game.addHull && game.addHull(1)) fx('text', pk.x, pk.y - 10, '+1 HULL', '#7dff9a', {});
        else { if (game.addPearls) game.addPearls(10, pk.x, pk.y); fx('text', pk.x, pk.y - 10, '+10', '#f3ecfb', {}); }
        fx('burst', pk.x, pk.y, { count: 10, colors: ['#7dff9a', '#ffffff'], speed: 50, life: 0.4, size: 1 });
        sfx('repair');
        break;
      case 'log':
        collectLog(pk, game);
        break;
      case 'echo':
        fx('burst', pk.x, pk.y, { count: 14, colors: ['#c9a6ff', '#ffffff'], speed: 40, life: 0.8, size: 1, glow: true });
        if (AD.hud && AD.hud.toast) AD.hud.toast('ECHO', pk.text || '...', '#c9a6ff');
        sfx('log', { pitch: 0.7 });
        break;
    }
  };

  function collectLog(pk, game) {
    var log = null, i;
    if (AD.LOGS) for (i = 0; i < AD.LOGS.length; i++) if (AD.LOGS[i].id === pk.id) { log = AD.LOGS[i]; break; }
    if (game.logsFound) game.logsFound.push(pk.id);
    if (AD.save) {
      if (AD.save.addLog) AD.save.addLog(pk.id);
      else if (AD.save.data && AD.save.data.logs && AD.save.data.logs.indexOf(pk.id) < 0) AD.save.data.logs.push(pk.id);
      if (AD.save.write) AD.save.write();
    }
    fx('burst', pk.x, pk.y, { count: 18, colors: ['#ff9a2a', '#ffe98a', '#ffffff'], speed: 60, life: 0.6, size: 1, glow: true });
    fx('text', pk.x, pk.y - 12, 'LOG FOUND!', '#ff9a2a', {});
    if (AD.hud && AD.hud.toast) {
      var title = log ? log.title : 'LOG ' + pk.id;
      var text = log ? (log.who ? log.who + ': ' : '') + log.text : 'A crackly recording...';
      AD.hud.toast(title, text, '#ff9a2a');
    }
    sfx('log');
  }

  // ------------------------------------------------------------------ drawing
  P.draw = function (ctx, pk, game) {
    var t = pk.t + pk.phase, x = pk.x, y = pk.y;
    switch (pk.type) {
      case 'pearl':
        AD.sprites.draw(ctx, 'pk_pearl', Math.floor(t * 2) % 2, x, y + Math.round(Math.sin(t * 2.4)));
        break;
      case 'bigpearl':
        AD.sprites.draw(ctx, 'pk_bigpearl', Math.floor(t * 1.6) % 2, x, y + Math.round(Math.sin(t * 2) * 1.5));
        break;
      case 'bubble': {
        var by = y + Math.round(Math.sin(t * 1.8) * 1.5);
        AD.sprites.draw(ctx, 'pk_bub5', 0, x + Math.round(Math.sin(t * 2.3)), by);
        AD.sprites.draw(ctx, 'pk_bub3', 0, x + 6 + Math.round(Math.sin(t * 2.9 + 1)), by - 5);
        AD.sprites.draw(ctx, 'pk_bub2', 0, x - 5 + Math.round(Math.sin(t * 3.3 + 2)), by - 6);
        break;
      }
      case 'airpocket': {
        var ay = y + Math.round(Math.sin(t * 1.4) * 2);
        AD.sprites.draw(ctx, 'pk_bub9', 0, x, ay);
        AD.sprites.draw(ctx, 'pk_bub3', 0, x + 10 + Math.round(Math.sin(t * 2.2)), ay - 8);
        AD.sprites.draw(ctx, 'pk_bub2', 0, x - 10 + Math.round(Math.sin(t * 2.6 + 1)), ay + 6);
        if (AD.font) AD.font.draw(ctx, 'O2', x, ay - 3, { color: '#e8ffff', align: 'center', outline: '#1d6e8a' });
        break;
      }
      case 'repair':
        AD.sprites.draw(ctx, 'pk_repair', 0, x, y + Math.round(Math.sin(t * 2) * 1.5));
        break;
      case 'chest': {
        var sx = pk.shakeT > 0 ? Math.round(Math.sin(pk.shakeT * 90) * 1.5) : 0;
        var alpha = pk.opened ? U.clamp(1 - (pk.fadeT - 2.5) / 1.5, 0, 1) : 1;
        AD.sprites.draw(ctx, 'pk_chest', pk.opened ? 1 : 0, x + sx, y, alpha < 1 ? { alpha: alpha } : null);
        if (!pk.opened && Math.sin(t * 3) > 0.9) { ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(x + 4), Math.round(y - 2), 1, 1); }
        break;
      }
      case 'log':
        AD.sprites.draw(ctx, 'pk_log', Math.floor(t * 2.5) % 2, x, y + Math.round(Math.sin(t * 1.6) * 1.5));
        break;
      case 'echo': {
        ctx.fillStyle = '#c9a6ff';
        for (var i = 0; i < 6; i++) {
          var a = t * 1.5 + i * 1.047;
          ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 4 + i);
          ctx.fillRect(Math.round(x + Math.cos(a) * 6), Math.round(y + Math.sin(a) * 6), 1, 1);
        }
        ctx.globalAlpha = 0.7 + 0.3 * Math.sin(t * 6);
        ctx.fillStyle = '#efe4ff';
        ctx.fillRect(Math.round(x) - 1, Math.round(y) - 2, 3, 1); ctx.fillRect(Math.round(x), Math.round(y) - 1, 1, 3);
        ctx.fillRect(Math.round(x) - 1, Math.round(y) + 2, 3, 1);
        ctx.globalAlpha = 1;
        break;
      }
    }
  };

  P.addLights = function (pk, game) {
    var L = AD.light;
    if (!L || !L.glow) return;
    switch (pk.type) {
      case 'pearl': L.glow(pk.x, pk.y, 5, '#f3ecfb', 0.25); break;
      case 'bigpearl': L.glow(pk.x, pk.y, 9, '#ffd6ec', 0.45); break;
      case 'bubble': L.glow(pk.x, pk.y, 10, '#6fd6ff', 0.35); break;
      case 'airpocket': L.glow(pk.x, pk.y, 16, '#6fd6ff', 0.5); break;
      case 'repair': L.glow(pk.x, pk.y, 8, '#ff6a5a', 0.35); break;
      case 'chest': if (!pk.opened) L.glow(pk.x, pk.y, 10, '#ffcc33', 0.35); break;
      case 'log': L.glow(pk.x, pk.y, 14, '#ff9a2a', 0.6); if (Math.floor((pk.t + pk.phase) * 2.5) % 2 === 0) L.glow(pk.x, pk.y - 5, 6, '#ff3030', 0.8); break;
      case 'echo': L.glow(pk.x, pk.y, 12, '#c9a6ff', 0.5); break;
    }
  };

  AD.Pickups = P;
})(window.AD = window.AD || {});
