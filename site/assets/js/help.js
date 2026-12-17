/* "What do you need help with?": pick a problem, then turn, zoom and step through the 3D model. */
(function () {
  var root = document.querySelector('.zd-help'); if (!root) return;
  function $(q) { return root.querySelector(q); }
  function all(q) { return [].slice.call(root.querySelectorAll(q)); }
  var opts = all('.zd-help-opt'), infos = all('.zd-help-info'), view = $('.zd-help-view'), still = $('.zd-help-still'), steps = $('.zd-help-steps'), list = $('.zd-help-list');
  var now = $('.zd-help-now'), playB = $('[data-do=play]'), reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var S = {
    implants: [3.95, [0, 'Missing tooth'], [0.9, 'Implant post placed'], [2.35, 'Connector added'], [3, 'Crown fitted']],
    emergency: [3.6, [0, 'Sudden pain or a broken tooth'], [2.5, 'Call us and we help you plan the next step']],
    invisalign: [4.3, [0, 'Crooked or gapped teeth'], [0.8, 'Clear aligner fitted'], [1.5, 'Teeth move a little at a time'], [3.6, 'Straighter teeth']],
    veneers: [3, [0, 'Chipped or uneven teeth'], [0.8, 'Front surface prepared'], [1.3, 'Veneers bonded'], [2.85, 'An even smile']],
    whitening: [3.5, [0, 'Stained or dull teeth'], [0.8, 'Whitening gel applied'], [1.4, 'The shade lifts'], [3.1, 'A brighter shade']],
    restorative: [2.6, [0, 'Worn or cracked tooth'], [0.9, 'Tooth shaped for a crown'], [1.6, 'Crown covers and protects it']],
    perio: [3.4, [0, 'Red, swollen gums'], [0.9, 'Gums cleaned and treated'], [3.1, 'Calmer, healthier gums']],
    family: [3.7, [0, 'Every tooth is checked'], [2, 'The gums are checked too']]
  };
  var cur = 0, sg = [], dur = 1, end = 1, shown = -1, live = false, seen = false, ended = false, auto = !reduce, wait = 0, due = false, swap = 0;
  var ctl = root._ctl = {
    mode: 'implants', t: 0, playing: false, yaw: 0, pitch: 0, zoom: 1, yawT: 0, pitchT: 0, zoomT: 1,
    tick: function (dt) {
      var k = 1 - Math.exp(-dt * 16); this.yaw += (this.yawT - this.yaw) * k; this.pitch += (this.pitchT - this.pitch) * k; this.zoom += (this.zoomT - this.zoom) * k;
      if (!this.busyView()) { this.yaw = this.yawT; this.pitch = this.pitchT; this.zoom = this.zoomT; }
      if (this.playing) { this.t = Math.min(end, this.t + dt * 0.8); if (this.t >= end) { this.playing = false; ended = end >= dur; btn(); if (ended && auto) onward(); } }
      mark();
    },
    busyView: function () { return Math.abs(this.yawT - this.yaw) > 0.001 || Math.abs(this.pitchT - this.pitch) > 0.001 || Math.abs(this.zoomT - this.zoom) > 0.002; },
    busy: function () { return this.playing || this.busyView(); },
    live: function () { live = true; if (seen) begin(); }
  };
  // when one treatment has finished, carry on with the next. Any hands-on use stops that until Play is pressed again.
  function onward() { clearTimeout(wait); wait = setTimeout(function () { if (!auto || ctl.playing) return; if (!inView || document.hidden) { due = true; return; } due = false; pick((cur + 1) % opts.length); }, 1500); }
  function hold() { auto = false; due = false; clearTimeout(wait); root.classList.remove('is-auto'); }
  function go() { auto = !reduce; root.classList.toggle('is-auto', auto); }
  function kick() { if (root._zdKick) root._zdKick(); }
  function btn() { playB.setAttribute('data-s', ctl.playing ? 'pause' : ended ? 'again' : 'play'); playB.querySelector('span').textContent = ctl.playing ? 'Pause' : ended ? 'Replay' : 'Play'; }
  function mark() {
    var i = 0; while (i + 1 < sg.length && ctl.t >= sg[i + 1][0]) i++;
    [].forEach.call(steps.children, function (li, k) {
      var a = sg[k][0], b = k + 1 < sg.length ? sg[k + 1][0] : dur; li.style.setProperty('--f', Math.max(0, Math.min(1, (ctl.t - a) / (b - a))).toFixed(3));
      if (i !== shown) { li.classList.toggle('is-on', k === i); li.firstChild.setAttribute('aria-current', k === i ? 'step' : 'false'); }
    });
    if (i !== shown) now.textContent = sg[i][1]; shown = i; opts[cur].style.setProperty('--f', (ctl.t / dur).toFixed(3));
  }
  function begin() { if (reduce) { ctl.t = 0.75; ctl.playing = false; } else { ctl.t = 0; end = dur; ended = false; ctl.playing = true; } btn(); mark(); kick(); }
  function pick(i) {
    clearTimeout(wait); due = false; cur = i; var m = opts[i].getAttribute('data-m'); sg = S[m].slice(1); dur = end = S[m][0]; shown = -1;
    opts.forEach(function (o, k) { o.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
    infos.forEach(function (n, k) { n.classList.toggle('is-on', k === i); });
    steps.innerHTML = sg.map(function (s) { return '<li><button type="button"><i aria-hidden="true"></i>' + s[1] + '</button></li>'; }).join('');
    if (!live && near) still.src = still.getAttribute('data-src') + m + '.webp';
    function set() { ctl.mode = m; ctl.yawT = ctl.pitchT = ctl.yaw = ctl.pitch = 0; ctl.zoomT = ctl.zoom = 1; root.classList.remove('is-swap'); if (live && seen) begin(); else { ctl.t = 0; btn(); mark(); kick(); } }
    clearTimeout(swap); if (live && seen && !reduce) { ctl.playing = false; ctl.t = 0; mark(); root.classList.add('is-swap'); swap = setTimeout(set, 260); } else set();
    if (list.scrollWidth > list.clientWidth + 4) { var o = opts[i].parentNode; list.scrollTo({ left: o.offsetLeft - (list.clientWidth - o.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' }); }
  }
  function used() { root.classList.add('is-used'); hold(); }
  function zoom(z) { ctl.zoomT = Math.max(0.75, Math.min(3.2, z)); used(); kick(); }
  function turn(dx, dy) { ctl.yawT = Math.max(-1.3, Math.min(1.3, ctl.yawT + dx)); ctl.pitchT = Math.max(-0.45, Math.min(0.75, ctl.pitchT + dy)); used(); kick(); }
  opts.forEach(function (o, i) { o.addEventListener('click', function () { go(); pick(i); }); });
  steps.addEventListener('click', function (e) { // play just that step
    var li = e.target.closest('li'); if (!li || !live) return; hold(); var k = [].indexOf.call(steps.children, li);
    end = k + 1 < sg.length ? sg[k + 1][0] - 0.02 : dur; ctl.t = k ? sg[k][0] : 0; ended = false; ctl.playing = !reduce; if (reduce) ctl.t = end; btn(); mark(); kick();
  });
  playB.addEventListener('click', function () { if (!live) return; if (ctl.playing) { ctl.playing = false; hold(); } else { go(); if (ended || ctl.t >= dur) ctl.t = 0; end = dur; ended = false; ctl.playing = true; } btn(); kick(); });
  $('[data-do=in]').addEventListener('click', function () { zoom(ctl.zoomT * 1.4); });
  $('[data-do=out]').addEventListener('click', function () { zoom(ctl.zoomT / 1.4); });
  $('[data-do=reset]').addEventListener('click', function () { ctl.yaw = Math.atan2(Math.sin(ctl.yaw), Math.cos(ctl.yaw)); ctl.yawT = ctl.pitchT = 0; zoom(1); });
  // drag to turn, two fingers or trackpad pinch to zoom. Normal page scrolling is never blocked.
  var P = {}, gap = 0, z0 = 1;
  function ids() { return Object.keys(P); }
  function dist() { var k = ids(), a = P[k[0]], b = P[k[1]]; return Math.hypot(a.x - b.x, a.y - b.y); }
  view.addEventListener('pointerdown', function (e) { if (!live || e.target.closest('button')) return; P[e.pointerId] = { x: e.clientX, y: e.clientY }; try { view.setPointerCapture(e.pointerId); } catch (er) { } if (ids().length === 2) { gap = dist(); z0 = ctl.zoomT; } view.classList.add('is-held'); });
  view.addEventListener('pointermove', function (e) {
    var p = P[e.pointerId]; if (!p) return; var dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (ids().length === 2) { if (gap > 0) zoom(z0 * dist() / gap); } else turn(dx * 0.0075, dy * 0.005);
  });
  function up(e) { delete P[e.pointerId]; gap = 0; if (!ids().length) view.classList.remove('is-held'); }
  view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
  view.addEventListener('touchmove', function (e) { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  view.addEventListener('wheel', function (e) { if (!e.ctrlKey || !live) return; e.preventDefault(); zoom(ctl.zoomT * Math.exp(-e.deltaY * 0.01)); }, { passive: false });
  view.addEventListener('gesturestart', function (e) { e.preventDefault(); z0 = ctl.zoomT; }); view.addEventListener('gesturechange', function (e) { e.preventDefault(); if (ids().length < 2) zoom(z0 * e.scale); });
  view.addEventListener('dblclick', function (e) { if (!e.target.closest('button')) zoom(ctl.zoomT > 1.3 ? 1 : 2.2); });
  view.addEventListener('keydown', function (e) {
    if (e.target !== view || !live) return; var k = e.key, h = 1;
    if (k === 'ArrowLeft') turn(-0.2, 0); else if (k === 'ArrowRight') turn(0.2, 0); else if (k === 'ArrowUp') turn(0, -0.12); else if (k === 'ArrowDown') turn(0, 0.12); else if (k === '+' || k === '=') zoom(ctl.zoomT * 1.25); else if (k === '-') zoom(ctl.zoomT / 1.25); else h = 0;
    if (h) e.preventDefault();
  });
  var inView = false;
  function ready() { if (inView && due) { due = false; pick((cur + 1) % opts.length); } if (inView && !seen && !root.classList.contains('is-merging')) { seen = true; if (live) begin(); } }
  root.addEventListener('zd-lit', ready);
  new IntersectionObserver(function (e) { inView = e[0].intersectionRect.height > 0.8 * Math.min(window.innerHeight, root.offsetHeight); ready(); }, { threshold: [0.4, 0.6, 0.7, 0.8, 0.9, 1] }).observe(root);
  document.addEventListener('visibilitychange', ready);
  // the still picture of the model waits until the section is close
  var near = !('IntersectionObserver' in window);
  if (!near) { var nio = new IntersectionObserver(function (es) { if (!es[0].isIntersecting) return; near = true; nio.disconnect(); if (!live) still.src = still.getAttribute('data-src') + opts[cur].getAttribute('data-m') + '.webp'; }, { rootMargin: '120% 0px' }); nio.observe(root); }
  if (auto) root.classList.add('is-auto');
  pick(0);
})();
