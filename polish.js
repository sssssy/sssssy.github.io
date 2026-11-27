/* Small effects for the homepage. No dependencies; everything degrades to the plain page if this file is missing. */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Dark mode. The saved choice is also applied by a one-line script in <head>, before the first paint.
  var root = document.documentElement, THEME_KEY = 'jf-theme';
  try { if (localStorage.getItem(THEME_KEY) === 'dark') root.setAttribute('data-theme', 'dark'); } catch (e) {}

  function init() {
    var body = document.body;

    // Mode button (Vader / Anakin); the choice is remembered on this device.
    var themeBtn = document.createElement('button');
    themeBtn.type = 'button';
    themeBtn.className = 'theme-btn';
    // the picture is the side one would switch to: Vader while the page is light, Anakin while it is dark
    themeBtn.innerHTML = '<img class="to-dark" src="common_resources/vader.png" alt="">' +
      '<img class="to-light" src="common_resources/anakin.png" alt="">';
    function labelTheme() {
      var dark = root.getAttribute('data-theme') === 'dark';
      themeBtn.title = dark ? 'Back to the light side' : 'Join the dark side';
      themeBtn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
      themeBtn.setAttribute('aria-pressed', dark ? 'true' : 'false');
    }
    themeBtn.addEventListener('click', function () {
      var dark = root.getAttribute('data-theme') !== 'dark';
      if (dark) root.setAttribute('data-theme', 'dark'); else root.removeAttribute('data-theme');
      try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch (e) {}
      labelTheme();
    });
    labelTheme();
    body.appendChild(themeBtn);
    // It sits just beyond the tip of the lightsaber, beside the text column. Being fixed to the window, it keeps
    // that spot when the page scrolls. Where the window has no room beside the text (phones), it moves in, the
    // blade ends in front of it, and it steps aside as soon as the page is scrolled, so it never covers the text.
    var TIP_GAP = 6;   // px between the blade's tip and the button
    function placeTheme() {
      var blade = document.querySelector('hr');
      if (!blade) return;
      blade.style.removeProperty('--blade-gap');
      var r = blade.getBoundingClientRect(), w = themeBtn.offsetWidth, h = themeBtn.offsetHeight;
      var left = r.right + TIP_GAP, most = root.clientWidth - w - 4, tight = left > most;
      if (tight) {
        left = most;
        blade.style.setProperty('--blade-gap', Math.round(r.right - left + TIP_GAP) + 'px');
      }
      themeBtn.style.left = Math.round(left) + 'px';
      themeBtn.style.right = 'auto';
      themeBtn.style.top = Math.round(r.top + window.pageYOffset + r.height / 2 - h / 2) + 'px';
      themeBtn.classList.toggle('is-tight', tight);
      dodgeText();
    }
    function dodgeText() {
      themeBtn.classList.toggle('is-away', themeBtn.classList.contains('is-tight') && window.pageYOffset > 24);
    }
    window.addEventListener('scroll', dodgeText, { passive: true });
    placeTheme();
    window.addEventListener('resize', placeTheme);
    window.addEventListener('load', placeTheme);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeTheme);

    // Lightsaber rule under the name: click the hilt (or the blade) to switch it off and on.
    var saber = document.querySelector('hr');
    if (saber) {
      saber.title = '"The Force is with you, young Skywalker. But you are not a Jedi yet."';
      saber.addEventListener('click', function () { saber.classList.toggle('is-off'); });
    }

    // Obi-Wan: sound rings and a little pop of the speech bubble on every click, plus a public tally of all clicks.
    // The tally is kept by a small Cloudflare Worker of our own, which stores it in Workers KV (binding COUNTS):
    //   GET <HI_API>/get/<HI_KEY>  reads it,   GET <HI_API>/hit/<HI_KEY>  adds one and returns the new value.
    // If the Worker cannot be reached, the page just shows no number. A new HI_KEY starts a new tally at zero.
    var HI_API = 'https://obi-wan-hello-counts.jiahui-fan-1998.workers.dev', HI_KEY = 'said-hi';
    var obi = document.getElementById('obi-wan');
    if (obi) {
      var table = obi.closest('table'), hint = table.querySelector('h2 ~ i small') || table.querySelector('h2 ~ i');
      var tally = null, count = null;
      var showCount = function (n) {
        if (typeof n !== 'number' || !hint) return;
        count = n;
        if (!tally) { tally = document.createElement('span'); tally.className = 'hi-count'; hint.appendChild(tally); }
        tally.innerHTML = ' (<b>' + n.toLocaleString('en-US') + '</b> ' + (n === 1 ? 'hello' : 'hellos') + ' so far)';
      };
      var ask = function (path) {
        if (!window.fetch) return;
        fetch(HI_API + path + HI_KEY)
          .then(function (r) { return r.status === 404 ? { value: 0 } : r.json(); })
          .then(function (d) { if (count === null || d.value > count) showCount(d.value); })
          .catch(function () {});
      };
      ask('/get/');
      obi.addEventListener('click', function () {
        table.classList.remove('said');
        void table.offsetWidth;            // restart the animation
        table.classList.add('said');
        if (count !== null) showCount(count + 1);   // show it at once; the reply corrects it if others clicked meanwhile
        ask('/hit/');
      });
    }

    // Timeline: wrap the trailing "(2020 - 2025)" of each entry so the years can be styled.
    Array.prototype.forEach.call(document.querySelectorAll('ul.timeline li'), function (li) {
      var node = li.firstChild;
      if (!node || node.nodeType !== 3) return;
      var m = node.nodeValue.match(/^([\s\S]*?)\s*(\([^()]*\))\s*$/);
      if (!m) return;
      node.nodeValue = m[1] + ' ';
      var span = document.createElement('span');
      span.className = 'when';
      span.textContent = m[2];
      li.insertBefore(span, node.nextSibling);
    });

    // Publication thumbnails: a glossy highlight and a slight tilt that follow the cursor.
    Array.prototype.forEach.call(document.querySelectorAll('.imgtable tr'), function (row) {
      var img = row.querySelector('#td-pubs-fig img');
      if (!img) return;
      var wrap = document.createElement('span');
      wrap.className = 'thumb';
      img.parentNode.insertBefore(wrap, img);
      wrap.appendChild(img);
      if (reduce) return;
      row.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse') return;
        var r = wrap.getBoundingClientRect();
        var x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
        var y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
        wrap.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
        wrap.style.setProperty('--my', (y * 100).toFixed(1) + '%');
        wrap.style.setProperty('--ry', ((x - 0.5) * 9).toFixed(2) + 'deg');
        wrap.style.setProperty('--rx', ((0.5 - y) * 7).toFixed(2) + 'deg');
      });
      row.addEventListener('pointerleave', function () {
        wrap.style.setProperty('--rx', '0deg');
        wrap.style.setProperty('--ry', '0deg');
      });
    });

    // Gentle reveal of each block as it scrolls into view.
    if (reduce || !('IntersectionObserver' in window)) return;
    var blocks = [];
    Array.prototype.forEach.call(body.children, function (el) {
      if (/^(H2|DIV|P|TABLE)$/.test(el.tagName) && !el.classList.contains('imgtable')) blocks.push(el);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.imgtable tr'), function (tr) { blocks.push(tr); });
    var vh = window.innerHeight;
    blocks.forEach(function (el) {
      el.classList.add('rv');
      var r = el.getBoundingClientRect();
      if (r.top < vh * 0.95) el.classList.add('in');   // already on screen: never hide it
    });
    document.documentElement.classList.add('fx');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    blocks.forEach(function (el) { if (!el.classList.contains('in')) io.observe(el); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
