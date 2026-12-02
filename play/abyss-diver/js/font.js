/* ABYSS DIVER - font.js
 * Bitmap pixel font: ASCII 32..126, 5x7 caps, lowercase with 2-px descenders.
 * Cell 5x9, advance 6, line height 10. Glyph atlases are cached per (color, scale).
 */
(function (AD) {
  'use strict';

  var ADV = 6, GW = 5, GH = 9, LINE = 10;
  var FIRST = 32, LAST = 126, COUNT = LAST - FIRST + 1;
  var ATLAS_COLS = 16, ATLAS_ROWS = Math.ceil(COUNT / ATLAS_COLS);

  // Each glyph = up to 9 rows; each row one base-32 char (bit 16 = leftmost column).
  // Trailing empty rows are omitted. Order: ASCII 32..126.
  var DATA = ',4444404,aaa,aavavaa,4fke5u4,op248j3,cik8lid,448,2488842,8422248,04lel4,044v44,00000448,000e,' +
    '0000004,11248gg,ehjlphe,4c4444e,eh1248v,v2421he,26aiv22,vgu11he,68guhhe,v124888,ehhehhe,ehhf12c,004004,' +
    '00400448,1248421,00v0v,g84248g,eh12404,ehnlnge,ehhvhhh,uhhuhhu,ehggghe,sihhhis,vgguggv,vgguggg,ehgnhhf,' +
    'hhhvhhh,e44444e,72222ic,hikokih,ggggggv,hrllhhh,hhpljhh,ehhhhhe,uhhuggg,ehhhlid,uhhukih,fgge11u,v444444,' +
    'hhhhhhe,hhhhha4,hhhllla,hha4ahh,hha4444,v1248gv,e88888e,gg84211,e22222e,4ah,0000000v,84,00e1fhf,gguhhhu,' +
    '00fgggf,11fhhhf,00ehvge,698s888,00fhhhf1e,ggmphhh,40c444e,2062222ic,ggikoki,c44444e,00qlllh,00mphhh,' +
    '00ehhhe,00uhhhugg,00fhhhf11,00mpggg,00fge1u,88s8896,00hhhjd,00hhha4,00hhlla,00ha4ah,00hhhhf1e,00v248v,' +
    '3448443,4444444,o44244o,008l2';

  var B32 = '0123456789abcdefghijklmnopqrstuv';
  var GLYPHS = []; // GLYPHS[i] = array of 9 row bitmasks
  (function decode() {
    var parts = DATA.split(',');
    for (var i = 0; i < COUNT; i++) {
      var s = parts[i] || '';
      var rows = [];
      for (var r = 0; r < GH; r++) {
        var ch = s.charAt(r);
        rows.push(ch ? B32.indexOf(ch) : 0);
      }
      GLYPHS.push(rows);
    }
  })();

  // Map common non-ASCII characters to something the font can show.
  var SUBST = {
    '‘': "'", '’': "'", '“': '"', '”': '"', '—': '-', '–': '-',
    '…': '...', '×': 'x', '·': '.', '•': '*', ' ': ' ', '\t': '  ',
    'é': 'e', 'è': 'e', 'á': 'a', 'à': 'a', 'ó': 'o', 'ö': 'o', 'ü': 'u',
    'í': 'i', 'ú': 'u', 'ñ': 'n', '°': 'o', '→': '>', '←': '<'
  };
  var NON_ASCII = /[^\x20-\x7e\n]/;
  function normalize(text) {
    text = (text === undefined || text === null) ? '' : String(text);
    if (!NON_ASCII.test(text)) return text;
    var out = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      var code = text.charCodeAt(i);
      if (ch === '\n' || (code >= FIRST && code <= LAST)) out += ch;
      else if (ch === '\r') continue;
      else if (SUBST[ch] !== undefined) out += SUBST[ch];
      else out += '?';
    }
    return out;
  }

  // ------------------------------------------------------------ atlases
  var atlasCache = {};   // key -> { canvas, s }
  var atlasOrder = [];   // LRU-ish (insertion order)
  var MAX_ATLASES = 48;
  var baseAtlas = {};    // integer scale -> white atlas canvas

  function buildBase(s) {
    if (baseAtlas[s]) return baseAtlas[s];
    var c = AD.util.makeCanvas(ATLAS_COLS * ADV * s, ATLAS_ROWS * LINE * s);
    var g = c.getContext('2d');
    g.fillStyle = '#ffffff';
    for (var i = 0; i < COUNT; i++) {
      var gx = (i % ATLAS_COLS) * ADV * s, gy = Math.floor(i / ATLAS_COLS) * LINE * s;
      var rows = GLYPHS[i];
      for (var r = 0; r < GH; r++) {
        var bits = rows[r];
        if (!bits) continue;
        // merge horizontal runs into single rects
        var x = 0;
        while (x < GW) {
          if (bits & (16 >> x)) {
            var x0 = x;
            while (x < GW && (bits & (16 >> x))) x++;
            g.fillRect(gx + x0 * s, gy + r * s, (x - x0) * s, s);
          } else x++;
        }
      }
    }
    baseAtlas[s] = c;
    return c;
  }

  function getAtlas(color, s) {
    var key = color + '|' + s;
    var a = atlasCache[key];
    if (a) return a;
    var base = buildBase(s);
    var c = AD.util.makeCanvas(base.width, base.height);
    var g = c.getContext('2d');
    g.drawImage(base, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-over';
    a = { canvas: c, s: s };
    atlasCache[key] = a;
    atlasOrder.push(key);
    if (atlasOrder.length > MAX_ATLASES) {
      var old = atlasOrder.shift();
      delete atlasCache[old];
    }
    return a;
  }

  // ------------------------------------------------------------ measuring
  function lineWidth(line, scale) {
    var n = line.length;
    return n > 0 ? (n * ADV - 1) * scale : 0;
  }

  function measure(text, scale) {
    scale = scale || 1;
    text = normalize(text);
    var lines = text.split('\n');
    var w = 0;
    for (var i = 0; i < lines.length; i++) {
      var lw = lineWidth(lines[i], scale);
      if (lw > w) w = lw;
    }
    return w;
  }

  function wrap(text, maxWidth, scale) {
    scale = scale || 1;
    text = normalize(text);
    var maxChars = Math.max(1, Math.floor((maxWidth / scale + 1) / ADV));
    var paras = text.split('\n');
    var out = [];
    for (var p = 0; p < paras.length; p++) {
      var para = paras[p];
      if (para.length <= maxChars) { out.push(para); continue; }
      var words = para.split(' ');
      var cur = '';
      for (var w = 0; w < words.length; w++) {
        var word = words[w];
        // very long word: hard-break it
        while (word.length > maxChars) {
          if (cur.length) {
            var room = maxChars - cur.length - 1;
            if (room >= 3) {
              out.push(cur + ' ' + word.substr(0, room));
              word = word.substr(room);
              cur = '';
              continue;
            }
            out.push(cur);
            cur = '';
          }
          out.push(word.substr(0, maxChars));
          word = word.substr(maxChars);
        }
        if (!cur.length) cur = word;
        else if (cur.length + 1 + word.length <= maxChars) cur += ' ' + word;
        else { out.push(cur); cur = word; }
      }
      out.push(cur);
    }
    return out;
  }

  // ------------------------------------------------------------ drawing
  function drawLine(ctx, line, x, y, atlas, scale) {
    var s = atlas.s;
    var cw = ADV * s, chh = LINE * s;  // atlas cell size
    var dw = GW * scale, dh = GH * scale; // equals GW*s, GH*s for integer scales
    var src = atlas.canvas;
    for (var i = 0; i < line.length; i++) {
      var code = line.charCodeAt(i);
      if (code === 32) continue;
      var idx = code - FIRST;
      if (idx < 0 || idx >= COUNT) idx = 63 - FIRST; // '?'
      var sx = (idx % ATLAS_COLS) * cw, sy = Math.floor(idx / ATLAS_COLS) * chh;
      ctx.drawImage(src, sx, sy, GW * s, GH * s, Math.round(x + i * ADV * scale), y, dw, dh);
    }
  }

  function drawPass(ctx, lines, x, y, scale, align, color) {
    var s = Math.max(1, Math.round(scale));
    if (Math.abs(scale - s) > 0.001) s = Math.max(1, Math.ceil(scale));
    var atlas = getAtlas(color, s);
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (!line.length) continue;
      var lw = lineWidth(line, scale);
      var lx = x;
      if (align === 'center') lx = x - lw / 2;
      else if (align === 'right') lx = x - lw;
      lx = Math.round(lx);
      drawLine(ctx, line, lx, Math.round(y + i * LINE * scale), atlas, scale);
    }
  }

  // opts: {color, scale, align, shadow, alpha, outline (extra: 1-px outline color)}
  function draw(ctx, text, x, y, opts) {
    opts = opts || {};
    var scale = opts.scale || 1;
    var align = opts.align || 'left';
    var color = opts.color || '#ffffff';
    text = normalize(text);
    if (!text.length) return 0;
    var lines = text.split('\n');
    var alpha = (opts.alpha === undefined || opts.alpha === null) ? 1 : opts.alpha;
    if (alpha <= 0) return measure(text, scale);
    var prevAlpha = ctx.globalAlpha;
    if (alpha < 1) ctx.globalAlpha = prevAlpha * alpha;
    var u = Math.max(1, Math.round(scale));
    if (opts.outline) {
      drawPass(ctx, lines, x - u, y, scale, align, opts.outline);
      drawPass(ctx, lines, x + u, y, scale, align, opts.outline);
      drawPass(ctx, lines, x, y - u, scale, align, opts.outline);
      drawPass(ctx, lines, x, y + u, scale, align, opts.outline);
    }
    if (opts.shadow) {
      var d = scale >= 2 ? u : 1;
      drawPass(ctx, lines, x, y + d, scale, align, opts.shadow);
      if (scale >= 3) drawPass(ctx, lines, x + Math.floor(u / 2), y + d, scale, align, opts.shadow);
    }
    drawPass(ctx, lines, x, y, scale, align, color);
    if (alpha < 1) ctx.globalAlpha = prevAlpha;
    var w = 0;
    for (var i = 0; i < lines.length; i++) { var lw = lineWidth(lines[i], scale); if (lw > w) w = lw; }
    return w;
  }

  AD.font = {
    draw: draw,
    measure: measure,
    wrap: wrap,
    LINE: LINE,
    ADVANCE: ADV,
    HEIGHT: GH,
    // Height of a block of n lines at a scale (extra helper)
    blockHeight: function (lines, scale) { return (lines > 0 ? (lines - 1) * LINE + 7 : 0) * (scale || 1); }
  };
})(window.AD = window.AD || {});
