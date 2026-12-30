(function () {

this._spot = (e) => { const c = e.target && e.target.closest ? e.target.closest('.zd-svc') : null; if (!c) return; const r = c.getBoundingClientRect(); c.style.setProperty('--x', (e.clientX - r.left) + 'px'); c.style.setProperty('--y', (e.clientY - r.top) + 'px'); };
document.addEventListener('pointerover', this._spot, { passive: true }); document.addEventListener('pointermove', this._spot, { passive: true });
(function () {
  try {
    var parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(new Date());
    var get = function (t) { for (var i = 0; i < parts.length; i++) if (parts[i].type === t) return parts[i].value; return ''; };
    var day = get('weekday'), hr = (+get('hour') % 24) + (+get('minute')) / 60;
    var H = { Tue: [9, 18], Wed: [8, 17], Thu: [9, 18], Fri: [8, 17] };
    var next = { Sun: 'Tuesday at 9am', Mon: 'Tuesday at 9am', Tue: 'tomorrow at 8am', Wed: 'tomorrow at 9am', Thu: 'tomorrow at 8am' };
    var fmt = function (h) { return (h > 12 ? h - 12 : h) + (h >= 12 ? 'pm' : 'am'); };
    var txt, open = false;
    if (H[day]) {
      if (hr < H[day][0]) txt = 'Opens today at ' + fmt(H[day][0]);
      else if (hr < H[day][1]) { txt = 'Open now until ' + fmt(H[day][1]); open = true; }
      else txt = day === 'Fri' ? 'Closed now. Open some Saturdays, call to check' : 'Closed now. Opens ' + next[day];
    } else if (day === 'Sat') txt = 'Open 9am to 3pm every other Saturday. Call to check today';
    else txt = 'Closed today. Opens ' + next[day];
    Array.prototype.forEach.call(document.querySelectorAll('.zd-visit-now, [data-zd-now]'), function (el) {
      var sp = el.querySelector('span') || el; sp.textContent = txt; el.classList.toggle('is-open', open);
    });
    var td = document.querySelector('.zd-week [data-d="' + day + '"]'); if (td) td.classList.add('is-today');
  } catch (er) { }
})();
if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
const els = Array.prototype.slice.call(document.querySelectorAll('.zd-scene, .zd-3d'));
if (!els.length) return;
const vis = new Set(); let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0, spans = new Map();
const measure = () => { els.forEach((s) => { if (s.classList.contains('zd-scene')) spans.set(s, s.offsetHeight - s.firstElementChild.offsetHeight); }); };
measure();
const tick = () => {
  raf = 0;
  cx += (tx - cx) * 0.12; cy += (ty - cy) * 0.12;
  const moving = Math.abs(tx - cx) > 0.002 || Math.abs(ty - cy) > 0.002;
  vis.forEach((s) => {
    s.style.setProperty('--mx', cx.toFixed(3)); s.style.setProperty('--my', cy.toFixed(3));
    const span = spans.get(s);
    if (span > 0) { const p = Math.min(Math.max((parseFloat(getComputedStyle(s.firstElementChild).top) - s.getBoundingClientRect().top) / span, 0), 1); s.style.setProperty('--p', p.toFixed(3)); }
  });
  if (moving) raf = requestAnimationFrame(tick);
};
const kick = () => { if (!raf && vis.size) raf = requestAnimationFrame(tick); };
const io = new IntersectionObserver((es) => { es.forEach((x) => { if (x.isIntersecting) vis.add(x.target); else vis.delete(x.target); }); kick(); }, { rootMargin: '100px 0px' });
els.forEach((s) => io.observe(s));
this._move = (e) => { tx = (e.clientX / window.innerWidth - 0.5) * 2; ty = (e.clientY / window.innerHeight - 0.5) * 2; kick(); };
this._scroll = () => kick();
this._resize = () => { measure(); kick(); };
window.addEventListener('pointermove', this._move, { passive: true });
window.addEventListener('scroll', this._scroll, { passive: true, capture: true });
window.addEventListener('resize', this._resize, { passive: true });
this._stop = () => { io.disconnect(); if (raf) cancelAnimationFrame(raf); window.removeEventListener('pointermove', this._move); window.removeEventListener('scroll', this._scroll, true); window.removeEventListener('resize', this._resize); };}).call(window);
(function(){document.querySelectorAll('form.zd-form').forEach(function(f){var n=document.createElement('p');n.className='zd-prev-note';n.setAttribute('role','status');n.textContent='Preview only. This form is not connected, so nothing typed here is sent.';var go=f.querySelector('.zd-bk-go');if(go)f.insertBefore(n,go);else f.appendChild(n);
// sending is off in this preview: a filled-in form points to the note (the browser has already flagged any empty required field)
f.addEventListener('submit',function(e){e.preventDefault();n.classList.remove('is-flash');void n.offsetWidth;n.classList.add('is-flash');if(n.scrollIntoView)n.scrollIntoView({block:'nearest',behavior:'smooth'});});});})();

/* sections come alive once, as they arrive. Without this script, or with reduced motion, everything is simply visible. */
(function () {
  var q = [].slice.call(document.querySelectorAll('[data-in]'));
  if (q.length && 'IntersectionObserver' in window && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    document.documentElement.classList.add('zd-anim');
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -18% 0px', threshold: 0.05 });
    q.forEach(function (s) { io.observe(s); });
  }
  // phone menu: close on a tap outside, a chosen link, or Escape
  var mb = document.querySelector('.zd-mb');
  if (mb) { document.addEventListener('click', function (e) { if (mb.open && (!mb.contains(e.target) || e.target.closest('.zd-mb-p a'))) mb.open = false; }); document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && mb.open) { mb.open = false; mb.firstElementChild.focus(); } }); }
  // where we are in today's opening hours
  try {
    var p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(new Date()), g = function (t) { return +p.filter(function (x) { return x.type === t; })[0].value; };
    var n = (g('hour') % 24 + g('minute') / 60 - 8) / 10, t = document.querySelector('.zd-week .is-today .zd-wk-t'); if (t && n > 0 && n < 1) { t.style.setProperty('--n', n.toFixed(3)); t.classList.add('has-now'); }
  } catch (e) { }
})();
/* pictures far down the page wait until the visitor is close, so a slow line spends its first seconds on the top of the page */
(function () {
  var q = [].slice.call(document.querySelectorAll('img[data-near]')); if (!q.length) return;
  function go(i) { if (i.dataset.srcset) i.srcset = i.dataset.srcset; if (i.dataset.src) i.src = i.dataset.src; i.removeAttribute('data-near'); }
  if (!('IntersectionObserver' in window)) { q.forEach(go); return; }
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { go(e.target); io.unobserve(e.target); } }); }, { rootMargin: '120% 0px' });
  q.forEach(function (i) { io.observe(i); });
})();
