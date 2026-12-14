(function () {
  var sec = document.querySelector('.zd-walk');
  if (!sec || sec.dataset.ready) return;
  sec.dataset.ready = '1';
  var stage = sec.querySelector('.zd-walk-stage');
  var rooms = Array.prototype.slice.call(sec.querySelectorAll('.zd-walk-room'));
  var imgs = rooms.map(function (r) { return r.querySelector('img'); });
  var cards = Array.prototype.slice.call(sec.querySelectorAll('.zd-walk-card'));
  var steps = Array.prototype.slice.call(sec.querySelectorAll('.zd-walk-steps li'));
  var rail = sec.querySelector('.zd-walk-steps');
  var bloom = sec.querySelector('.zd-walk-bloom');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var self = this || window;
  // the next two rooms load on the first scroll, or once the page has settled
  var woke = false;
  function wake() { if (woke) return; woke = true; imgs.forEach(function (im) { im.loading = 'eager'; }); window.removeEventListener('scroll', wake, true); }
  window.addEventListener('scroll', wake, { passive: true, capture: true });
  setTimeout(wake, 4000);
  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function sm(a, b, x) { var t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }
  // timeline (0 to 1 over the scroll of the section)
  var ROOM = [[0, 0, 0.3, 0.38], [0.3, 0.38, 0.62, 0.7], [0.62, 0.7, 1.1, 1.2]];   // fade in from, to; fade out from, to
  var ZOOM = [[0, 0.38, 1, 1.22], [0.3, 0.7, 1.04, 1.7], [0.62, 1, 1.02, 2.6]];   // scale from p0 to p1
  var CARD = [[-1, -1, 0.14, 0.24], [0.38, 0.44, 0.56, 0.62], [0.68, 0.73, 0.81, 0.86]];
  function draw(p) {
    var i, a, z, o;
    for (i = 0; i < 3; i++) {
      a = ROOM[i]; o = (i === 0 ? 1 : sm(a[0], a[1], p)) * (1 - sm(a[2], a[3], p));
      if (i === 2) o = sm(a[0], a[1], p);
      rooms[i].style.opacity = o.toFixed(3);
      var hid = o < 0.002 ? 'hidden' : 'visible'; if (rooms[i].style.visibility !== hid) rooms[i].style.visibility = hid;
      z = ZOOM[i]; var k = reduce ? 0 : sm(z[0], z[1], p);
      imgs[i].style.transform = 'scale(' + (z[2] + (z[3] - z[2]) * k).toFixed(4) + ')';
    }
    var cur = p < 0.34 ? 0 : p < 0.66 ? 1 : 2;
    for (i = 0; i < 3; i++) {
      a = CARD[i]; o = (a[0] < 0 ? 1 : sm(a[0], a[1], p)) * (1 - sm(a[2], a[3], p));
      var c = cards[i]; c.style.opacity = o.toFixed(3); var cv = o < 0.01 ? 'hidden' : 'visible'; if (c.style.visibility !== cv) c.style.visibility = cv;
      var dy = reduce ? 0 : (1 - o) * (p > (a[0] + a[3]) / 2 ? -26 : 26);
      c.style.translate = '0 ' + dy.toFixed(1) + 'px';
    }
    if (cur !== draw.cur) { draw.cur = cur; steps.forEach(function (s, k) { s.classList.toggle('is-on', k === cur); s.classList.toggle('is-done', k < cur); }); }
    var b = sm(0.78, 1, p);
    bloom.style.opacity = cl(b * 1.5).toFixed(3); bloom.style.transform = 'translate(-50%,-50%) scale(' + (0.25 + b * 1.9).toFixed(3) + ')';
    rail.style.opacity = (1 - sm(0.6, 0.66, p)).toFixed(3);
  }
  var raf = 0, visible = true, lastP = -1;
  function tick() {
    raf = 0;
    var r = sec.getBoundingClientRect(), span = sec.offsetHeight - stage.offsetHeight;
    var p = span > 0 ? cl(-r.top / span) : 0;
    if (Math.abs(p - lastP) < 0.0005) return; lastP = p; draw(p);
  }
  function kick() { if (!raf && visible) raf = requestAnimationFrame(tick); }
  var io = new IntersectionObserver(function (es) { visible = es[0].isIntersecting; kick(); }, { rootMargin: '200px 0px' });
  io.observe(sec);
  window.addEventListener('scroll', kick, { passive: true, capture: true });
  window.addEventListener('resize', kick, { passive: true });
  sec._zdDraw = draw;
  tick();
  var prev = self._stop;
  self._stop = function () { if (prev) prev(); io.disconnect(); if (raf) cancelAnimationFrame(raf); window.removeEventListener('scroll', kick, true); window.removeEventListener('resize', kick); };
}).call(this);
