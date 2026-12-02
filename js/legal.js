/* legal.js: the EN/HU switch on the legal page. Shares the 'lang' choice with the home page. */
(function () {
  'use strict';
  var root = document.documentElement;
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  var titles = { en: 'Legal notice and privacy · Bencze Barnabás Iván', hu: 'Impresszum és adatkezelés · Bencze Barnabás Iván' };
  var labels = { en: 'Magyar nyelvre váltás', hu: 'Switch to English' };
  var lang = store('lang') || ((navigator.language || '').toLowerCase().indexOf('hu') === 0 ? 'hu' : 'en');
  function apply(l) {
    lang = l; root.lang = l; document.title = titles[l];
    var tg = document.querySelector('[data-lang-toggle]');
    if (tg) tg.setAttribute('aria-label', labels[l]);
  }
  apply(lang);
  var tg = document.querySelector('[data-lang-toggle]');
  if (tg) tg.addEventListener('click', function () { apply(lang === 'en' ? 'hu' : 'en'); store('lang', lang); });
})();
