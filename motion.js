/* Motion layer. Progressive: everything reads fine without it. */
(function () {
  'use strict';
  var doc = document.documentElement;
  doc.classList.remove('no-js');

  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  function reduced() { return reduceMQ.matches; }
  var raf = window.requestAnimationFrame || function (f) { return setTimeout(f, 16); };

  /* ---------- progress bar, header state, active nav ---------- */
  var prog = document.querySelector('.progress i');
  var head = document.querySelector('.site-head');
  var navLinks = [].slice.call(document.querySelectorAll('.nav a[href^="#"]'));
  var targets = navLinks.map(function (a) {
    var el = document.getElementById(a.getAttribute('href').slice(1));
    return el ? { a: a, el: el } : null;
  }).filter(Boolean);
  var ticking = false;

  function onScroll() {
    ticking = false;
    var y = window.pageYOffset || doc.scrollTop || 0;
    if (prog) {
      var h = doc.scrollHeight - window.innerHeight;
      prog.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, y / h).toFixed(4) : 0) + ')';
    }
    if (head) head.classList.toggle('is-scrolled', y > 8);
    if (targets.length) {
      var mark = y + window.innerHeight * 0.34, best = null;
      for (var i = 0; i < targets.length; i++) {
        if (targets[i].el.getBoundingClientRect().top + y <= mark) best = targets[i];
      }
      for (var j = 0; j < targets.length; j++) {
        targets[j].a.classList.toggle('is-active', targets[j] === best);
      }
    }
  }
  function queueScroll() { if (!ticking) { ticking = true; raf(onScroll); } }
  window.addEventListener('scroll', queueScroll, { passive: true });
  window.addEventListener('resize', queueScroll, { passive: true });
  onScroll();

  /* ---------- staggered children of a revealed block ---------- */
  var groups = [].slice.call(document.querySelectorAll('.stats, .more, .jobs, .proj-grid, .metrics, .two-col, .certs'));
  groups.forEach(function (g) {
    g.classList.add('stagger');
    [].slice.call(g.children).forEach(function (ch, i) {
      ch.style.setProperty('--d', Math.min(i * 70, 420) + 'ms');
    });
  });

  /* ---------- reveal on scroll ---------- */
  var reveals = [].slice.call(document.querySelectorAll('.reveal'));
  if (!('IntersectionObserver' in window) || reduced()) {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    reveals.forEach(function (el, i) {
      if (!el.style.getPropertyValue('--d')) el.style.setProperty('--d', Math.min(i * 40, 160) + 'ms');
      io.observe(el);
    });
    setTimeout(function () {
      reveals.forEach(function (el) { el.classList.add('is-in'); });
    }, 7000);
  }

  /* ---------- stat numbers count up ---------- */
  var statsBlock = document.querySelector('.stats');
  var counters = [].slice.call(document.querySelectorAll('.stats b[data-count]'));
  if (statsBlock && counters.length && 'IntersectionObserver' in window && !reduced()) {
    var counted = false;
    var countIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting || counted) return;
        counted = true;
        countIO.disconnect();
        counters.forEach(function (el, i) {
          var raw = el.getAttribute('data-count');
          var suffix = el.getAttribute('data-suffix') || '';
          var target = parseFloat(raw);
          var dec = (raw.split('.')[1] || '').length;
          var delay = i * 90, start = null, dur = 1250;
          function step(ts) {
            if (start === null) start = ts + delay;
            var p = (ts - start) / dur;
            if (p < 0) { raf(step); return; }
            if (p > 1) p = 1;
            var e2 = 1 - Math.pow(1 - p, 3);
            el.textContent = (target * e2).toFixed(dec) + suffix;
            if (p < 1) raf(step);
          }
          raf(step);
        });
      });
    }, { threshold: 0.35 });
    countIO.observe(statsBlock);
  }

  /* ---------- waveform: give each bar its own phase ---------- */
  var bars = document.querySelectorAll('.wave svg rect');
  if (bars.length && !reduced()) {
    for (var b = 0; b < bars.length; b++) bars[b].style.setProperty('--n', String(b));
  }

  /* ---------- hero particles, faint, pointer aware ---------- */
  var canvas = document.querySelector('.hero-canvas');
  if (canvas && canvas.getContext && !reduced()) {
    var ctx = canvas.getContext('2d');
    var hero = canvas.parentNode;
    var W = 0, H = 0, dpr = 1, dots = [], frame = null, live = true;
    var ptr = { x: -1e4, y: -1e4, on: false };

    function build() {
      var r = hero.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 1.6);
      W = Math.max(1, Math.round(r.width));
      H = Math.max(1, Math.round(r.height));
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(Math.min(56, Math.max(16, (W * H) / 24000)));
      dots = [];
      for (var i = 0; i < n; i++) {
        dots.push({
          x: Math.random() * W, y: Math.random() * H,
          vx: (Math.random() - 0.5) * 0.14, vy: (Math.random() - 0.5) * 0.14,
          r: Math.random() * 1.4 + 0.5, o: Math.random() * 0.32 + 0.12
        });
      }
    }

    function draw() {
      frame = null;
      if (!live || document.hidden) return;
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < dots.length; i++) {
        var d = dots[i], px = d.x, py = d.y;
        d.x += d.vx; d.y += d.vy;
        if (d.x < -12) d.x = W + 12; else if (d.x > W + 12) d.x = -12;
        if (d.y < -12) d.y = H + 12; else if (d.y > H + 12) d.y = -12;
        if (ptr.on) {
          var dx = d.x - ptr.x, dy = d.y - ptr.y, dist2 = dx * dx + dy * dy;
          if (dist2 < 15000) {
            var f = (1 - dist2 / 15000) * 16, len = Math.sqrt(dist2) || 1;
            px += (dx / len) * f; py += (dy / len) * f;
          }
        }
        ctx.beginPath();
        ctx.fillStyle = 'rgba(215,255,63,' + d.o.toFixed(2) + ')';
        ctx.arc(px, py, d.r, 0, 6.2832);
        ctx.fill();
      }
      frame = raf(draw);
    }
    function start() { if (!frame && live && !document.hidden) frame = raf(draw); }
    function stop() { if (frame) { cancelAnimationFrame(frame); frame = null; } }

    build();
    start();
    window.addEventListener('resize', function () { build(); }, { passive: true });
    hero.addEventListener('pointermove', function (ev) {
      var r = canvas.getBoundingClientRect();
      ptr.x = ev.clientX - r.left; ptr.y = ev.clientY - r.top; ptr.on = true;
    }, { passive: true });
    hero.addEventListener('pointerleave', function () { ptr.on = false; }, { passive: true });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) { live = e.isIntersecting; e.isIntersecting ? start() : stop(); });
      }, { threshold: 0 }).observe(hero);
    }
    document.addEventListener('visibilitychange', function () {
      document.hidden ? stop() : start();
    });
  }

  /* ---------- project cards: pointer tilt and spotlight ---------- */
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  var cards = [].slice.call(document.querySelectorAll('.proj'));
  if (cards.length && fine.matches && !reduced()) {
    cards.forEach(function (card) {
      card.classList.add('can-tilt');
      var rect = null, pending = null, queued = false;
      function apply() {
        queued = false;
        if (!pending) return;
        card.style.setProperty('--mx', (pending.px * 100).toFixed(1) + '%');
        card.style.setProperty('--my', (pending.py * 100).toFixed(1) + '%');
        card.style.transform =
          'perspective(1200px) rotateX(' + ((0.5 - pending.py) * 2.2).toFixed(2) + 'deg)' +
          ' rotateY(' + ((pending.px - 0.5) * 2.6).toFixed(2) + 'deg) translateY(-2px)';
      }
      card.addEventListener('pointerenter', function () { rect = card.getBoundingClientRect(); });
      card.addEventListener('pointermove', function (ev) {
        if (!rect) rect = card.getBoundingClientRect();
        pending = {
          px: Math.min(1, Math.max(0, (ev.clientX - rect.left) / rect.width)),
          py: Math.min(1, Math.max(0, (ev.clientY - rect.top) / rect.height))
        };
        if (!queued) { queued = true; raf(apply); }
      });
      card.addEventListener('pointerleave', function () {
        rect = null; pending = null;
        card.style.transform = '';
      });
    });
  }
})();
