// Portfolio v2: loader -> portrait + signature -> fly through the work -> glass panels. EN / HU.
import { createCosmos, workS } from './gl.js?v=mx6gcv50';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const html = document.documentElement;
const body = document.body;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = matchMedia('(max-width: 820px), (pointer: coarse)').matches;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pad2 = n => String(n).padStart(2, '0');
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };

let D, T, lang = html.lang === 'hu' ? 'hu' : 'en';
const L = () => T[lang];
const title = w => (lang === 'hu' ? w.titleHu : w.title);

// ---------------------------------------------------------------- loader: monogram draws itself
const loader = $('#loader'), pct = $('#loadPct');
function prepStrokes(svg) {
  return $$('path', svg).map(p => { const len = Math.ceil(p.getTotalLength()) + 2; p.style.setProperty('--len', len); return { p, len }; });
}
function drawStrokes(list, total, delay = 0, ease = 'cubic-bezier(.65,0,.35,1)') {
  const sum = list.reduce((a, b) => a + b.len, 0);
  let t = delay;
  return Promise.all(list.map(({ p, len }) => {
    const d = Math.max(120, total * len / sum);
    const a = p.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: d, delay: t, easing: ease, fill: 'forwards' });
    t += d * .82;
    return a.finished;
  }));
}
const monoStrokes = prepStrokes($('#monoLoader'));
const monoDrawn = reduce ? Promise.resolve() : drawStrokes(monoStrokes, 2100, 250);
if (reduce) monoStrokes.forEach(({ p }) => (p.style.strokeDashoffset = 0));

let shown = 0, goal = 0;
(function tickPct() {
  shown += (goal - shown) * .12;
  pct.textContent = Math.round(shown);
  if (!loader.classList.contains('done')) requestAnimationFrame(tickPct);
})();
const track = (p, w) => p.then(r => { goal = clamp(goal + w, 0, 100); return r; });

const v = (() => { const l = $('link[href^="data/works.json"]'); return l ? l.href.split('v=')[1] : ''; })();
const getJSON = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); });
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = rej; i.src = src; })
  .then(i => (window.createImageBitmap ? createImageBitmap(i) : i));

const webgl2 = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
const useGL = webgl2 && !reduce;
if (!useGL) html.classList.add('static');

const ready = Promise.all([
  track(getJSON(`data/works.json?v=${v}`), 25),
  useGL ? track(getJSON(`data/atlas.json?v=${v}`), 10) : null,
  useGL ? track(getJSON(`data/portrait.json?v=${v}`), 10) : null,
  useGL ? track(loadImg(`atlas/atlas-sm.webp?v=${v}`), 40) : null,
  track(document.fonts ? document.fonts.load('italic 400 40px "Instrument Serif"').catch(() => {}) : Promise.resolve(), 15),
]);
const timeout = new Promise(r => setTimeout(() => r('timeout'), 9000));

Promise.race([Promise.all([ready, monoDrawn, new Promise(r => setTimeout(r, reduce ? 0 : 2900))]), timeout]).then(async res => {
  let parts;
  try { parts = await Promise.race([ready, new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 50))]); } catch { parts = null; }
  if (!parts) { // data did not come: show the static page rather than hang
    html.classList.add('static');
    try { parts = [await getJSON(`data/works.json?v=${v}`)]; } catch { parts = [null]; }
  }
  goal = 100;
  start(parts);
});

// ---------------------------------------------------------------- start
let cosmos = null;
const S = { s: 0, target: 0, morph: 0, intro: 0, mx: 0, my: 0, tmx: 0, tmy: 0, hover: -1, dirty: true };

async function start([data, atlas, portrait, atlasImg]) {
  D = data; T = D ? D.t : null;
  if (D) applyLang();
  if (useGL && D && atlas && portrait && atlasImg && !html.classList.contains('static')) {
    try {
      cosmos = createCosmos($('#gl'), { atlas, portrait, works: D.works, mobile, v, onTile: () => { S.dirty = true; } });
      S.lite = !!(navigator.connection && navigator.connection.saveData);
      cosmos.setTexture(atlasImg);
      onResize();
    } catch (e) { console.warn(e); cosmos = null; html.classList.add('static'); }
  } else html.classList.add('static');
  await flyLogo();
  intro();
}

// the loader monogram flies into the header logo
function flyLogo() {
  const from = $('#monoLoader').getBoundingClientRect(), to = $('#monoLogo').getBoundingClientRect();
  const svg = $('#monoLoader');
  if (reduce || !from.width) { loader.classList.add('done'); body.classList.add('logo-in'); return Promise.resolve(); }
  const clone = svg.cloneNode(true);
  clone.removeAttribute('id'); clone.classList.add('fly');
  Object.assign(clone.style, { left: from.left + 'px', top: from.top + 'px', width: from.width + 'px', height: from.height + 'px' });
  body.appendChild(clone);
  svg.style.visibility = 'hidden';
  loader.classList.add('done');
  const sx = to.width / from.width, sy = to.height / from.height;
  const a = clone.animate([
    { transform: 'translate(0,0) scale(1,1)' },
    { transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${sx}, ${sy})` },
  ], { duration: 1000, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' });
  return a.finished.then(() => { body.classList.add('logo-in'); clone.remove(); });
}

// ---------------------------------------------------------------- intro: stars -> portrait, signature writes itself
const signStrokes = prepStrokes($('#sign'));
function intro() {
  let i = 0;
  for (const ch of $$('.name .ch')) ch.style.setProperty('--i', i++);
  $$('.top .rise').forEach((el, k) => el.style.setProperty('--d', `${.35 + k * .08}s`));
  $$('.hero .rise').forEach((el, k) => el.style.setProperty('--d', `${.9 + k * .12}s`));
  requestAnimationFrame(() => body.classList.add('on'));
  if (!cosmos) { signStrokes.forEach(({ p }) => (p.style.strokeDashoffset = 0)); routeFromUrl(); return; }
  const t0 = performance.now(), dur = 2800;
  const step = now => {
    const t = clamp((now - t0) / dur, 0, 1);
    S.intro = t; S.dirty = true;
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  setTimeout(() => drawStrokes(signStrokes, 2600, 0, 'cubic-bezier(.45,.05,.35,1)'), 1100);
  setTimeout(routeFromUrl, 1600);
  loop();
  // the sharp atlas, once the intro has settled (big upload: done while nothing else is going on)
  if (!mobile && !(navigator.connection && navigator.connection.saveData)) {
    setTimeout(() => loadImg(`atlas/atlas.webp?v=${v}`).then(img => { cosmos.setTexture(img); S.dirty = true; }).catch(() => {}), 4200);
  }
}

// ---------------------------------------------------------------- frame loop (draws only when something changed)
let last = performance.now(), frames = 0, slow = 0, ratio = Math.min(devicePixelRatio || 1, 2);
const minRatio = Math.min(ratio, 1.25);   // never drop so low that the images look pixelated
let curWork = -1;
function loop() {
  requestAnimationFrame(loop);
  const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now;
  if (document.hidden) return;
  const k = 1 - Math.exp(-dt * (mobile ? 6 : 5.2));
  const ds = S.target - S.s;
  if (Math.abs(ds) > .0005) { S.s += ds * k; S.dirty = true; } else if (S.s !== S.target) { S.s = S.target; S.dirty = true; }
  const km = 1 - Math.exp(-dt * 3);
  if (Math.abs(S.tmx - S.mx) + Math.abs(S.tmy - S.my) > .0005) { S.mx += (S.tmx - S.mx) * km; S.my += (S.tmy - S.my) * km; S.dirty = true; }
  const morph = clamp(S.s / 9, 0, 1);
  if (morph !== S.morph) { S.morph = morph; S.dirty = true; }
  if (!S.dirty) return;
  S.dirty = false;
  if (cosmos.render(S)) S.dirty = true;
  ui();
  // adaptive resolution: if frames are slow, render fewer pixels
  frames++;
  if (dt > .028) slow++;
  if (frames >= 50) { if (slow > 18 && ratio > minRatio) { ratio = Math.max(minRatio, ratio - .25); onResize(); } frames = 0; slow = 0; }
}

// DOM reacting to the flight
const sign = $('#sign'), hud = { num: $('#hudNum'), t: $('#hudTitle'), k: $('#hudKind'), i: $('#hudI') };
let flying = false;
let signOp = -1;
function ui() {
  const op = Math.round(clamp(1 - S.morph * 2.2, 0, 1) * 100) / 100;
  if (op !== signOp) { signOp = op; sign.style.opacity = op; }
  const f = S.s > 2.2;
  if (f !== flying) { flying = f; body.classList.toggle('flying', f); }
  const k = clamp(Math.round((S.s - workS(0)) / 13), 0, D.works.length - 1);
  if (k !== curWork) { curWork = k; setHud(true); }
}
function setHud(anim) {
  const w = D.works[curWork]; if (!w) return;
  hud.num.textContent = pad2(w.n); hud.i.textContent = w.n;
  hud.t.textContent = title(w); hud.k.textContent = w.kind[lang];
  // WAAPI instead of a class re-add: no forced layout in the middle of the flight
  if (anim && !reduce) for (const el of [hud.num, hud.t, hud.k]) el.animate(
    [{ opacity: 0, transform: 'translateY(.35em)' }, { opacity: 1, transform: 'none' }],
    { duration: 420, easing: 'cubic-bezier(.2,.7,.2,1)' });
}

// ---------------------------------------------------------------- input: wheel / touch / keys -> target
const maxS = () => workS(D.works.length - 1) + 3;
const go = s => { S.target = clamp(s, 0, maxS()); };
const panel = $('#panel');
const panelOpen = () => panel.classList.contains('open');
addEventListener('wheel', e => {
  if (!cosmos || panelOpen()) return;
  e.preventDefault();
  const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
  go(S.target + clamp(d, -220, 220) * .021);
}, { passive: false });
let ty = null, tv = 0, tt = 0;
addEventListener('touchstart', e => { if (!cosmos || panelOpen() || e.target.closest('button,a')) return; ty = e.touches[0].clientY; tv = 0; tt = performance.now(); }, { passive: true });
addEventListener('touchmove', e => {
  if (ty === null) return;
  const y = e.touches[0].clientY, now = performance.now();
  const d = (ty - y) * .055;
  go(S.target + d); tv = d / Math.max(8, now - tt) * 16; ty = y; tt = now;
}, { passive: true });
addEventListener('touchend', () => { if (ty === null) return; go(S.target + tv * 14); ty = null; }, { passive: true });
addEventListener('keydown', e => {
  if (e.key === 'Escape' && panelOpen()) { closePanel(); return; }
  if (!cosmos || panelOpen() || e.target.closest('input,textarea')) return;
  const next = dir => { const k = flying ? clamp(curWork + dir, 0, D.works.length - 1) : (dir > 0 ? 0 : 0); if (!flying && dir < 0) return go(0); go(workS(k)); };
  if (['ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); next(1); }
  if (['ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); if (flying && curWork === 0) go(0); else next(-1); }
  if (e.key === 'Home') go(0);
  if (e.key === 'End') go(workS(D.works.length - 1));
});
$('#explore').addEventListener('click', () => (cosmos ? go(workS(0)) : $('#all').scrollIntoView({ behavior: 'smooth' })));
$('#backHome').addEventListener('click', () => go(0));
$('#hudNow').addEventListener('click', () => openWork(D.works[curWork]));

// pointer: parallax in the hero, hover + click on the tiles in flight
const tag = $('#hoverTag');
let px = -1, py = -1, pickQueued = false;
addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') return;
  S.tmx = (e.clientX / innerWidth - .5) * 2; S.tmy = -(e.clientY / innerHeight - .5) * 2;
  px = e.clientX; py = e.clientY;
  if (!pickQueued && cosmos) { pickQueued = true; requestAnimationFrame(doPick); }
}, { passive: true });
function doPick() {
  pickQueued = false;
  const overUi = document.elementFromPoint(px, py);
  const h = !panelOpen() && overUi && overUi.id === 'gl' ? cosmos.pick(px, py, S.morph) : -1;
  if (h !== S.hover) { S.hover = h; S.dirty = true; body.classList.toggle('can-pick', h >= 0); }
  if (h >= 0) { const w = D.works[cosmos.featIndex[h]]; if (tag.dataset.w !== w.id) { tag.dataset.w = w.id; tag.textContent = `${pad2(w.n)} · ${title(w)}`; } tag.classList.add('on'); }
  else tag.classList.remove('on');
  tag.style.transform = `translate3d(${px + 16}px, ${py + 14}px, 0)`;
}
$('#gl').addEventListener('click', e => {
  if (!cosmos) return;
  const h = cosmos.pick(e.clientX, e.clientY, S.morph);
  if (h >= 0) openWork(D.works[cosmos.featIndex[h]]);
});

// ---------------------------------------------------------------- panels
const scroller = $('#panelScroll'), acts = $('#panelActs');
let lastFocus = null, panelKind = null, panelWork = null;
function showPanel(kind, htmlStr, actions = '') {
  panelKind = kind;
  scroller.innerHTML = htmlStr; acts.innerHTML = actions;
  [...scroller.children].forEach((el, i) => el.style.setProperty('--i', i));
  scroller.scrollTop = 0;
  if (!panelOpen()) lastFocus = document.activeElement;
  panel.classList.remove('open'); void panel.offsetWidth;
  panel.classList.add('open'); panel.setAttribute('aria-hidden', 'false');
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', kind === 'work' ? title(panelWork) : L()[{ list: 'navWork', about: 'navAbout', contact: 'navContact' }[kind]]);
  $$('.top__nav [data-open]').forEach(b => b.setAttribute('aria-current', String(b.dataset.open === kind)));
  tag.classList.remove('on'); S.hover = -1; S.dirty = true;
  setTimeout(() => panel.focus({ preventScroll: true }), 60);
}
function closePanel() {
  if (!panelOpen()) return;
  panel.classList.remove('open'); panel.setAttribute('aria-hidden', 'true');
  $$('video', panel).forEach(v => v.pause());
  $$('.top__nav [data-open]').forEach(b => b.setAttribute('aria-current', 'false'));
  if (panelKind === 'work') history.replaceState(null, '', location.pathname);
  panelKind = null; panelWork = null;
  if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
}
panel.addEventListener('click', e => { if (e.target.closest('[data-close]')) closePanel(); });
$$('[data-open]').forEach(b => b.addEventListener('click', () => openKind(b.dataset.open)));
function openKind(k) { if (!D) return; if (panelOpen() && panelKind === k) return closePanel(); ({ list: openList, about: openAbout, contact: openContact })[k](); }

const ICON = {
  link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
  out: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10-6.5z"/></svg>',
  mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v12H4zM4 7l8 6 8-6"/></svg>',
};
function cta() {
  const t = L();
  return `<div class="p-cta"><p><span class="k">${esc(t.ctaK)}</span><strong>${esc(t.ctaV)}</strong></p>
    <div class="row"><a class="pill pill--light" href="mailto:${D.site.email}">${esc(t.ctaBtn)}</a><a class="pill" href="cv/bencze-barnabas-ivan-cv-${lang}.pdf" target="_blank" rel="noopener">${esc(t.ctaCv)}</a></div></div>`;
}

function openWork(w, fly = false) {
  if (!w) return;
  panelWork = w;
  const t = L();
  if (fly && cosmos) go(workS(w.n - 1));
  history.replaceState(null, '', `?work=${w.id}`);
  const imgs = w.items.map(it => {
    const cls = it.k === 'mobile' ? ' class="phone"' : '';
    return `<figure${cls}><img src="media/${w.id}/${it.f}" alt="${esc(title(w))}" loading="lazy" decoding="async"></figure>`;
  });
  let vid = '';
  if (w.episodes) {
    vid = `<div class="p-eps" role="group">${w.episodes.map((e, i) => `<button type="button" data-ep="${e}" aria-pressed="${i === 0}">${esc(epName(e))}</button>`).join('')}</div>
      <figure class="vert"><video controls playsinline preload="none" poster="media/${w.id}/${w.items[0].f}" src="media/${w.id}/ep-${w.episodes[0]}.mp4"></video></figure>`;
  } else if (w.video) {
    const vert = w.video.h > w.video.w;
    vid = `<figure class="${vert ? 'vert' : ''}"><video controls playsinline preload="none" poster="media/${w.id}/${w.items[0].f}" src="media/${w.id}/${w.video.f}"></video></figure>`;
  }
  const shown = w.video || w.episodes ? imgs.slice(1) : imgs;
  const meta = `<div class="p-meta"><span>${esc(t.cat[w.cat])} · ${w.items.length} ${esc(t.pieces)}${w.concept ? `<span class="p-tag">${esc(t.concept)}</span>` : ''}</span><span>${esc(w.year)}</span></div>`;
  let a = `<button type="button" class="pill" data-copy>${ICON.link}<span>${esc(t.copy)}</span></button>`;
  if (w.play) a += `<a class="pill pill--light" href="${w.play}" target="_blank" rel="noopener">${ICON.play}<span>${esc(t.play)}</span></a>`;
  else if (w.link) a += `<a class="pill pill--light" href="${w.link}" target="_blank" rel="noopener">${ICON.out}<span>${esc(t.visit)}</span></a>`;
  showPanel('work', `${meta}<h2 class="p-h">${esc(title(w))}</h2><p class="p-desc">${esc(w.desc[lang])}</p>
    <div class="p-media">${vid}${shown.join('')}</div>${cta()}`, a);
}
const EP = { discovereu: ['DiscoverEU', 'DiscoverEU'], lakhatas: ['Housing', 'Lakhatás'], matolcsy: ['Matolcsy', 'Matolcsy'], nemetgazdasag: ['German economy', 'Német gazdaság'], schengen: ['Schengen', 'Schengen'] };
const epName = e => EP[e][lang === 'hu' ? 1 : 0];
panel.addEventListener('click', e => {
  const ep = e.target.closest('[data-ep]');
  if (ep) {
    $$('[data-ep]', panel).forEach(b => b.setAttribute('aria-pressed', String(b === ep)));
    const vEl = $('video', panel); vEl.src = `media/${panelWork.id}/ep-${ep.dataset.ep}.mp4`; vEl.play().catch(() => {});
  }
  if (e.target.closest('[data-copy]')) copy(location.href, L().copied);
  const ce = e.target.closest('[data-copy-email]');
  if (ce) copy(D.site.email, L().copied.replace(/link|Link/, 'E-mail'));
  const wo = e.target.closest('[data-work-open]');
  if (wo) { const w = D.works.find(x => x.id === wo.dataset.workOpen); closePanel(); if (cosmos) { go(workS(w.n - 1)); setTimeout(() => openWork(w), 1100); } else openWork(w); }
});

function openList() {
  const t = L();
  showPanel('list', `<p class="p-meta"><span>${esc(t.onPage)}</span></p><h2 class="p-h p-h--s">${esc(t.listK)}</h2>
    <ol class="p-list">${D.works.map(w => `<li><button type="button" data-work-open="${w.id}"><span class="n">${pad2(w.n)}</span>
      <img src="media/${w.id}/${w.items[0].f}" alt="" loading="lazy" decoding="async"><span class="t">${esc(title(w))}</span><span class="c">${esc(t.cat[w.cat])}${w.concept ? ' · ' + esc(t.concept) : ''}</span></button></li>`).join('')}</ol>`);
}
function openAbout() {
  const t = L();
  showPanel('about', `<p class="p-meta"><span>${esc(t.aboutK)}</span></p><h2 class="p-h p-h--s">${esc(t.aboutH)}</h2>
    <p class="p-desc">${esc(t.aboutP1)}</p><p class="p-desc">${esc(t.aboutP2)}</p>
    <div class="p-grid">
      <div><span class="k">${esc(t.winsK)}</span><ul>${t.wins.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <div><span class="k">${esc(t.statsK)}</span><ul>${t.stats.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <div><span class="k">${esc(t.onPageK)}</span><p>${esc(t.onPage)}</p></div>
      <div><span class="k">${esc(t.contactK)}</span><p><button type="button" class="link" data-open-contact>${esc(t.emailK)}, ${esc(t.igK)}, ${esc(t.cvK)}</button></p></div>
    </div>${cta()}`);
}
function openContact() {
  const t = L();
  showPanel('contact', `<p class="p-meta"><span>${esc(t.contactK)}</span></p><h2 class="p-h">${esc(t.ctaV)}</h2>
    <div class="p-grid">
      <div><span class="k">${esc(t.emailK)}</span><p><a class="link" href="mailto:${D.site.email}">${esc(D.site.email)}</a></p><p><button type="button" class="link" data-copy-email>${esc(t.copyEmail)}</button></p></div>
      <div><span class="k">${esc(t.igK)}</span><p><a class="link" href="https://www.instagram.com/${D.site.instagram}/" target="_blank" rel="noopener">@${esc(D.site.instagram)}</a></p></div>
      <div><span class="k">${esc(t.timeK)}</span><p>${esc(t.basedV)}, <time data-clock>--:--</time></p></div>
      <div><span class="k">${esc(t.cvK)}</span><p><a class="link" href="cv/bencze-barnabas-ivan-cv-en.pdf" target="_blank" rel="noopener">${esc(t.cvEn)}</a>, <a class="link" href="cv/bencze-barnabas-ivan-cv-hu.pdf" target="_blank" rel="noopener">${esc(t.cvHu)}</a></p></div>
    </div>
    <p class="p-foot"><a href="legal.html">${esc(t.legal)}</a> · ${esc(t.notrack)}</p>`);
  clock();
}
panel.addEventListener('click', e => { if (e.target.closest('[data-open-contact]')) openContact(); });

const toast = document.createElement('div'); toast.className = 'toast'; toast.setAttribute('role', 'status'); body.appendChild(toast);
function copy(text, msg) {
  (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).catch(() => {}).finally(() => {
    toast.textContent = msg; toast.classList.add('on'); clearTimeout(copy.t); copy.t = setTimeout(() => toast.classList.remove('on'), 1800);
  });
}

// static list buttons (no WebGL / reduced motion)
$('#all').addEventListener('click', e => { const b = e.target.closest('[data-work-open]'); if (b && D) openWork(D.works.find(w => w.id === b.dataset.workOpen)); });

// deep link: ?work=<id>
function routeFromUrl() {
  const id = new URLSearchParams(location.search).get('work');
  const w = id && D && D.works.find(x => x.id === id);
  if (w) { if (cosmos) { go(workS(w.n - 1)); setTimeout(() => openWork(w), 1200); } else openWork(w); }
}

// ---------------------------------------------------------------- language, clock, resize
function applyLang() {
  html.lang = lang;
  const t = L();
  $$('[data-i18n]').forEach(el => { const k = el.dataset.i18n; if (typeof t[k] === 'string') el.textContent = t[k]; });
  document.title = t.docTitle;
  $$('.all__item').forEach(li => { const w = D.works.find(x => x.id === li.dataset.work); if (!w) return;
    $('.all__t', li).textContent = title(w); $('.all__k', li).textContent = `${w.kind[lang]} · ${w.year}`; const d = $('.all__d', li); d.textContent = w.desc[lang]; d.lang = lang; });
  if (curWork >= 0) setHud(false);
  if (panelOpen()) { if (panelKind === 'work') openWork(panelWork); else ({ list: openList, about: openAbout, contact: openContact })[panelKind](); }
}
$('[data-lang]').addEventListener('click', () => { lang = lang === 'hu' ? 'en' : 'hu'; store('lang', lang); applyLang(); });

function clock() {
  const s = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Budapest' }).format(new Date());
  $$('[data-clock]').forEach(el => (el.textContent = s));
}
clock(); setInterval(clock, 15000);

function onResize() {
  if (!cosmos) return;
  cosmos.resize(innerWidth, innerHeight, ratio);
  S.dirty = true;
}
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(onResize, 120); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = performance.now(); S.dirty = true; } });
