/* QAPT project page — interactions. Vanilla JS, no dependencies.
   All numbers below are copied from the paper (Table 1, Fig. 4, Fig. 5 and the supplementary budget figure). */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var SVGNS = 'http://www.w3.org/2000/svg';
  var IMG = 'static/images/qapt/';
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function svg(tag, attrs, parent) {
    var n = document.createElementNS(SVGNS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function text(parent, x, y, str, attrs) {
    var t = svg('text', Object.assign({ x: x, y: y }, attrs || {}), parent);
    t.textContent = str;
    return t;
  }
  function html(tag, cls, inner, parent) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (inner != null) n.innerHTML = inner;
    if (parent) parent.appendChild(n);
    return n;
  }
  function fmt(n) { return n.toLocaleString('en-US'); }

  /* ------------------------------------------------------------------ data */

  var GROUPS = [
    ['uni', 'Uniform PT', '#808080'],
    ['rend', 'Rendering acceleration', '#aeb842'],
    ['fov', 'Image-space foveation', '#42b89b'],
    ['vlm', 'VLM acceleration', '#6342b8'],
    ['ours', 'QAPT (ours)', '#ff822f']
  ];
  // name, group, colour, light tint (colours taken from the paper's bar chart)
  var METHODS = {
    cycles: ['Cycles', 'uni', '#808080', '#e6e6e6'],
    eevee: ['EEVEE', 'rend', '#b8a442', '#eee8cc'],
    fastgi: ['FastGI', 'rend', '#aeb842', '#e9ecc7'],
    rtxpt: ['RTXPT', 'rend', '#73b842', '#dfeed3'],
    gaze: ['GazeVLM', 'fov', '#42b89b', '#daf2ec'],
    vicrop: ['ViCrop', 'fov', '#76c1bc', '#e5f9f8'],
    zoomeye: ['ZoomEye', 'fov', '#42acb8', '#cfebee'],
    fastv: ['FastV', 'vlm', '#4257b8', '#b0b9e2'],
    vzip: ['VisionZip', 'vlm', '#6342b8', '#ad9bdb'],
    sparse: ['SparseVLM', 'vlm', '#a45690', '#e6b9da'],
    ours: ['QAPT', 'ours', '#ff822f', '#ffcdab']
  };
  // Table 1: method, configuration, render ms, #tokens, VLM ms, end-to-end ms, VQA accuracy %
  var TABLE = [
    ['cycles', '1 spp', 35, 660, 145, 180, 34.4], ['cycles', '4 spp', 61, 660, 145, 206, 42.8], ['cycles', '32 spp', 264, 660, 145, 409, 73.0],
    ['eevee', '1 TAA', 180, 660, 145, 325, 57.4], ['eevee', '16 TAA', 218, 660, 145, 363, 60.9],
    ['fastgi', '1 spp', 30, 660, 145, 175, 51.3], ['fastgi', '4 spp', 50, 660, 145, 195, 51.8], ['fastgi', '32 spp', 196, 660, 145, 341, 70.3],
    ['rtxpt', '1 spp', 2, 660, 145, 147, 54.3], ['rtxpt', '4 spp', 10, 660, 145, 155, 69.9], ['rtxpt', '32 spp', 78, 660, 145, 223, 72.9],
    ['gaze', '32 spp, gaze given', 264, 2494, 210, 474, 75.2],
    ['vicrop', '32 spp, 3 VLM calls', 264, 2656, 628, 892, 71.0],
    ['zoomeye', '32 spp, 50 VLM calls', 264, 62859, 12522, 12786, 73.8],
    ['fastv', '32 spp', 264, 348, 110, 374, 64.3],
    ['vzip', '32 spp', 264, 64, 83, 347, 59.0], ['vzip', '32 spp', 264, 192, 104, 368, 68.1], ['vzip', '32 spp', 264, 462, 123, 387, 69.8],
    ['sparse', '32 spp', 264, 64, 98, 362, 58.2], ['sparse', '32 spp', 264, 124, 105, 369, 63.3], ['sparse', '32 spp', 264, 188, 107, 371, 66.6],
    ['ours', '0.8 spp', 54, 45, 44, 98, 84.0]
  ];
  var REFERENCE = { cfg: '512 spp', ms: 4162, acc: 86.4 };
  var BAR_ROWS = [2, 4, 7, 10, 11, 12, 13, 14, 17, 20, 21]; // the configurations shown in the paper's bar chart

  function rowTip(r) {
    var m = METHODS[r[0]];
    return '<b>' + m[0] + '</b> · ' + r[1] + ' · ' + fmt(r[3]) + ' tokens<br>render ' + fmt(r[2]) + ' + VLM ' + fmt(r[4]) +
      ' = <b>' + fmt(r[5]) + ' ms</b><br><b>' + r[6].toFixed(1) + '%</b> VQA accuracy';
  }

  /* --------------------------------------------------------- reveal on scroll */

  function initReveal() {
    var items = $$('.reveal, .chart, .patches');
    var vh = window.innerHeight;
    // Mark what is already on screen first, so nothing flashes when the hidden state switches on.
    items.forEach(function (n) {
      var r = n.getBoundingClientRect();
      if (r.top < vh * 0.94 && r.bottom > 0) n.classList.add('is-in');
    });
    document.documentElement.classList.add('js-ready');
    if (!('IntersectionObserver' in window) || reduceMotion) {
      items.forEach(function (n) { n.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -7% 0px', threshold: 0.08 });
    items.forEach(function (n) { if (!n.classList.contains('is-in')) io.observe(n); });
  }

  /* ------------------------------------------------- scroll progress + nav */

  function initNav() {
    var bar = $('.scroll-progress'), nav = $('.page-nav'), hero = $('#top');
    if (!bar || !nav) return;
    var links = $$('a', nav);
    var targets = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
    var current = -1, ticking = false;
    function update() {
      ticking = false;
      var y = window.scrollY, max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
      nav.classList.toggle('is-visible', y > (hero ? hero.offsetHeight - 90 : 200));
      var probe = window.innerHeight * 0.38, cur = -1;
      targets.forEach(function (t, i) { if (t && t.getBoundingClientRect().top <= probe) cur = i; });
      if (cur !== current) {
        current = cur;
        links.forEach(function (a, i) { a.classList.toggle('is-active', i === cur); });
        if (cur >= 0 && nav.scrollWidth > nav.clientWidth) {
          var a = links[cur];
          nav.scrollTo({ left: a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2, behavior: reduceMotion ? 'auto' : 'smooth' });
        }
      }
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  /* ------------------------------------------ header: noise that converges */

  /* The dark header is treated like a frame that is still being path traced. Every cell of a
     coarse grid keeps a convergence value in [0, 1]:
       - pointer inside the header: only the spot under the cursor receives enough samples
         to converge, everything else falls back to noise;
       - pointer gone (and on page load): convergence starts at the text and spreads
         outwards until the whole header is clean, then the loop stops.
     The noise has no colour of its own. Each cell multiplies whatever the page shows there
     (the true colour) by a random gain, like a Monte Carlo estimate at a low sample count:
     most samples return little light (gain below 1: black with alpha on the first canvas),
     a few return far too much (gain above 1: a second canvas in colour-dodge mode, which
     divides the colour below by 1 - grey). */
  function initDenoise() {
    var hero = $('.qapt-hero'), cv = $('.denoise-field');
    if (!hero || !cv || !cv.getContext || reduceMotion) return;
    var ctx = cv.getContext('2d');
    var dodge = !!(window.CSS && CSS.supports && CSS.supports('mix-blend-mode', 'color-dodge'));
    var cv2 = cv.cloneNode(false), ctx2 = cv2.getContext('2d'); // layer for gains above 1
    cv2.classList.add('is-gain');
    if (dodge) cv.parentNode.insertBefore(cv2, cv.nextSibling);
    var EDGE = 100;        // width of the converging front, CSS px
    var SETTLE_MS = 4000;  // time for the front to reach the farthest corner
    var R0 = 92, R1 = 150; // cursor spot: fully converged inside R0, untouched beyond R1
    var P_DARK = 0.62;     // share of cells whose samples came back too dark, at full noise
    var P_FIRE = 0.2;      // share of fireflies, at full noise
    var MAX_GAIN = 9;      // brightest firefly, as a multiple of the true colour
    var cell = 2, W = 0, H = 0, gw = 0, gh = 0, conv = null, dist = null, img = null, px = null, img2 = null, px2 = null, maxDist = 1;
    var mode = 'settle', t0 = -1, mx = 0, my = 0, running = false, visible = true, clean = false, last = 0, seed = 0x2545f491;

    // line boxes of the title and authors plus the link buttons, relative to the header
    function textRects() {
      var hr = hero.getBoundingClientRect(), out = [];
      var push = function (r) { if (r.width > 2 && r.height > 2) out.push([r.left - hr.left, r.top - hr.top, r.right - hr.left, r.bottom - hr.top]); };
      $$('.publication-title, .publication-authors', hero).forEach(function (n) {
        var range = document.createRange();
        range.selectNodeContents(n);
        Array.prototype.forEach.call(range.getClientRects(), push);
      });
      $$('.publication-links .button', hero).forEach(function (n) { push(n.getBoundingClientRect()); });
      return out;
    }

    // distance of every cell to the nearest text box; a coarse value noise bends the front a little
    function measure() {
      W = hero.clientWidth; H = hero.clientHeight;
      if (!W || !H) return;
      cell = W > 1700 ? 3 : 2;
      var nw = Math.ceil(W / cell), nh = Math.ceil(H / cell);
      if (nw !== gw || nh !== gh) {
        gw = nw; gh = nh; cv.width = cv2.width = gw; cv.height = cv2.height = gh;
        conv = new Float32Array(gw * gh); dist = new Float32Array(gw * gh);
        if (clean) for (var j = 0; j < conv.length; j++) conv[j] = 1;
        img = ctx.createImageData(gw, gh); px = new Uint32Array(img.data.buffer);
        img2 = ctx2.createImageData(gw, gh); px2 = new Uint32Array(img2.data.buffer);
      }
      var rects = textRects(), n = rects.length, NS = 110;
      var lw = Math.ceil(W / NS) + 2, lh = Math.ceil(H / NS) + 2, lat = new Float32Array(lw * lh), i, k;
      for (i = 0; i < lat.length; i++) lat[i] = Math.random();
      maxDist = 1;
      for (var gy = 0; gy < gh; gy++) {
        var y = (gy + 0.5) * cell, fy = y / NS, iy = fy | 0, ty = fy - iy;
        ty = ty * ty * (3 - 2 * ty);
        for (var gx = 0; gx < gw; gx++) {
          var x = (gx + 0.5) * cell, best = 1e12;
          for (k = 0; k < n; k++) {
            var r = rects[k];
            var dx = x < r[0] ? r[0] - x : (x > r[2] ? x - r[2] : 0);
            var dy = y < r[1] ? r[1] - y : (y > r[3] ? y - r[3] : 0);
            var q = dx * dx + dy * dy;
            if (q < best) best = q;
          }
          var d = n ? Math.sqrt(best) : Math.abs(y - H * 0.45);
          var fx = x / NS, ix = fx | 0, tx = fx - ix;
          tx = tx * tx * (3 - 2 * tx);
          var o = iy * lw + ix, a = lat[o], b = lat[o + 1], c = lat[o + lw], e = lat[o + lw + 1];
          var nz = a + (b - a) * tx + (c - a) * ty + (a - b - c + e) * tx * ty;
          d += (nz - 0.5) * Math.min(120, d);
          dist[gy * gw + gx] = d;
          if (d > maxDist) maxDist = d;
        }
      }
    }

    function frame(t) {
      if (!running) return;
      requestAnimationFrame(frame);
      if (t - last < 30 || !conv) return; // ~30 noise frames per second
      last = t;
      var hover = mode === 'hover', R = 0, busy = false, s = seed, i = 0;
      var cx = mx / cell, cy = my / cell, r0 = R0 / cell, r1 = R1 / cell, r0s = r0 * r0, r1s = r1 * r1, inv = 1 / (r1 - r0);
      if (!hover) {
        if (t0 < 0) t0 = t;
        var k = Math.max(0, Math.min(1, (t - t0) / SETTLE_MS));
        R = (maxDist + EDGE) * (1 - Math.pow(1 - k, 1.25));
      }
      for (var gy = 0; gy < gh; gy++) {
        var dy = gy - cy, dy2 = dy * dy;
        for (var gx = 0; gx < gw; gx++, i++) {
          var c = conv[i], tg;
          if (hover) {
            var dx = gx - cx, d2 = dx * dx + dy2;
            if (d2 >= r1s) tg = 0;
            else if (d2 <= r0s) tg = 1;
            else { tg = 1 - (Math.sqrt(d2) - r0) * inv; tg = tg * tg * (3 - 2 * tg); }
            c += (tg - c) * (tg > c ? 0.45 : 0.06); // converge fast, fall back to noise slowly: a short trail
          } else {
            tg = (R - dist[i]) / EDGE;
            if (tg > 1) tg = 1;
            if (tg > c) c += (tg - c) * 0.3;        // settling never adds noise back
          }
          conv[i] = c;
          var nl = 1 - c;                            // noise level of this cell
          px[i] = 0; px2[i] = 0;
          if (nl < 0.02) continue;
          busy = true;
          s ^= s << 13; s ^= s >>> 17; s ^= s << 5;  // xorshift32
          var u = s & 0xffff, w = (s >>> 16) & 0xff, td = 65536 * P_DARK * nl;
          if (u < td) {
            // too little light: true colour x gain, gain = 1 - alpha, alpha in [0.4, 1] at full noise
            px[i] = (nl * (102 + w * 0.6)) << 24;
          } else if (u < td + 65536 * P_FIRE * nl) {
            // a firefly: true colour x gain, mostly just above 1, occasionally up to MAX_GAIN
            var gain = 1 + nl * (MAX_GAIN - 1) * w * w * w * w / 4228250625, v = (255 * (1 - 1 / gain)) | 0;
            px2[i] = 0xff000000 | (v << 16) | (v << 8) | v;
          }
        }
      }
      seed = s;
      ctx.putImageData(img, 0, 0);
      if (dodge) ctx2.putImageData(img2, 0, 0);
      if (!hover && !busy) { running = false; clean = true; }
    }

    function start() { if (!running && visible && conv) { running = true; requestAnimationFrame(frame); } }
    function settle(delay) { mode = 'settle'; t0 = delay ? performance.now() + delay : -1; clean = false; start(); }

    measure();
    var again = function () { measure(); if (!clean) start(); };
    window.addEventListener('resize', again);
    window.addEventListener('load', again);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(again);

    hero.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var r = hero.getBoundingClientRect();
      mx = e.clientX - r.left; my = e.clientY - r.top;
      mode = 'hover'; clean = false;
      start();
    });
    hero.addEventListener('pointerleave', function () { if (mode === 'hover') settle(0); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (!visible) { running = false; if (mode === 'hover') { mode = 'settle'; t0 = -1; } }
        else if (!clean) start();
      }).observe(hero);
    }
    hero.classList.add('is-live');
    settle(450); // page load: hold the noisy frame for a moment, then let it converge
  }

  /* ------------------------------------------------------- count-up numbers */

  function initCounters() {
    var nodes = $$('[data-count]');
    if (reduceMotion || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        var n = e.target, raw = n.dataset.count, target = parseFloat(raw), dec = (raw.split('.')[1] || '').length, t0 = null;
        var shown = n.textContent, opts = { minimumFractionDigits: dec, maximumFractionDigits: dec };
        (function tick(t) {
          if (t0 === null) t0 = t;
          var k = Math.min(1, (t - t0) / 1200), eased = 1 - Math.pow(1 - k, 3);
          n.textContent = (target * eased).toLocaleString('en-US', opts);
          if (k < 1) requestAnimationFrame(tick); else n.textContent = shown;
        })(performance.now());
      });
    }, { threshold: 0.6 });
    nodes.forEach(function (n) { io.observe(n); });
  }

  /* ----------------------------------------------------------------- charts */

  var SCOPES = { curves: [], scatter: [] };

  // Hover / tap behaviour shared by all charts: focus one series (or group) and show a tooltip.
  function makeChart(host) {
    var tip = $('.tip', host) || html('div', 'tip', '', host);
    var sticky = null;
    function apply(key, val) {
      var on = val != null;
      host.classList.toggle('has-focus', on);
      $$('.ser', host).forEach(function (n) { n.classList.toggle('is-focus', on && n.dataset[key] === val); });
    }
    function place(e, content) {
      var r = host.getBoundingClientRect();
      tip.innerHTML = content;
      tip.classList.add('is-on');
      var half = tip.offsetWidth / 2, x = e.clientX - r.left, y = e.clientY - r.top;
      x = Math.max(half + 6 - r.left, Math.min(x, window.innerWidth - half - 6 - r.left));
      if (e.clientY - tip.offsetHeight - 16 < 0) y += tip.offsetHeight + 26;
      tip.style.left = x + 'px'; tip.style.top = y + 'px';
    }
    function restore() { if (sticky) apply(sticky[0], sticky[1]); else apply('m', null); }
    document.addEventListener('click', function () { tip.classList.remove('is-on'); restore(); });
    return {
      host: host,
      focus: function (key, val, keep) { if (keep !== undefined) sticky = keep ? [key, val] : null; if (val == null) restore(); else apply(key, val); },
      bind: function (node, content) {
        node.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { apply('m', node.dataset.m); place(e, content); } });
        node.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') place(e, content); });
        node.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { tip.classList.remove('is-on'); restore(); } });
        node.addEventListener('click', function (e) { e.stopPropagation(); apply('m', node.dataset.m); place(e, content); });
      }
    };
  }
  function freshSvg(host, w, h, label) {
    $$('svg, img', host).forEach(function (n) { n.remove(); });
    return svg('svg', { viewBox: '0 0 ' + w + ' ' + h, role: 'img', 'aria-label': label }, host);
  }
  function series(parent, m, extra) {
    return svg('g', Object.assign({ 'class': 'ser', 'data-m': m, 'data-g': METHODS[m][1] }, extra || {}), parent);
  }
  function drawLine(parent, pts, colour, width, delay) {
    var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0] + ' ' + p[1]; }).join('');
    svg('path', { 'class': 'hit', d: d, 'stroke-width': width * 9, fill: 'none', 'pointer-events': 'stroke' }, parent);
    var line = svg('path', { 'class': 'line', d: d, stroke: colour, 'stroke-width': width }, parent);
    line.style.setProperty('--len', Math.ceil(line.getTotalLength() + 1));
    line.style.setProperty('--d', (delay || 0) + 's');
    return line;
  }
  function marker(parent, shape, x, y, r, colour, delay, extra) {
    var n;
    if (shape === 'sq') n = svg('rect', { x: x - r, y: y - r, width: 2 * r, height: 2 * r });
    else if (shape === 'tri') n = svg('path', { d: 'M' + x + ' ' + (y - r * 1.25) + 'l' + (r * 1.1) + ' ' + (r * 2.1) + 'h' + (-r * 2.2) + 'z' });
    else if (shape === 'dia') n = svg('path', { d: 'M' + x + ' ' + (y - r * 1.3) + 'l' + (r * 1.3) + ' ' + (r * 1.3) + 'l' + (-r * 1.3) + ' ' + (r * 1.3) + 'l' + (-r * 1.3) + ' ' + (-r * 1.3) + 'z' });
    else n = svg('circle', { cx: x, cy: y, r: r });
    n.setAttribute('fill', colour);
    n.setAttribute('class', 'pop');
    for (var k in (extra || {})) n.setAttribute(k, extra[k]);
    n.style.setProperty('--d', (delay || 0) + 's');
    parent.appendChild(n);
    return n;
  }

  /* Left chart of the paper's Fig. 5: accuracy against samples per pixel.
     Geometry (axes, ticks and every data point) is copied from the vector figure, in its own units. */
  function chartAcc(host) {
    var s = freshSvg(host, 118, 128, 'VQA accuracy against average samples per pixel per frame');
    var c = makeChart(host), g = svg('g', {}, s);
    var Y = { 40: 89.95, 50: 73.81, 60: 57.67, 70: 41.53, 80: 25.39, 90: 9.25 };
    var X = function (v) { return 23.38 + 37.285 * Math.log10(v); };
    Object.keys(Y).forEach(function (v) {
      svg('path', { 'class': 'grid', d: 'M9.29 ' + Y[v] + 'H110', 'stroke-width': 0.33 }, g);
      svg('path', { 'class': 'axis', d: 'M7.1 ' + Y[v] + 'H9.29', 'stroke-width': 0.5 }, g);
      text(g, 6.2, Y[v] + 1.85, v, { 'class': 'tick', 'text-anchor': 'end', 'font-size': 5.2 });
    });
    svg('path', { 'class': 'axis', d: 'M9.29 106.54V3.4M9.29 106.54H112.4', 'stroke-width': 0.6 }, g);
    svg('path', { d: 'M9.29 0.4l1.55 3.6h-3.1zM115.6 106.54l-3.6 1.55v-3.1z', fill: '#2b2b2b' }, g);
    [1, 10, 100].forEach(function (v) {
      svg('path', { 'class': 'axis', d: 'M' + X(v) + ' 106.54v2.3', 'stroke-width': 0.55 }, g);
      text(g, X(v), 114.4, v, { 'class': 'tick', 'text-anchor': 'middle', 'font-size': 5.2 });
    });
    [0.5, 0.6, 0.7, 0.8, 0.9, 2, 3, 4, 5, 6, 7, 8, 9, 20, 30, 40, 50, 60, 70, 80, 90].forEach(function (v) {
      svg('path', { 'class': 'axis', d: 'M' + X(v) + ' 106.54v1.35', 'stroke-width': 0.44 }, g);
    });
    text(g, 11.8, 5.4, 'Accuracy (%)', { 'font-size': 5.6, 'font-weight': 700, fill: '#2b2b2b' });
    text(g, 60.5, 124.6, 'Average spp per frame', { 'font-size': 5.6, 'font-weight': 700, fill: '#2b2b2b', 'text-anchor': 'middle' });
    svg('path', { d: 'M9.29 14.85H110', stroke: '#a7a7a7', 'stroke-width': 0.77, 'stroke-dasharray': '0.77 1.07', fill: 'none' }, g);
    text(g, 109.6, 12.3, 'Reference (512 spp)', { 'font-size': 4.9, 'font-style': 'italic', fill: '#6b6b6b', 'text-anchor': 'end' });

    var SER = [
      ['cycles', 'sq', '#727272', [[23.62, 99.71], [34.89, 94.72], [45.47, 85.33], [66.8, 62.58], [82.97, 35.62], [92.35, 29.04]], '<b>Cycles</b> · uniform path tracing', 66.76],
      ['fastgi', 'tri', '#aeb842', [[23.65, 71.63], [34.83, 69.64], [45.74, 67.49], [66.77, 51.13], [83.04, 42.79], [91.97, 40.41]], '<b>FastGI</b> · rendering acceleration', 76.3],
      ['eevee', 'tri', '#b8a442', [[23.32, 61.59], [34.83, 58.02], [45.68, 56.3], [66.84, 55.51], [82.84, 54.84], [92.24, 54.45]], '<b>EEVEE Next</b> · rasterisation, TAA samples', 85.9],
      ['rtxpt', 'tri', '#73b842', [[23.33, 66.75], [34.74, 50.43], [45.96, 41.81], [66.58, 37.9], [83.1, 36.64], [91.89, 34.25]], '<b>RTXPT</b> · real-time path tracing with ReSTIR', 95.5]
    ];
    svg('rect', { x: 74.15, y: 61, width: 36.2, height: 40.6, rx: 1.4, fill: '#fff', stroke: '#8a8a8a', 'stroke-width': 0.25, 'class': 'fade' }, s);
    SER.forEach(function (d, i) {
      var grp = series(s, d[0]);
      drawLine(grp, d[3], d[2], 0.85, i * 0.12);
      d[3].forEach(function (p, j) { marker(grp, d[1], p[0], p[1], 1.85, d[2], 0.25 + i * 0.12 + j * 0.07); });
      c.bind(grp, d[4]);
      var leg = series(s, d[0], { 'class': 'ser fade' });
      svg('rect', { x: 75.2, y: d[5] - 4.6, width: 34, height: 9.2, fill: 'transparent' }, leg);
      marker(leg, d[1], 80.1, d[5], 2.3, d[2], 0).setAttribute('class', '');
      text(leg, 85, d[5] + 2.05, METHODS[d[0]][0], { 'font-size': 5.7, fill: '#2b2b2b' });
      c.bind(leg, d[4]);
    });
    var ours = series(s, 'ours');
    svg('circle', { cx: 19.36, cy: 17.97, r: 2.1, fill: '#ff822f', 'class': 'halo' }, ours);
    svg('circle', { cx: 19.36, cy: 17.97, r: 5.5, fill: 'transparent' }, ours);
    marker(ours, 'dot', 19.36, 17.97, 1.9, '#ff822f', 0.9);
    text(ours, 22.9, 22.6, 'QAPT (ours)', { 'font-size': 5.9, 'font-weight': 700, fill: '#2b2b2b', 'class': 'fade' });
    c.bind(ours, '<b>QAPT</b> · 0.8 spp on average · <b>84.0%</b>');
    return c;
  }

  /* Right chart of Fig. 5: end-to-end time, stacked as render + VLM (values from Table 1). */
  function chartTime(host) {
    var s = freshSvg(host, 127, 128, 'End-to-end render plus VLM time per question');
    var c = makeChart(host), g = svg('g', {}, s);
    var y0 = 105.8, k = 0.10435, x0 = 13.4;
    [0, 200, 400, 600, 800].forEach(function (v) {
      var y = y0 - v * k;
      if (v) svg('path', { 'class': 'grid', d: 'M' + x0 + ' ' + y + 'H125', 'stroke-width': 0.33 }, g);
      svg('path', { 'class': 'axis', d: 'M' + (x0 - 2.2) + ' ' + y + 'H' + x0, 'stroke-width': 0.55 }, g);
      text(g, x0 - 3.1, y + 1.85, v, { 'class': 'tick', 'text-anchor': 'end', 'font-size': 5.2 });
    });
    [100, 300, 500, 700].forEach(function (v) { svg('path', { 'class': 'axis', d: 'M' + (x0 - 1.3) + ' ' + (y0 - v * k) + 'H' + x0, 'stroke-width': 0.44 }, g); });
    svg('path', { 'class': 'axis', d: 'M' + x0 + ' ' + y0 + 'V12.2M' + x0 + ' 6.6V3.4M' + (x0 - 2.6) + ' ' + y0 + 'H126', 'stroke-width': 0.6 }, g);
    svg('path', { 'class': 'axis', d: 'M' + x0 + ' 12V6.8', 'stroke-width': 0.6, 'stroke-dasharray': '0.6 1.5' }, g);
    svg('path', { d: 'M' + x0 + ' 0.4l1.55 3.6h-3.1z', fill: '#2b2b2b' }, g);
    text(g, x0 + 2.4, 5.6, 'Render + VLM', { 'font-size': 5.6, 'font-weight': 700, fill: '#2b2b2b' });
    text(g, x0 + 2.4, 11.9, 'time (ms)', { 'font-size': 5.6, 'font-weight': 700, fill: '#2b2b2b' });
    var lg = svg('g', { 'class': 'fade' }, s);
    svg('rect', { x: 88, y: 33.5, width: 4.2, height: 4.2, fill: '#8a8a8a' }, lg);
    text(lg, 93.8, 37.2, 'render', { 'font-size': 4.9, fill: '#555' });
    svg('rect', { x: 88, y: 40.3, width: 4.2, height: 4.2, fill: '#e4e4e4', stroke: '#8a8a8a', 'stroke-width': 0.4 }, lg);
    text(lg, 93.8, 44, 'VLM', { 'font-size': 4.9, fill: '#555' });

    var XS = [19.25, 27.72, 36.09, 44.55, 57.74, 66.2, 74.94, 87.94, 95.97, 104.16, 117.34], bw = 7.12;
    BAR_ROWS.forEach(function (ri, i) {
      var r = TABLE[ri], m = METHODS[r[0]], x = XS[i], grp = series(s, r[0]);
      var hr = r[2] * k, top = y0 - r[5] * k, broken = top < 11;
      if (broken) top = 16.4;
      var grow = svg('g', { 'class': 'grow' }, grp);
      grow.style.setProperty('--d', (i * 0.05) + 's');
      svg('rect', { x: x, y: y0 - hr, width: bw, height: hr, fill: m[2] }, grow);
      svg('rect', { x: x + 0.27, y: top, width: bw - 0.54, height: y0 - hr - top, fill: m[3], stroke: m[2], 'stroke-width': 0.5 }, grow);
      var lab = svg('g', { 'class': 'fade' }, grp);
      lab.style.setProperty('--d', (0.5 + i * 0.05) + 's');
      var ly = top - 1.6;
      if (broken) {
        [14.4, 12.8, 11.2].forEach(function (yy) { svg('path', { d: 'M' + (x + 2.6) + ' ' + yy + 'h1.9', stroke: m[2], 'stroke-width': 0.7 }, lab); });
        svg('rect', { x: x + 0.27, y: 0.6, width: bw - 0.54, height: 8.6, fill: m[3], stroke: m[2], 'stroke-width': 0.5 }, lab);
        text(lab, x + bw + 1.6, 9.4, fmt(r[5]), { 'font-size': 5.2, 'font-weight': 500, fill: '#2b2b2b', transform: 'rotate(-62 ' + (x + bw + 1.6) + ' 9.4)' });
      } else {
        text(lab, x + bw / 2 - 1, ly, fmt(r[5]), { 'font-size': 5.2, 'font-weight': r[0] === 'ours' ? 700 : 500, fill: '#2b2b2b', transform: 'rotate(-62 ' + (x + bw / 2 - 1) + ' ' + ly + ')' });
      }
      var name = r[0] === 'ours' ? 'Ours' : m[0];
      text(grp, x + bw / 2 + 2.2, 110.6, name, { 'font-size': 5.2, 'font-weight': r[0] === 'ours' ? 700 : 400, fill: '#2b2b2b', 'text-anchor': 'end', transform: 'rotate(-52 ' + (x + bw / 2 + 2.2) + ' 110.6)' });
      svg('rect', { 'class': 'hit', x: x - 0.6, y: Math.min(top, 0.6), width: bw + 1.2, height: y0 - Math.min(top, 0.6) + 18 }, grp);
      c.bind(grp, rowTip(r));
    });
    return c;
  }

  /* Results: every row of Table 1 as accuracy against end-to-end time. */
  function chartScatter(host) {
    var narrow = window.matchMedia('(max-width: 720px)').matches;
    var W = narrow ? 440 : 900, H = narrow ? 360 : 362;
    var m = { l: narrow ? 40 : 52, r: narrow ? 58 : 92, t: 20, b: 46 };
    var fs = narrow ? 12.5 : 12.5, pw = W - m.l - m.r, ph = H - m.t - m.b, xmax = 950;
    var s = freshSvg(host, W, H, 'VQA accuracy against end-to-end time for all methods of Table 1');
    var c = makeChart(host), g = svg('g', {}, s);
    var X = function (ms) { return m.l + pw * ms / xmax; }, Y = function (a) { return m.t + ph * (1 - (a - 30) / 60); };
    var xb = m.l + pw + (narrow ? 34 : 54); // x of the off-scale column behind the axis break
    [30, 40, 50, 60, 70, 80, 90].forEach(function (v) {
      svg('path', { 'class': 'grid', d: 'M' + m.l + ' ' + Y(v) + 'H' + (W - 6), 'stroke-width': 1 }, g);
      text(g, m.l - 8, Y(v) + 4.3, v, { 'class': 'tick', 'text-anchor': 'end', 'font-size': fs });
    });
    (narrow ? [0, 200, 400, 600, 800] : [0, 100, 200, 300, 400, 500, 600, 700, 800, 900]).forEach(function (v) {
      svg('path', { 'class': 'axis', d: 'M' + X(v) + ' ' + Y(30) + 'v5', 'stroke-width': 1 }, g);
      text(g, X(v), Y(30) + 19, v, { 'class': 'tick', 'text-anchor': 'middle', 'font-size': fs });
    });
    var bx = m.l + pw + 8; // axis break
    svg('path', { 'class': 'axis', d: 'M' + m.l + ' ' + m.t + 'V' + Y(30) + 'H' + bx + 'M' + (bx + 10) + ' ' + Y(30) + 'H' + (W - 6), 'stroke-width': 1.2 }, g);
    svg('path', { 'class': 'axis', d: 'M' + (bx - 3) + ' ' + (Y(30) + 6) + 'l6 -12M' + (bx + 7) + ' ' + (Y(30) + 6) + 'l6 -12', 'stroke-width': 1.2 }, g);
    text(g, xb, Y(30) + 19, '> 1 s', { 'class': 'tick', 'text-anchor': 'middle', 'font-size': fs });
    text(g, m.l + pw / 2, H - 6, 'End-to-end time per question (ms)', { 'font-size': fs + 0.5, 'font-weight': 700, fill: '#2b2b2b', 'text-anchor': 'middle' });
    text(g, m.l + 8, m.t - 6, 'VQA accuracy (%)', { 'font-size': fs + 0.5, 'font-weight': 700, fill: '#2b2b2b' });
    // 10 fps guide and the 512-spp reference
    svg('path', { d: 'M' + X(100) + ' ' + Y(30) + 'V' + (m.t + 6), stroke: '#bdbdbd', 'stroke-width': 1.2, 'stroke-dasharray': '3 4', fill: 'none' }, g);
    text(g, X(100) + 6, Y(32.2), '10 fps', { 'font-size': fs - 1, fill: '#6b6b6b', 'font-weight': 500 });
    svg('path', { d: 'M' + m.l + ' ' + Y(86.4) + 'H' + (W - 6), stroke: '#a7a7a7', 'stroke-width': 1.4, 'stroke-dasharray': '2 4', fill: 'none' }, g);
    text(g, X(narrow ? 330 : 520), Y(86.4) - 6, narrow ? 'Reference · 512 spp · 4,162 ms' : 'Reference · 512 spp · 4,162 ms · 86.4%', { 'font-size': fs - 1, 'font-style': 'italic', fill: '#6b6b6b' });

    var SHAPE = { uni: 'sq', rend: 'tri', fov: 'dia', vlm: 'dot', ours: 'dot' };
    // label offset per method: dx, dy, anchor, row index to attach to, always visible?
    var LABEL = {
      cycles: [10, 5, 'start', 0, 1], fastgi: [-10, 4, 'end', 0, 1], rtxpt: [0, -11, 'middle', 2, 1], eevee: [-10, 5, 'end', 0, 1],
      gaze: [11, 4, 'start', 0, 1], vicrop: [0, -12, 'middle', 0, 1], zoomeye: narrow ? [0, -13, 'middle', 0, 1] : [W - 8 - xb, -13, 'end', 0, 1],
      fastv: [12, 4, 'start', 0, 0], vzip: [12, -2, 'start', 2, 0], sparse: [12, 9, 'start', 0, 0], ours: [15, 5, 'start', 0, 1]
    };
    var byMethod = {};
    TABLE.forEach(function (r) { (byMethod[r[0]] = byMethod[r[0]] || []).push(r); });
    Object.keys(byMethod).forEach(function (key, mi) {
      var rows = byMethod[key], meta = METHODS[key], off = key === 'zoomeye';
      var pts = rows.map(function (r) { return [off ? xb : X(r[5]), Y(r[6])]; });
      var line = svg('g', { 'class': 'ser', 'data-m': key, 'data-g': meta[1], 'pointer-events': 'none' }, s);
      if (pts.length > 1) {
        var p = svg('path', { 'class': 'line', d: pts.map(function (q, i) { return (i ? 'L' : 'M') + q[0] + ' ' + q[1]; }).join(''), stroke: meta[2], 'stroke-width': 1.6, opacity: 0.75 }, line);
        p.style.setProperty('--len', Math.ceil(p.getTotalLength() + 1));
        p.style.setProperty('--d', (0.2 + mi * 0.05) + 's');
      }
      var L = LABEL[key], lp = pts[L[3]];
      var label = key === 'ours' ? 'QAPT · 98 ms · 84.0%' : (off ? (narrow ? 'ZoomEye' : 'ZoomEye · 12,786 ms') : meta[0]);
      if (!narrow || key === 'ours' || off || L[4]) {
        var t = text(line, lp[0] + L[0], lp[1] + L[1], label, { 'font-size': key === 'ours' ? fs + 1.5 : fs - 1, 'font-weight': key === 'ours' ? 700 : 500, fill: key === 'ours' ? '#2b2b2b' : '#4a4a4a', 'text-anchor': L[2], 'class': 'fade lbl' + (L[4] ? '' : ' is-hid') });
        t.style.setProperty('--d', '0.9s');
      }
      if (key === 'ours') svg('circle', { cx: pts[0][0], cy: pts[0][1], r: 9, fill: '#ff822f', 'class': 'halo' }, line);
      rows.forEach(function (r, i) {
        var grp = series(s, key), q = pts[i], big = key === 'ours';
        svg('circle', { cx: q[0], cy: q[1], r: 11, fill: 'transparent' }, grp);
        marker(grp, SHAPE[meta[1]], q[0], q[1], big ? 8 : 5, meta[2], 0.35 + mi * 0.05 + i * 0.05, { stroke: '#fff', 'stroke-width': big ? 2 : 1.3 });
        c.bind(grp, rowTip(r));
      });
    });
    return c;
  }

  function initCharts() {
    var acc = $('[data-chart="acc"]'), time = $('[data-chart="time"]'), sc = $('[data-chart="scatter"]');
    if (acc) SCOPES.curves.push(chartAcc(acc));
    if (time) SCOPES.curves.push(chartTime(time));
    if (sc) {
      SCOPES.scatter.push(chartScatter(sc));
      var mq = window.matchMedia('(max-width: 720px)');
      var redraw = function () { chartScatter(sc); };
      if (mq.addEventListener) mq.addEventListener('change', redraw); else if (mq.addListener) mq.addListener(redraw);
    }
    $$('[data-group-chips]').forEach(function (box) {
      var charts = SCOPES[box.dataset.groupChips] || [], on = null;
      GROUPS.forEach(function (gr) {
        var b = html('button', 'chip', '<i></i>' + gr[1], box);
        b.type = 'button';
        b.style.setProperty('--c', gr[2]);
        var set = function (val, keep) { charts.forEach(function (c) { c.focus('g', val, keep); }); };
        b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') set(gr[0]); });
        b.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') set(null); });
        b.addEventListener('click', function (e) {
          e.stopPropagation();
          on = on === gr[0] ? null : gr[0];
          $$('.chip', box).forEach(function (x) { x.classList.toggle('is-on', x === b && on !== null); });
          set(on, on !== null);
        });
      });
    });
  }

  /* ------------------------------------ method: pipeline figure and step tabs */

  /* The pipeline figure is an inline SVG whose modules are groups: <g class="part" data-part="u|d|vlm">.
     Pointing at a module, or at a step card, puts data-spot on the figure and qapt.css fades the
     other groups. Nothing is drawn on top of the figure. */
  function initSteps() {
    var fig = $('#pipeline'), steps = $$('.step'), panels = $$('.step-panel');
    if (!steps.length) return;
    var timer = null;
    function spotlight(id, fromFigure) {
      clearTimeout(timer);
      if (fig) { if (id) fig.setAttribute('data-spot', id); else fig.removeAttribute('data-spot'); }
      steps.forEach(function (b) { b.classList.toggle('is-hover', !!fromFigure && b.dataset.step === id); });
    }
    if (fig) {
      $$('.part', fig).forEach(function (g) {
        var id = g.getAttribute('data-part');
        g.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') spotlight(id, true); });
        g.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') spotlight(null); });
      });
    }
    function activate(id) {
      steps.forEach(function (b) {
        var on = b.dataset.step === id;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      panels.forEach(function (p) {
        var on = p.dataset.panel === id;
        p.classList.toggle('is-active', on);
        if (on) $$('.patches', p).forEach(function (n) { n.classList.remove('is-in'); void n.offsetWidth; n.classList.add('is-in'); });
      });
    }
    steps.forEach(function (b) {
      var id = b.dataset.step;
      b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') spotlight(id); });
      b.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') spotlight(null); });
      b.addEventListener('focus', function () { spotlight(id); });
      b.addEventListener('blur', function () { spotlight(null); });
      b.addEventListener('click', function (e) {
        activate(id);
        if (e.pointerType && e.pointerType !== 'mouse') { spotlight(id); timer = setTimeout(function () { spotlight(null); }, 2600); }
      });
    });
  }

  /* Budget dial: six global multipliers from the supplementary budget figure.
     Accuracy other than the default is read off that figure's curve, hence the ≈. */
  var BUDGET = [['0.125×', '0.1 spp', '≈ 65%'], ['0.25×', '0.21 spp', '≈ 75%'], ['0.5×', '0.41 spp', '≈ 80%'],
                ['1×', '0.82 spp', '84.0%'], ['2×', '1.64 spp', '≈ 85%'], ['4×', '3.29 spp', '≈ 85%']];

  function initBudget() {
    var box = $('#budget');
    if (!box) return;
    var range = $('input', box), figs = $$('figure', box), names = ['budget_glass_', 'budget_mugs_'];
    var imgs = figs.map(function (f, fi) {
      var first = $('img', f), arr = [];
      for (var i = 0; i < BUDGET.length; i++) {
        if (i === 3) { arr.push(first); continue; }
        var im = document.createElement('img');
        im.alt = first.alt; im.decoding = 'async'; im.dataset.src = IMG + names[fi] + i + '.webp';
        f.insertBefore(im, first);
        arr.push(im);
      }
      return arr;
    });
    function update() {
      var i = +range.value, b = BUDGET[i];
      imgs.forEach(function (arr) {
        arr.forEach(function (im, j) {
          if (im.dataset.src && Math.abs(j - i) <= 5) { im.src = im.dataset.src; delete im.dataset.src; }
          im.classList.toggle('is-on', j === i);
        });
      });
      range.style.setProperty('--p', (i / 5 * 100) + '%');
      $('[data-budget-mult]', box).textContent = b[0];
      $('[data-budget-spp]', box).textContent = b[1];
      $('[data-budget-acc]', box).textContent = b[2] + ' accuracy';
      range.setAttribute('aria-valuetext', b[0] + ', ' + b[1] + ', ' + b[2] + ' accuracy');
    }
    range.addEventListener('input', update);
    range.style.setProperty('--p', '60%');
    var loaded = false;
    var preload = function () { if (!loaded) { loaded = true; update(); } };
    range.addEventListener('pointerdown', preload);
    range.addEventListener('focus', preload);
    $$('.step[data-step="d"]').forEach(function (b) { b.addEventListener('click', preload); });
  }

  /* Patch grid: which image patches of the Q1 rendering fall in the relevant region (30 x 22 grid, illustrative). */
  var PATCH_ROWS = { 10: [22, 24], 11: [21, 25], 12: [4, 7, 21, 24], 13: [3, 7, 21, 24], 14: [4, 7, 21, 24], 15: [4, 7, 21, 24], 16: [4, 8, 22, 23], 17: [4, 7], 18: [5, 7] };

  function initPatches() {
    var box = $('#patches');
    if (!box) return;
    var s = svg('svg', { viewBox: '0 0 30 22', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, box), i, d = '';
    for (i = 1; i < 30; i++) d += 'M' + i + ' 0V22';
    for (i = 1; i < 22; i++) d += 'M0 ' + i + 'H30';
    svg('path', { 'class': 'gridline', d: d, fill: 'none' }, s);
    Object.keys(PATCH_ROWS).forEach(function (row) {
      var spans = PATCH_ROWS[row];
      for (var k = 0; k < spans.length; k += 2) {
        for (var x = spans[k]; x <= spans[k + 1]; x++) {
          var cell = svg('rect', { 'class': 'cell', x: x, y: +row, width: 1, height: 1 }, s);
          cell.style.setProperty('--d', (0.25 + Math.random() * 0.7).toFixed(2) + 's');
        }
      }
    });
  }

  /* ---------------------------------- demo: five scenes, three questions each */

  /* One entry per scene. `path` is the prefix of its image files: path + 'q1_ours.webp' ... 'q3_budget.webp'
     for the three questions, path + 'ref.webp', 'rtxpt.webp', 'eevee.webp', 'cycles.webp' for the renderings
     to compare against. Render times (`ms` of a scene: one per entry of BASELINES; `ms` of a question) are
     only known for the first scene, the one in the paper's figure; without them only the samples are shown. */
  var SCENES = [
    { path: 'ud_', ms: ['4218 ms', '78 ms', '218 ms', '264 ms'], questions: [
      { q: 'What is <b>behind</b> the colourless glass container?', spp: '2.04', comp: 'Transmission' },
      { q: 'Which way is the handle of the <b>polished</b> mug pointing to?', spp: '0.32', comp: 'Glossy' },
      { q: 'What sits closest to the vase <b>floating</b> above the table?', spp: '1.41', comp: 'Diffuse' }] },
    // { path: 'demo/h0187/', questions: [
    //   { q: 'What stands <b>behind</b> the clear glass box, seen through it?', spp: '0.93', comp: 'Transmission' },
    //   { q: 'Looking at the <b>glossy</b> mug, which way is its handle facing?', spp: '0.31', comp: 'Glossy' },
    //   { q: 'Among all the objects, which one is nearest to the <b>hovering</b> cup?', spp: '0.94', comp: 'Diffuse' }] },
    { path: 'demo/h0392/', questions: [
      { q: 'Which item is directly on the left of the <b>metallic</b> bottle in the picture?', spp: '2.47', comp: 'Glossy' },
      { q: 'What sits closest to the glass with water <b>in</b> it?', spp: '0.14', comp: 'Transmission' },
      { q: 'Which object is located nearest to the <b>glossy</b> vase?', spp: '0.63', comp: 'Glossy' }] },
    { path: 'demo/h0019/', questions: [
      { q: '<b>How many</b> donuts are on the tabletop?', spp: '0.26', comp: 'Diffuse' },
      { q: 'Which object has been placed inside the <b>glossy</b> bowl?', spp: '0.67', comp: 'Glossy' },
      { q: 'Among all the objects, which one is nearest to the cup that <b>floats</b> above the table?', spp: '1.07', comp: 'Diffuse' }] },
    { path: 'demo/e0117/', questions: [
      { q: 'Which item is directly on the right of the <b>metallic</b> vase in the picture?', spp: '1.70', comp: 'Glossy' },
      { q: 'What is in the <b>polished</b> bowl?', spp: '0.70', comp: 'Glossy' },
      { q: 'Which object is located nearest to the <b>polished</b> cup?', spp: '0.61', comp: 'Glossy' }] }
  ];
  var VIEWS = [['ours', 'Rendering'], ['diffuse', 'Diffuse rel.'], ['glossy', 'Glossy rel.'], ['trans', 'Transm. rel.'], ['budget', 'Budget']];
  var VIEW_TAG = { diffuse: 'diffuse relevance', glossy: 'glossy relevance', trans: 'transmission relevance', budget: 'sample budget' };
  var BASELINES = [['ref', 'Reference', '512 spp', '#9a9a9a'], ['rtxpt', 'RTXPT', '32 spp', '#73b842'],
                   ['eevee', 'EEVEE', '16 TAA', '#b8a442'], ['cycles', 'Cycles', '32 spp', '#808080']];

  function initDemo() {
    var cmp = $('#cmp');
    if (!cmp) return;
    var state = { scene: 0, q: 0, view: 'ours', base: 0, x: 58 };
    var layers = { base: $('.cmp-base', cmp), top: $('.cmp-top', cmp) };

    function swap(layer, src, alt) {
      var old = $('img.is-on', layer);
      layer.dataset.want = src;
      if (old && old.getAttribute('src') === src) return;
      var im = document.createElement('img');
      im.alt = alt; im.decoding = 'async';
      im.onload = function () {
        if (layer.dataset.want !== src) { im.remove(); return; }   // a later choice has overtaken this one
        $$('img', layer).forEach(function (o) { if (o !== im) { o.classList.remove('is-on'); setTimeout(function () { o.remove(); }, 450); } });
        im.classList.add('is-on');
      };
      layer.appendChild(im);
      im.src = src;
    }
    function setX(x) {
      state.x = Math.max(2, Math.min(98, x));
      cmp.style.setProperty('--x', state.x + '%');
      cmp.setAttribute('aria-valuenow', Math.round(state.x));
    }
    function render() {
      var sc = SCENES[state.scene], q = sc.questions[state.q], b = BASELINES[state.base];
      var pre = IMG + sc.path + 'q' + (state.q + 1) + '_';
      swap(layers.top, pre + state.view + '.webp', 'QAPT ' + state.view + ' for the selected question');
      swap(layers.base, IMG + sc.path + b[0] + '.webp', b[1] + ' rendering of the scene');
      $('[data-cmp-left]', cmp).textContent = b[1] + ' · ' + b[2] + (sc.ms ? ' · ' + sc.ms[state.base] : '');
      $('[data-cmp-right]', cmp).textContent = state.view === 'ours' ? 'QAPT · ' + q.spp + ' spp' + (q.ms ? ' · ' + q.ms : '') : 'QAPT · ' + VIEW_TAG[state.view];
      $('[data-cmp-q]', cmp).innerHTML = '“' + q.q + '”';
      $('[data-read-spp]').textContent = q.spp;
      $('[data-read-ms]').textContent = q.ms || '';
      $('[data-read-ms]').parentNode.hidden = !q.ms;
      $('[data-read-comp]').textContent = q.comp;
      $$('.scene-tab').forEach(function (n, i) { n.classList.toggle('is-on', i === state.scene); n.setAttribute('aria-selected', i === state.scene); });
      $$('.qbtn').forEach(function (n, i) { n.classList.toggle('is-on', i === state.q); n.setAttribute('aria-pressed', i === state.q); });
      $$('.thumb').forEach(function (n) {
        n.classList.toggle('is-on', n.dataset.view === state.view);
        $('img', n).src = pre + n.dataset.view + '.webp';
      });
      $$('[data-baselines] .chip').forEach(function (n, i) {
        n.classList.toggle('is-on', i === state.base);
        n.title = BASELINES[i][2] + (sc.ms ? ' · ' + sc.ms[i] : '');
      });
    }

    var sbox = $('[data-scenes]'), qbox = $('[data-questions]'), vbox = $('[data-views]'), bbox = $('[data-baselines]');
    function listQuestions() {
      qbox.innerHTML = '';
      SCENES[state.scene].questions.forEach(function (q, i) {
        var b = html('button', 'qbtn', '<span class="qbtn-no">Q' + (i + 1) + '</span><span class="q">' + q.q + '</span>', qbox);
        b.type = 'button';
        b.addEventListener('click', function () { state.q = i; state.view = 'ours'; render(); if (state.x < 45) sweep(58); });
      });
    }
    if (sbox) {
      SCENES.forEach(function (sc, i) {
        var b = html('button', 'chip scene-tab', 'Scene ' + (i + 1), sbox);
        b.type = 'button'; b.setAttribute('role', 'tab');
        b.addEventListener('click', function () {
          if (state.scene === i) return;
          state.scene = i; state.q = 0; state.view = 'ours';
          listQuestions(); render();
          if (state.x < 45) sweep(58);
        });
      });
    }
    listQuestions();
    VIEWS.forEach(function (v) {
      var b = html('button', 'thumb', '<img alt="" loading="lazy"><span>' + v[1] + '</span>', vbox);
      b.type = 'button'; b.dataset.view = v[0]; b.setAttribute('aria-label', 'Show ' + v[1]);
      b.addEventListener('click', function () { state.view = v[0]; render(); if (state.x < 60) sweep(72); });
    });
    BASELINES.forEach(function (bl, i) {
      var b = html('button', 'chip', '<i></i>' + bl[1], bbox);
      b.type = 'button'; b.style.setProperty('--c', bl[3]);
      b.addEventListener('click', function () { state.base = i; render(); if (state.x > 45) sweep(32); });
    });

    // dragging the divider
    var dragging = false, anim = null;
    function fromEvent(e) { var r = cmp.getBoundingClientRect(); setX((e.clientX - r.left) / r.width * 100); }
    function sweep(to) {
      if (reduceMotion) { setX(to); return; }
      cancelAnimationFrame(anim);
      var from = state.x, t0 = performance.now();
      (function tick(t) {
        var k = Math.min(1, (t - t0) / 650), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        setX(from + (to - from) * e);
        if (k < 1) anim = requestAnimationFrame(tick);
      })(t0);
    }
    cmp.addEventListener('pointerdown', function (e) {
      dragging = true; cancelAnimationFrame(anim); cmp.classList.add('is-drag');
      try { cmp.setPointerCapture(e.pointerId); } catch (err) {}
      fromEvent(e);
    });
    cmp.addEventListener('pointermove', function (e) { if (dragging) fromEvent(e); });
    ['pointerup', 'pointercancel'].forEach(function (ev) { cmp.addEventListener(ev, function () { dragging = false; cmp.classList.remove('is-drag'); }); });
    cmp.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { setX(state.x - 4); e.preventDefault(); }
      if (e.key === 'ArrowRight') { setX(state.x + 4); e.preventDefault(); }
    });
    setX(58);
    render();
    // one gentle sweep the first time the demo scrolls into view, to show that it can be dragged
    if (!reduceMotion && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        io.disconnect();
        setTimeout(function () { sweep(84); setTimeout(function () { if (!dragging) sweep(58); }, 900); }, 500);
      }, { threshold: 0.55 });
      io.observe(cmp);
    }
  }

  /* --------------------------------------------------------- key number rows */

  /* A .stat-row wraps when it holds more items than columns (--cols / --cols-phone).
     The hairline on the left of an item is dropped wherever a new line starts. */
  function initStatRows() {
    var rows = $$('.stat-row');
    function mark() {
      rows.forEach(function (row) {
        var prev = null;
        $$('.stat', row).forEach(function (it) {
          it.classList.toggle('is-row-start', !prev || it.offsetTop > prev.offsetTop + 2);
          prev = it;
        });
      });
    }
    mark();
    window.addEventListener('resize', mark);
    window.addEventListener('load', mark);
  }

  /* --------------------------------------------------------------- lightbox */

  function initLightbox() {
    var items = $$('.zoomable');
    if (!items.length) return;
    var box = html('div', 'lightbox', '<img alt="">', document.body), im = $('img', box), copy = null;
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Enlarged figure');
    function close() { box.classList.remove('is-on'); }
    items.forEach(function (it) {
      it.addEventListener('click', function () {
        var inner = $('img', it), art = $('svg', it), w = 0, h = 0;
        if (copy) { box.removeChild(copy); copy = null; }
        if (art) {
          // an inline vector figure is shown as a copy of itself, so it stays sharp at any size
          var vb = art.viewBox.baseVal;
          w = vb.width; h = vb.height;
          copy = art.cloneNode(true);
          copy.style.aspectRatio = w + ' / ' + h;
          box.appendChild(copy);
        } else {
          im.src = it.dataset.zoom || (inner && inner.src) || '';
          im.alt = inner ? inner.alt : '';
          if (inner) { w = inner.naturalWidth; h = inner.naturalHeight; }
        }
        im.hidden = !!art;
        // very wide figures get a taller, sideways-scrollable view on phones (see .lightbox.is-wide)
        box.classList.toggle('is-wide', w > h * 2.2);
        box.scrollLeft = 0;
        box.classList.add('is-on');
      });
    });
    box.addEventListener('click', close);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }

  /* ---------------------------------------- videos: only play while on screen */

  function initVideos() {
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause();
      });
    }, { threshold: 0.05 });
    $$('video[autoplay]').forEach(function (v) { io.observe(v); });
  }

  function init() {
    [initCharts, initSteps, initBudget, initPatches, initDemo, initStatRows, initLightbox, initReveal, initNav, initDenoise, initCounters, initVideos]
      .forEach(function (fn) { try { fn(); } catch (err) { if (window.console) console.error('[qapt] ' + (fn.name || 'init') + ' failed', err); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
