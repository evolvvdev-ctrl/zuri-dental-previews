/* "What do you need help with?": one open row at a time, with a short film of that treatment. */
(function () {
  var root = document.querySelector('.zd-help'); if (!root) return;
  var rows = [].slice.call(root.querySelectorAll('.zd-help-row')), stage = root.querySelector('.zd-help-stage'), home = stage.parentNode;
  var vid = stage.querySelector('video'), still = stage.querySelector('img'), cap = stage.querySelector('.zd-help-cap'), bars = stage.querySelector('.zd-help-bars');
  var base = stage.getAttribute('data-src'), small = window.matchMedia('(max-width: 900px)'), reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cur = 0, seen = false, near = false, steps = [], shown = -1, again = 0;
  var STEPS = {
    implants: [[0, 'A missing tooth'], [0.9, 'An implant post is placed'], [2.35, 'A connector is added'], [3, 'A crown is fitted']],
    emergency: [[0, 'Sudden pain or a broken tooth'], [2.5, 'Call us and we help you plan the next step']],
    invisalign: [[0, 'Crooked or gapped teeth'], [0.8, 'A clear aligner is fitted'], [1.3, 'Each new aligner moves the teeth a little'], [3.6, 'Straighter teeth']],
    veneers: [[0, 'Chipped or uneven front teeth'], [0.8, 'The front surface is prepared'], [1.3, 'Veneers are placed and bonded'], [2.9, 'An even smile']],
    whitening: [[0, 'Stained or dull teeth'], [0.8, 'Whitening gel is applied'], [1.4, 'The shade lifts'], [3.1, 'A brighter shade']],
    restorative: [[0, 'A worn or cracked tooth'], [0.9, 'The tooth is shaped for a crown'], [1.6, 'A crown covers and protects it']],
    perio: [[0, 'Red, swollen gums'], [0.9, 'The gums are cleaned and treated'], [3.1, 'Calmer, healthier gums']],
    family: [[0, 'Every tooth is checked'], [2, 'The gums are checked too']]
  };
  function name(i) { return rows[i].getAttribute('data-m'); }
  function caption(t) {
    var i = 0; while (i + 1 < steps.length && t - 0.15 >= steps[i + 1][0]) i++;
    if (i === shown) return; shown = i; cap.textContent = steps[i][1];
    [].forEach.call(bars.children, function (b, k) { b.className = k <= i ? 'is-on' : ''; });
  }
  function play() { if (!seen || reduce || document.hidden) return; var p = vid.play(); if (p && p.catch) p.catch(function () { }); }
  function load() {
    var m = name(cur); steps = STEPS[m]; shown = -1; bars.innerHTML = steps.map(function () { return '<i></i>'; }).join('');
    clearTimeout(again); vid.pause(); vid.classList.remove('is-on');
    still.src = base + m + (reduce ? '-end' : '') + '.webp'; caption(reduce ? 99 : 0);
    if (reduce || !near) return;
    vid.src = base + m + '.mp4'; play();
  }
  function open(i, user) {
    if (i === cur && user) { vid.currentTime = 0; play(); return; }
    cur = i;
    rows.forEach(function (r, k) { var on = k === i; r.classList.toggle('is-on', on); r.querySelector('button').setAttribute('aria-expanded', on ? 'true' : 'false'); });
    place(); load();
  }
  function place() { var to = small.matches ? rows[cur].querySelector('.zd-help-in') : home; if (stage.parentNode !== to) to.appendChild(stage); }
  vid.addEventListener('playing', function () { vid.classList.add('is-on'); });
  vid.addEventListener('timeupdate', function () { caption(vid.currentTime); });
  vid.addEventListener('ended', function () { clearTimeout(again); again = setTimeout(function () { vid.currentTime = 0; play(); }, 2600); });
  rows.forEach(function (r, i) { r.querySelector('button').addEventListener('click', function () { open(i, true); }); });
  (small.addEventListener ? small.addEventListener.bind(small, 'change') : small.addListener.bind(small))(function () { place(); play(); });
  new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { near = true; o.disconnect(); load(); } }, { rootMargin: '60% 0px' }).observe(root);
  new IntersectionObserver(function (e) { seen = e[0].isIntersecting; if (seen) play(); else { vid.pause(); clearTimeout(again); } }, { threshold: 0.15 }).observe(root);
  place(); steps = STEPS[name(0)]; load();
})();
