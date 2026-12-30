/* Zuri Dental: scroll-driven walk through the clinic.
   Each room photo is projected onto simple 3D room shapes and one camera moves through them at one steady speed.
   The three boards are drawn in 3D and, whenever a board is in full view, its real text is laid exactly on top so it stays sharp.
   Falls back to a plain picture when WebGL2 is missing or the visitor prefers less motion. */
(function () {
  var sec = document.querySelector('.zd-walk');
  if (!sec || sec.dataset.ready) return;
  sec.dataset.ready = '1';
  var stage = sec.querySelector('.zd-walk-stage'), cv = sec.querySelector('.zd-walk-gl');
  var marks = [].slice.call(sec.querySelectorAll('.zd-walk-steps li'));
  var boards = [].slice.call(sec.querySelectorAll('.zd-board')).map(function (el) { return { el: el, a: -1, t: '' }; });
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var base = sec.getAttribute('data-walk') || './assets/img/walk/';
  var next = document.querySelector('.zd-help'), shade = sec.querySelector('.zd-walk-shade'), rail = sec.querySelector('.zd-walk-steps');

  /* ---------- the plan: rooms, boards and the camera's path ---------- */
  // Camera plan v2: steady speed, wide boards on laptops, tall boards on phones. Shared by walk.js (copied in) and the checks.
  var K1 = 1 / 228, K2 = 1.3 / 408, K3 = 0.00325, FSRC = 1300, TH = 0.16;
  var Z1 = FSRC * K1, ZB = FSRC * K2 - 0.5, ZC = ZB + FSRC * K3 - 0.42, Y = [220 * K1, 332 * K2, 342 * K3];
  var DOORS = [[0, -99 * K1, 99 * K1, 3 * K1, 437 * K1], [ZB, -190 * K2, 196 * K2, 10 * K2, 610 * K2]]; // z, left, right, bottom, top
  var CHAIR = [-0.47, ZC - FSRC * K3 * 0.27]; // left edge and depth of the dental chair cut-out in the treatment room
  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function sm(a, b, x) { var t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }
  function along(P, p) { // smooth curve through the points, without overshoot
    var n = P.length, i = 0; while (i < n - 2 && p > P[i + 1][0]) i++;
    function sl(k) { if (k <= 0 || k >= n - 1) return 0; var a = (P[k][1] - P[k - 1][1]) / (P[k][0] - P[k - 1][0]), b = (P[k + 1][1] - P[k][1]) / (P[k + 1][0] - P[k][0]); return a * b <= 0 ? 0 : 2 * a * b / (a + b); }
    var A = P[i], B = P[i + 1], h = B[0] - A[0], t = cl((p - A[0]) / h), t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * A[1] + (t3 - 2 * t2 + t) * h * sl(i) + (3 * t2 - 2 * t3) * B[1] + (t3 - t2) * h * sl(i + 1);
  }
  // upright screens: the whole picture is raised by LIFT (a share of the picture height, so it holds at any canvas resolution)
  // so the first banner stands close under the menu (set by plan)
  var LIFT = 0;
  function lens(W, H) { // picture scale; upright screens see a little wider than the photo's own lens, so less sideways walking is needed
    var s = Math.max(W / 1672, H / 941), r = W / H, z = r < 1 ? ((typeof window !== "undefined" && window.ZD_ZOOM) || Math.min(1, 0.6 + Math.max(0, r - 0.8) * 2)) : 1; return s * z;
  }
  function cam(x, z, W, H, yaw) { // camera at depth z, in pixels of a W x H picture, turned by yaw (radians, + to the right)
    var s = lens(W, H), y = Y[0] + (Y[1] - Y[0]) * sm(-1, 0.6, z) + (Y[2] - Y[1]) * sm(ZB - 1, ZB + 0.2, z), v = 430 - 30 * sm(-1.5, 0.6, z) - 20 * sm(ZB - 1, ZB + 0.2, z);
    return { x: x, y: y, z: z, f: FSRC * s, py: H / 2 - (470.5 - v) * s - LIFT * H, yaw: yaw || 0, W: W };
  }
  function proj(c, X, Y, Z) { // a point in the clinic to screen pixels [x, y, depth along the view]
    var rx = X - c.x, rz = Z - c.z, co = Math.cos(c.yaw), si = Math.sin(c.yaw), xr = co * rx - si * rz, zr = si * rx + co * rz;
    return [c.W / 2 + xr / zr * c.f, c.py - (Y - c.y) / zr * c.f, zr];
  }
  /* Smallest gap in pixels between board b and the picture's edges (menu on top), seen from camera c; negative when cut off,
     -1 when a door frame or a closed door is in the way. o = [door 1 open, door 2 open], 0..1. */
  function gap(c, b, W, H, top, bot, o) {
    var g = 1e9, i, k, j, D, t, x, y, dz = b.n - c.z, xs = [b.x - b.w / 2, b.x + b.w / 2], ys = [b.y0, b.y0 + b.h];
    if (dz < 0.05) return -1e9;
    if (!c.yaw) g = Math.min(W / 2 + (xs[0] - c.x) / dz * c.f, W / 2 - (xs[1] - c.x) / dz * c.f, c.py - (ys[1] - c.y) / dz * c.f - top, H - bot - c.py + (ys[0] - c.y) / dz * c.f);
    else for (var a0 = 0; a0 < 2; a0++) for (var e0 = 0; e0 < 2; e0++) { var q = proj(c, xs[a0], ys[e0], b.n); if (q[2] < 0.05) return -1e9; g = Math.min(g, q[0], W - q[0], q[1] - top, H - bot - q[1]); }
    for (i = 0; i < 2; i++) {
      D = DOORS[i]; if (c.z >= D[0] + TH || b.n <= D[0]) continue;
      var x0 = D[1], x1 = D[2]; if (i === 0 && o[0] < 0.98) return -1; if (i === 1) x1 = Math.min(x1, x0 + o[1] * (x1 - x0) * 1.02);
      for (k = 0; k < 2; k++) {
        j = D[0] + k * TH; if (c.z >= j) continue; t = (j - c.z) / dz;
        for (var a = 0; a < 2; a++) for (var e = 0; e < 2; e++) { x = c.x + (xs[a] - c.x) * t; y = c.y + (ys[e] - c.y) * t; if (x < x0 || x > x1 || y < D[3] || y > D[4]) return -1; }
      }
    }
    return g;
  }
  /* The plan for a W x H picture: where each board stands, how big it is, and the camera's path (x by depth z).
     Boards 1 and 2 are roll-up banners (1.2 wide, 1.78 tall, on the floor); board 3 is a wide board on two posts (laptops) or a
     tall one (phones). The camera moves at one steady speed; each board is seen whole for a stretch before the camera walks past it. */
  function TALL(W, H) { // phones and upright tablets (the bottom bar steps aside while the walk is on screen)
    // start 0.8 m in; board 1 to the right of the way in (turned to, 1.45 x its fitting distance); board 2 left of the glass door; board 3 ahead
    // k = banner size (1 = laptop size), m = distance as a multiple of the distance at which it just fits on screen
    return { zs: 0.8, k1: 0.9, y1: 0.26, side: 0.055, under: 14, hold: 0.12, k2: 0.9, x2: -1.0, xr2: -0.28, x3: -0.25, xe: -0.25, o1: -1.3, o2: -0.4, ease: 0.35,
      turn2: 2.0, hold2: 0.3 }; // board 2: how long the turn to it takes (m), how long it is faced (m)
  }
  function plan(W, H, bar, TOT, TAIL) {
    var s = lens(W, H), f = FSRC * s, wide = W > 900 && W / H > 1.12;
    LIFT = 0;
    var TOP = wide ? 94 : 112, BOT = Math.max(18, (bar || 0) + 12), SIDE = wide ? Math.round(W * 0.06) : 12, band = H - TOP - BOT;
    var RS = wide ? Math.max(26, Math.round(W * 0.045)) : 12; // margin beside a roll-up banner
    function fit(cz, k) { // distance at which a roll-up banner (scaled by k) just fits on screen, seen from depth cz
      k = k || 1; var c = cam(0, cz, W, H), up = (1.78 * k - c.y) * f / Math.max(60, c.py - TOP), dn = c.y * f / Math.max(60, H - BOT - c.py), ac = 1.2 * k * f / Math.max(80, W - 2 * RS);
      return Math.min(4.4, Math.max((wide ? 2.2 : 1.6) * k, Math.max(up, dn, ac) * 1.03));
    }
    function roll(D, cx, cz, sx) { // roll-up banner seen whole at distance D from camera (cx, cz), its left edge at screen x = sx
      return { roll: true, n: cz + D, x: cx + (sx - W / 2) / f * D + 0.6, w: 1.2, h: 1.78, y0: 0, D: D, cx: cx, cz: cz, pw: 1.08, ph: 1.626, py0: 0.108 };
    }
    var AS = wide ? 1184 / 800 : 640 / 928, bw = Math.min(wide ? 0.62 * W : W - 2 * SIDE, (wide ? 0.82 : 0.96) * band * AS), bh = bw / AS;
    function board(D, cx, cz, sx) { // board on posts seen whole at distance D from camera (cx, cz), its left edge at screen x = sx
      var c = cam(cx, cz, W, H), top = TOP + (band - bh) / 2;
      D = Math.min(D, (c.y - 0.12) * f / Math.max(40, top + bh - c.py), (2.05 - c.y) * f / Math.max(40, c.py - top)); // above the floor, below the ceiling
      var w = bw * D / f, h = bh * D / f, yt = c.y + (c.py - top) * D / f;
      return { n: cz + D, x: cx + (sx - W / 2) / f * D + w / 2, w: w, h: h, y0: yt - h, D: D, cx: cx, cz: cz, pw: w, ph: h, py0: yt - h };
    }
    var b1, b2, b3, z1 = -Z1, s1 = 0.3, z3, X, YW, D, i, K, y1 = 0, y2 = 0, it;
    function scaled(b, k) { b.w *= k; b.h *= k; b.pw *= k; b.ph *= k; b.py0 *= k; b.k = k; return b; }
    function facing(b, cx, cz, yw) { // turn that puts banner b in the middle of the picture, seen from (cx, cz); its near edge looks bigger
      for (var j = 0; j < 3; j++) { var cs = cam(cx, cz, W, H, yw); yw += Math.atan(((proj(cs, b.x - b.w / 2, b.y0, b.n)[0] + proj(cs, b.x + b.w / 2, b.y0, b.n)[0]) / 2 - W / 2) / cs.f); }
      return yw;
    }
    function fits(c, b) { // banner b whole on the picture from camera c, with a margin at the sides and below the menu
      var m = Math.max(16, W * T.side); for (var a = 0; a < 2; a++) for (var e = 0; e < 2; e++) { var q = proj(c, b.x + (a - 0.5) * b.w, b.y0 + e * b.h, b.n);
        if (q[2] < 0.05 || q[0] < m || q[0] > W - m || q[1] < TOP + 6 || q[1] > H - BOT - 6) return false; }
      return true;
    }
    var T = TALL(W, H), zS = wide ? z1 : z1 + T.zs; // where the walk starts
    D = fit(z1 + s1);
    if (wide) b1 = roll(D, 0, z1 + s1, RS);
    else { // phones: a smaller banner to the right of the way in; the camera starts turned to it, so it reads whole, then looks ahead
      // as close as it can stand while the first picture shows it whole, with a margin
      K = T.k1;
      for (it = 0; it < 60; it++) {
        // the first view is the same on every upright screen (turned T.y1), so one still picture matches it; the banner moves to its middle
        D = fit(zS, K) * 0.8 * Math.pow(1.015, it); y1 = T.y1;
        for (var be = y1, j = 0; j < 4; j++) {
          b1 = scaled(roll(D, 0, zS, 0), K); b1.x = Math.sin(be) * D; b1.n = zS + Math.cos(be) * D;
          if (b1.x + b1.w / 2 > 1.15) b1.x = 1.15 - b1.w / 2; // clear of the reception desk (x > 1.26)
          be += y1 - facing(b1, 0, zS, y1);
        }
        if (fits(cam(0, zS, W, H, y1), b1)) break;
      }
      // raise the picture until the banner's top is T.under pixels below the menu (never lower than the photo's own framing)
      var c1 = cam(0, zS, W, H, y1), t1 = Math.min(proj(c1, b1.x - b1.w / 2, b1.y0 + b1.h, b1.n)[1], proj(c1, b1.x + b1.w / 2, b1.y0 + b1.h, b1.n)[1]);
      LIFT = Math.max(0, Math.min(Math.round(t1 - TOP - T.under), Math.floor(H * 0.22))) / H; // the still picture has 22% extra floor for this
      if (typeof window !== "undefined" && window.ZD_LIFT != null) LIFT = window.ZD_LIFT / H;
    }
    if (b1.x - b1.w / 2 < -1.26) b1.x = -1.26 + b1.w / 2; // clear of the sofa and its rug (they fill x < -1.35 between z -3.17 and -1.14), so it never stands inside them
    // board 2 stands at the left of the consultation room, clear of the glass door; the camera heads to it, then turns to the door
    var n2 = ZB - 0.18, e2, x2, c2;
    if (wide) {
      e2 = 0.16; D = n2 - e2; K = Math.min(1, D / fit(e2)); // seen whole as the camera steps through the first door
      x2 = Math.max(-1.83 + 0.62 * K, D2X(-0.6 - 0.62 * K)); c2 = 0;
    } else {
      // left of the glass door; the camera turns to it while it walks in and reads it at depth e2, from x = T.xr2
      // as close as it can be while it is seen whole from there
      K = T.k2; x2 = T.x2; c2 = x2;
      for (it = 0; it < 60; it++) {
        D = fit(1.2, K) * 0.8 * Math.pow(1.015, it); e2 = n2 - Math.sqrt(Math.max(0.25, D * D - (x2 - T.xr2) * (x2 - T.xr2)));
        b2 = scaled(roll(D, c2, n2 - D, 0), K); b2.x = x2; b2.n = n2;
        y2 = facing(b2, T.xr2, e2, Math.atan2(x2 - T.xr2, n2 - e2));
        if (fits(cam(T.xr2, e2, W, H, y2), b2)) break;
      }
    }
    function D2X(v) { return v; }
    if (wide) { b2 = scaled(roll(D, c2, n2 - D, 0), K); b2.x = x2; b2.n = n2; }
    if (wide) {
      // the third board stands in the front left corner of the treatment room, clear of the chair
      var w3 = 0.97, D3 = w3 * f / bw; z3 = CHAIR[1] - 0.1 - D3;
      var cx3 = -1.52 + (W / 2 - SIDE) / f * D3; b3 = board(D3, cx3, z3, SIDE); z3 = b3.n - b3.D;
      X = [[z1, 0], [z1 + 0.9, -0.18], [b1.n + 0.05, Math.max(-0.05, b1.x + 0.84)], [-1.4, 0.16], [-0.7, 0.1], [0.16, 0.02], [1.1, -0.42], [2.4, -0.37], [2.85, -0.18], [ZB + 0.05, -0.14], [Math.min(4.0, z3 - 0.3), -0.46], [z3, cx3]];
    } else {
      z3 = 4.0; b3 = board(2.0, T.x3, z3, (W - bw) / 2); z3 = b3.n - b3.D;
      // walk almost straight through both doors; turn the head to each board while it can be read, then look ahead again
      // one step to the left and back, one turn to the left and back: the head only changes direction once, at board 2
      var D1 = b1.n - zS, r0 = e2 - T.hold2 - T.turn2;
      X = [[zS, 0], [b1.n - 0.9, -0.1], [Math.max(b1.n - 0.5, r0), -0.1], [e2 - T.hold2, T.xr2], [e2 + 0.2, T.xr2], [ZB + 0.1, T.xe + (T.xr2 - T.xe) * 0.2], [z3, T.xe]];
      // board 3 is a little left of the way through, so after board 2 the head only turns part of the way back
      YW = [[zS, y1], [zS + D1 * T.hold, y1], [b1.n - 0.4, 0], [Math.max(b1.n - 0.3, r0), 0], [e2 - T.hold2, y2], [e2, y2], [z3, Math.atan2(b3.x - T.xe, b3.n - z3)]];
    }
    if (!YW) YW = [[zS, 0], [z3, 0]]; // laptops never turn
    YW = YW.filter(function (p, k) { return k === 0 || p[0] > YW[k - 1][0] + 0.04; });
    X = X.filter(function (p, k) { return k === 0 || p[0] > X[k - 1][0] + 0.04; }); // keep the path moving forward
    // the camera moves at one steady speed along its path (sideways steps count too)
    var o1 = wide ? -0.8 : T.o1, o2 = wide ? ZB - 0.39 : T.o2; // late, quick glass on laptops: board 3 is whole as soon as it shows; early on phones, so the glass never fills the screen
    var O1 = [o1 - 1.0, o1], O2 = [o2 - (wide ? 0.6 : 1.0), o2];
    var N = 1600, PZ = new Float32Array(N + 1), PX = new Float32Array(N + 1), PA = new Float32Array(N + 1), PS = new Float32Array(N + 1);
    for (i = 0; i <= N; i++) { PZ[i] = zS + (z3 - zS) * i / N; PX[i] = along(X, PZ[i]); PA[i] = along(YW, PZ[i]); }
    for (i = 1; i <= N; i++) PS[i] = PS[i - 1] + Math.hypot(PZ[i] - PZ[i - 1], PX[i] - PX[i - 1], 1.2 * (PA[i] - PA[i - 1])); // turning takes scroll too
    // phones start walking gently over the first EZ screens, so a small first scroll keeps the first banner whole
    var EZ = wide ? 0 : T.ease, L = PS[N], V = L / Math.max(0.5, TOT - TAIL - EZ / 2), zmax = b3.n - 0.4;
    function at(u) { // camera position and turn after u screens of scrolling
      var s2 = V * (u < EZ ? u * u / (2 * EZ) : u - EZ / 2); if (s2 >= L) return { z: Math.min(zmax, z3 + (s2 - L)), x: PX[N], yaw: PA[N] };
      var lo = 0, hi = N; while (hi - lo > 1) { var m = (lo + hi) >> 1; if (PS[m] <= s2) lo = m; else hi = m; }
      var t = (s2 - PS[lo]) / Math.max(1e-9, PS[hi] - PS[lo]); return { z: PZ[lo] + (PZ[hi] - PZ[lo]) * t, x: PX[lo] + (PX[hi] - PX[lo]) * t, yaw: PA[lo] + (PA[hi] - PA[lo]) * t };
    }
    // doors finish opening before the camera reaches them (set above, before the path is timed)
    return { wide: wide, f: f, V: V, at: at, z0: zS, zs: [zS, e2, z3], B: [b1, b2, b3], X: X, YW: YW, O1: O1, O2: O2, TOP: TOP, BOT: BOT, lift: Math.round(LIFT * H),
      stops: [zS, -0.4, ZB - 0.2, z3 + 0.2], zmax: zmax,
      // the three progress bars, one per board (depths where each fills): the last is full when the walk reaches board 3. On phones a bar
      // hands over when the next board takes the stage: the first door is open, then board 2 is half out of view
      bars: wide ? [zS, -0.4, ZB - 0.2, at(TOT - TAIL).z] : [zS, O1[1], n2 - 1.15, at(TOT - TAIL).z] };
  }

  /* ---------- timeline ---------- */
  // TOT: screens of scrolling through the section. TAIL: the last part, where the help section takes over (keep in step with .zd-help-pin in site.css)
  var TAIL = 0.4, TOT = 4, PL = null, SW = 0, SH = 0, DIM = [];
  function setup() {
    SW = stage.clientWidth; SH = stage.clientHeight;
    // on phones the bottom bar steps aside while the walk is on screen, so it is not counted
    PL = plan(SW, SH, 0, TOT, TAIL); sec.classList.toggle('is-wide', PL.wide); sec.classList.toggle('is-tall', !PL.wide);
    sec.style.setProperty('--lift', PL.lift + 'px'); sec.classList.add('is-lift'); // the still picture rises with the 3D view
    DIM = [[1080, 1626], [1080, 1626], PL.wide ? [1184, 800] : [640, 928]]; // design size of each board's text layer
    boards.forEach(function (bd, k) { var b = PL.B[k]; if (!b.roll) bd.el.style.setProperty('--legs', (b.py0 / b.ph * DIM[k][1]).toFixed(1) + 'px'); bd.t = ''; });
    if (ok && setTex) setTex();
  }
  function where(all) { // camera for this moment: steady speed, then the hand-over
    var u = all * TOT, p = PL.at(u);
    return { u: u, w: reduce ? 0 : Math.max(0, u - (TOT - TAIL)) / TAIL, z: p.z, x: p.x, yaw: p.yaw || 0 };
  }
  function doors(z) { return [sm(PL.O1[0], PL.O1[1], z), sm(PL.O2[0], PL.O2[1], z)]; }
  function ui(all) {
    var m = where(all), w = m.w, i, S = PL.stops;
    if (!reduce && next) {
      // the help section fades in quickly, then its content arrives
      // the board's text leaves first, then the white page covers the walk, then the help content arrives (never two texts at once)
      var n = sm(0.13, 0.34, w), c2 = sm(0.36, 0.74, w), lit = c2 > 0.995; next.style.opacity = n > 0.995 ? '' : n.toFixed(3); next.style.setProperty('--c', c2.toFixed(3)); next.style.pointerEvents = c2 < 0.6 ? 'none' : '';
      if (next.classList.contains('is-merging') === lit) { next.classList.toggle('is-merging', !lit); if (lit) next.dispatchEvent(new Event('zd-lit')); }
    }
    shade.style.opacity = rail.style.opacity = (1 - sm(0, 0.3, w)).toFixed(3);
    walking(!PL.wide && !flatNow && w < 0.5);
    var room = m.z < S[1] ? 0 : m.z < S[2] ? 1 : 2;
    for (i = 0; i < marks.length; i++) { marks[i].classList.toggle('is-on', i === room); marks[i].style.setProperty('--f', cl((m.z - PL.bars[i]) / (PL.bars[i + 1] - PL.bars[i])).toFixed(3)); }
    if (!reduce) place(m, room);
  }
  /* Lay each board's real text exactly over the board in the picture, so it stays sharp while the camera walks up to it. Where a
     door frame, the swinging door or the sliding glass covers part of the board, the text layer is trimmed to the part that shows
     (it never swaps to the softer 3D copy). Before the 3D is ready, each board rests where it reads best. */
  function window_(c, o, b) { // the part of board b that can be seen through the doors, on the board's own surface (x, y in metres), or null
    var dz = b.n - c.z; if (dz < 0.08) return null;
    var L = b.x - b.pw / 2, R = b.x + b.pw / 2, T = b.py0 + b.ph, B = b.py0, xl = L, xr = R, yt = T, yb = B, cuts = [], i, j, k, D, dj, x0, x1, t;
    for (i = 0; i < 2; i++) {
      D = DOORS[i]; if (c.z >= D[0] + TH || b.n <= D[0]) continue;
      if (i === 0 && o[0] < 0.002) return null;
      x0 = D[1]; x1 = i === 1 ? Math.min(D[2], D[1] + o[1] * 386 * K2) : D[2]; // the glass slides right, opening from the left
      for (k = 0; k < 2; k++) { j = D[0] + k * TH; dj = j - c.z; if (dj < 0.002) continue; t = dz / dj; // the opening, seen from the camera, on the board's surface
        xl = Math.max(xl, c.x + (x0 - c.x) * t); xr = Math.min(xr, c.x + (x1 - c.x) * t); yt = Math.min(yt, c.y + (D[4] - c.y) * t); yb = Math.max(yb, c.y + (D[3] - c.y) * t); }
      if (i === 0 && o[0] < 0.999) { // the door leaf, hinged on the left, swinging away from us
        var an = o[0] * 2.98, hx = -99 * K1, hz = 0.02, ex = hx + 198 * K1 * Math.cos(an), ez = hz + 198 * K1 * Math.sin(an);
        if (hz - c.z > 0.002) { var p1 = c.x + (hx - c.x) * dz / (hz - c.z), p2 = c.x + (ex - c.x) * dz / Math.max(0.002, ez - c.z); cuts.push([Math.min(p1, p2), Math.max(p1, p2)]); }
      }
    }
    if (xr - xl < 0.002 || yt - yb < 0.002) return null;
    var segs = [[xl, xr]];
    cuts.forEach(function (q) { var nx = []; segs.forEach(function (sg) { if (q[1] <= sg[0] || q[0] >= sg[1]) nx.push(sg); else { if (q[0] > sg[0]) nx.push([sg[0], q[0]]); if (q[1] < sg[1]) nx.push([q[1], sg[1]]); } }); segs = nx; });
    segs = segs.filter(function (sg) { return sg[1] - sg[0] >= 0.002; });
    return segs.length ? { L: L, R: R, T: T, B: B, segs: segs, yt: yt, yb: yb } : null;
  }
  function quad(w, h, p) { // CSS matrix3d that maps a w x h box onto the screen points p (top-left, top-right, bottom-right, bottom-left)
    var x0 = p[0][0], y0 = p[0][1], x1 = p[1][0], y1 = p[1][1], x2 = p[2][0], y2 = p[2][1], x3 = p[3][0], y3 = p[3][1];
    var dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3, den = dx1 * dy2 - dx2 * dy1;
    var g = (dx3 * dy2 - dx2 * dy3) / den, hh = (dx1 * dy3 - dx3 * dy1) / den;
    var a = x1 - x0 + g * x1, b2 = x3 - x0 + hh * x3, d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3;
    return 'matrix3d(' + [a / w, d / w, 0, g / w, b2 / h, e / h, 0, hh / h, 0, 0, 1, 0, x0, y0, 0, 1].map(function (v) { return +v.toFixed(7); }).join(',') + ')';
  }
  function hide(bd) { if (bd.a !== 0) { bd.el.style.display = 'none'; bd.el.style.pointerEvents = 'none'; bd.a = 0; } }
  function place(m, room) {
    var c = cam(m.x, m.z, SW, SH, m.yaw), o = doors(m.z), fade = 1 - sm(0, 0.08, m.w);
    boards.forEach(function (bd, k) {
      var b = PL.B[k], v = c, a = fade, j, win = null;
      if (ok) {
        win = window_(c, o, b); if (!win) { hide(bd); return; }
        for (j = 0; j < k; j++) { var q = PL.B[j], dq = q.n - c.z, db = b.n - c.z; if (dq < 0.05) continue; // a nearer board in front of it
          if ((q.x - q.w / 2 - c.x) / dq < (b.x + b.w / 2 - c.x) / db && (q.x + q.w / 2 - c.x) / dq > (b.x - b.w / 2 - c.x) / db) { hide(bd); return; } }
      } else { var p0 = PL.at(0); v = k ? cam(b.cx, b.cz, SW, SH) : cam(p0.x, p0.z, SW, SH, p0.yaw); if (k !== room) { hide(bd); return; } }
      if (a < 0.005) { hide(bd); return; }
      var kk = v.f / (b.n - v.z), sc = b.pw * kk / DIM[k][0], tf;
      if (!v.yaw) tf = 'translate(' + (SW / 2 + (b.x - b.pw / 2 - v.x) * kk).toFixed(2) + 'px,' + (v.py - (b.py0 + b.ph - v.y) * kk).toFixed(2) + 'px) scale(' + sc.toFixed(4) + ')';
      else { var X0 = b.x - b.pw / 2, X1 = b.x + b.pw / 2, Yt = b.py0 + b.ph, Yb = b.py0, P4 = [proj(v, X0, Yt, b.n), proj(v, X1, Yt, b.n), proj(v, X1, Yb, b.n), proj(v, X0, Yb, b.n)];
        tf = quad(DIM[k][0], DIM[k][1], P4); }
      if (tf !== bd.t) { bd.el.style.transform = tf; bd.t = tf; }
      var cp = 'none';
      if (win && (win.segs.length > 1 || win.segs[0][0] > win.L + 1e-4 || win.segs[0][1] < win.R - 1e-4 || win.yt < win.T - 1e-4 || win.yb > win.B + 1e-4)) {
        var ux = DIM[k][0] / b.pw, uy = DIM[k][1] / b.ph, X = function (x) { return ((x - win.L) * ux).toFixed(1) + 'px'; }, y0 = ((win.T - win.yt) * uy).toFixed(1) + 'px', y1 = ((win.T - win.yb) * uy).toFixed(1) + 'px', pts = [];
        win.segs.forEach(function (sg) { pts.push(X(sg[0]) + ' ' + y1, X(sg[0]) + ' ' + y0, X(sg[1]) + ' ' + y0, X(sg[1]) + ' ' + y1); });
        for (j = win.segs.length - 2; j >= 0; j--) pts.push(X(win.segs[j][1]) + ' ' + y1); // back along the bottom edge (no area)
        cp = 'polygon(' + pts.join(',') + ')';
      }
      if (cp !== bd.cp) { bd.el.style.clipPath = bd.el.style.webkitClipPath = cp; bd.cp = cp; }
      if (bd.a <= 0) bd.el.style.display = 'block';
      if (Math.abs(a - bd.a) > 0.01 || (a === 1) !== (bd.a === 1)) { bd.el.style.opacity = a > 0.995 ? '' : a.toFixed(3); bd.el.style.pointerEvents = a > 0.6 && cp === 'none' ? '' : 'none'; }
      bd.a = a;
    });
  }


  /* ---------- the rooms ---------- */
  var VS = '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var FS = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 R; uniform vec3 C; uniform float F,PY,O1,O2,L,YW; uniform vec3 N1,N2,N3,Q1,Q2,Q3; uniform sampler2D B1,G1,D1,B2,G2,B3,G3,GL,S1,S2,S3;
out vec4 o; vec2 FC;
const vec2 S=vec2(1672.,941.); const float FS=1300.;
// world: x right, y up, z forward. Floor y=0. Door 1 at z=0, door 2 at z=ZB, back wall at z=ZC
const float K1=1./228., K2=1.3/408., K3=.00325;
const float Z1=FS*K1, Z2=FS*K2, Z3=FS*K3, T=.16;
const float ZB=Z2-.5, ZC=ZB+Z3-.42;
const vec3 E1=vec3(0.,220.*K1,-Z1), E2=vec3(0.,332.*K2,-.5), E3=vec3(0.,342.*K3,ZB-.42);
const vec2 P1=vec2(837.,430.), P2=vec2(836.,400.), P3=vec2(836.,380.);
vec2 px(vec3 h,vec3 e,vec2 p,out float off){ vec3 d=h-e; off=d.z; float z=max(d.z,.02); return p+vec2(d.x,-d.y)*FS/z; }
float lod(float dz,float cz){ return max(0.,log2((FS/max(dz,.05))/(F/max(cz,.02))))+L*4.6;}
vec2 mir(vec2 q){ q=abs(q); vec2 m=S-1.; return m-abs(m-mod(q,2.*m)); }
// point on floor, walls or ceiling in front of where the photo was taken: reuse the nearest visible strip
vec3 bgTex(sampler2D t,vec3 h,vec3 e,vec2 p,float cz){
  vec3 d=h-e; float need=max(max(-d.y*FS/(S.y-p.y-2.),d.y*FS/(p.y-2.)),abs(d.x)*FS/(min(p.x,S.x-p.x)-2.));
  if(d.z<need){ d.z=need+(need-d.z)*.75; }
  vec2 q=p+vec2(d.x,-d.y)*FS/d.z; return textureLod(t,mir(q)/S,lod(d.z,cz)).rgb; }
// photo cut-out standing on a flat or box shape
vec4 cut(sampler2D t,vec3 ro,vec3 rd,vec3 e,vec2 p,vec3 a,vec3 b,vec4 rect){
  vec3 i=1./rd,u=(a-ro)*i,v=(b-ro)*i,n=min(u,v),x=max(u,v); float s=max(max(n.x,n.y),n.z),f=min(min(x.x,x.y),x.z);
  if(s>f||f<0.||s<.01) return vec4(0.); vec3 h=ro+rd*s; float z; vec2 q=px(h,e,p,z);
  if(z<.05||q.x<rect.x||q.y<rect.y||q.x>rect.z||q.y>rect.w) return vec4(0.);
  vec4 c=textureLod(t,q/S,lod(z,s)); return vec4(c.rgb*c.a,c.a); }
// a printed board on two slim posts: N = centre x, depth z, turn; Q = width, height, bottom edge above the floor
vec4 banner(sampler2D t,vec3 ro,vec3 rd,vec3 N,vec3 Q,out float y){
  vec2 c=N.xy,dir=vec2(cos(N.z),sin(N.z)),q=ro.xz-c; float den=rd.x*dir.y-rd.z*dir.x,s=-(q.x*dir.y-q.y*dir.x)/den; y=9.;
  if(s<.06) return vec4(0.); vec3 h=ro+rd*s; float a=dot(h.xz-c,dir)/Q.x+.5;
  if(a<0.||a>1.||h.y<0.||h.y>Q.z+Q.y) return vec4(0.);
  y=h.y;
  if(Q.z<.001){ vec4 k=textureLod(t,vec2(a,1.-h.y/Q.y),max(0.,log2(float(textureSize(t,0).x)/Q.x*s/F)-.35)+L*4.6); return vec4(k.rgb*k.a,k.a); } // roll-up banner (the room's light is in its picture)
  if(h.y>=Q.z){ vec4 k=textureLod(t,vec2(a,1.-(h.y-Q.z)/Q.y),max(0.,log2(float(textureSize(t,0).x)/Q.x*s/F)-.35)+L*4.6); return vec4(k.rgb,1.); }
  float p=min(abs(a-.12),abs(a-.88))*Q.x, ft=step(h.y,.022)*step(p,.085);
  if(p<.016||ft>0.){ float sh=ft>0.?.42:.5+.38*(1.-p/.016); return vec4(vec3(.33,.35,.39)*sh,1.); }
  return vec4(0.); }
// its shadows and soft reflection on the wooden floor: dark right where it touches the floor, a soft shade under it,
// and a faint cast shadow away from the window
vec3 ground(vec3 c,sampler2D t,vec3 h,vec3 rd,vec3 N,vec3 Q){
  vec2 dir=vec2(cos(N.z),sin(N.z)),q=h.xz-N.xy; float a=dot(q,dir),b=q.y*dir.x-q.x*dir.y,roll=step(Q.z,.001);
  float dr=length(vec2(max(abs(a)-Q.x*.47,0.),max(abs(b)-.07,0.))), df=length(vec2(max(abs(abs(a)-Q.x*.38)-.085,0.),max(abs(b)-.03,0.))), d=mix(df,dr,roll);
  c*=1.-.6*exp(-d*mix(30.,24.,roll));
  c*=1.-.28*exp(-length(vec2(max(abs(a)-Q.x*.5,0.),b))*3.6);
  float f=b>0.?b:-b*2.4; c*=1.-.2*exp(-max(abs(a-f*.45)-Q.x*.42,0.)*7.)*exp(-f*1.3);
  float y; vec4 m=banner(t,vec3(h.x,0.,h.z),vec3(rd.x,-rd.y,rd.z),N,Q,y); if(y<9.) c=mix(c,m.rgb+c*(1.-m.a),.11*exp(-y*1.4)*smoothstep(0.,.16,y)); return c; }
float over(inout vec4 A,vec4 c){ A+=c*(1.-A.a); return A.a; }
// nearest side of a room. l,r,top are world sizes, zf is the back wall
float room(vec3 ro,vec3 rd,float l,float r,float top,float zf,out int side){
  float tx=rd.x>0.?(r-ro.x)/rd.x:(l-ro.x)/rd.x, ty=rd.y>0.?(top-ro.y)/rd.y:(-ro.y)/rd.y, tz=(zf-ro.z)/rd.z;
  side=0; float t=tz; if(tx<t){t=tx;side=1;} if(ty<t){t=ty;side=2;} return t; }
bool inD1(vec2 h){ return h.x>-99.*K1&&h.x<99.*K1&&h.y>3.*K1&&h.y<437.*K1; }
bool inD2(vec2 h){ return h.x>-190.*K2&&h.x<196.*K2&&h.y>10.*K2&&h.y<610.*K2; }
vec3 milk(vec3 ro,vec3 rd){ // view of the treatment room through frosted glass
  int s; float t=room(ro,rd,-486.*K3,564.*K3,337.*K3+E3.y,ZC,s); vec3 h=ro+rd*t;
  vec3 d=h-E3; float need=max(max(-d.y*FS/559.,d.y*FS/378.),abs(d.x)*FS/834.); if(d.z<need) d.z=need+(need-d.z)*.75; vec2 q=mir(P3+vec2(d.x,-d.y)*FS/d.z);
  return textureLod(GL,q/S,0.).rgb; }
void scene(){
  vec2 f=FC; vec3 rd=vec3((f.x-R.x*.5)/F,(f.y-PY)/F,1.); rd=vec3(cos(YW)*rd.x+sin(YW),rd.y,cos(YW)-sin(YW)*rd.x); if(abs(rd.x)<1e-4) rd.x=1e-4; if(abs(rd.y)<1e-4) rd.y=1e-4; /* never exactly parallel to a wall */ vec3 ro=C; vec4 A=vec4(0.); int s; float t,by; vec3 h;
  // reception
  if(ro.z<0.){
    over(A,banner(S1,ro,rd,N1,Q1,by));
    over(A,cut(G1,ro,rd,E1,P1,vec3(680.*K1*.36,E1.y,-Z1*.46),vec3(9.,4.,-Z1*.46+.001),vec4(1460.,0.,1580.,262.)));
    over(A,cut(G1,ro,rd,E1,P1,vec3(0.,E1.y,-Z1*.37),vec3(9.,4.,-Z1*.37+.001),vec4(1360.,20.,1450.,286.)));
    over(A,cut(G1,ro,rd,E1,P1,vec3(0.,E1.y,-Z1*.28),vec3(9.,4.,-Z1*.28+.001),vec4(1270.,80.,1350.,310.)));
    over(A,cut(G1,ro,rd,E1,P1,vec3(0.,.2,-Z1*.24),vec3(9.,3.,-Z1*.24+.001),vec4(1160.,320.,1360.,476.)));
    over(A,cut(G1,ro,rd,E1,P1,vec3(1.262,-.02,-Z1*.575),vec3(9.,.95,-.62),vec4(1168.,450.,1672.,941.)));
    over(A,cut(G1,ro,rd,E1,P1,vec3(-9.,-.02,-Z1*.556),vec3(-1.35,.9,-Z1*.2),vec4(0.,540.,366.,941.)));
    over(A,cut(G1,ro,rd,E1,P1,vec3(-9.,-.05,-Z1*.19),vec3(0.,1.,-Z1*.19+.001),vec4(364.,570.,500.,715.)));
    t=room(ro,rd,-476.*K1,669.*K1,289.*K1+E1.y,0.,s); h=ro+rd*t;
    if(s==0&&inD1(h.xy)&&O1>.001){
      // door leaf, hinged on the left, swings away from us
      float an=O1*2.98; vec2 hg=vec2(-99.*K1,.02), dir=vec2(cos(an),sin(an)); vec2 q=ro.xz-hg; float den=rd.x*dir.y-rd.z*dir.x;
      float tl=-(q.x*dir.y-q.y*dir.x)/den; vec3 L=ro+rd*tl; float u=dot(L.xz-hg,dir);
      if(tl>0.&&u>0.&&u<198.*K1&&L.y>3.*K1&&L.y<437.*K1){ vec2 w=vec2(738.+u/K1,650.-L.y/K1); vec2 g=(vec2(836.+(w.x-837.)*1.658,454.+(w.y-423.)*1.5507)-vec2(560.,60.))/vec2(552.,760.);
        vec3 c=textureLod(D1,g,lod(Z1,tl)).rgb*(1.-.34*abs(sin(an))); over(A,vec4(c,1.)); }
      else { vec2 ed=hg+dir*198.*K1; }
    } else {
      vec3 c; if(s==0){ vec2 w=vec2(837.+h.x/K1,650.-h.y/K1); vec2 q=vec2(836.+(w.x-837.)*1.658,454.+(w.y-423.)*1.5507)-vec2(560.,60.); vec2 g=q/vec2(552.,760.);
          c=textureLod(B1,w/S,lod(Z1,t)).rgb; vec2 e=min(q,vec2(552.,760.)-q); float m=smoothstep(4.,60.,e.x)*smoothstep(0.,30.,e.y); 
          if(m>0.) c=mix(c,textureLod(D1,g,max(0.,log2(1.6*(FS/Z1)/(F/t)))).rgb,m); }
      else { c=bgTex(B1,h,E1,P1,t); if(s==2&&rd.y<0.) c=ground(c,S1,h,rd,N1,Q1); }
      over(A,vec4(c,1.)); }
    if(A.a>.995){ o=vec4(A.rgb,1.); return; }
  }
  // oak lining of the first doorway
  if(ro.z<T){ float tz=(T-ro.z)/rd.z; vec3 j=ro+rd*tz; if(!inD1(j.xy)&&ro.z<T){ float nx=rd.x>0.?(99.*K1-ro.x)/rd.x:(-99.*K1-ro.x)/rd.x, ny=rd.y>0.?(437.*K1-ro.y)/rd.y:(3.*K1-ro.y)/rd.y; bool fl=ny<nx&&rd.y<0.;
      if(!(fl)){ float sh=ny<nx?.62:(rd.x>0.?.92:.74); vec3 q=ro+rd*min(nx,ny); vec3 c=vec3(.80,.63,.45)*sh*(.97+.03*sin(q.y*9.+sin(q.z*70.)*.6)); over(A,vec4(c,1.)); o=vec4(A.rgb,1.); return; } } }
  // consultation
  if(ro.z<ZB){
    over(A,banner(S2,ro,rd,N2,Q2,by));
    over(A,cut(G2,ro,rd,E2,P2,vec3(0.,-.4,ZB-Z2*.29),vec3(9.,3.,ZB-Z2*.29+.001),vec4(1090.,400.,1672.,941.)));
    t=room(ro,rd,-576.*K2,567.*K2,352.*K2+E2.y,ZB,s); h=ro+rd*t;
    if(s==0&&inD2(h.xy)){
      float sl=O2*386.*K2; vec3 g=vec3(h.x-sl,h.y,0.);
      if(g.x>-190.*K2){ vec2 w=vec2(836.+g.x/K2,732.-g.y/K2); vec4 k=textureLod(B2,w/S,lod(Z2,t)); float hb=smoothstep(654.,656.,w.x)*(1.-smoothstep(668.5,670.5,w.x))*smoothstep(383.,385.,w.y)*(1.-smoothstep(539.,541.,w.y));
        vec3 c=milk(ro,rd); float ed=1.-smoothstep(0.,.012,min(g.x+190.*K2,abs(196.*K2-g.x))); c=mix(c,vec3(.50,.66,.66),ed*.7); c+=.05*smoothstep(.25,0.,abs(fract((w.x+w.y*.6)/620.)-.5));
        over(A,vec4(mix(c,k.rgb,hb),1.)); }
    } else { vec3 c; if(s==0) c=textureLod(B2,vec2(836.+h.x/K2,732.-h.y/K2)/S,lod(Z2,t)).rgb; else { c=bgTex(B2,h,E2,P2,t); if(s==2&&rd.y<0.) c=ground(c,S2,h,rd,N2,Q2); } over(A,vec4(c,1.)); }
    if(A.a>.995){ o=vec4(A.rgb,1.); return; }
  }
  if(ro.z<ZB+T){ float tz=(ZB+T-ro.z)/rd.z; vec3 j=ro+rd*tz; if(!inD2(j.xy)){ float nx=rd.x>0.?(196.*K2-ro.x)/rd.x:(-190.*K2-ro.x)/rd.x, ny=rd.y>0.?(610.*K2-ro.y)/rd.y:(10.*K2-ro.y)/rd.y; bool fl=ny<nx&&rd.y<0.;
      if(!fl){ float sh=ny<nx?.66:(rd.x>0.?1.:.78); over(A,vec4(vec3(.74,.60,.41)*sh,1.)); o=vec4(A.rgb,1.); return; } } }
  // treatment room
  over(A,banner(S3,ro,rd,N3,Q3,by));
  over(A,cut(G3,ro,rd,E3,P3,vec3(-9.,-.6,ZC-Z3*.27),vec3(9.,4.,ZC-Z3*.27+.001),vec4(640.,90.,1290.,925.)));
  t=room(ro,rd,-486.*K3,564.*K3,337.*K3+E3.y,ZC,s); h=ro+rd*t;
  vec3 c=s==0?textureLod(B3,vec2(836.+h.x/K3,722.-h.y/K3)/S,lod(Z3,t)).rgb:bgTex(B3,h,E3,P3,t); if(s==2&&rd.y<0.) c=ground(c,S3,h,rd,N3,Q3); over(A,vec4(c,1.));
  o=vec4(A.rgb,1.); }
// at the end the room softens into its own colours, with a little more daylight
void main(){ FC=gl_FragCoord.xy; scene(); if(L<=0.) return;
  vec2 u=gl_FragCoord.xy/R; float d=length(u-vec2(.06,.66)); o.rgb=mix(o.rgb,1.-(1.-o.rgb)*(1.-.45*smoothstep(1.3,0.,d)),L); }`;


  var gl, U = {}, ok = false, setTex = null;
  var budget = 1.4e6, slow = 0, count = 0, sharp = false, soft = 1, rest = 0;
  function size() { // lighter while moving, sharper when the page is still
    var w = stage.clientWidth, h = stage.clientHeight, d = Math.min(window.devicePixelRatio || 1, sharp ? 2 : 1.5);
    d = Math.min(d, Math.sqrt((sharp ? Math.max(2.4e6, budget * 2) : budget) / (w * h))) * soft;
    var W = 2 * Math.round(w * d / 2), H = 2 * Math.round(h * d / 2); // even sizes: no pixel sits exactly on the centre line
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; gl.viewport(0, 0, W, H); }
  }
  function settle() { clearTimeout(rest); rest = setTimeout(function () { if (!ok || raf || where(cur).w > 0.1) return; sharp = true; size(); render(cur); }, 160); }
  function pace(ms) { // keeps motion smooth: if frames run late, draw fewer pixels
    if (ms > 200) return; count++; if (ms > 22) slow++;
    if (count >= 24) { if (slow > 9 && budget > 4e5) { budget *= 0.7; size(); render(cur); } count = slow = 0; }
  }
  function render(all) {
    if (!ok) return; var m = where(all); if (m.w > 0.62) return; var hz = m.w > 0.15 ? 0.5 : 1; if (hz !== soft) { soft = hz; size(); }
    var W = cv.width, H = cv.height, c = cam(m.x, m.z, W, H, m.yaw), o = doors(m.z), i, b;
    gl.uniform2f(U.R, W, H); gl.uniform3f(U.C, c.x, c.y, c.z); gl.uniform1f(U.L, sm(0, 0.16, m.w)); gl.uniform1f(U.F, c.f); gl.uniform1f(U.YW, c.yaw); gl.uniform1f(U.PY, H - c.py);
    for (i = 0; i < 3; i++) { b = PL.B[i]; gl.uniform3f(U['N' + (i + 1)], b.x, b.n, 0); gl.uniform3f(U['Q' + (i + 1)], b.w, b.h, b.y0); }
    gl.uniform1f(U.O1, o[0]); gl.uniform1f(U.O2, o[1]); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // plain picture with a normal text card: no WebGL, reduced motion, or a phone on its side (too short for the walk to read)
  var failed = false, flatNow = false;
  function flat() { failed = true; mode(); }
  function mode() {
    var f = failed || reduce || (window.innerHeight < 500 && window.innerWidth / window.innerHeight > 1.12);
    if (f === flatNow && sec.classList.contains('is-flat') === f) return f;
    flatNow = f; sec.classList.toggle('is-flat', f); sec.classList.toggle('is-gl', !f);
    if (f) { sec.classList.remove('is-live'); walking(false); } else if (ok) sec.classList.add('is-live');
    return f;
  }
  function start(done) {
    try { gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); } catch (e) { }
    if (!gl) { flat(); return; }
    function sh(t, src) { var x = gl.createShader(t); gl.shaderSource(x, src); gl.compileShader(x); gl.attachShader(pr, x); }
    var pr = gl.createProgram(); sh(gl.VERTEX_SHADER, VS); sh(gl.FRAGMENT_SHADER, FS); gl.linkProgram(pr);
    var par = gl.getExtension('KHR_parallel_shader_compile');
    (function wait() { if (par && !gl.getProgramParameter(pr, par.COMPLETION_STATUS_KHR)) { setTimeout(wait, 30); return; } if (gl.getProgramParameter(pr, gl.LINK_STATUS)) ready0(); else { if (window.console) console.warn(gl.getProgramInfoLog(pr)); flat(); } })();
    function ready0() {
    gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    ['R', 'C', 'F', 'PY', 'O1', 'O2', 'L', 'YW', 'N1', 'N2', 'N3', 'Q1', 'Q2', 'Q3'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
    var T = { B1: 'r1-bg', G1: 'r1-fg', D1: 'r1-door', B2: 'r2-bg', G2: 'r2-fg', B3: 'r3-bg', G3: 'r3-fg', GL: 'glass', S1: 'board1', S2: 'board2', S3: 'board3' }, names = Object.keys(T);
    function file(k) { return T[k] + (k === 'S3' ? (PL.wide ? '-w' : '-t') : ''); }
    // Only the reception is needed for the first picture. The other rooms load right after, while the visitor reads the first board.
    var FIRST = ['B1', 'G1', 'D1', 'S1'], left = FIRST.length, queue = [], busy = 0, set = PL.wide;
    names.forEach(function (k, i) { // a 1x1 stand-in until each picture arrives, so nothing ever reads an empty texture
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(/^G/.test(k) ? [0, 0, 0, 0] : /^S/.test(k) ? [236, 240, 244, 255] : [176, 168, 158, 255]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(gl.getUniformLocation(pr, k), i);
    });
    function pump() { // one upload per frame, so scrolling never stalls
      busy = 0; var r = queue.shift(); if (!r) return;
      if (r[2] === file(names[r[0]])) { gl.activeTexture(gl.TEXTURE0 + r[0]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, r[1]); gl.generateMipmap(gl.TEXTURE_2D); }
      if (r[1].close) r[1].close();
      if (FIRST.indexOf(names[r[0]]) >= 0 && left > 0) { if (--left === 0) { ok = true; done(); rest2(); } } else if (ok && near) render(cur);
      if (queue.length) { busy = 1; requestAnimationFrame(pump); }
    }
    function load(k, pri) {
      var f = file(k);
      return fetch(base + f + '.webp', { priority: pri }).then(function (r) { return r.blob(); }).then(function (b) { return createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); })
        .then(function (im) { queue.push([names.indexOf(k), im, f]); if (!busy) { busy = 1; requestAnimationFrame(pump); } }).catch(function () { });
    }
    // the other rooms one after another, in the order the walk reaches them, so on a slow line the next room is always first
    function rest2() { ['B2', 'G2', 'S2', 'GL', 'B3', 'G3', 'S3'].reduce(function (p, k) { return p.then(function () { return load(k, 'low'); }); }, Promise.resolve()); }
    setTex = function () { if (set !== PL.wide) { set = PL.wide; load('S3', 'high'); } }; // phone turned: the other shape of the last board
    FIRST.forEach(function (k) { load(k, 'high'); });
    }
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); ok = false; flat(); });
  }

  /* ---------- scroll: the camera follows the page at once, no easing ---------- */
  var raf = 0, near = true, cur = 0, then = 0, span = 1, top = 0;
  function measure() { mode(); span = Math.max(1, sec.offsetHeight - stage.offsetHeight); TOT = Math.max(2, span / stage.offsetHeight); top = sec.getBoundingClientRect().top + window.pageYOffset; setup(); }
  function tick(now) {
    raf = 0; now = now || performance.now(); var t = cl((window.pageYOffset - top) / span), ms = now - then, moving = then && ms < 200; then = now;
    if (sharp && t !== cur) { sharp = false; size(); }
    cur = t; ui(cur); if (!reduce && ok && !flatNow) { render(cur); if (moving) pace(ms); settle(); }
  }
  function kick() { if (!raf && near) raf = requestAnimationFrame(tick); }
  var walkOn = null; function walking(on) { if (on !== walkOn) { walkOn = on; document.documentElement.classList.toggle('zd-walking', on); } }
  if (window.IntersectionObserver) new IntersectionObserver(function (es) { near = es[0].isIntersecting; if (!near) walking(false); kick(); }, { rootMargin: '0px' }).observe(sec);
  window.addEventListener('scroll', kick, { passive: true });
  measure(); window.addEventListener('load', function () { measure(); kick(); });
  window.addEventListener('resize', function () { measure(); if (ok) size(); kick(); if (ok) render(cur); }, { passive: true });
  sec._walk = function (p) { cur = p; ui(p); render(p); }; sec._set = function () { return PL; };
  if (reduce) { flat(); sec.classList.add('is-still'); }
  else {
    var begun = false, go = function () { if (begun) return; begun = true; start(function () { size(); render(cur); if (!flatNow) sec.classList.add('is-live'); ui(cur); kick(); }); };
    // the still picture and the first board are already on screen, so the 3D is built once the page itself has loaded
    var soon = function () { requestAnimationFrame(function () { setTimeout(go, 0); }); };
    if (document.readyState === 'complete') soon(); else { window.addEventListener('load', soon, { once: true }); setTimeout(go, 4000); }
  }
  tick();
})();
