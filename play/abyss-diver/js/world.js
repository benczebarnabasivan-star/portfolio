/* ABYSS DIVER - world.js
 * Chunked procedural trench: wall profiles from smooth noise around a guaranteed wandering corridor,
 * rock islands, ledges, crack blocks with hidden pearls, treasure pockets, zone-themed hazards,
 * spawn placement (enemies, pearls, air, repairs, chests, logs, echoes, gates), tile collision,
 * and cached autotiled pixel rendering with animated decor.
 * 1 tile = 8 px = 1 m. Chunk = 30 cols x 32 rows (240 x 256 px).
 */
(function (AD) {
  'use strict';

  var U = AD.util;
  var TILE = 8, COLS = 30, CR = 32, CPX = CR * TILE;
  var WATER = 0, ROCK = 1, CRACK = 2, HAZARD = 3, DOOR = 4;
  AD.TILE_WATER = WATER; AD.TILE_ROCK = ROCK; AD.TILE_CRACK = CRACK; AD.TILE_HAZARD = HAZARD; AD.TILE_DOOR = DOOR;

  // Boss arenas: every BOSS_EVERY m a wide open chamber, rows [top, top+ARENA_OPEN) open,
  // two DOOR rows below it (open when the boss dies) and two above it (closed during the fight).
  var BOSS_EVERY = 1000, ARENA_OFF = 8, ARENA_OPEN = 38;
  function arenaAt(r) {
    var k = Math.floor((r + 60) / BOSS_EVERY);
    if (k < 1) return null;
    var top = k * BOSS_EVERY + ARENA_OFF;
    return (r >= top - 4 && r < top + ARENA_OPEN + 4) ? { k: k, top: top } : null;
  }
  AD.arenaAt = arenaAt;
  AD.ARENA = { every: BOSS_EVERY, offset: ARENA_OFF, open: ARENA_OPEN };

  // Fallback enemy placement when enemy modules are not loaded yet (see ENEMIES.md).
  var PLACE_DEFAULT = {
    crab: 'floor', urchin: 'floor', eel: 'wall', starfish: 'wall', isopod: 'floor', vent: 'floor',
    guardian: 'wall', crystalcrab: 'floor', tentacle: 'wall'
  };

  // ------------------------------------------------------------------ noise
  function ih(a, b, c) {
    var h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x3c6ef372);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
  }
  function h01(a, b, c) { return ih(a, b, c) / 4294967296; }
  function vnoise(s, x) {
    var i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    var a = h01(s, i, 11), b = h01(s, i + 1, 11);
    return a + (b - a) * u;
  }
  function fbm(s, x) { return vnoise(s, x) * 0.65 + vnoise(s + 101, x * 2.3) * 0.35; }
  function vnoise2(s, x, y) {
    var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    var a = h01(s, ix, iy), b = h01(s, ix + 1, iy), c = h01(s, ix, iy + 1), d = h01(s, ix + 1, iy + 1);
    var ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    return (a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy;
  }
  function isSolid(t) { return t !== WATER; }

  // ------------------------------------------------------------------ world
  function World(seed) {
    this.seed = (seed >>> 0) || 1;
    this.chunks = {};
    this.spawned = {};
    this.queue = [];
    this.prof = {};
    this.minChunk = 0;
    this.air = { rng: AD.RNG(AD.hash(this.seed, 0xA11)), slots: [], nextM: 40 };
    this.repair = { rng: AD.RNG(AD.hash(this.seed, 0x4E9)), slots: [], nextM: 330 };
    this.skyGrad = null;
    this.doorsOpen = {};        // arena k -> bottom door opened (boss beaten)
    this.doorsClosedTop = {};   // arena k -> entrance sealed (fight in progress)
  }
  var W = World.prototype;
  World.TILE = TILE; World.COLS = COLS; World.CHUNK_ROWS = CR; World.CHUNK_PX = CPX;

  // Wall/corridor profile of a global row (1 row = 1 m). Pure function of (seed, row).
  W.profile = function (r) {
    if (r < 0) r = 0;
    var p = this.prof[r];
    if (p) return p;
    var s = this.seed;
    var z = AD.zoneAt(r);
    var diff = U.clamp(r / 3300, 0, 1) * 0.85 + Math.min(0.35, z.tier * 0.07);
    var D = Math.min(1, diff);
    var gate = AD.zoneStartsBetween(r - 5, r + 6).length > 0;

    var amp = U.lerp(3, 8, D);
    var cw = U.lerp(13, 6, D) + (fbm(s ^ 0x2222, r / 19) - 0.5) * 6;
    if (fbm(s ^ 0x3333, r / 40) > 0.74) cw -= 4;               // squeezes
    if (gate) cw = Math.max(cw, 16);
    cw = Math.round(U.clamp(cw, 5, 20));
    var pc = 15 + (fbm(s ^ 0x1111, r / 28) - 0.5) * 2 * amp;
    var a = Math.round(pc - cw / 2);
    a = U.clamp(a, 0, COLS - cw);
    var b = a + cw - 1;

    var lw = U.lerp(1, 6, D) + fbm(s ^ 0x5555, r / 14) * U.lerp(3, 5, D);
    var rw = U.lerp(1, 6, D) + fbm(s ^ 0x6666, r / 15) * U.lerp(3, 5, D);
    if (fbm(s ^ 0x4444, r / 50) > 0.72) { lw *= 0.45; rw *= 0.45; } // wide chambers
    if (r < 16) { var k = U.clamp((r - 3) / 13, 0, 1); lw *= k; rw *= k; } // open sea at the surface
    if (gate) { lw = Math.min(lw, 2); rw = Math.min(rw, 2); }
    lw = Math.min(Math.round(lw), a);
    rw = Math.min(Math.round(rw), COLS - 1 - b);

    var ar = arenaAt(r);
    if (ar) {                                     // boss arena: almost wall-to-wall open water
      var edge = (r < ar.top || r >= ar.top + ARENA_OPEN) ? 3 : 1;
      lw = edge; rw = edge; a = lw; b = COLS - 1 - rw; cw = b - a + 1; gate = true;
    }

    p = { a: a, b: b, cw: cw, pc: (a + b + 1) / 2, lw: lw, rw: rw, gate: gate, diff: diff, z: z, arena: ar };
    this.prof[r] = p;
    return p;
  };

  function baseTile(world, c, r) {
    if (c < 0 || c >= COLS) return ROCK;
    if (r < 0) return WATER;
    var p = world.profile(r);
    return (c < p.lw || c >= COLS - p.rw) ? ROCK : WATER;
  }

  // Tile without triggering generation (base profile for missing chunks).
  W.peek = function (c, r) {
    if (c < 0 || c >= COLS) return ROCK;
    if (r < 0) return WATER;
    var ch = this.chunks[Math.floor(r / CR)];
    return ch ? ch.t[(r - ch.r0) * COLS + c] : baseTile(this, c, r);
  };

  // During generation only look at this chunk + base profiles, so results never depend on generation order.
  function gt(world, ch, c, r) {
    if (c < 0 || c >= COLS) return ROCK;
    if (r >= ch.r0 && r < ch.r0 + CR) return ch.t[(r - ch.r0) * COLS + c];
    return baseTile(world, c, r);
  }

  W.genChunk = function (ci) {
    var s = this.seed, self = this;
    var r0 = ci * CR, r1 = r0 + CR;
    var rng = AD.RNG(AD.hash(s, ci, 0xC4));
    var ch = { i: ci, r0: r0, t: new Uint8Array(COLS * CR), hidden: {}, canvas: null, dirty: true,
      decor: [], hazards: null, pockets: [], gates: [] };
    var t = ch.t, r, c, i, k, p;

    for (r = r0; r < r1; r++) {
      p = this.profile(r);
      for (c = 0; c < COLS; c++) t[(r - r0) * COLS + c] = (c < p.lw || c >= COLS - p.rw) ? ROCK : WATER;
      if (p.arena) {
        var rel = r - p.arena.top;
        var door = ((rel === ARENA_OPEN || rel === ARENA_OPEN + 1) && !this.doorsOpen[p.arena.k]) ||
          ((rel === -2 || rel === -1) && this.doorsClosedTop[p.arena.k]);
        if (door) for (c = p.lw; c < COLS - p.rw; c++) t[(r - r0) * COLS + c] = DOOR;
      }
    }
    function set(cc, rr, v) {
      if (cc < 0 || cc >= COLS || rr < r0 || rr >= r1) return;
      t[(rr - r0) * COLS + cc] = v;
    }
    function prot(cc, rr) { // corridor (+1 col, +-1 row) must stay open
      for (var kk = -1; kk <= 1; kk++) {
        if (rr + kk < 0) continue;
        var q = self.profile(rr + kk);
        if (q.gate) return true;
        if (cc >= q.a - 1 && cc <= q.b + 1) return true;
      }
      return false;
    }

    var mid = this.profile(r0 + 16), zone = mid.z.zone, diff = mid.diff;

    // --- rock islands (some made of crack blocks hiding pearls)
    var nIsl = r1 <= 30 ? 0 : rng.int(0, 2) + Math.round(Math.min(1, diff) * 3);
    for (i = 0; i < nIsl; i++) {
      var cx = rng.range(2, 28), cy = rng.range(r0 + 2, r1 - 2);
      var rx = rng.range(1.2, 3.6), ry = rng.range(1, 2.6);
      var crackIsl = rng.chance(zone.crackRate * 1.6);
      for (r = Math.floor(cy - ry - 1); r <= Math.ceil(cy + ry + 1); r++) {
        if (r < Math.max(r0, 30) || r >= r1) continue;
        for (c = Math.floor(cx - rx - 1); c <= Math.ceil(cx + rx + 1); c++) {
          if (c < 0 || c >= COLS) continue;
          var dx = (c + 0.5 - cx) / rx, dy = (r + 0.5 - cy) / ry;
          if (dx * dx + dy * dy + (h01(s, c, r * 7 + 3) - 0.5) * 0.5 > 1) continue;
          if (prot(c, r)) continue;
          set(c, r, crackIsl ? CRACK : ROCK);
          if (crackIsl && rng.chance(0.25)) ch.hidden[(r - r0) * COLS + c] = 1;
        }
      }
    }

    // --- ledges jutting out of the walls (floors for crabs, cover from enemies)
    var nLed = r1 <= 24 ? 0 : rng.int(1, 3);
    for (i = 0; i < nLed; i++) {
      var side = rng.chance(0.5) ? -1 : 1;
      var lr = rng.int(r0 + 1, r1 - 3), len = rng.int(2, 6), th = rng.chance(0.4) ? 2 : 1;
      var lcrack = rng.chance(zone.crackRate);
      var lp = this.profile(lr);
      var stop = false;
      for (k = 0; k < len && !stop; k++) {
        c = side < 0 ? lp.lw + k : COLS - 1 - lp.rw - k;
        for (r = lr; r < lr + th; r++) {
          if (r < 24 || prot(c, r)) { stop = true; break; }
          set(c, r, lcrack ? CRACK : ROCK);
        }
      }
    }

    // --- treasure pockets carved into thick walls (chest or pearl stash, sometimes sealed with cracks)
    if (r0 >= 40 && rng.chance(zone.chestRate)) {
      for (var tries = 0; tries < 12; tries++) {
        var ps = rng.chance(0.5) ? -1 : 1, pr = rng.int(r0 + 2, r1 - 5), ok = true, rr;
        for (rr = pr - 1; rr <= pr + 3; rr++) {
          var q = this.profile(rr);
          if ((ps < 0 ? q.lw : q.rw) < 5 || q.gate) { ok = false; break; }
        }
        if (!ok) continue;
        var sealed = rng.chance(0.5), face = 0;
        for (rr = pr; rr <= pr + 2; rr++) {
          var qq = this.profile(rr);
          face = ps < 0 ? qq.lw - 1 : COLS - qq.rw;
          // carve inward (away from the water): left wall -> decreasing cols, right wall -> increasing
          for (k = 1; k <= 3; k++) set(face + (ps < 0 ? -k : k), rr, WATER);
          set(face, rr, sealed ? CRACK : WATER);
        }
        var inner = face + (ps < 0 ? -2 : 2);
        ch.pockets.push({ x: inner * TILE + 4, y: (pr + 3) * TILE - 5, chest: rng.chance(0.6), sealed: sealed });
        break;
      }
    }

    // --- hazard patches on exposed rock
    if (r1 > 36) {
      var rate = Math.min(0.5, zone.hazardRate * (0.9 + Math.min(1, diff)) * 2.2);
      for (r = Math.max(r0, 36); r < r1; r++) {
        p = this.profile(r);
        if (p.gate) continue;
        for (c = 0; c < COLS; c++) {
          if (t[(r - r0) * COLS + c] !== ROCK) continue;
          var up = gt(this, ch, c, r - 1), dn = gt(this, ch, c, r + 1), lf = gt(this, ch, c - 1, r), rt = gt(this, ch, c + 1, r);
          if (up !== WATER && dn !== WATER && lf !== WATER && rt !== WATER) continue;
          if (p.cw < 7 && ((lf === WATER && c - 1 >= p.a && c - 1 <= p.b) || (rt === WATER && c + 1 >= p.a && c + 1 <= p.b))) continue;
          if (h01(s ^ 0x7777, Math.floor(c / 3), Math.floor(r / 3)) < rate && h01(s, c, r) < 0.8) t[(r - r0) * COLS + c] = HAZARD;
        }
      }
    }

    this.chunks[ci] = ch;
    if (this.chunks[ci - 1]) { this.chunks[ci - 1].dirty = true; this.chunks[ci - 1].hazards = null; }
    if (this.chunks[ci + 1]) { this.chunks[ci + 1].dirty = true; this.chunks[ci + 1].hazards = null; }

    ch.gates = AD.zoneStartsBetween(r0, r1);
    this.placeDecor(ch);
    if (!this.spawned[ci]) {
      this.spawned[ci] = true;
      this.spawnChunk(ch);
    }
    return ch;
  };

  // ------------------------------------------------------------------ spawns
  W.findSpot = function (ch, place, ra, rb, rng) {
    ra = Math.max(ra, ch.r0); rb = Math.min(rb, ch.r0 + CR);
    if (rb <= ra) return null;
    for (var tries = 0; tries < 36; tries++) {
      var r = rng.int(ra, rb - 1), c = rng.int(1, COLS - 2);
      var t = gt(this, ch, c, r);
      if (place === 'floor') {
        if (t !== ROCK || gt(this, ch, c, r - 1) !== WATER || gt(this, ch, c, r - 2) !== WATER) continue;
        if (gt(this, ch, c - 1, r - 1) !== WATER && gt(this, ch, c + 1, r - 1) !== WATER) continue;
        return { x: c * TILE + 4, y: r * TILE - 4, side: 'floor' };
      }
      if (t !== WATER) continue;
      if (place === 'wall') {
        var L = gt(this, ch, c - 1, r) === ROCK, R = gt(this, ch, c + 1, r) === ROCK;
        if (L === R) continue;
        if (gt(this, ch, c, r - 1) !== WATER || gt(this, ch, c, r + 1) !== WATER) continue;
        return { x: L ? c * TILE + 3 : c * TILE + 5, y: r * TILE + 4, side: L ? 'left' : 'right' };
      }
      if (place === 'ceiling') {
        if (gt(this, ch, c, r - 1) !== ROCK || gt(this, ch, c, r + 1) !== WATER) continue;
        return { x: c * TILE + 4, y: r * TILE + 3, side: 'ceiling' };
      }
      var clear = true;
      for (var dy = -1; dy <= 1 && clear; dy++) {
        for (var dx = -1; dx <= 1; dx++) if (gt(this, ch, c + dx, r + dy) !== WATER) { clear = false; break; }
      }
      if (clear) return { x: c * TILE + 4, y: r * TILE + 4, side: 'swim' };
    }
    return null;
  };

  function fillSlots(st, uptoM, stepFn, typeFn) {
    while (st.nextM < uptoM) {
      st.slots.push({ m: st.nextM, type: typeFn(st.rng) });
      st.nextM += stepFn(st.nextM, st.rng);
    }
  }

  // Put a pickup at depth m near the corridor center (the corridor is always open water).
  W.corridorX = function (ch, m, rng, spread) {
    var r = Math.floor(m), p = this.profile(r);
    var c = p.pc + (spread ? rng.range(-1, 1) * Math.max(0, p.cw / 2 - 1.5) : 0);
    var col = U.clamp(Math.floor(c), 0, COLS - 1);
    if (gt(this, ch, col, r) !== WATER) col = U.clamp(Math.floor(p.pc), 0, COLS - 1);
    return col * TILE + 4;
  };

  W.spawnChunk = function (ch) {
    var self = this, r0 = ch.r0, r1 = r0 + CR, q = this.queue, i, k;
    var rng = AD.RNG(AD.hash(this.seed, ch.i, 0x5A));
    function water(x, y) { return gt(self, ch, Math.floor(x / TILE), Math.floor(y / TILE)) === WATER; }

    // enemies
    if (r1 > 26) {
      var mid = this.profile(r0 + 16);
      // more creatures the deeper you go (keeps rising until ~2,200 m, then the endless tiers add more)
      var perChunk = 6.5 * mid.z.zone.density * (0.85 + Math.min(1.35, (r0 + 16) / 1600)) * CR / 100;
      if (r0 < 26) perChunk *= (r1 - 26) / CR;
      var n = Math.floor(perChunk) + (rng.chance(perChunk % 1) ? 1 : 0);
      for (i = 0; i < n; i++) {
        var er = rng.int(Math.max(r0, 26), r1 - 1);
        var ez = this.profile(er).z;
        var pick = rng.weighted(ez.zone.enemies);
        if (!pick) continue;
        var def = AD.ENEMIES && AD.ENEMIES[pick.type];
        var place = (def && def.place) || PLACE_DEFAULT[pick.type] || 'swim';
        var spot = this.findSpot(ch, place, er - 6, er + 7, rng);
        if (!spot && place !== 'swim') spot = this.findSpot(ch, 'swim', er - 6, er + 7, rng);
        if (spot && !this.profile(Math.floor(spot.y / TILE)).arena) {
          q.push({ kind: 'enemy', type: pick.type, x: spot.x, y: spot.y, side: spot.side, tier: ez.tier });
        }
      }
    }

    // pearl lines / zigzags / rings along the corridor
    if (r1 > 18) {
      var groups = rng.int(1, 2) + (rng.chance(0.35) ? 1 : 0);
      for (var g = 0; g < groups; g++) {
        var sr = rng.int(Math.max(r0, 18), r1 - 4), pat = rng.int(0, 2), cnt = rng.int(4, 7);
        var sp = this.profile(sr);
        for (k = 0; k < cnt; k++) {
          var px, py;
          if (pat === 2) {
            var ang = k / cnt * Math.PI * 2;
            px = sp.pc * TILE + Math.cos(ang) * 14; py = sr * TILE + 20 + Math.sin(ang) * 14;
          } else {
            var rr = sr + k * 2;
            if (rr >= r1) break;
            var pp = this.profile(rr);
            px = pat === 0 ? pp.pc * TILE + Math.sin(k * 0.9 + g) * 10
              : (pp.a + 1.5 + ((k % 2) ? Math.max(0, pp.cw - 3) : 0)) * TILE;
            py = rr * TILE + 4;
          }
          if (py >= r1 * TILE || !water(px, py) || this.profile(Math.floor(py / TILE)).arena) continue;
          q.push({ kind: 'pickup', type: (k === cnt - 1 && rng.chance(0.25)) ? 'bigpearl' : 'pearl', x: px, y: py });
        }
      }
    }

    // air + repairs follow global slot sequences (independent of chunk generation order)
    fillSlots(this.air, r1, function (m, rg) {
      var z = AD.zoneAt(m).zone; return rg.range(z.airEveryM[0], z.airEveryM[1]);
    }, function (rg) { return rg.chance(0.22) ? 'airpocket' : 'bubble'; });
    fillSlots(this.repair, r1, function (m, rg) { return rg.range(300, 420); }, function () { return 'repair'; });
    var lists = [this.air.slots, this.repair.slots];
    for (var li = 0; li < 2; li++) {
      var slots = lists[li];
      for (i = 0; i < slots.length; i++) {
        var sl = slots[i];
        if (sl.m < r0 || sl.m >= r1 || this.profile(Math.floor(sl.m)).arena) continue;
        q.push({ kind: 'pickup', type: sl.type, x: this.corridorX(ch, sl.m, rng, true), y: Math.floor(sl.m) * TILE + 4 });
      }
    }

    // treasure pockets
    for (i = 0; i < ch.pockets.length; i++) {
      var pk = ch.pockets[i];
      if (pk.chest) q.push({ kind: 'pickup', type: 'chest', x: pk.x, y: pk.y, sealed: pk.sealed });
      else for (k = -1; k <= 1; k++) q.push({ kind: 'pickup', type: k === 0 ? 'bigpearl' : 'pearl', x: pk.x + k * 7, y: pk.y - 2 });
    }

    // story logs + endless echoes
    if (AD.LOGS && AD.LOGS.length) {
      for (i = 0; i < AD.LOGS.length; i++) {
        var lg = AD.LOGS[i];
        if (lg.depthM >= r0 && lg.depthM < r1) {
          q.push({ kind: 'log', id: lg.id, x: this.corridorX(ch, lg.depthM, rng, false), y: lg.depthM * TILE + 4 });
        }
      }
      if (AD.ECHOES && AD.ECHOES.length) {
        var last = AD.LOGS[AD.LOGS.length - 1].depthM;
        for (k = Math.max(1, Math.ceil((r0 - last) / 300)); last + 300 * k < r1; k++) {
          var em = last + 300 * k;
          if (em < r0) continue;
          q.push({ kind: 'echo', text: AD.ECHOES[(k - 1) % AD.ECHOES.length], x: this.corridorX(ch, em, rng, false), y: em * TILE + 4 });
        }
      }
    }

    // boss arenas (the fight starts when the player swims in)
    for (k = Math.max(1, Math.floor(r0 / BOSS_EVERY)); k * BOSS_EVERY + ARENA_OFF < r1; k++) {
      var atop = k * BOSS_EVERY + ARENA_OFF;
      if (atop < r0) continue;
      q.push({ kind: 'boss', k: k, top: atop * TILE, bottom: (atop + ARENA_OPEN) * TILE, x: COLS * TILE / 2, y: (atop + 14) * TILE });
    }

    // zone gates
    for (i = 0; i < ch.gates.length; i++) {
      var gz = ch.gates[i];
      q.push({ kind: 'gate', zoneIndex: gz.index, tier: gz.tier, y: gz.startM * TILE, name: gz.name });
    }
  };

  // ------------------------------------------------------------------ decor placement
  // Wall-face decor per zone when its decor list has no wall-mounted ids.
  var WALL_DECOR = { reef: ['barnacle'], kelp: ['wallweed', 'barnacle'], twilight: ['barnacle'], midnight: ['barnacle'],
    abyss: ['barnacle'], hadal: ['barnacle'] };

  // Decor grows on real floor tops (ledges, island tops) and wall faces found by scanning the chunk.
  W.placeDecor = function (ch) {
    var rng = AD.RNG(AD.hash(this.seed, ch.i, 0xDEC));
    var r0 = ch.r0, floors = [], walls = [], r, c, i, k;
    for (r = r0; r < r0 + CR; r++) {
      for (c = 0; c < COLS; c++) {
        var t = gt(this, ch, c, r);
        if (t === ROCK) {
          if (gt(this, ch, c, r - 1) === WATER && gt(this, ch, c, r - 2) === WATER) floors.push(c, r);
        } else if (t === WATER && r % 2 === 0) {
          var L = gt(this, ch, c - 1, r) === ROCK, R = gt(this, ch, c + 1, r) === ROCK;
          if (L !== R && gt(this, ch, c, r - 1) === WATER && gt(this, ch, c, r + 1) === WATER) walls.push(c, r, L ? 1 : 0);
        }
      }
    }
    var nf = Math.min(floors.length / 2, 10), nw = Math.min(walls.length / 3, 6);
    for (i = 0; i < nf; i++) {
      k = rng.int(0, floors.length / 2 - 1) * 2;
      c = floors[k]; r = floors[k + 1];
      var z = this.profile(r).z.zone, id = rng.pick(z.decor), info = (AD.DECOR && AD.DECOR[id]) || {};
      if (info.mount === 'wall') continue;
      var d = { id: id, s: rng.int(0, 99991), z: z, layer: 'back', side: 'floor', x: c * TILE + rng.int(1, 6), y: r * TILE };
      if ((id === 'seagrass' && rng.chance(0.5)) || (id === 'kelp' && rng.chance(0.15))) d.layer = 'front';
      ch.decor.push(d);
    }
    for (i = 0; i < nw; i++) {
      k = rng.int(0, walls.length / 3 - 1) * 3;
      c = walls[k]; r = walls[k + 1];
      var left = walls[k + 2] === 1, wz = this.profile(r).z.zone;
      var ids = wz.decor.filter(function (x) { return AD.DECOR && AD.DECOR[x] && AD.DECOR[x].mount === 'wall'; });
      if (!ids.length) ids = WALL_DECOR[wz.id] || ['barnacle'];
      ch.decor.push({ id: rng.pick(ids), s: rng.int(0, 99991), z: wz, layer: 'back', side: left ? 'left' : 'right',
        x: left ? c * TILE : (c + 1) * TILE, y: r * TILE + 4 });
    }
  };

  // ------------------------------------------------------------------ public API
  W.ensure = function (yTop, yBottom) {
    var c0 = Math.max(0, Math.floor(yTop / CPX) - 1), c1 = Math.max(0, Math.floor(yBottom / CPX) + 2);
    for (var ci = c0; ci <= c1; ci++) if (!this.chunks[ci]) this.genChunk(ci);
  };

  W.prune = function (yTop) {
    var keep = Math.floor(yTop / CPX) - 1;
    if (keep <= this.minChunk) return;
    for (var key in this.chunks) {
      if (Object.prototype.hasOwnProperty.call(this.chunks, key) && +key < keep) delete this.chunks[key];
    }
    for (var rk in this.prof) {
      if (Object.prototype.hasOwnProperty.call(this.prof, rk) && +rk < keep * CR - 8) delete this.prof[rk];
    }
    var minM = keep * CR - 64;
    this.air.slots = this.air.slots.filter(function (s) { return s.m >= minM; });
    this.repair.slots = this.repair.slots.filter(function (s) { return s.m >= minM; });
    this.minChunk = keep;
  };

  W.tileAt = function (c, r) {
    if (c < 0 || c >= COLS) return ROCK;
    if (r < 0) return WATER;
    var ci = Math.floor(r / CR);
    var ch = this.chunks[ci] || this.genChunk(ci);
    return ch.t[(r - ch.r0) * COLS + c];
  };

  W.isSolidAt = function (x, y) {
    return this.tileAt(Math.floor(x / TILE), Math.floor(y / TILE)) !== WATER;
  };

  W.rectHitsSolid = function (x, y, w, h) {
    var c0 = Math.floor((x - w / 2) / TILE), c1 = Math.floor((x + w / 2 - 0.001) / TILE);
    var r0 = Math.floor((y - h / 2) / TILE), r1 = Math.floor((y + h / 2 - 0.001) / TILE);
    for (var r = r0; r <= r1; r++) for (var c = c0; c <= c1; c++) if (this.tileAt(c, r) !== WATER) return true;
    return false;
  };

  W.rectTouchesHazard = function (x, y, w, h) {
    var c0 = Math.floor((x - w / 2 - 2) / TILE), c1 = Math.floor((x + w / 2 + 2) / TILE);
    var r0 = Math.floor((y - h / 2 - 2) / TILE), r1 = Math.floor((y + h / 2 + 2) / TILE);
    for (var r = r0; r <= r1; r++) for (var c = c0; c <= c1; c++) if (this.tileAt(c, r) === HAZARD) return true;
    return false;
  };

  // Per-axis swept move with sub-steps of <= 3 px (no tunnelling at any speed).
  W.moveRect = function (ent, dx, dy) {
    var res = { hitX: false, hitY: false };
    if (this.rectHitsSolid(ent.x, ent.y, ent.w, ent.h)) { ent.x += dx; ent.y += dy; return res; } // stuck: let it escape
    var steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 3));
    var sx = dx / steps, sy = dy / steps, hw = ent.w / 2, hh = ent.h / 2;
    for (var i = 0; i < steps; i++) {
      if (sx) {
        ent.x += sx;
        if (this.rectHitsSolid(ent.x, ent.y, ent.w, ent.h)) {
          if (sx > 0) ent.x = Math.floor((ent.x + hw - 0.001) / TILE) * TILE - hw - 0.01;
          else ent.x = (Math.floor((ent.x - hw) / TILE) + 1) * TILE + hw + 0.01;
          res.hitX = true; sx = 0;
        }
      }
      if (sy) {
        ent.y += sy;
        if (this.rectHitsSolid(ent.x, ent.y, ent.w, ent.h)) {
          if (sy > 0) ent.y = Math.floor((ent.y + hh - 0.001) / TILE) * TILE - hh - 0.01;
          else ent.y = (Math.floor((ent.y - hh) / TILE) + 1) * TILE + hh + 0.01;
          res.hitY = true; sy = 0;
        }
      }
      if (!sx && !sy) break;
    }
    return res;
  };

  W.rayClear = function (x0, y0, x1, y1) {
    var dx = x1 - x0, dy = y1 - y0;
    var n = Math.ceil(Math.sqrt(dx * dx + dy * dy) / 4);
    for (var i = 1; i < n; i++) {
      var t = i / n;
      if (this.tileAt(Math.floor((x0 + dx * t) / TILE), Math.floor((y0 + dy * t) / TILE)) !== WATER) return false;
    }
    return true;
  };

  function markDirty(world, ci) {
    var ch = world.chunks[ci];
    if (ch) { ch.dirty = true; ch.hazards = null; }
  }

  W.breakTile = function (c, r) {
    if (c < 0 || c >= COLS || r < 0) return false;
    var ci = Math.floor(r / CR), ch = this.chunks[ci];
    if (!ch) return false;
    var idx = (r - ch.r0) * COLS + c;
    if (ch.t[idx] !== CRACK) return false;
    ch.t[idx] = WATER;
    markDirty(this, ci);
    if (r === ch.r0) markDirty(this, ci - 1);
    if (r === ch.r0 + CR - 1) markDirty(this, ci + 1);
    if (ch.hidden[idx]) {
      delete ch.hidden[idx];
      this.queue.push({ kind: 'pickup', type: 'pearl', x: c * TILE + 4, y: r * TILE + 4 });
    }
    return true;
  };

  // Close/open an arena door: which = 'top' (entrance, closed during the fight) | 'bottom' (exit).
  W.setDoor = function (k, which, closed) {
    var top = k * BOSS_EVERY + ARENA_OFF;
    var rows = which === 'top' ? [top - 2, top - 1] : [top + ARENA_OPEN, top + ARENA_OPEN + 1];
    if (which === 'top') this.doorsClosedTop[k] = !!closed;
    else this.doorsOpen[k] = !closed;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i], ci = Math.floor(r / CR), ch = this.chunks[ci];
      if (!ch) continue;
      var p = this.profile(r), changed = false;
      for (var c = p.lw; c < COLS - p.rw; c++) {
        var idx = (r - ch.r0) * COLS + c;
        if (closed && ch.t[idx] === WATER) { ch.t[idx] = DOOR; changed = true; }
        else if (!closed && ch.t[idx] === DOOR) { ch.t[idx] = WATER; changed = true; }
      }
      if (changed) { markDirty(this, ci); markDirty(this, ci - 1); markDirty(this, ci + 1); }
    }
  };

  // Extra: nearest CRACK tile center within radius (prefers tiles below). For auto-fire.
  W.nearestCrack = function (x, y, radius) {
    var c0 = Math.floor((x - radius) / TILE), c1 = Math.floor((x + radius) / TILE);
    var r0 = Math.max(0, Math.floor((y - radius) / TILE)), r1 = Math.floor((y + radius) / TILE);
    var best = null, bestD = radius * radius;
    for (var r = r0; r <= r1; r++) {
      for (var c = Math.max(0, c0); c <= Math.min(COLS - 1, c1); c++) {
        if (this.peek(c, r) !== CRACK) continue;
        var cx = c * TILE + 4, cy = r * TILE + 4;
        var d = U.dist2(x, y, cx, cy) * (cy < y ? 1.8 : 1);
        if (d < bestD) { bestD = d; best = { col: c, row: r, x: cx, y: cy }; }
      }
    }
    return best;
  };

  W.popSpawns = function () {
    var q = this.queue;
    this.queue = [];
    return q;
  };

  // ------------------------------------------------------------------ tile rendering
  // palette index: 0 base 1 light 2 dark 3 outline 4 accent 5 hazard 6 hazardTip 7 crackLight 8 hzBase 9 hzLight
  function paletteOf(z) {
    if (z._pal) return z._pal;
    var rk = z.rock, hz = z.hazard;
    var list = [rk.base, rk.light, rk.dark, rk.outline, rk.accent, hz.color, hz.tip,
      U.mixColor(rk.light, '#ffffff', 0.18), U.mixColor(rk.base, hz.color, 0.45), U.mixColor(rk.light, hz.tip, 0.3),
      '#1c222c', '#ffcc33', '#4a5668', '#8a9ab0'];     // 10..13: boss door (dark, warning yellow, frame, frame light)
    z._pal = list.map(U.hexToRgb);
    return z._pal;
  }

  var CRACK_MASKS = [
    [2, 1, 3, 2, 3, 3, 4, 4, 5, 4, 5, 5, 4, 6],
    [5, 1, 4, 2, 4, 3, 3, 4, 2, 4, 2, 5, 3, 6, 5, 3],
    [1, 3, 2, 3, 3, 4, 4, 4, 5, 3, 6, 3, 4, 5, 4, 6]
  ];

  function texIndex(tex, s, gx, gy, top, c, r) {
    var h = h01(s, gx, gy);
    switch (tex) {
      case 'sand':
        if ((gy + (ih(gx >> 3, 7, s) & 3)) % 7 === 0 && h < 0.75) return 2;
        if (h < 0.05) return 1; if (h < 0.09) return 2; if (h > 0.993) return 4;
        return 0;
      case 'moss':
        if (top && gy % 8 < 2 + (ih(gx, 3, s) & 3)) return 4;
        if (h < 0.08) return 2; if (h < 0.12) return 1;
        return 0;
      case 'slate':
        if ((gx + gy * 2 + (ih(gy >> 2, 5, s) & 7)) % 11 === 0) return 2;
        if (h < 0.05) return 1;
        return 0;
      case 'basalt':
        if (h < 0.14) return 2; if (h < 0.18) return 1; if (h > 0.988) return 4;
        return 0;
      case 'crystal':
        if ((gx - gy + 1300) % 13 === 0 && h < 0.5) return 1;
        if (h < 0.1) return 2; if (h > 0.985) return 4;
        return 0;
      case 'hadal':
        if (Math.abs(vnoise2(s, gx / 10, gy / 10) - 0.5) < 0.012) return 4;
        if (h < 0.12) return 2;
        return 0;
      case 'brick':
        if (gy % 8 === 0 || (gx + ((gy >> 3) & 1) * 4) % 8 === 0) return 2;
        if (gy % 8 === 1 && h < 0.5) return 1;
        if (h < 0.04) return 2;
        return 0;
      case 'flesh':
        if (Math.abs(Math.sin(gx * 0.35 + Math.sin(gy * 0.21) * 2.2)) < 0.1) return 2;
        if (h < 0.06) return 1; if (h > 0.99) return 4;
        return 0;
    }
    return h < 0.08 ? 2 : 0;
  }

  W.renderChunk = function (ch) {
    if (!ch.canvas) ch.canvas = U.makeCanvas(COLS * TILE, CPX);
    var g = ch.canvas.getContext('2d');
    var img = g.createImageData(COLS * TILE, CPX), data = img.data;
    var s = this.seed, self = this;
    function sol(c, r) { return self.peek(c, r) !== WATER; }
    for (var r = 0; r < CR; r++) {
      var gr = ch.r0 + r, z = this.profile(gr).z.zone, pal = paletteOf(z);
      for (var c = 0; c < COLS; c++) {
        var tt = ch.t[r * COLS + c];
        if (tt === WATER) continue;
        var n = sol(c, gr - 1), so = sol(c, gr + 1), w = sol(c - 1, gr), e = sol(c + 1, gr);
        var nw = sol(c - 1, gr - 1), ne = sol(c + 1, gr - 1), sw = sol(c - 1, gr + 1), se = sol(c + 1, gr + 1);
        var mask = tt === CRACK ? CRACK_MASKS[ih(c, gr, s) % 3] : null;
        for (var j = 0; j < 8; j++) {
          for (var i = 0; i < 8; i++) {
            var gx = c * 8 + i, gy = gr * 8 + j;
            var col = texIndex(z.tex, s, gx, gy, !n, c, gr);
            if (tt === CRACK) {
              col = (i === 0 || j === 0 || i === 7 || j === 7) ? 2 : ((i === 1 || j === 1) ? 7 : (col === 2 ? 0 : col));
              for (var m = 0; m < mask.length; m += 2) if (mask[m] === i && mask[m + 1] === j) { col = 3; break; }
            } else if (tt === HAZARD) {
              col = col === 0 ? 8 : (col === 1 ? 9 : (col === 4 ? 6 : col));
            } else if (tt === DOOR) {
              col = (((gx + gy) >> 2) & 1) ? 11 : 10;          // yellow / black warning stripes
              if (i === 0 || i === 7) col = 12;
              if (j === 1 && i > 0 && i < 7) col = 13;
            }
            // lighting from above: lit top faces, shaded bottoms / right sides
            if (tt !== DOOR) {
              if (!n && (j === 1 || (j === 2 && h01(s, gx, 91) < 0.5))) col = (z.tex === 'moss' && tt === ROCK) ? 4 : (tt === HAZARD ? 9 : 1);
              if (!so && j === 6) col = 2;
              if (!w && i === 1 && col !== 2) col = 1;
              if (!e && i === 6) col = 2;
            }
            // outlines
            if ((!n && j === 0) || (!so && j === 7) || (!w && i === 0) || (!e && i === 7)) col = 3;
            if ((n && w && !nw && i === 0 && j === 0) || (n && e && !ne && i === 7 && j === 0) ||
                (so && w && !sw && i === 0 && j === 7) || (so && e && !se && i === 7 && j === 7)) col = 3;
            // rounded outer corners
            if ((!n && !w && i === 0 && j === 0) || (!n && !e && i === 7 && j === 0) ||
                (!so && !w && i === 0 && j === 7) || (!so && !e && i === 7 && j === 7)) continue;
            var rgb = pal[col], o = ((r * 8 + j) * (COLS * 8) + (c * 8 + i)) * 4;
            data[o] = rgb[0]; data[o + 1] = rgb[1]; data[o + 2] = rgb[2]; data[o + 3] = 255;
          }
        }
      }
    }
    g.clearRect(0, 0, COLS * TILE, CPX);
    g.putImageData(img, 0, 0);
    ch.dirty = false;
  };

  function buildHazards(world, ch) {
    var list = [];
    for (var r = 0; r < CR; r++) {
      var gr = ch.r0 + r;
      for (var c = 0; c < COLS; c++) {
        if (ch.t[r * COLS + c] !== HAZARD) continue;
        var dirs = (world.peek(c, gr - 1) === WATER ? 1 : 0) | (world.peek(c + 1, gr) === WATER ? 2 : 0) |
          (world.peek(c, gr + 1) === WATER ? 4 : 0) | (world.peek(c - 1, gr) === WATER ? 8 : 0);
        if (dirs) list.push({ x: c * TILE, y: gr * TILE, dirs: dirs, z: world.profile(gr).z.zone, s: ih(c, gr, world.seed) });
      }
    }
    ch.hazards = list;
  }

  function px(g, color, x, y, w, h) { g.fillStyle = color; g.fillRect(x, y, w || 1, h || 1); }

  // Animated hazard dressing protruding from exposed faces (spikes, coral, anemones, vents, runes).
  function drawHazard(g, hz, t) {
    var hk = hz.z.hazard, x = hz.x, y = hz.y, d = hz.dirs;
    var pulse = 0.5 + 0.5 * Math.sin(t * 3 + hz.s % 7);
    var tip = pulse > 0.6 ? hk.tip : hk.color;
    if (hk.kind === 'anemone') {
      if (d & 1) for (var k = 0; k < 3; k++) {
        var ax = x + 1 + k * 3, wig = Math.round(Math.sin(t * 4 + k + hz.s) * 1);
        px(g, hk.color, ax, y - 2, 1, 2); px(g, hk.tip, ax + wig, y - 4, 1, 2);
      }
    } else if (hk.kind === 'vent') {
      if (d & 1) {
        px(g, hk.color, x + 2, y - 1, 4, 1); px(g, tip, x + 3, y - 2, 2, 1);
        var by = (t * 14 + (hz.s % 16)) % 14;
        g.globalAlpha = 1 - by / 14; px(g, hk.tip, x + 3 + Math.round(Math.sin(t * 5 + hz.s)), Math.round(y - 3 - by)); g.globalAlpha = 1;
      }
      px(g, tip, x + 1 + (hz.s % 5), y + 3);
    } else if (hk.kind === 'runes') {
      g.globalAlpha = 0.45 + pulse * 0.55;
      px(g, hk.tip, x + 2, y + 2, 4, 1); px(g, hk.tip, x + 3, y + 3, 1, 3); px(g, hk.color, x + 5, y + 5, 1, 1);
      g.globalAlpha = 1;
      if (d & 1) { px(g, hk.color, x + 1, y - 2, 1, 2); px(g, hk.color, x + 6, y - 2, 1, 2); px(g, tip, x + 1, y - 3); px(g, tip, x + 6, y - 3); }
    } else if (hk.kind === 'coral') {
      if (d & 1) { px(g, hk.color, x + 1, y - 2, 3, 2); px(g, hk.color, x + 5, y - 3, 2, 3); px(g, tip, x + 2, y - 3); px(g, tip, x + 5, y - 4); }
      if (d & 8) { px(g, hk.color, x - 2, y + 2, 2, 3); px(g, tip, x - 3, y + 3); }
      if (d & 2) { px(g, hk.color, x + 8, y + 3, 2, 3); px(g, tip, x + 10, y + 4); }
    } else { // spikes / spines / crystals / thorns
      var long = hk.kind === 'spines' ? 2 : 0;
      if (d & 1) {
        px(g, hk.color, x + 1, y - 1, 3, 1); px(g, hk.color, x + 2, y - 2 - long, 1, 1 + long); px(g, tip, x + 2, y - 3 - long);
        px(g, hk.color, x + 4, y - 1, 3, 1); px(g, hk.color, x + 5, y - 2 - long, 1, 1 + long); px(g, tip, x + 5, y - 3 - long);
      }
      if (d & 4) { px(g, hk.color, x + 2, y + 8, 3, 1); px(g, tip, x + 3, y + 9, 1, 1 + long); }
      if (d & 8) { px(g, hk.color, x - 1, y + 2, 1, 3); px(g, tip, x - 2 - long, y + 3, 1 + long, 1); }
      if (d & 2) { px(g, hk.color, x + 8, y + 2, 1, 3); px(g, tip, x + 9, y + 3, 1 + long, 1); }
    }
  }

  // ------------------------------------------------------------------ decor drawing
  var DECOR_DRAW = {
    seagrass: function (g, d, t) {
      var n = 3 + d.s % 3;
      for (var k = 0; k < n; k++) {
        var bx = d.x - n + k * 2, hgt = 4 + (d.s * (k + 3)) % 6;
        for (var j = 0; j < hgt; j++) {
          var sw = Math.round(Math.sin(t * 1.8 + d.s + k) * (j / hgt) * 1.6);
          px(g, j > hgt - 3 ? '#8fe07a' : ((j + k) % 3 ? '#3f9f52' : '#2a7a40'), bx + sw, d.y - 1 - j);
        }
      }
    },
    kelp: function (g, d, t) {
      var hgt = 18 + d.s % 30;
      for (var j = 0; j < hgt; j++) {
        var sw = Math.round(Math.sin(t * 1.1 + d.s * 0.1 + j * 0.12) * (j / hgt) * 3);
        var x = d.x + sw, y = d.y - 1 - j;
        px(g, '#2c6e2a', x, y);
        if (j % 4 === 2) {
          var dir = (j >> 2) % 2 ? 1 : -1;
          px(g, '#5fb84a', dir > 0 ? x + 1 : x - 2, y, 2, 1); px(g, '#9ee06a', dir > 0 ? x + 3 : x - 3, y - 1);
        }
        if (j % 8 === 5) px(g, '#d0b84a', x + 1, y);
      }
    },
    coral_fan: function (g, d) {
      var R = 5 + d.s % 4, cols = ['#ff7a9c', '#c86bff', '#ff9f5a'], col = cols[d.s % 3];
      for (var a = -3; a <= 3; a++) {
        var ang = -Math.PI / 2 + a * 0.33;
        for (var k = 1; k <= R; k++) px(g, k === R ? U.mixColor(col, '#ffffff', 0.45) : col, Math.round(d.x + Math.cos(ang) * k), Math.round(d.y - 1 + Math.sin(ang) * k));
      }
      px(g, U.shadeColor(col, -0.4), d.x, d.y - 2, 1, 2);
    },
    coral_branch: function (g, d) {
      var hgt = 6 + d.s % 5, col = d.s % 2 ? '#ff8a3a' : '#ffcf4a', tip = '#fff0b0';
      px(g, U.shadeColor(col, -0.3), d.x, d.y - hgt, 2, hgt);
      px(g, col, d.x - 1, d.y - Math.round(hgt * 0.4), 1, 1); px(g, col, d.x - 2, d.y - Math.round(hgt * 0.4) - 2, 1, 2);
      px(g, col, d.x + 2, d.y - Math.round(hgt * 0.7), 1, 1); px(g, col, d.x + 3, d.y - Math.round(hgt * 0.7) - 2, 1, 2);
      px(g, tip, d.x, d.y - hgt - 1, 2, 1); px(g, tip, d.x - 2, d.y - Math.round(hgt * 0.4) - 3); px(g, tip, d.x + 3, d.y - Math.round(hgt * 0.7) - 3);
    },
    shell: function (g, d) { px(g, '#f7e0c6', d.x, d.y - 2, 3, 2); px(g, '#c79a7a', d.x + 1, d.y - 2, 1, 2); px(g, '#fff6ea', d.x, d.y - 2); },
    starfish_decor: function (g, d) {
      px(g, '#ff8c42', d.x - 2, d.y - 2, 5, 1); px(g, '#ff8c42', d.x, d.y - 4, 1, 4); px(g, '#ff8c42', d.x - 1, d.y - 1); px(g, '#ff8c42', d.x + 1, d.y - 1);
      px(g, '#b8501a', d.x, d.y - 2);
    },
    rock_small: function (g, d) {
      var rk = d.z.rock;
      px(g, rk.outline, d.x - 1, d.y - 3, 5, 3); px(g, rk.base, d.x, d.y - 2, 3, 2); px(g, rk.light, d.x, d.y - 2, 2, 1);
    },
    tube_sponge: function (g, d) {
      var n = 2 + d.s % 2;
      for (var k = 0; k < n; k++) {
        var hgt = 5 + (d.s >> (k + 1)) % 7, x = d.x - 3 + k * 4;
        px(g, '#5a3a18', x, d.y - hgt, 3, hgt); px(g, '#b8903a', x, d.y - hgt, 2, hgt); px(g, '#e8c060', x, d.y - hgt, 1, hgt - 1);
        px(g, '#2a1a0a', x + 1, d.y - hgt, 1, 1); px(g, '#f0d080', x, d.y - hgt - 1, 3, 1);
      }
    },
    sea_pen: function (g, d, t) {
      var hgt = 8 + d.s % 5, sw = Math.round(Math.sin(t + d.s) * 0.6);
      for (var j = 0; j < hgt; j++) {
        px(g, '#d88aa8', d.x + (j > hgt / 2 ? sw : 0), d.y - 1 - j);
        if (j > 2 && j % 2 === 0) px(g, '#f2b8cf', d.x + (j > hgt / 2 ? sw : 0) + (j % 4 ? 1 : -1), d.y - 1 - j);
      }
    },
    bones: function (g, d) {
      var x = d.x - 4, y = d.y - 3;
      px(g, '#9a927e', x + 1, y, 3, 3); px(g, '#d8d0bc', x + 1, y, 2, 2); px(g, '#1a1410', x + 2, y + 1);
      px(g, '#d8d0bc', x + 4, y + 1, 6, 1);
      for (var k = 0; k < 3; k++) { px(g, '#c8c0aa', x + 5 + k * 2, y, 1, 1); px(g, '#9a927e', x + 5 + k * 2, y + 2, 1, 1); }
      px(g, '#d8d0bc', x + 10, y, 1, 3);
    },
    glow_mushroom: function (g, d, t) {
      var n = 2 + d.s % 2;
      for (var k = 0; k < n; k++) {
        var x = d.x - 3 + k * 3, hgt = 2 + (d.s >> k) % 3;
        var glow = 0.6 + 0.4 * Math.sin(t * 2 + k + d.s);
        px(g, '#b8c8d8', x + 1, d.y - hgt, 1, hgt);
        g.globalAlpha = 0.75 + 0.25 * glow;
        px(g, '#2aa6d6', x, d.y - hgt - 2, 3, 2); px(g, '#8ff0ff', x, d.y - hgt - 2, 2, 1); px(g, '#e8ffff', x + 1, d.y - hgt - 2);
        g.globalAlpha = 1;
      }
    },
    crystal: function (g, d, t) {
      var n = 2 + d.s % 2;
      for (var k = 0; k < n; k++) {
        var x = d.x - 3 + k * 3, hgt = 5 + (d.s >> k) % 6;
        for (var j = 0; j < hgt; j++) {
          var wdt = j > hgt - 3 ? 1 : 2;
          px(g, '#6a3fb0', x, d.y - 1 - j, wdt + 1, 1); px(g, j % 3 ? '#b58cff' : '#d8b8ff', x, d.y - 1 - j, wdt, 1);
        }
        if (Math.sin(t * 3 + d.s + k * 2) > 0.92) px(g, '#ffffff', x, d.y - hgt);
      }
    },
    vent_chimney: function (g, d, t) {
      var hgt = 10 + d.s % 9, x = d.x - 2;
      px(g, '#0a0404', x - 1, d.y - hgt, 7, hgt); px(g, '#3a2626', x, d.y - hgt, 5, hgt); px(g, '#5a3a34', x, d.y - hgt, 2, hgt);
      px(g, '#ff8a2a', x + 1, d.y - hgt, 3, 1); px(g, '#ffe28a', x + 2, d.y - hgt, 1, 1);
      for (var k = 0; k < 3; k++) {
        var by = (t * 12 + k * 7 + d.s % 11) % 18;
        g.globalAlpha = 1 - by / 18;
        px(g, '#ffb870', x + 2 + Math.round(Math.sin(t * 3 + k * 2) * 1.5), Math.round(d.y - hgt - 2 - by));
      }
      g.globalAlpha = 1;
    },
    tubeworm: function (g, d, t) {
      var n = 3 + d.s % 3;
      for (var k = 0; k < n; k++) {
        var x = d.x - n + k * 2, hgt = 4 + (d.s >> k) % 6, sw = Math.round(Math.sin(t * 2 + k + d.s) * 0.7);
        px(g, '#e8e0d0', x, d.y - hgt, 1, hgt); px(g, '#ff3a3a', x - 1 + sw, d.y - hgt - 2, 3, 2); px(g, '#ffb0a0', x + sw, d.y - hgt - 2);
      }
    },
    pillar: function (g, d) {
      var rk = d.z.rock, hgt = 14 + d.s % 15, x = d.x - 3, broken = d.s % 2;
      px(g, rk.outline, x - 2, d.y - 3, 10, 3); px(g, rk.light, x - 1, d.y - 3, 8, 2);
      px(g, rk.outline, x - 1, d.y - hgt, 8, hgt - 3); px(g, rk.base, x, d.y - hgt, 6, hgt - 3);
      px(g, rk.light, x + 1, d.y - hgt, 1, hgt - 3); px(g, rk.dark, x + 4, d.y - hgt, 1, hgt - 3);
      if (broken) { px(g, rk.outline, x + 3, d.y - hgt - 2, 3, 2); px(g, rk.base, x + 4, d.y - hgt - 1, 1, 1); }
      else { px(g, rk.outline, x - 2, d.y - hgt - 2, 10, 3); px(g, rk.light, x - 1, d.y - hgt - 2, 8, 1); px(g, rk.base, x - 1, d.y - hgt - 1, 8, 1); }
    },
    statue_head: function (g, d, t) {
      var rk = d.z.rock, x = d.x - 5, y = d.y - 10;
      px(g, rk.outline, x, y, 11, 10); px(g, rk.base, x + 1, y + 1, 9, 9); px(g, rk.light, x + 1, y + 1, 9, 2);
      px(g, rk.dark, x + 2, y + 7, 7, 1); px(g, rk.dark, x + 5, y + 4, 1, 2);
      var glow = Math.sin(t * 1.5 + d.s) > 0 ? rk.accent : U.shadeColor(rk.accent, -0.5);
      px(g, glow, x + 3, y + 4, 2, 1); px(g, glow, x + 6, y + 4, 2, 1);
    },
    glyph: function (g, d, t) {
      var x = d.side === 'left' ? d.x - 6 : d.x + 1, y = d.y - 3;
      g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 2 + d.s);
      for (var b = 0; b < 15; b++) if ((d.s >> b) & 1) px(g, d.z.rock.accent, x + (b % 3) * 2, y + Math.floor(b / 3) * 1, 1, 1);
      g.globalAlpha = 1;
    },
    vein: function (g, d, t) {
      var x = d.side === 'left' ? d.x - 2 : d.x + 1, len = 10 + d.s % 12;
      g.globalAlpha = 0.55 + 0.45 * Math.max(0, Math.sin(t * 3 + d.s));
      for (var j = 0; j < len; j++) {
        var wx = x + Math.round(Math.sin(j * 0.5 + d.s) * 0.8);
        px(g, '#ff4f7a', wx, d.y - len / 2 + j);
        if (j % 5 === 2) px(g, '#ff8aa8', wx + (d.side === 'left' ? -1 : 1), d.y - len / 2 + j);
      }
      g.globalAlpha = 1;
    },
    eye_pod: function (g, d, t) {
      var hgt = 4 + d.s % 4, sw = Math.round(Math.sin(t * 1.3 + d.s) * 1);
      px(g, '#a04468', d.x, d.y - hgt, 1, hgt);
      var ex = d.x - 2 + sw, ey = d.y - hgt - 5;
      px(g, '#43142a', ex - 1, ey - 1, 7, 7); px(g, '#f4e8e8', ex, ey, 5, 5);
      var blink = (Math.floor(t * 0.7 + d.s) % 6 === 0) && ((t * 0.7 + d.s) % 1 < 0.15);
      if (blink) { px(g, '#a04468', ex, ey, 5, 5); return; }
      var lx = 0, ly = 0, pl = AD.game && AD.game.player;
      if (pl) { lx = U.clamp(Math.round((pl.x - ex) / 30), -1, 1); ly = U.clamp(Math.round((pl.y - ey) / 30), -1, 1); }
      px(g, '#ff4fa3', ex + 1 + lx, ey + 1 + ly, 3, 3); px(g, '#150409', ex + 2 + lx, ey + 2 + ly);
    },
    barnacle: function (g, d) {
      var dir = d.side === 'left' ? 1 : -1, n = 2 + d.s % 3;
      for (var k = 0; k < n; k++) {
        var bx = d.x + (dir > 0 ? 0 : -3), by = d.y - 5 + k * 3 + ((d.s >> k) & 1);
        px(g, '#6a6258', bx, by, 3, 3); px(g, '#d8d0c0', bx + (dir > 0 ? 0 : 1), by, 2, 2); px(g, '#3a342c', bx + 1, by + 1);
      }
    },
    wallweed: function (g, d, t) {
      var dir = d.side === 'left' ? 1 : -1, n = 2 + d.s % 2;
      for (var k = 0; k < n; k++) {
        var len = 6 + (d.s >> (k + 2)) % 6;
        for (var j = 0; j < len; j++) {
          var sw = Math.sin(t * 1.6 + d.s + k + j * 0.3) * (j / len) * 1.5;
          var x = d.x + dir * Math.round(j * 0.7 + 1), y = d.y - 2 + k * 3 - Math.round(j * 0.55 + sw);
          px(g, j > len - 3 ? '#8fe07a' : (j % 2 ? '#3f9f52' : '#2a7a40'), x, y);
        }
      }
    },
    tendril: function (g, d, t) {
      var hgt = 8 + d.s % 7;
      for (var j = 0; j < hgt; j++) {
        var x = d.x + Math.round(Math.sin(j * 0.5 + t * 2 + d.s) * 2 * (j / hgt));
        px(g, j < 3 ? '#6a2440' : (j % 3 ? '#a04468' : '#d86a90'), x, d.y - 1 - j, j < 3 ? 2 : 1, 1);
      }
    }
  };

  var DECOR_LIGHT = {
    glow_mushroom: [10, '#4dd6ff', 0.45], crystal: [9, '#b58cff', 0.35], vent_chimney: [16, '#ff8a2a', 0.6],
    sea_pen: [6, '#f2b8cf', 0.25], glyph: [10, null, 0.4], eye_pod: [7, '#ff4fa3', 0.3], statue_head: [8, null, 0.35]
  };

  function visibleChunks(world, camY, viewH, fn) {
    var c0 = Math.max(0, Math.floor((camY - 40) / CPX)), c1 = Math.floor((camY + viewH + 40) / CPX);
    for (var ci = c0; ci <= c1; ci++) { var ch = world.chunks[ci]; if (ch) fn(ch); }
  }

  function drawDecorLayer(world, g, camY, viewH, layer) {
    var t = AD.time || 0, y0 = camY - 40, y1 = camY + viewH + 40;
    visibleChunks(world, camY, viewH, function (ch) {
      for (var i = 0; i < ch.decor.length; i++) {
        var d = ch.decor[i];
        if (d.layer !== layer || d.y < y0 || d.y > y1) continue;
        var fn = DECOR_DRAW[d.id];
        if (fn) fn(g, d, t);
      }
    });
  }

  function drawSurface(world, g, camY) {
    var t = AD.time || 0;
    if (!world.skyGrad) {
      world.skyGrad = g.createLinearGradient(0, -260, 0, 0);
      world.skyGrad.addColorStop(0, '#5bb8f0');
      world.skyGrad.addColorStop(0.75, '#a8e2ff');
      world.skyGrad.addColorStop(1, '#e6f8ff');
    }
    var top = Math.floor(camY) - 2;
    for (var x = 0; x < COLS * TILE; x += 2) {
      var wy = Math.round(Math.sin(x * 0.15 + t * 2) * 1.2 + Math.sin(x * 0.05 - t * 1.3));
      g.fillStyle = world.skyGrad;
      g.fillRect(x, top, 2, wy - top);
      px(g, '#7fe3f0', x, wy, 2, 2);
      if (Math.sin(x * 0.3 + t * 3) > 0.85) px(g, '#ffffff', x, wy, 2, 1);
    }
    // sun + drifting clouds
    px(g, '#ffe08a', 175, -121, 13, 13); px(g, '#fff6c8', 176, -120, 11, 11); px(g, '#ffffff', 178, -118, 4, 3);
    for (var k = 0; k < 3; k++) {
      var cx = Math.round(((t * (3 + k) + k * 97) % 300) - 30), cy = -118 + k * 20;
      px(g, '#ffffff', cx, cy, 14, 3); px(g, '#ffffff', cx + 3, cy - 2, 7, 2); px(g, '#d8eefa', cx, cy + 3, 14, 1);
    }
  }

  function drawGates(world, g, camY, viewH) {
    var t = AD.time || 0;
    visibleChunks(world, camY, viewH, function (ch) {
      for (var i = 0; i < ch.gates.length; i++) {
        var gy = ch.gates[i].startM * TILE, row = Math.floor(gy / TILE);
        if (gy < camY - 20 || gy > camY + viewH + 20) continue;
        for (var x = 0; x < COLS * TILE; x++) {
          if (world.peek(Math.floor(x / TILE), row) !== WATER) continue;
          var sag = Math.round(Math.sin((x % 40) / 40 * Math.PI) * 3);
          px(g, '#1a2a33', x, gy + sag);
          if (x % 40 === 20) {
            px(g, '#0a0a0a', x - 2, gy + sag - 2, 5, 5); px(g, '#ffcc33', x - 1, gy + sag - 1, 3, 3);
            px(g, (Math.floor(t * 2) + x / 40) % 2 ? '#ff4040' : '#60ff80', x, gy + sag - 3);
          }
        }
      }
    });
  }

  W.drawBack = function (ctx, camY, viewH) {
    if (camY < 0) drawSurface(this, ctx, camY);
    drawDecorLayer(this, ctx, camY, viewH, 'back');
    drawGates(this, ctx, camY, viewH);
  };

  W.drawTiles = function (ctx, camY, viewH) {
    var self = this, t = AD.time || 0;
    visibleChunks(this, camY, viewH, function (ch) {
      if (ch.dirty || !ch.canvas) self.renderChunk(ch);
      ctx.drawImage(ch.canvas, 0, ch.i * CPX);
    });
    visibleChunks(this, camY, viewH, function (ch) {
      if (!ch.hazards) buildHazards(self, ch);
      for (var i = 0; i < ch.hazards.length; i++) {
        var hz = ch.hazards[i];
        if (hz.y < camY - 16 || hz.y > camY + viewH + 16) continue;
        drawHazard(ctx, hz, t);
      }
    });
  };

  W.drawFront = function (ctx, camY, viewH) {
    drawDecorLayer(this, ctx, camY, viewH, 'front');
  };

  // Extra: glows for bioluminescent decor, hazards and gate buoys (call during the light pass).
  W.addLights = function (camY, viewH) {
    if (!AD.light || !AD.light.glow) return;
    var self = this;
    visibleChunks(this, camY, viewH, function (ch) {
      var i;
      for (i = 0; i < ch.decor.length; i++) {
        var d = ch.decor[i], L = DECOR_LIGHT[d.id];
        if (!L || d.y < camY - 20 || d.y > camY + viewH + 20) continue;
        AD.light.glow(d.x, d.y - 4, L[0], L[1] || d.z.rock.accent, L[2]);
      }
      if (!ch.hazards) buildHazards(self, ch);
      for (i = 0; i < ch.hazards.length; i += 2) {
        var hz = ch.hazards[i];
        if (hz.z.dark < 0.4 || hz.y < camY - 16 || hz.y > camY + viewH + 16) continue;
        AD.light.glow(hz.x + 4, hz.y + 2, 9, hz.z.hazard.color, 0.35);
      }
      for (i = 0; i < ch.gates.length; i++) {
        var gy = ch.gates[i].startM * TILE;
        if (gy < camY - 20 || gy > camY + viewH + 20) continue;
        for (var x = 20; x < COLS * TILE; x += 40) AD.light.glow(x, gy, 10, '#ffcc33', 0.5);
      }
    });
  };

  AD.World = World;
})(window.AD = window.AD || {});
