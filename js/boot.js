/* boot.js: runs before first paint. Picks the language (saved choice, else the browser's) and marks JS as on. */
try{var l=localStorage.getItem('lang');document.documentElement.lang=l||((navigator.language||'').toLowerCase().indexOf('hu')===0?'hu':'en')}catch(e){}document.documentElement.classList.add('js');
