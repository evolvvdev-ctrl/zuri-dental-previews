(function () {
  var root = document.querySelector('.zd-imp3d');
  if (!root || root.dataset.ready) return;
  root.dataset.ready = '1';
  var holder = root.querySelector('.zd-imp-canvas');
  var labs = {};
  Array.prototype.forEach.call(root.querySelectorAll('.zd-imp-lab'), function (el) { labs[el.getAttribute('data-k')] = el; });
  var stepsEl = Array.prototype.slice.call(root.querySelectorAll('.zd-imp-step'));
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var self = this || window;
  var LIB = window.__ZD_THREE || 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';
  var libP = null; function lib() { return libP || (libP = import(LIB)); }
  function start() { lib().then(build).catch(function (err) { if (window.console) console.error(err); root.classList.add('zd-imp-nogl'); }); }
  var started = false, loaded = document.readyState === 'complete', close = false;
  function go() { if (started || !loaded || !close) return; started = true; if (near) near.disconnect(); start(); }
  function idle(fn) { if ('requestIdleCallback' in window) requestIdleCallback(fn, { timeout: 900 }); else setTimeout(fn, 200); }
  var near = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) { if (es[0].isIntersecting) { close = true; idle(go); } }, { rootMargin: '100% 0px' }) : null;
  if (near) near.observe(root); else close = true;
  function onLoad() { loaded = true; idle(function () { lib(); go(); }); }
  if (loaded) onLoad(); else window.addEventListener('load', onLoad, { once: true });
  function nap() { return new Promise(function (r) { if ('requestIdleCallback' in window) requestIdleCallback(function () { r(); }, { timeout: 120 }); else setTimeout(r, 16); }); }
  async function build(THREE) {
    var test = document.createElement('canvas');
    if (!(test.getContext('webgl2') || test.getContext('webgl'))) { root.classList.add('zd-imp-nogl'); return; }
    var TAU = Math.PI * 2;
    function cl(x, a, b) { return Math.max(a, Math.min(b, x)); }
    function sm(a, b, x) { var t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
    function fr(x) { return x - Math.floor(x); }
    var seed = 11; function R() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

    var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    var DPR_HI = Math.min(window.devicePixelRatio || 1, 1.1), DPR_LO = Math.min(window.devicePixelRatio || 1, 1) * 0.7, dprNow = DPR_HI;
    renderer.setPixelRatio(DPR_HI);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    holder.insertBefore(renderer.domElement, holder.firstChild);
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);

    // ---------- studio environment (soft boxes) for real reflections ----------
    var pmrem = new THREE.PMREMGenerator(renderer);
    var env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshStandardMaterial({ color: 0xbfc5cc, side: THREE.BackSide, roughness: 1 })));
    function softbox(w, h, x, y, z, ry, rx, inten, warm) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(inten, inten * (warm ? 0.97 : 1), inten * (warm ? 0.92 : 1)), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.rotation.y = ry || 0; m.rotation.x = rx || 0; env.add(m);
    }
    softbox(6, 3, 0, 4.9, 0.5, 0, Math.PI / 2, 8, true);
    softbox(1.4, 6, -4.9, 0.6, 0.8, Math.PI / 2, 0, 6);
    softbox(1.0, 6, 4.9, 0.6, -0.8, -Math.PI / 2, 0, 3.5);
    softbox(4, 2, 0, 1.2, -4.9, 0, 0, 2.5);
    softbox(3.2, 1.6, 1.6, 2.2, 4.9, Math.PI, 0, 5, true);
    softbox(6, 4, 0, -4.9, 0, 0, -Math.PI / 2, 1.8);
    env.add(new THREE.AmbientLight(0xffffff, 1.1));
    scene.environment = pmrem.fromScene(env, 0.03).texture;

    var key = new THREE.DirectionalLight(0xfff6ec, 2.0);
    key.position.set(2.6, 5.2, 3.6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    var sc = key.shadow.camera; sc.left = -2.4; sc.right = 2.4; sc.top = 2.8; sc.bottom = -2.4; sc.near = 1; sc.far = 14;
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012;
    scene.add(key);
    var rim = new THREE.DirectionalLight(0xd6f1f4, 0.9); rim.position.set(-4, 2, -3); scene.add(rim);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xdacfc2, 0.3));

    var group = new THREE.Group(); scene.add(group);
    function shade(m, cast, recv) { m.castShadow = cast; m.receiveShadow = recv; return m; }
    function canvas(w, h) { var cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; }
    function tex(cv, srgb, rep) {
      var t = new THREE.CanvasTexture(cv);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
      return t;
    }
    function noiseCanvas(n, dots, rmin, rmax, alpha) { // tileable speckle noise for micro surface texture
      var cv = canvas(n, n), cx = cv.getContext('2d');
      cx.fillStyle = '#808080'; cx.fillRect(0, 0, n, n);
      for (var i = 0; i < dots; i++) {
        var x = R() * n, y = R() * n, r = rmin + R() * (rmax - rmin), v = R() > 0.5 ? 255 : 0;
        cx.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + (alpha * (0.3 + R() * 0.7)) + ')';
        for (var ox = -1; ox <= 1; ox++) for (var oy = -1; oy <= 1; oy++) { cx.beginPath(); cx.arc(x + ox * n, y + oy * n, r, 0, TAU); cx.fill(); }
      }
      return cv;
    }
    // soft translucency: real enamel and gum let light through at the edges
    function glow(mat, col, base, edge) {
      var c = new THREE.Color(col);
      mat.onBeforeCompile = function (sh) {
        sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>',
          'float zdNv = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);\n' +
          'outgoingLight += vec3(' + c.r.toFixed(3) + ',' + c.g.toFixed(3) + ',' + c.b.toFixed(3) + ') * diffuseColor.rgb * (' + base.toFixed(3) + ' + ' + edge.toFixed(3) + ' * pow(1.0 - zdNv, 2.0));\n#include <opaque_fragment>');
      };
      return mat;
    }

    // ---------- surface of revolution builder (rows of y, columns of angle) ----------
    function revolve(rf, th0, th1, nth, ys, colf, groups) {
      var pos = [], uv = [], col = [], idx = [], nr = ys.length, i, j;
      for (i = 0; i < nr; i++) {
        for (j = 0; j <= nth; j++) {
          var th = th0 + (th1 - th0) * j / nth, r = rf(th, ys[i]);
          pos.push(Math.cos(th) * r, ys[i], Math.sin(th) * r);
          uv.push(j / nth, i / (nr - 1));
          if (colf) { var c = colf(th, ys[i]); col.push(c[0], c[1], c[2]); }
        }
      }
      for (i = 0; i < nr - 1; i++) for (j = 0; j < nth; j++) { var a = i * (nth + 1) + j, b = a + 1, c2 = a + nth + 1, d = c2 + 1; idx.push(a, c2, b, b, c2, d); }
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      if (colf) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      if (Math.abs(th1 - th0 - TAU) < 1e-6) { // full turn: weld the seam normals
        var nm = g.attributes.normal;
        for (i = 0; i < nr; i++) {
          var p = i * (nth + 1), q = p + nth;
          var nx = nm.getX(p) + nm.getX(q), ny = nm.getY(p) + nm.getY(q), nz = nm.getZ(p) + nm.getZ(q), l = Math.hypot(nx, ny, nz) || 1;
          nm.setXYZ(p, nx / l, ny / l, nz / l); nm.setXYZ(q, nx / l, ny / l, nz / l);
        }
      }
      if (groups) groups(g, nth);
      return g;
    }
    function rows(y0, y1, n) { var a = []; for (var i = 0; i <= n; i++) a.push(y0 + (y1 - y0) * i / n); return a; }

    await nap();
    // ---------- implant: tapered body, real V threads, micro threads, 3 cutting flutes, polished collar ----------
    var Y_AP = -1.04, Y_COL = -0.075, Y_MIC = -0.2, PITCH = 0.085, FT = 0, FL = 0;
    function thr(u) { var d = u < 0.5 ? (0.5 - u) / 0.4 : (u - 0.5) / 0.6; return 1 - sm(0.14, 0.86, cl(d, 0, 1)); }
    function implR(th, y) {
      FT = 1; FL = 0;
      if (y >= Y_COL) return 0.207 - Math.max(0, y + 0.012) * 0.9;
      var env = 0.153 + 0.054 * (1 - Math.pow(1 - cl((y + 0.95) / 0.72, 0, 1), 1.7));
      var mic = sm(Y_MIC - 0.025, Y_MIC + 0.025, y);
      var depth = (0.046 * (1 - mic) + 0.013 * mic) * sm(-1.02, -0.9, y) * (1 - sm(Y_COL - 0.025, Y_COL - 0.003, y));
      var ph = y / PITCH - th / TAU;
      FT = thr(fr(ph)) * (1 - mic) + thr(fr(ph * 3)) * mic;
      var r = env - depth * (1 - FT);
      if (y < -0.95) r *= Math.sqrt(cl(1 - Math.pow((-0.95 - y) / 0.09, 2), 0, 1));
      if (y < -0.6) {
        var a = fr((th + (y + 0.6) * 1.6) / (TAU / 3)), dd = Math.min(a, 1 - a);
        FL = sm(-0.6, -0.86, y) * (1 - sm(0.05, 0.15, dd));
        r = Math.max(r * 0.35, r - 0.058 * FL);
      }
      return r;
    }
    function implCol(th, y) {
      var c = y >= Y_COL ? 1 : (0.6 + 0.4 * FT) * (1 - 0.35 * FL);
      return [c, c, c];
    }
    var tiNoise = tex(noiseCanvas(256, 5200, 0.5, 1.4, 0.55), false, [26, 22]);
    var tiRough = new THREE.MeshPhysicalMaterial({ color: 0xb7b9bc, vertexColors: true, metalness: 1, roughness: 0.46, bumpMap: tiNoise, bumpScale: 0.35 });
    var tiPolish = new THREE.MeshPhysicalMaterial({ color: 0xc9ccd0, vertexColors: true, metalness: 1, roughness: 0.14, anisotropy: 0.75, clearcoat: 0.3, clearcoatRoughness: 0.2 });
    var iy = rows(Y_AP, 0, 720), iCol = 0;
    while (iy[iCol] < Y_COL) iCol++;
    var implGeo = revolve(implR, 0, TAU, 200, iy, implCol, function (g, nth) {
      g.addGroup(0, iCol * nth * 6, 0); g.addGroup(iCol * nth * 6, Infinity, 1);
    });
    var screw = new THREE.Group();
    screw.add(shade(new THREE.Mesh(implGeo, [tiRough, tiPolish]), true, true));
    // top face with the hex socket the abutment locks into
    var HEXR = 0.1016;
    var topShape = new THREE.Shape(); topShape.absarc(0, 0, 0.196, 0, TAU, false);
    var hexPath = new THREE.Path();
    for (var hk = 0; hk <= 6; hk++) { var ha = hk * Math.PI / 3; if (hk === 0) hexPath.moveTo(HEXR * Math.sin(ha), -HEXR * Math.cos(ha)); else hexPath.lineTo(HEXR * Math.sin(ha), -HEXR * Math.cos(ha)); }
    topShape.holes.push(hexPath);
    var topGeo = new THREE.ShapeGeometry(topShape, 48); topGeo.rotateX(-Math.PI / 2);
    screw.add(shade(new THREE.Mesh(topGeo, new THREE.MeshPhysicalMaterial({ color: 0xc9ccd0, metalness: 1, roughness: 0.2 })), true, true));
    var socketIn = new THREE.Mesh(new THREE.CylinderGeometry(HEXR, HEXR, 0.13, 6, 1, true), new THREE.MeshStandardMaterial({ color: 0x6e7176, metalness: 1, roughness: 0.45, side: THREE.BackSide }));
    socketIn.position.y = -0.065; screw.add(socketIn);
    var socketFloor = new THREE.Mesh(new THREE.CircleGeometry(HEXR, 6), new THREE.MeshStandardMaterial({ color: 0x2d2f33, roughness: 0.7 }));
    socketFloor.rotation.x = -Math.PI / 2; socketFloor.rotation.z = Math.PI / 6; socketFloor.position.y = -0.129; screw.add(socketFloor);
    group.add(screw);

    await nap();
    // ---------- abutment: hex connection, screw, flared gum collar, margin, tapered post with anti-rotation flat ----------
    function abutR(y) { return 0.2 + 0.07 * Math.pow(cl((y - 0.01) / 0.15, 0, 1), 2); }
    var V2 = THREE.Vector2, ap = [new V2(0.0001, 0), new V2(0.185, 0), new V2(0.2, 0.01)];
    for (var ak = 1; ak <= 14; ak++) { var ay = 0.01 + 0.15 * ak / 14; ap.push(new V2(abutR(ay), ay)); }
    ap.push(new V2(0.273, 0.165), new V2(0.268, 0.172), new V2(0.24, 0.18), new V2(0.205, 0.19), new V2(0.193, 0.2));
    for (ak = 1; ak <= 10; ak++) { ap.push(new V2(0.193 - 0.025 * ak / 10, 0.2 + 0.3 * ak / 10)); }
    ap.push(new V2(0.162, 0.512), new V2(0.15, 0.52), new V2(0.062, 0.52), new V2(0.055, 0.513), new V2(0.055, 0.34), new V2(0.0001, 0.34));
    var abGeo = new THREE.LatheGeometry(ap, 160, Math.PI, TAU);
    var abP = abGeo.attributes.position;
    for (var av = 0; av < abP.count; av++) {
      var ax = abP.getX(av), ayy = abP.getY(av), az = abP.getZ(av);
      if (ayy > 0.205 && ayy < 0.514 && Math.hypot(ax, az) > 0.1 && ax > 0.128) abP.setX(av, 0.128 + 0.024 * Math.tanh((ax - 0.128) / 0.024));
    }
    abGeo.computeVertexNormals();
    var tiAb = new THREE.MeshPhysicalMaterial({ color: 0xd3d6da, metalness: 1, roughness: 0.17, envMapIntensity: 1.25, anisotropy: 0.8, clearcoat: 0.35, clearcoatRoughness: 0.18 });
    var abut = new THREE.Group();
    abut.add(shade(new THREE.Mesh(abGeo, tiAb), true, true));
    var hexPost = new THREE.Mesh(new THREE.CylinderGeometry(0.0985, 0.0985, 0.12, 6), new THREE.MeshPhysicalMaterial({ color: 0xc4c7cb, metalness: 1, roughness: 0.22 }));
    hexPost.position.y = -0.06; abut.add(shade(hexPost, true, true));
    var abScrew = new THREE.Mesh(revolve(function (th, y) {
      var r = 0.044 - 0.009 * (1 - thr(fr(y / 0.026 - th / TAU)));
      if (y < -0.33) r *= Math.sqrt(cl(1 - Math.pow((-0.33 - y) / 0.02, 2), 0, 1));
      return r;
    }, 0, TAU, 72, rows(-0.35, -0.12, 160)), new THREE.MeshPhysicalMaterial({ color: 0xb9bcc0, metalness: 1, roughness: 0.3, side: THREE.DoubleSide }));
    abut.add(shade(abScrew, true, true));
    group.add(abut);

    await nap();
    // ---------- crown: upper molar from real anatomy ----------
    var cg = new THREE.SphereGeometry(1, 200, 150);
    var pos = cg.attributes.position, v = new THREE.Vector3(), cols = [];
    var A = 0.46, B = 0.41, N = 2.7, PH0 = 0.95;
    function se(th) { var c = Math.cos(th), s = Math.sin(th); var r = Math.pow(Math.pow(Math.abs(c), N) + Math.pow(Math.abs(s), N), -1 / N); return [A * r * c, B * r * s]; }
    // cusp tips: x, z, height (four cusps, the larger two on one side, like an upper first molar)
    var cusps = [[0.19, 0.155, 0.098], [-0.17, 0.15, 0.088], [0.185, -0.16, 0.085], [-0.165, -0.165, 0.072]];
    function occl(x, z) {
      var h = 0, tip = 0;
      for (var c = 0; c < cusps.length; c++) {
        var cx = cusps[c][0], cz = cusps[c][1], dx = x - cx, dz = z - cz;
        var dq = dx * dx + dz * dz, g = 0.85 * Math.exp(-dq / 0.024) + 0.15 * Math.exp(-Math.sqrt(dq) / 0.13);
        // triangular ridge running from each tip toward the centre
        var len = Math.hypot(cx, cz), ux = -cx / len, uz = -cz / len, along = dx * ux + dz * uz, across = -dx * uz + dz * ux;
        var ridge = along > 0 ? 0.035 * Math.exp(-(across * across) / 0.0016) * Math.exp(-(along * along) / 0.03) : 0;
        h += cusps[c][2] * g + ridge * cusps[c][2] / 0.12;
        tip = Math.max(tip, Math.exp(-dq / 0.012));
      }
      var cen = 0.068 * Math.exp(-(z * z) / 0.002) * (1 - sm(0.3, 0.42, Math.abs(x)));
      var cross = 0.052 * Math.exp(-(x * x) / 0.0016) * (1 - sm(0.25, 0.4, Math.abs(z)));
      var pit = 0.03 * Math.exp(-(x * x + z * z) / 0.004);
      var supp = 0.012 * Math.exp(-Math.pow(z - 0.62 * x, 2) / 0.0007) * (1 - sm(0.12, 0.3, Math.hypot(x, z)));
      return { h: h - cen - cross - pit - supp, g: Math.min(1, (cen + cross + pit) / 0.05), tip: tip };
    }
    // one smooth side profile (outline scale, height): occlusal table, rounded shoulder, height of contour, neck
    var cprof = new THREE.SplineCurve([[0, 0.255], [0.3, 0.265], [0.6, 0.285], [0.8, 0.285], [0.925, 0.24], [0.985, 0.14], [1.0, 0.03], [0.965, -0.11], [0.87, -0.24], [0.735, -0.335], [0.625, -0.385], [0.4, -0.402], [0.0001, -0.405]].map(function (p) { return new V2(p[0], p[1]); }));
    var cpt = new V2();
    for (var j2 = 0; j2 < pos.count; j2++) {
      v.fromBufferAttribute(pos, j2);
      var ph = Math.acos(cl(v.y, -1, 1)), th = Math.atan2(v.z, v.x), u = ph / Math.PI;
      cprof.getPoint(u, cpt);
      var o = se(th), rr = cpt.x, yv = cpt.y, groove = 0, tipv = 0;
      var dg = Math.min(Math.abs(th - Math.PI / 2), Math.abs(th + Math.PI / 2));
      var sideG = Math.exp(-(dg * dg) / 0.006) * sm(0.3, 0.4, u) * (1 - sm(0.5, 0.64, u));
      rr *= (1 + 0.006 * Math.sin(th * 3 + 1.3) * Math.sin(ph * 2.2) + 0.004 * Math.sin(th * 5 - 0.4)) - 0.035 * sideG;
      var x = o[0] * rr, z = o[1] * rr;
      if (u < 0.45) {
        var w = 1 - sm(0.62, 0.93, rr), oc = occl(x * 0.92, z * 0.92);
        yv += oc.h * w; groove = oc.g * w; tipv = oc.tip * w;
      }
      groove = Math.max(groove, sideG * 0.5);
      pos.setXYZ(j2, x, yv, z);
      var col = new THREE.Color(0xefe8d9).lerp(new THREE.Color(0xdcc69b), sm(0.55, 0.86, u) * 0.9).lerp(new THREE.Color(0xe1e6e7), tipv * 0.55).lerp(new THREE.Color(0xa08561), groove * 0.62);
      cols.push(col.r, col.g, col.b);
    }
    cg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    cg.computeVertexNormals();
    cg.rotateY(-Math.PI / 2);
    cg.computeBoundingBox();
    var CROWN0 = 0.16 - cg.boundingBox.min.y;
    var periCv = canvas(512, 512), pcx = periCv.getContext('2d');
    pcx.fillStyle = '#808080'; pcx.fillRect(0, 0, 512, 512);
    for (var pl = 0; pl < 512; pl += 3 + R() * 3) { pcx.strokeStyle = 'rgba(255,255,255,' + (0.08 + R() * 0.12) + ')'; pcx.lineWidth = 1 + R(); pcx.beginPath(); pcx.moveTo(0, pl); for (var px = 0; px <= 512; px += 32) pcx.lineTo(px, pl + Math.sin(px * 0.02 + pl) * 1.5); pcx.stroke(); }
    var pnoise = noiseCanvas(512, 2500, 0.6, 1.6, 0.2); pcx.globalAlpha = 0.6; pcx.drawImage(pnoise, 0, 0); pcx.globalAlpha = 1;
    var enamel = glow(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.33, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.15, sheen: 0.2, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xfff0dc), ior: 1.62, specularIntensity: 0.7, bumpMap: tex(periCv, false), bumpScale: 0.25, envMapIntensity: 0.55 }), 0xffd9b0, 0.02, 0.14);
    var crown = shade(new THREE.Mesh(cg, enamel), true, true);
    group.add(crown);

    await nap();
    // ---------- jaw section: bone (hard outer shell, spongy inside), gum, drilled socket ----------
    var W = 1.2, BOT = -1.45, C0 = -0.03, GT = 0.2, YTOP = C0 + 0.01;
    function crest(x) { return C0 - 0.06 * Math.pow(x / W, 2) + 0.012 * (Math.sin(x * 2.3 + 0.7) - Math.sin(0.7)); }
    function shift(x, y) { return (crest(x) - C0) * cl((y - BOT) / (C0 - BOT), 0, 1); }
    var prof = new THREE.SplineCurve([[0, -0.03], [-0.1, -0.033], [-0.22, -0.065], [-0.34, -0.135], [-0.45, -0.235], [-0.54, -0.375], [-0.6, -0.56], [-0.625, -0.8], [-0.625, -1.1], [-0.612, -1.31], [-0.565, -1.425], [-0.48, -1.45], [-0.24, -1.45], [0, -1.45]].map(function (p) { return new V2(p[0], p[1]); }));
    var PN = 110, PP = prof.getSpacedPoints(PN);
    // bone outer surface
    var bPos = [], bUv = [], bIdx = [], NX = 110, bi, bj;
    for (bi = 0; bi <= NX; bi++) {
      var bx = -W + 2 * W * bi / NX;
      for (bj = 0; bj <= PN; bj++) { var bp = PP[bj]; bPos.push(bx, bp.y + shift(bx, bp.y), bp.x); bUv.push(bi / NX * 3, bj / PN * 2); }
    }
    for (bi = 0; bi < NX; bi++) for (bj = 0; bj < PN; bj++) { var q0 = bi * (PN + 1) + bj; bIdx.push(q0, q0 + 1, q0 + PN + 1, q0 + 1, q0 + PN + 2, q0 + PN + 1); }
    function geo(posA, uvA, idxA) { var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(posA, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvA, 2)); g.setIndex(idxA); g.computeVertexNormals(); return g; }
    var boneSurfMat = new THREE.MeshStandardMaterial({ color: 0xf0e6d4, roughness: 0.82, bumpMap: tex(noiseCanvas(256, 3000, 0.8, 2.4, 0.5), false, [4, 4]), bumpScale: 0.6, side: THREE.DoubleSide });
    var block = new THREE.Group();
    block.add(shade(new THREE.Mesh(geo(bPos, bUv, bIdx), boneSurfMat), true, true));

    // spongy (cancellous) bone pattern: a network of struts around marrow pores
    function cancellous(w, h, cell, sd) {
      seed = sd;
      var cv = canvas(w, h), cx = cv.getContext('2d'), img = cx.createImageData(w, h), dta = img.data;
      var hv = canvas(w, h), hx = hv.getContext('2d'), himg = hx.createImageData(w, h), hd = himg.data;
      var gw = Math.ceil(w / cell) + 2, gh = Math.ceil(h / cell) + 2, pts = new Float32Array(gw * gh * 3);
      for (var gy = 0; gy < gh; gy++) for (var gx = 0; gx < gw; gx++) { var k = (gy * gw + gx) * 3; pts[k] = (gx - 1 + R()) * cell; pts[k + 1] = (gy - 1 + R()) * cell; pts[k + 2] = 0.45 + Math.pow(R(), 1.6) * 1.5; }
      for (var y = 0; y < h; y++) {
        for (var x = 0; x < w; x++) {
          var wx = x + 7 * Math.sin(y * 0.045 + 1.3) + 4 * Math.sin((x + y) * 0.09), wy = y + 7 * Math.sin(x * 0.05 + 0.4) + 4 * Math.sin((x - y) * 0.08);
          var cy = cl(Math.floor(wy / cell) + 1, 1, gh - 2), cxl = cl(Math.floor(wx / cell) + 1, 1, gw - 2), d1 = 1e9, d2 = 1e9, wt = 1;
          for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) {
            var kk = ((cy + oy) * gw + cxl + ox) * 3; if (kk < 0 || kk >= pts.length) continue;
            var ddx = wx - pts[kk], ddy = wy - pts[kk + 1], dd = Math.sqrt(ddx * ddx + ddy * ddy) / pts[kk + 2];
            if (dd < d1) { d2 = d1; d1 = dd; wt = pts[kk + 2]; } else if (dd < d2) d2 = dd;
          }
          var e = (d2 - d1) * wt, t = cell * (0.1 + 0.06 * (0.5 + 0.5 * Math.sin(x * 0.031 + y * 0.017) * Math.sin(y * 0.043 - x * 0.012)));
          var o = (y * w + x) * 4, r, g, b, hh;
          if (e < t) { var sft = e / t; r = 241 - 8 * sft; g = 233 - 10 * sft; b = 216 - 12 * sft; hh = 230 - 40 * sft; }
          else { var dep = cl((e - t) / (cell * 0.42), 0, 1); r = 214 - 58 * dep; g = 184 - 62 * dep; b = 146 - 56 * dep; hh = 150 - 120 * Math.sqrt(dep); }
          var nz = (R() - 0.5) * 10; dta[o] = r + nz; dta[o + 1] = g + nz; dta[o + 2] = b + nz; dta[o + 3] = 255;
          hd[o] = hd[o + 1] = hd[o + 2] = hh; hd[o + 3] = 255;
        }
      }
      cx.putImageData(img, 0, 0); hx.putImageData(himg, 0, 0);
      return { c: cv, h: hv };
    }
    function cortex(cx, hx, path, lw) { // dense outer shell drawn along the bone's outer edge, with faint layer lines
      [[cx, '#efe5d1'], [hx, '#e6e6e6']].forEach(function (p) { p[0].save(); p[0].lineJoin = 'round'; p[0].strokeStyle = p[1]; p[0].lineWidth = lw * 2; path(p[0]); p[0].stroke(); p[0].restore(); });
      cx.save(); cx.lineJoin = 'round';
      for (var i = 0; i < 6; i++) { cx.strokeStyle = 'rgba(190,165,128,' + (0.1 + 0.06 * (i % 2)) + ')'; cx.lineWidth = 1; cx.setLineDash([20 + R() * 40, 4 + R() * 10]); cx.beginPath(); path(cx, lw * (0.2 + i * 0.13)); cx.stroke(); }
      cx.setLineDash([]); cx.strokeStyle = 'rgba(205,172,130,0.35)'; cx.lineWidth = 3; path(cx, lw * 1.02); cx.stroke();
      cx.restore();
    }
    var HB = YTOP - BOT;
    // front cut face (texture spans x -W..W, y BOT..YTOP)
    var FW = 1024, FH = Math.round(FW * HB / (2 * W)), cut = cancellous(FW, FH, 21, 5);
    var fcx = cut.c.getContext('2d'), fhx = cut.h.getContext('2d');
    function fy(y) { return (YTOP - y) / HB * FH; }
    cortex(fcx, fhx, function (c, off) { off = off || 0; c.beginPath(); c.moveTo(-10, fy(C0) + off); c.lineTo(FW + 10, fy(C0) + off); }, 30);
    cortex(fcx, fhx, function (c, off) { off = off || 0; c.beginPath(); c.moveTo(-10, fy(BOT) - off); c.lineTo(FW + 10, fy(BOT) - off); }, 34);
    var cutMat = new THREE.MeshStandardMaterial({ map: tex(cut.c, true), bumpMap: tex(cut.h, false), bumpScale: 1.0, roughness: 0.9, envMapIntensity: 0.8, side: THREE.DoubleSide });
    // socket: the drilled hole, shaped by the threads (slightly bigger so the implant always sits in front)
    function sockR(th, y) { return implR(th, Math.min(y, -0.0001)) + 0.003; }
    var outline = [];
    outline.push([-W, BOT], [W, BOT], [W, C0]);
    var r0 = sockR(0, C0);
    for (var ox = W; ox > r0 + 0.001; ox -= 0.02) outline.push([ox, C0]);
    for (var sy = C0; sy >= Y_AP; sy -= 0.0025) outline.push([sockR(0, sy), sy]);
    outline.push([0, Y_AP]);
    for (sy = Y_AP + 0.0025; sy <= C0; sy += 0.0025) outline.push([-sockR(Math.PI, sy), sy]);
    for (ox = -sockR(Math.PI, C0) - 0.02; ox > -W; ox -= 0.02) outline.push([ox, C0]);
    outline.push([-W, C0]);
    var cutGeo = new THREE.ShapeGeometry(new THREE.Shape(outline.map(function (p) { return new V2(p[0], p[1]); })));
    var cp = cutGeo.attributes.position, cuv = cutGeo.attributes.uv;
    for (var ci = 0; ci < cp.count; ci++) { var cxv = cp.getX(ci), cyv = cp.getY(ci); cuv.setXY(ci, (cxv + W) / (2 * W), (cyv - BOT) / HB); cp.setY(ci, cyv + shift(cxv, cyv)); }
    cutGeo.computeVertexNormals();
    block.add(shade(new THREE.Mesh(cutGeo, cutMat), false, true));
    var sockGeo = revolve(sockR, Math.PI, TAU, 120, rows(Y_AP, C0, 360));
    var sockMat = new THREE.MeshStandardMaterial({ map: tex(cancellous(512, 512, 10, 9).c, true, [3, 2]), color: 0xb9a487, roughness: 0.95, side: THREE.DoubleSide });
    block.add(shade(new THREE.Mesh(sockGeo, sockMat), false, true));
    // end caps (left and right cut faces of the jaw block)
    var KW = 360, KH = Math.round(KW * HB / 0.65), capC = cancellous(KW, KH, 19, 23);
    var kcx = capC.c.getContext('2d'), khx = capC.h.getContext('2d');
    function kx(z) { return (z + 0.65) / 0.65 * KW; } function ky(y) { return (YTOP - y) / HB * KH; }
    cortex(kcx, khx, function (c, off) {
      off = off || 0; c.beginPath();
      for (var i = 0; i <= PN; i++) {
        var p = PP[i], n = i < PN ? PP[i + 1] : PP[i], m = i > 0 ? PP[i - 1] : PP[i];
        var tx = n.x - m.x, ty = n.y - m.y, tl = Math.hypot(tx, ty) || 1;
        var px2 = kx(p.x) + (ty / tl) * off * -1, py2 = ky(p.y) + (tx / tl) * off * -1;
        if (i === 0) c.moveTo(px2, py2); else c.lineTo(px2, py2);
      }
    }, 22);
    var capMat = new THREE.MeshStandardMaterial({ map: tex(capC.c, true), bumpMap: tex(capC.h, false), bumpScale: 1.0, roughness: 0.9, side: THREE.DoubleSide });
    [-W, W].forEach(function (ex) {
      var g = new THREE.ShapeGeometry(new THREE.Shape(PP.map(function (p) { return new V2(p.x, p.y); })));
      var gp = g.attributes.position, gu = g.attributes.uv, pa = [];
      for (var i = 0; i < gp.count; i++) { var zz = gp.getX(i), yy = gp.getY(i); gu.setXY(i, (zz + 0.65) / 0.65, (yy - BOT) / HB); pa.push(ex, yy + shift(ex, yy), zz); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pa, 3)); g.computeVertexNormals();
      block.add(shade(new THREE.Mesh(g, capMat), false, true));
    });

    // gum: thickness follows the bone, rolls into a soft cuff around the abutment
    var SEND = 0.36, gumTab = [];
    for (var gi = 0; gi <= 160; gi++) {
      var gs = SEND * gi / 160, gp0 = prof.getPointAt(gs), gt = prof.getTangentAt(gs);
      var thick = GT * (1 - sm(SEND * 0.42, SEND, gs)) + 0.004;
      gumTab.push([gp0.x + gt.y * thick, gp0.y - gt.x * thick]);
    }
    gumTab[0][0] = 0;
    var ZEND = gumTab[gumTab.length - 1][0];
    function gumBase(z) { // gum height at depth z (z from 0 back to ZEND)
      for (var i = 1; i < gumTab.length; i++) if (gumTab[i][0] <= z) { var a = gumTab[i - 1], b = gumTab[i], t = (z - a[0]) / ((b[0] - a[0]) || 1e-6); return a[1] + (b[1] - a[1]) * t; }
      return gumTab[gumTab.length - 1][1];
    }
    var CUFF = 0.022, RH = abutR(gumBase(0) - CUFF) + 0.007;
    function gumY(x, z) { var rho = Math.hypot(x, z), y = gumBase(z) - CUFF * Math.pow(1 - sm(RH, RH + 0.11, rho), 2) + 0.004 * Math.sin(x * 9 + 1) * Math.sin(z * 11); return y + shift(x, y); }
    function gumHalf(sgn) { // rows follow the gum profile; the inner edge traces the round opening around the abutment
      var gPos = [], gUv = [], gIdx = [], NC = 90, i, j;
      for (i = 0; i < gumTab.length; i++) {
        var gz = Math.min(0, gumTab[i][0]), xh = Math.sqrt(Math.max(0, RH * RH - gz * gz));
        for (j = 0; j <= NC; j++) {
          var gx = sgn * (xh + (W - xh) * Math.pow(j / NC, 1.6)), rho = Math.hypot(gx, gz);
          var gy = gumTab[i][1] - CUFF * Math.pow(1 - sm(RH, RH + 0.11, rho), 2) + 0.004 * Math.sin(gx * 9 + 1) * Math.sin(gz * 11);
          gPos.push(gx, gy + shift(gx, gy), gz); gUv.push(gx / (2 * W) + 0.5, i / (gumTab.length - 1));
        }
      }
      for (i = 0; i < gumTab.length - 1; i++) for (j = 0; j < NC; j++) { var g0 = i * (NC + 1) + j; gIdx.push(g0, g0 + 1, g0 + NC + 1, g0 + 1, g0 + NC + 2, g0 + NC + 1); }
      return geo(gPos, gUv, gIdx);
    }
    var gumCv = canvas(512, 512), gcx = gumCv.getContext('2d');
    gcx.fillStyle = '#c8665f'; gcx.fillRect(0, 0, 512, 512);
    for (var gm = 0; gm < 220; gm++) { var mx = R() * 512, my = R() * 512, mr = 10 + R() * 40; var rg = gcx.createRadialGradient(mx, my, 0, mx, my, mr); var hot = R() > 0.5; rg.addColorStop(0, hot ? 'rgba(190,84,84,0.3)' : 'rgba(236,150,140,0.28)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); gcx.fillStyle = rg; gcx.fillRect(mx - mr, my - mr, mr * 2, mr * 2); }
    for (gm = 0; gm < 40; gm++) { gcx.strokeStyle = 'rgba(190,80,82,' + (0.06 + R() * 0.08) + ')'; gcx.lineWidth = 0.8 + R(); gcx.beginPath(); var vx = R() * 512, vy = R() * 512; gcx.moveTo(vx, vy); for (var vs = 0; vs < 6; vs++) { vx += (R() - 0.5) * 50; vy += (R() - 0.5) * 50; gcx.lineTo(vx, vy); } gcx.stroke(); }
    var gumMat = glow(new THREE.MeshPhysicalMaterial({ map: tex(gumCv, true, [2, 1]), roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.3, envMapIntensity: 0.6, sheen: 0.2, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffd2c8), bumpMap: tex(noiseCanvas(256, 4200, 0.8, 2.0, 0.6), false, [10, 4]), bumpScale: 0.45, side: THREE.DoubleSide }), 0xff4d3e, 0.03, 0.2);
    block.add(shade(new THREE.Mesh(gumHalf(1), gumMat), true, true));
    block.add(shade(new THREE.Mesh(gumHalf(-1), gumMat), true, true));
    // inner lining of the gum around the abutment (the soft cuff)
    var yCB = gumBase(0) - CUFF;
    var funnel = revolve(function (th, y) { return abutR(y) + 0.007; }, Math.PI, TAU, 90, rows(C0, yCB, 40));
    var fp = funnel.attributes.position; for (var fi = 0; fi < fp.count; fi++) fp.setY(fi, fp.getY(fi) + shift(fp.getX(fi), fp.getY(fi)));
    funnel.computeVertexNormals();
    var gumCutCv = canvas(1024, 256), gk = gumCutCv.getContext('2d');
    var ggr = gk.createLinearGradient(0, 0, 0, 256); ggr.addColorStop(0, '#c9625e'); ggr.addColorStop(0.09, '#df8f88'); ggr.addColorStop(1, '#e8a59d'); gk.fillStyle = ggr; gk.fillRect(0, 0, 1024, 256);
    for (gm = 0; gm < 500; gm++) { gk.strokeStyle = 'rgba(205,120,116,' + (0.08 + R() * 0.12) + ')'; gk.lineWidth = 0.7 + R(); var fx0 = R() * 1024, fy0 = 20 + R() * 236; gk.beginPath(); gk.moveTo(fx0, fy0); gk.quadraticCurveTo(fx0 + (R() - 0.5) * 40, fy0 + (R() - 0.5) * 20, fx0 + (R() - 0.5) * 70, fy0 + (R() - 0.5) * 30); gk.stroke(); }
    var gumCutMat = glow(new THREE.MeshPhysicalMaterial({ map: tex(gumCutCv, true), roughness: 0.6, clearcoat: 0.2, clearcoatRoughness: 0.4, envMapIntensity: 0.65, side: THREE.DoubleSide }), 0xff7a6c, 0.03, 0.12);
    block.add(shade(new THREE.Mesh(funnel, gumMat), false, true));
    var GTOP = gumBase(0) + 0.01;
    function gumCutPiece(sgn) {
      var pts = [], x;
      for (x = W; x >= RH; x -= 0.01) pts.push([x, gumBase(0) - CUFF * Math.pow(1 - sm(RH, RH + 0.11, x), 2) + 0.004 * Math.sin(x * 9 * sgn + 1) * Math.sin(0)]);
      pts.push([RH, yCB]);
      for (var yy = yCB; yy >= C0; yy -= 0.005) pts.push([abutR(yy) + 0.007, yy]);
      pts.push([abutR(C0) + 0.007, C0]);
      for (x = abutR(C0) + 0.03; x <= W; x += 0.02) pts.push([x, C0]);
      pts.push([W, C0]);
      var g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(function (p) { return new V2(p[0], p[1]); })));
      var gp = g.attributes.position, gu = g.attributes.uv, pa = [];
      for (var i = 0; i < gp.count; i++) { var xx = gp.getX(i) * sgn, y2 = gp.getY(i); gu.setXY(i, (xx + W) / (2 * W), (GTOP - y2) / (GTOP - C0) * -1 + 1); pa.push(xx, y2 + shift(xx, y2), 0); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pa, 3)); g.computeVertexNormals();
      return shade(new THREE.Mesh(g, gumCutMat), false, true);
    }
    block.add(gumCutPiece(1)); block.add(gumCutPiece(-1));
    [-W, W].forEach(function (ex) { // gum end caps
      var pts = [];
      gumTab.forEach(function (p) { pts.push([p[0], p[1]]); });
      for (var i = Math.round(SEND * PN); i >= 0; i--) pts.push([PP[i].x, PP[i].y]);
      var g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(function (p) { return new V2(p[0], p[1]); })));
      var gp = g.attributes.position, gu = g.attributes.uv, pa = [];
      for (var k = 0; k < gp.count; k++) { var zz = gp.getX(k), y2 = gp.getY(k); gu.setXY(k, -zz / 0.65, (y2 - C0) / (GTOP - C0)); pa.push(ex, y2 + shift(ex, y2), zz); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pa, 3)); g.computeVertexNormals();
      block.add(shade(new THREE.Mesh(g, gumCutMat), false, true));
    });
    group.add(block);

    // soft contact shadow under the block
    var shCv = canvas(256, 256), shx = shCv.getContext('2d'), shg = shx.createRadialGradient(128, 128, 0, 128, 128, 128);
    shg.addColorStop(0, 'rgba(31,40,60,0.34)'); shg.addColorStop(0.55, 'rgba(31,40,60,0.12)'); shg.addColorStop(1, 'rgba(31,40,60,0)'); shx.fillStyle = shg; shx.fillRect(0, 0, 256, 256);
    var shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.9), new THREE.MeshBasicMaterial({ map: tex(shCv, true), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, BOT - 0.012, -0.28); block.add(shadow);

    group.rotation.y = -0.45;
    await nap();
    try { if (renderer.compileAsync) await renderer.compileAsync(scene, camera); else renderer.compile(scene, camera); } catch (er) { }

    // ---------- interaction ----------
    var dragging = false, lx = 0, rot = -0.45, rotT = -0.45, idle = 0, visible = false, raf = 0, last = 0;
    var cvs = renderer.domElement;
    cvs.style.touchAction = 'pan-y';
    cvs.addEventListener('pointerdown', function (e) { dragging = true; lx = e.clientX; cvs.setPointerCapture(e.pointerId); root.classList.add('zd-imp-dragged'); });
    cvs.addEventListener('pointermove', function (e) { if (!dragging) return; rotT += (e.clientX - lx) * 0.008; rotT = Math.max(-1.1, Math.min(0.6, rotT)); lx = e.clientX; idle = 0; });
    cvs.addEventListener('pointerup', function () { dragging = false; });
    cvs.addEventListener('pointercancel', function () { dragging = false; });

    var sig = '', calm = 0;
    function resize() {
      var w = holder.clientWidth, h = holder.clientHeight; if (!w || !h) return;
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); sig = ''; kick();
    }
    function quality(lo) { return; var d = lo ? DPR_LO : DPR_HI; if (d === dprNow) return; dprNow = d; renderer.setPixelRatio(d); renderer.setSize(holder.clientWidth, holder.clientHeight, false); sig = ''; }
    window.addEventListener('resize', resize, { passive: true });

    function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    var tmp = new THREE.Vector3(), active = -1;
    var LAB = [labs.implant, labs.abutment, labs.crown];
    function place(el, x, y, z, op) {
      if (!el) return;
      tmp.set(x, y, z); group.localToWorld(tmp); tmp.project(camera);
      var w = holder.clientWidth, h = holder.clientHeight;
      el.style.transform = 'translate(' + ((tmp.x * 0.5 + 0.5) * w).toFixed(1) + 'px,' + ((-tmp.y * 0.5 + 0.5) * h).toFixed(1) + 'px)';
      el.style.opacity = op.toFixed(2);
    }
    function frame(now) {
      raf = 0;
      var r = root.getBoundingClientRect(), span = Math.max(1, r.height - window.innerHeight);
      var p = root.dataset.p ? +root.dataset.p : Math.max(0, Math.min(1, -r.top / span));
      var t = ease(Math.max(0, Math.min(1, (p - 0.06) / 0.4)));
      if (root.dataset.rot) rotT = +root.dataset.rot;
      else if (!dragging && !root.dataset.p) rotT = -0.45 + 0.3 * p;   // a gentle turn that follows the scroll
      rot += (rotT - rot) * (root.dataset.p ? 1 : 0.14); if (Math.abs(rotT - rot) < 0.0005) rot = rotT;
      group.rotation.y = rot;
      screw.position.y = 0.42 * t;
      abut.position.y = 0.92 * t;
      crown.position.y = CROWN0 + 1.5 * t;
      crown.rotation.y = 0.35 * t; crown.rotation.x = 0.28 * t;
      block.position.y = -0.16 * t;
      camera.position.set(0, 1.9 + 1.0 * t, 5.6 + 2.3 * t);
      camera.lookAt(0, -0.12 + 0.95 * t, 0);
      var a = p < 0.5 ? 0 : (p < 0.75 ? 1 : 2);
      if (a !== active) {
        active = a;
        stepsEl.forEach(function (s, i) { s.classList.toggle('is-on', i === a); });
        LAB.forEach(function (el, i) { if (el) el.classList.toggle('is-on', i === a); });
      }
      var lo = Math.max(0, Math.min(1, (t - 0.25) / 0.3));
      place(labs.implant, 0.24, -0.55 + 0.42 * t, 0.15, lo);
      place(labs.abutment, 0.27, 0.12 + 0.92 * t, 0.1, lo);
      place(labs.crown, 0.48, CROWN0 + 0.3 + 1.5 * t, 0.05, lo);
      var s2 = [t.toFixed(4), rot.toFixed(4), dprNow, holder.clientWidth, holder.clientHeight].join('|');
      if (s2 !== sig || root.dataset.p) { sig = s2; renderer.render(scene, camera); }
      if (visible && !root.dataset.still && (dragging || Math.abs(rotT - rot) > 0.0005)) raf = requestAnimationFrame(frame);
    }
    function kick() { if (visible && !raf) raf = requestAnimationFrame(frame); }
    cvs.addEventListener('pointermove', function () { if (dragging) kick(); });
    var onScroll = function () {
      if (!visible) return;
      quality(true); clearTimeout(calm); calm = setTimeout(function () { quality(false); kick(); }, 220);
      kick();
    };
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    resize();
    root._zdFrame = function () { frame(performance.now()); };
    var io = new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (visible) { sig = ''; kick(); }
    }, { rootMargin: '200px 0px' });
    io.observe(root);
    root.classList.add('zd-imp-live');
    var prevStop = self._stop;
    self._stop = function () { if (prevStop) prevStop(); io.disconnect(); clearTimeout(calm); if (raf) cancelAnimationFrame(raf); window.removeEventListener('resize', resize); window.removeEventListener('scroll', onScroll, true); renderer.dispose(); };
  }
}).call(this);
