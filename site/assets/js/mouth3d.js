/* 3D mouth for the home page help section. Controls live in help.js. */
(function () {
  var root = document.querySelector('.zd-help');
  if (!root || root.dataset.ready) return;
  root.dataset.ready = '1'; var ctl = root._ctl; if (!ctl) return;
  var PAGE = root.classList.contains('zd-tr3d');
  var holder = root.querySelector('.zd-help-view');
  var stage = PAGE ? root.querySelector('.zd-imp-stage') : null;
  var cards = Array.prototype.slice.call(root.querySelectorAll('.zd-imp-step[data-t]'));
  var rows = Array.prototype.slice.call(root.querySelectorAll('.zd-ex-row'));
  var notes = Array.prototype.slice.call(root.querySelectorAll('.zd-ex-note'));
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var self = this || window;
  var LIB = window.__ZD_THREE || 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';
  var libP = null; function lib() { return libP || (libP = import(LIB)); }
  var MODES = [ctl.mode];
  var cur = 0, picked = true;
  function select(i, byUser) {
    if (byUser) picked = true;
    if (i === cur && root.dataset.sel) return;
    cur = i; root.dataset.sel = '1';
    rows.forEach(function (r, k) { r.classList.toggle('is-on', k === i); r.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
    notes.forEach(function (n, k) { n.classList.toggle('is-on', k === i); });
    if (root._zdMode) root._zdMode(MODES[i]);
  }
  rows.forEach(function (r, k) {
    r.addEventListener('click', function () { select(k, true); });
  });
  select(0, false);
  function start() { nap().then(lib).then(function (T) { return nap().then(function () { return build(T); }); }).catch(function (err) { if (window.console) console.error(err); root.classList.add('is-flat'); }); }
  // build the live model only once the page has loaded and the section is about one screen away
  var started = false, loaded = document.readyState === 'complete', close = false;
  function go() { if (started || !loaded || !close) return; started = true; if (near) near.disconnect(); start(); }
  function idle(fn) { if ('requestIdleCallback' in window) requestIdleCallback(fn, { timeout: 900 }); else setTimeout(fn, 200); }
  var near = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) { if (es[0].isIntersecting) { close = true; idle(go); } }, { rootMargin: '400% 0px' }) : null;
  if (near) near.observe(root); else close = true;
  function onLoad() { loaded = true; idle(go); }
  if (loaded) onLoad(); else window.addEventListener('load', onLoad, { once: true });

  var moved = 0; window.addEventListener('scroll', function (e) { if (e.target === document) moved = performance.now(); }, { passive: true, capture: true });
  function nap() { return new Promise(function (r) { (function w() { var d = performance.now() - moved; if (d < 260) setTimeout(w, 270 - d); else if ('requestIdleCallback' in window) requestIdleCallback(function () { if (performance.now() - moved < 260) w(); else r(); }, { timeout: 200 }); else setTimeout(r, 16); })(); }); }
  async function build(THREE) {
    var test = document.createElement('canvas');
    if (!(test.getContext('webgl2') || test.getContext('webgl'))) { root.classList.add('is-flat'); return; }
    var TAU = Math.PI * 2, V2 = THREE.Vector2;
    function cl(x, a, b) { return Math.max(a, Math.min(b, x)); }
    function sm(a, b, x) { var t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
    var seed = 7; function R() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

    var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    var DPR_HI = Math.min(window.devicePixelRatio || 1, 1.5), DPR_LO = Math.min(window.devicePixelRatio || 1, 1) * 0.7, dprNow = DPR_HI;
    renderer.setPixelRatio(DPR_HI);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    holder.insertBefore(renderer.domElement, holder.firstChild);
    await nap();
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(27, 1, 0.1, 100);

    // studio soft boxes for real reflections on enamel and gum
    var pmrem = new THREE.PMREMGenerator(renderer), env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshStandardMaterial({ color: 0xa9b1ba, side: THREE.BackSide, roughness: 1 })));
    function softbox(w, h, x, y, z, ry, rx, i) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i * 0.99, i * 0.96), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.rotation.y = ry; m.rotation.x = rx; env.add(m);
    }
    softbox(6, 3, 0, 4.9, 0.5, 0, Math.PI / 2, 8);
    softbox(1.4, 6, -4.9, 0.6, 0.8, Math.PI / 2, 0, 6);
    softbox(1.0, 6, 4.9, 0.6, -0.8, -Math.PI / 2, 0, 3.5);
    softbox(3.2, 1.6, 1.6, 2.2, 4.9, Math.PI, 0, 5);
    softbox(0.4, 6, -3.0, 1.0, 4.9, Math.PI, 0, 9);
    softbox(6, 4, 0, -4.9, 0, 0, -Math.PI / 2, 1.5);
    env.add(new THREE.AmbientLight(0xffffff, 0.8));
    scene.environment = pmrem.fromScene(env, 0.03).texture;
    var key = new THREE.DirectionalLight(0xfff5ea, 1.9);
    key.position.set(-2.4, 6.5, 4.2); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    var sc = key.shadow.camera; sc.left = -4; sc.right = 4; sc.top = 4; sc.bottom = -4; sc.near = 1; sc.far = 16;
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
    scene.add(key);
    var rim = new THREE.DirectionalLight(0xd9f2f5, 0.9); rim.position.set(3.5, 2.5, -4); scene.add(rim);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c9bd, 0.25));

    await nap();
    function canvas(w, h) { var cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; }
    function tex(cv, srgb, rep) {
      var t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
      return t;
    }
    function noiseCanvas(n, dots, rmin, rmax, alpha) {
      var cv = canvas(n, n), cx = cv.getContext('2d'); cx.fillStyle = '#808080'; cx.fillRect(0, 0, n, n);
      for (var i = 0; i < dots; i++) {
        var x = R() * n, y = R() * n, r = rmin + R() * (rmax - rmin), v = R() > 0.5 ? 255 : 0;
        cx.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + (alpha * (0.3 + R() * 0.7)) + ')';
        for (var ox = -1; ox <= 1; ox++) for (var oy = -1; oy <= 1; oy++) { cx.beginPath(); cx.arc(x + ox * n, y + oy * n, r, 0, TAU); cx.fill(); }
      }
      return cv;
    }
    function glow(mat, col, base, edge) {
      var c = new THREE.Color(col);
      mat.onBeforeCompile = function (sh) {
        sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>',
          'float zdNv = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);\n' +
          'outgoingLight += vec3(' + c.r.toFixed(3) + ',' + c.g.toFixed(3) + ',' + c.b.toFixed(3) + ') * diffuseColor.rgb * (' + base.toFixed(3) + ' + ' + edge.toFixed(3) + ' * pow(1.0 - zdNv, 2.0));\n#include <opaque_fragment>');
      };
      return mat;
    }

    // stain, crack, whitening gel and curing light on a tooth, driven by uniforms
    function toothFx(mat, h) {
      var prev = mat.onBeforeCompile;
      var U = { uStain: { value: 0 }, uStainCol: { value: new THREE.Color(0xc89d55) }, uCrack: { value: 0 }, uGel: { value: 0 }, uCure: { value: 0 }, uH: { value: h } };
      mat.userData.fx = U;
      mat.onBeforeCompile = function (sh, r) {
        if (prev) prev(sh, r);
        for (var k in U) sh.uniforms[k] = U[k];
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vZdP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZdP = position;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vZdP;\nuniform float uStain, uCrack, uGel, uCure, uH;\nuniform vec3 uStainCol;')
          .replace('#include <color_fragment>', '#include <color_fragment>\n' +
            'float zy = vZdP.y / uH;\n' +
            'float zm = 0.8 + 0.2 * sin(vZdP.x * 23.0 + vZdP.y * 17.0) * sin(vZdP.z * 19.0 + 1.3);\n' +
            'float zs = clamp(uStain * zm * (0.5 + 0.6 * (1.0 - smoothstep(0.05, 0.8, zy)) + 0.25 * smoothstep(0.6, 1.0, abs(vZdP.x) * 2.2)), 0.0, 1.0);\n' +
            'diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uStainCol * 1.12, zs);\n' +
            'float zc = vZdP.x - 0.035 * sin(vZdP.y * 11.0 / uH) - 0.03 * sin(vZdP.z * 9.0);\n' +
            'float zl = (1.0 - smoothstep(0.004, 0.016, abs(zc))) * smoothstep(0.2, 0.55, zy) * uCrack;\n' +
            'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.38, 0.28, 0.2), zl * 0.9);\n' +
            'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.95, 0.96), uGel * 0.22);')
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.04, uGel);')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.25, 0.45, 1.0) * uCure * 0.55 + vec3(0.2, 0.75, 0.8) * uGel * 0.06;');
      };
      return mat;
    }
    // inflamed gum edges, a cleaning sweep and a check-up sweep on the gum, driven by uniforms
    function gumFx(mat, top) {
      var prev = mat.onBeforeCompile;
      var U = { uSore: { value: 0 }, uSweep: { value: -9 }, uClean: { value: 0 }, uScan: { value: 0 }, uTop: { value: top } };
      mat.userData.fx = U;
      mat.onBeforeCompile = function (sh, r) {
        if (prev) prev(sh, r);
        for (var k in U) sh.uniforms[k] = U[k];
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vZdP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZdP = position;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vZdP;\nuniform float uSore, uSweep, uClean, uScan, uTop;')
          .replace('#include <map_fragment>', '#include <map_fragment>\n' +
            'float zmg = smoothstep(uTop - 0.55, uTop - 0.02, vZdP.y);\n' +
            'float zhe = 1.0 - smoothstep(uSweep - 0.5, uSweep + 0.5, vZdP.x);\n' +
            'float zso = uSore * (1.0 - zhe) * (0.35 + 0.65 * zmg);\n' +
            'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.05, 0.08), zso * 0.85);')
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.18, uSore * 0.8);')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' +
            'totalEmissiveRadiance += vec3(0.3, 0.0, 0.02) * zso * 0.35;\n' +
            'float zb = exp(-pow((vZdP.x - uSweep) * 2.6, 2.0)) * zmg;\n' +
            'totalEmissiveRadiance += vec3(0.36, 0.8, 0.83) * zb * (uClean * 0.5 + uScan * 0.6);');
      };
      return mat;
    }
    function weld(g) { // average normals of vertices that share a position (sphere seams and poles)
      var p = g.attributes.position, n = g.attributes.normal, map = {}, i, k;
      for (i = 0; i < p.count; i++) { k = p.getX(i).toFixed(4) + ',' + p.getY(i).toFixed(4) + ',' + p.getZ(i).toFixed(4); (map[k] = map[k] || []).push(i); }
      Object.keys(map).forEach(function (kk) {
        var l = map[kk]; if (l.length < 2) return;
        var x = 0, y = 0, z = 0; l.forEach(function (j) { x += n.getX(j); y += n.getY(j); z += n.getZ(j); });
        var d = Math.hypot(x, y, z) || 1; l.forEach(function (j) { n.setXYZ(j, x / d, y / d, z / d); });
      });
    }

    // ---------- tooth crowns, one shape per tooth type ----------
    var PROF_FRONT = new THREE.SplineCurve([[0, 1], [0.45, 1], [0.8, 0.985], [0.95, 0.95], [1, 0.82], [0.995, 0.6], [0.96, 0.36], [0.88, 0.14], [0.76, -0.02], [0.55, -0.16], [0.3, -0.24], [0.0001, -0.26]].map(function (p) { return new V2(p[0], p[1]); }));
    var PROF_BACK = new THREE.SplineCurve([[0, 0.955], [0.3, 0.97], [0.6, 1.0], [0.8, 1.0], [0.925, 0.935], [0.985, 0.79], [1, 0.63], [0.965, 0.43], [0.87, 0.24], [0.735, 0.1], [0.62, 0.0], [0.4, -0.2], [0.0001, -0.3]].map(function (p) { return new V2(p[0], p[1]); }));
    var TYPES = {
      C: { w: 0.86, d: 0.72, h: 1.05, kind: 'inc', N: 2.6 },
      L: { w: 0.66, d: 0.62, h: 0.92, kind: 'inc', N: 2.5 },
      K: { w: 0.78, d: 0.8, h: 1.02, kind: 'can', N: 2.4 },
      P1: { w: 0.7, d: 0.9, h: 0.82, kind: 'pre', N: 2.4 },
      P2: { w: 0.66, d: 0.9, h: 0.78, kind: 'pre', N: 2.4 },
      M1: { w: 1.02, d: 1.1, h: 0.74, kind: 'mol', N: 2.5 },
      M2: { w: 0.94, d: 1.04, h: 0.7, kind: 'mol', N: 2.5 }
    };
    var ORDER = ['C', 'L', 'K', 'P1', 'P2', 'M1', 'M2'];
    function occl(kind, x, z, A, B, h) {
      var hg = 0, g = 0, tip = 0;
      function cusp(cx, cz, ch, sw) { var dq = (x - cx) * (x - cx) + (z - cz) * (z - cz), s2 = sw * sw; hg += ch * (0.85 * Math.exp(-dq / s2) + 0.15 * Math.exp(-Math.sqrt(dq) / (sw * 0.9))); tip = Math.max(tip, Math.exp(-dq / (s2 * 0.5))); }
      if (kind === 'mol') {
        cusp(0.42 * A, 0.42 * B, 0.13 * h, 0.4 * A); cusp(-0.4 * A, 0.42 * B, 0.12 * h, 0.4 * A);
        cusp(0.4 * A, -0.4 * B, 0.12 * h, 0.4 * A); cusp(-0.38 * A, -0.42 * B, 0.1 * h, 0.38 * A);
        var cen = 0.08 * h * Math.exp(-(z * z) / (0.03 * B * B)) * (1 - sm(0.55 * A, 0.85 * A, Math.abs(x)));
        var cr = 0.06 * h * Math.exp(-(x * x) / (0.025 * A * A)) * (1 - sm(0.5 * B, 0.85 * B, Math.abs(z)));
        var pit = 0.04 * h * Math.exp(-(x * x + z * z) / (0.04 * A * A));
        hg -= cen + cr + pit; g = Math.min(1, (cen + cr + pit) / (0.06 * h));
      } else if (kind === 'pre') {
        cusp(0, 0.42 * B, 0.17 * h, 0.5 * A); cusp(0, -0.42 * B, 0.12 * h, 0.48 * A);
        var cn = 0.08 * h * Math.exp(-(z * z) / (0.03 * B * B)) * (1 - sm(0.5 * A, 0.85 * A, Math.abs(x)));
        hg -= cn; g = Math.min(1, cn / (0.06 * h));
      }
      return { h: hg, g: g, tip: tip };
    }
    function toothGeo(t) {
      var g = new THREE.SphereGeometry(1, 72, 56), pos = g.attributes.position, v = new THREE.Vector3(), cols = [], pt = new V2();
      var A = t.w / 2 * 0.98, B = t.d / 2, h = t.h, front = t.kind === 'inc' || t.kind === 'can', prof = front ? PROF_FRONT : PROF_BACK;
      for (var i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        var ph = Math.acos(cl(v.y, -1, 1)), th = Math.atan2(v.z, v.x), u = ph / Math.PI;
        prof.getPoint(u, pt);
        var c = Math.cos(th), s = Math.sin(th), sr = Math.pow(Math.pow(Math.abs(c), t.N) + Math.pow(Math.abs(s), t.N), -1 / t.N);
        var rr = pt.x * (1 + 0.006 * Math.sin(th * 3 + 1.3) * Math.sin(ph * 2.2)), yn = pt.y;
        var bs = 1;
        if (t.kind === 'inc') bs = 0.26 + 0.74 * (1 - sm(0.4, 1.0, yn));
        if (t.kind === 'can') bs = 0.5 + 0.5 * (1 - sm(0.5, 1.0, yn));
        var taper = front ? 0.78 + 0.22 * sm(-0.05, 0.85, yn) : 1;
        var x = A * sr * c * rr * taper, z = B * sr * s * rr * bs;
        if (t.kind === 'inc' && s > 0) z *= 1 + 0.12 * (1 - Math.abs(yn - 0.5) * 2); // gentle labial bulge
        var y = yn * h, groove = 0, tipv = 0;
        if (t.kind === 'can') y += h * 0.15 * Math.pow(Math.max(0, 1 - Math.abs(x) / (A * 0.95)), 1.4) * sm(0.72, 0.99, yn);
        if (!front && u < 0.45) { var w = 1 - sm(0.62, 0.93, rr), oc = occl(t.kind, x * 0.92, z * 0.92, A, B, h); y += oc.h * w; groove = oc.g * w; tipv = oc.tip * w; }
        pos.setXYZ(i, x, y, z);
        var col = new THREE.Color(0xf3eee4).lerp(new THREE.Color(0xe2cfa8), (1 - sm(0.05, 0.45, yn)) * 0.85);
        if (front) col.lerp(new THREE.Color(0xd9e1e6), sm(0.8, 1.0, yn) * 0.6);
        col.lerp(new THREE.Color(0xe6ebec), tipv * 0.5).lerp(new THREE.Color(0xa58b66), groove * 0.6);
        cols.push(col.r, col.g, col.b);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      g.computeVertexNormals(); weld(g);
      return g;
    }
    await nap();
    var GEO = {}; for (var gk = 0; gk < ORDER.length; gk++) { GEO[ORDER[gk]] = toothGeo(TYPES[ORDER[gk]]); await nap(); }

    // ---------- arch layout (teeth up, front teeth toward the viewer) ----------
    var AX = 2.75, BZ = 4.3, Z0 = 2.05, PLANE = 1.0;
    function archPt(a) { return [AX * Math.sin(a), BZ * Math.cos(a) - BZ + Z0]; }
    var ALEN = [0], AAL = [0], NA = 3000;
    for (var ai = 1; ai <= NA; ai++) { var a0 = (ai - 1) / NA * Math.PI * 0.62, a1 = ai / NA * Math.PI * 0.62, p0 = archPt(a0), p1 = archPt(a1); ALEN.push(ALEN[ai - 1] + Math.hypot(p1[0] - p0[0], p1[1] - p0[1])); AAL.push(a1); }
    function alphaAt(s) { s = Math.abs(s); var lo = 0, hi = NA; while (hi - lo > 1) { var m = (lo + hi) >> 1; if (ALEN[m] < s) lo = m; else hi = m; } var t = (s - ALEN[lo]) / ((ALEN[hi] - ALEN[lo]) || 1); return AAL[lo] + (AAL[hi] - AAL[lo]) * t; }
    var teeth = [], centers = [], acc = 0;
    ORDER.forEach(function (k) { var t = TYPES[k]; centers.push({ k: k, s: acc + t.w / 2, w: t.w, base: PLANE - t.h, d: t.d }); acc += t.w + 0.012; });
    var SEND = acc;
    var arch = new THREE.Group(); scene.add(arch);
    var MAP = { C: 'veneers', L: 'whitening', K: 'invisalign', P1: 'restorative', P2: 'perio', M1: 'implants', M2: 'emergency' };
    [1, -1].forEach(function (side) {
      centers.forEach(function (c) {
        var a = alphaAt(c.s), p = archPt(a), tx = AX * Math.cos(a), tz = -BZ * Math.sin(a), tl = Math.hypot(tx, tz); tx /= tl; tz /= tl;
        var mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.14, sheen: 0.2, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xfff0dc), ior: 1.62, specularIntensity: 0.7, envMapIntensity: 0.6, emissive: new THREE.Color(0x3fc4cc), emissiveIntensity: 0 });
        glow(mat, 0xffdcb6, 0.02, 0.14); toothFx(mat, TYPES[c.k].h);
        var m = new THREE.Mesh(GEO[c.k], mat);
        m.castShadow = true; m.receiveShadow = true;
        var bx = new THREE.Vector3(tx * side, 0, tz), by = new THREE.Vector3(0, 1, 0), bz = new THREE.Vector3(-tz * side, 0, tx);
        if (side < 0) bx.negate(); // keep a right-handed frame on the mirrored side
        m.matrixAutoUpdate = true;
        var mtx = new THREE.Matrix4().makeBasis(bx, by, side > 0 ? bz : bz.clone().multiplyScalar(1));
        m.quaternion.setFromRotationMatrix(mtx);
        m.position.set(p[0] * side, c.base, p[1]);
        m.userData = { k: c.k, side: side, base: c.base, h: TYPES[c.k].h, q0: m.quaternion.clone(), p0: m.position.clone() };
        arch.add(m); teeth.push(m);
      });
    });

    await nap();
    // ---------- gum: swept along the arch, scalloped around every tooth ----------
    function marginAt(s) {
      var as = Math.abs(s), i, c;
      for (i = 0; i < centers.length; i++) { c = centers[i]; if (as <= c.s + c.w / 2 + 0.006 || i === centers.length - 1) break; }
      c = centers[i];
      var t = cl((as - c.s) / (c.w / 2), -1, 1.6);
      var prev = i > 0 ? centers[i - 1] : centers[0], next = i < centers.length - 1 ? centers[i + 1] : null;
      var cLeft = (i === 0 ? c.base : Math.max(prev.base, c.base)) + 0.24, cRight = (next ? Math.max(next.base, c.base) : c.base) + 0.2;
      var m0 = c.base + 0.03;
      if (t > 1) return cRight - 0.25 * (t - 1);
      return m0 + ((t < 0 ? cLeft : cRight) - m0) * Math.pow(Math.abs(t), 2.1);
    }
    function depthAt(s) {
      var as = Math.abs(s), best = centers[0].d;
      for (var i = 0; i < centers.length; i++) { if (as >= centers[i].s) best = centers[i].d + (i < centers.length - 1 ? (centers[i + 1].d - centers[i].d) * cl((as - centers[i].s) / (centers[i + 1].s - centers[i].s), 0, 1) : 0); }
      return best;
    }
    var NS = 420, NQ = 64, YB = -0.8, LE = SEND + 0.35, gp = [], gu = [], gi = [];
    for (var si = 0; si <= NS; si++) {
      var S = -LE + 2 * LE * si / NS, as = Math.abs(S), a = alphaAt(Math.min(as, SEND)), p = archPt(a);
      var tx = AX * Math.cos(a), tz = -BZ * Math.sin(a), tl = Math.hypot(tx, tz); tx /= tl; tz /= tl;
      var sg = S < 0 ? -1 : 1, nx = -tz * sg, nz = tx; // outward normal
      var cx = p[0] * sg, cz = p[1], ext = Math.max(0, as - SEND);
      cx += tx * sg * ext; cz += tz * ext; // continue straight past the last molar
      var endK = as > SEND ? Math.sqrt(cl(1 - Math.pow((as - SEND) / (LE - SEND), 2), 0, 1)) : 1;
      var Wg = (depthAt(Math.min(as, SEND)) / 2 + 0.13) * (0.25 + 0.75 * endK), top = marginAt(Math.min(as, SEND + 0.4));
      top = YB + (top - YB) * (0.55 + 0.45 * endK);
      for (var qi = 0; qi <= NQ; qi++) {
        var q = qi / NQ, ang = Math.PI * q, n = Wg * Math.cos(ang) * (1 + 0.08 * Math.sin(ang));
        var lift = Math.pow(Math.sin(ang), 0.42);
        var yy = YB + (top - YB) * lift + 0.012 * Math.sin(S * 7 + q * 5);
        gp.push(cx + nx * n, yy, cz + nz * n); gu.push(S * 0.45, yy * 0.45 + n * 0.45);
      }
    }
    for (si = 0; si < NS; si++) for (var qj = 0; qj < NQ; qj++) { var g0 = si * (NQ + 1) + qj; gi.push(g0, g0 + NQ + 1, g0 + 1, g0 + 1, g0 + NQ + 1, g0 + NQ + 2); }
    var gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); gGeo.setAttribute('uv', new THREE.Float32BufferAttribute(gu, 2)); gGeo.setIndex(gi); gGeo.computeVertexNormals();
    var gumCv = canvas(512, 256), gcx = gumCv.getContext('2d');
    gcx.fillStyle = '#cf6c65'; gcx.fillRect(0, 0, 512, 256);
    for (var gm = 0; gm < 160; gm++) { var mx = R() * 512, my = R() * 256, mr = 8 + R() * 30, rg = gcx.createRadialGradient(mx, my, 0, mx, my, mr), hot = R() > 0.5; rg.addColorStop(0, hot ? 'rgba(186,80,82,0.3)' : 'rgba(236,150,140,0.28)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); gcx.fillStyle = rg; gcx.fillRect(mx - mr, my - mr, mr * 2, mr * 2); }
    var gumMat = glow(new THREE.MeshPhysicalMaterial({ map: tex(gumCv, true, [1, 1]), roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.3, envMapIntensity: 0.6, sheen: 0.2, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffd2c8), bumpMap: tex(noiseCanvas(256, 4200, 0.8, 2.0, 0.6), false, [5, 5]), bumpScale: 0.35, side: THREE.DoubleSide }), 0xff4d3e, 0.03, 0.2);
    gGeo.computeBoundingBox(); gumFx(gumMat, gGeo.boundingBox.max.y);
    var gum = new THREE.Mesh(gGeo, gumMat); gum.castShadow = true; gum.receiveShadow = true; arch.add(gum);

    // soft contact shadow below the model
    var shCv = canvas(256, 256), shx = shCv.getContext('2d'), shg = shx.createRadialGradient(128, 128, 0, 128, 128, 128);
    shg.addColorStop(0, 'rgba(31,40,60,0.3)'); shg.addColorStop(0.6, 'rgba(31,40,60,0.1)'); shg.addColorStop(1, 'rgba(31,40,60,0)'); shx.fillStyle = shg; shx.fillRect(0, 0, 256, 256);
    var shadow = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 6.2), new THREE.MeshBasicMaterial({ map: tex(shCv, true), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, YB - 0.02, -0.2); arch.add(shadow);
    arch.position.z = 0.4;

    await nap();
    // ---------- treatment props ----------
    function find(k, side) { for (var i = 0; i < teeth.length; i++) if (teeth[i].userData.k === k && teeth[i].userData.side === side) return teeth[i]; }
    var M1R = find('M1', 1), M2R = find('M2', 1), P1R = find('P1', 1);
    var CEN = teeth.filter(function (m) { return m.userData.k === 'C'; });
    var FRONT = teeth.filter(function (m) { return m.userData.k === 'C' || m.userData.k === 'L' || m.userData.k === 'K'; });
    function attach(obj, tooth) { obj.quaternion.copy(tooth.userData.q0); obj.position.copy(tooth.userData.p0); arch.add(obj); obj.userData.p0 = obj.position.clone(); return obj; }
    function enamelMat(hex, h) {
      return toothFx(glow(new THREE.MeshPhysicalMaterial({ vertexColors: true, color: new THREE.Color(hex || 0xffffff), roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.14, sheen: 0.2, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xfff0dc), ior: 1.62, specularIntensity: 0.7, envMapIntensity: 0.6 }), 0xffdcb6, 0.02, 0.14), h || 1);
    }
    var ti = new THREE.MeshPhysicalMaterial({ color: 0xc9ccd0, metalness: 1, roughness: 0.22, anisotropy: 0.6, envMapIntensity: 1.1 });
    // implant: threaded post, connector and crown, built in the missing molar's own frame
    var imp = new THREE.Group(), abut = new THREE.Group();
    (function () {
      var pts = [], i;
      for (i = 0; i <= 160; i++) { var y = -0.95 + 0.95 * i / 160, r = 0.15 + 0.035 * (y + 0.95) / 0.95, th = y > -0.06 ? 0 : 0.028 * (0.5 + 0.5 * Math.sin(y * 74)); r -= th; if (y < -0.86) r *= Math.sqrt(Math.max(0, 1 - Math.pow((-0.86 - y) / 0.09, 2))); pts.push(new V2(Math.max(r, 0.001), y)); }
      var post = new THREE.Mesh(new THREE.LatheGeometry(pts, 56), ti); post.castShadow = true; imp.add(post);
      var collar = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.185, 0.06, 48), ti); collar.position.y = -0.03; imp.add(collar);
      var hex = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 6), ti); hex.position.y = 0.02; abut.add(hex);
      var ab = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.19, 0.3, 48), ti); ab.position.y = 0.2; ab.castShadow = true; abut.add(ab);
      var abTop = new THREE.Mesh(new THREE.SphereGeometry(0.13, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), ti); abTop.position.y = 0.35; abut.add(abTop);
    })();
    var impCrown = new THREE.Mesh(GEO.M1, enamelMat(0xffffff, TYPES.M1.h)); impCrown.castShadow = true;
    attach(imp, M1R); attach(abut, M1R); attach(impCrown, M1R);
    var sockCv = canvas(128, 128), skx = sockCv.getContext('2d'), sg2 = skx.createRadialGradient(64, 64, 4, 64, 64, 64);
    sg2.addColorStop(0, 'rgba(176,64,70,1)'); sg2.addColorStop(0.45, 'rgba(214,112,112,1)'); sg2.addColorStop(0.8, 'rgba(226,138,132,0.9)'); sg2.addColorStop(1, 'rgba(226,138,132,0)');
    skx.fillStyle = sg2; skx.fillRect(0, 0, 128, 128);
    var sock = new THREE.Mesh(new THREE.CircleGeometry(0.56, 40), new THREE.MeshStandardMaterial({ map: tex(sockCv, true), transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    sock.rotation.x = -Math.PI / 2; var sockG = new THREE.Group(); sockG.add(sock); sock.position.y = -0.02; attach(sockG, M1R);
    // a chipped front tooth for the veneer story: one incisal corner broken off
    GEO.Cchip = (function () {
      var g = GEO.C.clone(), p = g.attributes.position, c = g.attributes.color.clone(), A = TYPES.C.w / 2, h = TYPES.C.h;
      for (var i = 0; i < p.count; i++) {
        var x = p.getX(i), y = p.getY(i), cut = h * (1.04 - 0.42 * cl((x + 0.06) / (A + 0.06), 0, 1));
        if (x > -0.06 && y > cut) { p.setY(i, cut - 0.006 * Math.sin(p.getZ(i) * 50) - 0.004 * Math.sin(x * 70)); c.setXYZ(i, 0.86, 0.78, 0.63); }
      }
      g.setAttribute('color', c); g.computeVertexNormals(); return g;
    })();
    GEO.Cm = GEO.C.clone(); GEO.Cm.morphAttributes.position = [GEO.Cchip.attributes.position]; GEO.Cm.morphAttributes.normal = [GEO.Cchip.attributes.normal];
    CEN[0].geometry = GEO.Cm; CEN[0].updateMorphTargets();
    // clear aligner tray: glassy shells over every tooth
    var glass = glow(new THREE.MeshPhysicalMaterial({ color: 0xe8f7ff, transparent: true, opacity: 0, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.6, depthWrite: false }), 0xd8f6ff, 0.12, 1.2);
    var tray = new THREE.Group(); arch.add(tray);
    teeth.forEach(function (m) { var s = new THREE.Mesh(m.geometry, glass); s.scale.set(1.07, 1.05, 1.12); s.quaternion.copy(m.userData.q0); s.position.copy(m.userData.p0); s.userData.p0 = s.position.clone(); s.renderOrder = 2; tray.add(s); });
    // veneer shells for the two front teeth (front surface only)
    function frontHalf(g) { var p = g.attributes.position, ix = g.index.array, keep = []; for (var i = 0; i < ix.length; i += 3) { if (p.getZ(ix[i]) > 0.01 && p.getZ(ix[i + 1]) > 0.01 && p.getZ(ix[i + 2]) > 0.01) keep.push(ix[i], ix[i + 1], ix[i + 2]); } var h = g.clone(); h.setIndex(keep); return h; }
    var shellGeo = frontHalf(GEO.C);
    var shells = CEN.map(function (m) { var s = new THREE.Mesh(shellGeo, enamelMat(0xffffff, TYPES.C.h)); s.material.side = THREE.DoubleSide; s.material.polygonOffset = true; s.material.polygonOffsetFactor = -1; s.material.polygonOffsetUnits = -1; s.castShadow = true; return attach(s, m); });
    // crown cap for the worn premolar
    var cap = new THREE.Mesh(GEO.P1, enamelMat(0xffffff, TYPES.P1.h)); cap.castShadow = true; attach(cap, P1R);
    // check-up scan: a soft light band that sweeps over the arch
    var scv = canvas(16, 256), scx = scv.getContext('2d'), sg = scx.createLinearGradient(0, 0, 0, 256);
    sg.addColorStop(0, 'rgba(93,205,211,0)'); sg.addColorStop(0.5, 'rgba(93,205,211,0.9)'); sg.addColorStop(1, 'rgba(93,205,211,0)'); scx.fillStyle = sg; scx.fillRect(0, 0, 16, 256);
    var scan = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 1.1), new THREE.MeshBasicMaterial({ map: tex(scv, true), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    scan.rotation.x = -Math.PI / 2; scan.position.y = PLANE + 0.06; arch.add(scan);
    // crooked front teeth for the aligner story
    var crook = {}; [['C', 1, 0.36, 0.13], ['C', -1, -0.28, -0.1], ['L', 1, -0.46, 0.2], ['L', -1, 0.5, -0.16], ['K', 1, 0.3, -0.14], ['K', -1, -0.34, 0.15]].forEach(function (c) { var m = find(c[0], c[1]); if (m) crook[m.uuid] = { r: c[2], d: c[3] }; });
    var STAIN = new THREE.Color(0xd6b778), WHITE = new THREE.Color(0xffffff), WORN = new THREE.Color(0xb9ad97), DULL = new THREE.Color(0xe2d2a8);
    var gumHealthy = new THREE.Color(0xffffff), gumSore = new THREE.Color(1.0, 0.5, 0.5);
    var VIEW = { makeover: [0, 0.74, null, 3.8], implants: [-0.55, 0.8, M1R], emergency: [-0.4, 1.15, M2R], invisalign: [0, 0.82, null, 5.0], veneers: [0, 0.68, null, 3.6], whitening: [0, 0.9, null, 4.6], restorative: [-0.42, 0.8, P1R], perio: [-0.15, 0.94, null], family: [0.1, 0.96, null] };
    function ease(x) { x = Math.max(0, Math.min(1, x)); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
    function seg(t, a, b) { return ease((t - a) / (b - a)); }
    var mode = MODES[cur] || 'implants', t0 = performance.now(), visible = false, raf = 0, last = 0, rot = 0, tilt = 0, camK = 1, camE = 6.4, look = new THREE.Vector3(0, 0.05, -0.25), lookT = new THREE.Vector3(), tmp = new THREE.Vector3();
    (function () { var v0 = VIEW[mode]; if (v0) { rot = v0[0]; camK = v0[1]; camE = v0[3] || 6.4; } })();
    root._zdMode = function (m) { mode = m; t0 = performance.now(); kick(); };
    var STEPS = {
      implants: [[0, 'A missing tooth'], [0.9, 'An implant post is placed'], [2.35, 'A connector is added'], [3.0, 'A crown is fitted']],
      emergency: [[0, 'Sudden pain or a broken tooth'], [2.5, 'Call us and we help you plan the next step']],
      invisalign: [[0, 'Crooked or gapped teeth'], [0.8, 'A clear aligner is fitted'], [1.3, 'Each new aligner moves the teeth a little'], [3.6, 'Straighter teeth']],
      veneers: [[0, 'Chipped or uneven front teeth'], [0.8, 'The front surface is prepared'], [1.3, 'Veneers are placed and bonded'], [2.9, 'An even smile']],
      whitening: [[0, 'Stained or dull teeth'], [0.8, 'Whitening gel is applied'], [1.4, 'The shade lifts'], [3.1, 'A brighter shade']],
      restorative: [[0, 'A worn or cracked tooth'], [0.9, 'The tooth is shaped for a crown'], [1.6, 'A crown covers and protects it']],
      perio: [[0, 'Red, swollen gums'], [0.9, 'The gums are cleaned and treated'], [3.1, 'Calmer, healthier gums']],
      family: [[0, 'Every tooth is checked'], [2.0, 'The gums are checked too']],
      makeover: [[0, 'Stains and a chipped front tooth'], [0.8, 'Whitening gel is applied'], [1.4, 'The shade lifts'], [3.3, 'Veneers are placed on the front teeth'], [5.6, 'A brighter, even smile']]
    };
    var DUR = { implants: 3.94, emergency: 3.5, invisalign: 4.25, veneers: 3.0, whitening: 3.45, restorative: 2.59, perio: 3.35, family: 3.65, makeover: 5.89 };
    var stepEl = root.querySelector('.zd-ex-step'), stepKey = '';
    function caption(t) {
      var list = STEPS[mode]; return;
      var i = 0; while (i + 1 < list.length && t >= list[i + 1][0]) i++;
      var key = mode + i; if (key === stepKey) return; stepKey = key;
      cards.forEach(function (c, k) { c.classList.toggle('is-on', k === i); });
      if (!stepEl) return;
      stepEl.querySelector('b').textContent = (i + 1) + '/' + list.length;
      stepEl.querySelector('span').textContent = list[i][1];
      stepEl.classList.remove('is-in'); void stepEl.offsetWidth; stepEl.classList.add('is-in');
    }
    var STAIN0 = new THREE.Color(0xc89d55), WORNC = new THREE.Color(0xa99a82), DENTIN = new THREE.Color(0xd8b878);
    var GF = gumMat.userData.fx;
    function fxOf(m) { return m.material.userData.fx; }
    function reset() {
      teeth.forEach(function (m) {
        m.visible = true; m.quaternion.copy(m.userData.q0); m.position.copy(m.userData.p0); m.scale.set(1, 1, 1);
        m.material.color.copy(WHITE); m.material.emissive.setRGB(0, 0, 0); m.material.emissiveIntensity = 1;
        var f = fxOf(m); f.uStain.value = 0; f.uCrack.value = 0; f.uGel.value = 0; f.uCure.value = 0; f.uStainCol.value.copy(STAIN0);
      });
      CEN[0].morphTargetInfluences[0] = 0;
      imp.visible = abut.visible = impCrown.visible = cap.visible = sockG.visible = false;
      imp.scale.setScalar(1); abut.scale.setScalar(1); impCrown.scale.setScalar(1); cap.scale.setScalar(1);
      shells.forEach(function (s) { s.visible = false; s.scale.setScalar(1); fxOf(s).uCure.value = 0; });
      tray.visible = false; glass.opacity = 0; scan.visible = false;
      gumMat.color.copy(gumHealthy); gumMat.emissiveIntensity = 0; gum.scale.set(1, 1, 1);
      GF.uSore.value = 0; GF.uSweep.value = -9; GF.uClean.value = 0; GF.uScan.value = 0;
    }
    function bump(t, a, b) { var u = cl((t - a) / (b - a), 0, 1); return Math.sin(Math.PI * u); }
    function drop(o, t, a, b, hgt, turns) { // grow in, then lower (and turn) into place
      var g = seg(t, a, a + 0.25), k = seg(t, a, b);
      o.visible = g > 0; o.scale.setScalar(Math.max(0.001, g)); o.position.copy(o.userData.p0); o.position.y += hgt * 0.62 * (1 - k);
      if (turns) { o.quaternion.copy(o.userData.q0 || o.quaternion); o.rotateY(-turns * Math.PI * 2 * (1 - k)); }
    }
    [imp, abut].forEach(function (o) { o.userData.q0 = o.quaternion.clone(); });
    function veneerPart(tv, flaw, stained) {
      var prep = seg(tv, 0.8, 1.3), k2 = seg(tv, 1.3, 2.25), cure = bump(tv, 2.3, 2.85), fix = 1 - seg(tv, 2.25, 2.3);
      CEN[0].morphTargetInfluences[0] = flaw * fix;
      CEN.forEach(function (m, i) {
        var f = fxOf(m);
        if (stained) { f.uStain.value = 0.75 * flaw * (i ? 1 : 0.8) * fix; f.uStainCol.value.setHex(0xc9a466); }
        m.scale.z = 1 - 0.07 * prep * fix; if (i === 1) m.scale.y = 1 - 0.05 * flaw * fix;
        var sh = shells[i], g = seg(tv, 1.3, 1.75); sh.visible = g > 0; sh.scale.setScalar(Math.max(0.001, g));
        sh.position.copy(sh.userData.p0); sh.quaternion.copy(m.userData.q0); var off = 1 - k2; sh.translateZ(1.3 * off); sh.position.y += 0.9 * off;
        fxOf(sh).uCure.value = cure; f.uCure.value = cure;
      });
    }
    function whitenPart(t, IN) {
      var stain = IN * (1 - seg(t, 1.4, 3.0)), gel = seg(t, 0.8, 1.2) * (1 - seg(t, 3.0, 3.4)), sweep = -3.2 + 6.4 * seg(t, 1.4, 3.0);
      teeth.forEach(function (m, i) {
        var f = fxOf(m); f.uStain.value = stain * (0.7 + 0.3 * ((i * 37) % 10) / 10); f.uGel.value = gel;
        m.getWorldPosition(tmp); var d = Math.abs(tmp.x - sweep); m.material.emissive.setRGB(1, 1, 1); m.material.emissiveIntensity = t > 1.4 && t < 3.0 ? 0.16 * Math.exp(-d * d * 2) : 0;
      });
    }
    // every treatment eases in from the healthy look and ends exactly on it, so switching never snaps
    var pulsing = false;
    function apply(t) {
      reset(); pulsing = false;
      var IN = seg(t, 0, 0.6);
      if (mode === 'implants') {
        if (t >= 3.95) return false;
        var out = seg(t, 0, 0.7);
        if (out < 1) { M1R.scale.set(1 - 0.2 * out, Math.max(0.02, 1 - out), 1 - 0.2 * out); M1R.position.y -= 0.3 * out; } else M1R.visible = false;
        sockG.visible = t > 0.25; sock.material.opacity = seg(t, 0.25, 0.7);
        drop(imp, t, 0.9, 2.3, 1.9, 4);
        drop(abut, t, 2.35, 2.95, 0.9, 1);
        drop(impCrown, t, 3.0, 3.9, 2.0, 0);
        return true;
      }
      if (mode === 'emergency') {
        var amp = IN * (1 - seg(t, 2.6, 3.4)), ph = PAGE ? performance.now() / 1000 : t, pulse = 0.5 + 0.5 * Math.sin(ph * 6.5 - 1.57), hurt = amp * (0.5 + 0.5 * pulse);
        pulsing = PAGE && amp > 0.02;
        M2R.material.color.setRGB(1, 1 - 0.45 * hurt, 1 - 0.5 * hurt); M2R.material.emissive.setRGB(0.9, 0.1, 0.1); M2R.material.emissiveIntensity = 0.6 * amp * pulse;
        fxOf(M2R).uCrack.value = IN * (1 - seg(t, 3.0, 3.5));
        return t < 3.6;
      }
      if (mode === 'invisalign') {
        var A = [1.5, 2.25, 3.0], st = 0, lift = 0;
        A.forEach(function (a) { st += seg(t, a, a + 0.5) / 3; lift += 0.32 * bump(t, a - 0.32, a - 0.02); });
        var cf = seg(t, 0, 0.7) * (1 - st);
        FRONT.forEach(function (m) { var cc = crook[m.uuid]; if (!cc) return; m.rotateY(cc.r * cf); m.translateZ(cc.d * cf); });
        var tin = seg(t, 0.8, 1.3), tout = seg(t, 3.7, 4.2);
        tray.visible = tin > 0 && tout < 1; glass.opacity = 0.5 * tin * (1 - tout) * (1 - 0.35 * lift / 0.32);
        tray.children.forEach(function (s, i) { var m = teeth[i]; s.quaternion.copy(m.quaternion); s.position.copy(m.position); s.position.y += 0.8 * (1 - tin) + 0.7 * tout + lift; });
        return t < 4.3;
      }
      if (mode === 'veneers') { if (t >= 2.9) return false; veneerPart(t, IN, true); return true; }
      if (mode === 'whitening') { whitenPart(t, IN); return t < 3.5; }
      if (mode === 'makeover') {
        if (t >= 5.9) return false;
        whitenPart(Math.min(t, 3.45), IN); veneerPart(t - 3.0, IN, false); return true;
      }
      if (mode === 'restorative') {
        if (t >= 2.6) return false;
        var f = fxOf(P1R), pr = seg(t, 0.9, 1.5);
        f.uCrack.value = IN * (1 - pr); f.uStainCol.value.copy(WORNC).lerp(DENTIN, pr); f.uStain.value = 0.55 * IN;
        P1R.scale.set(1 - 0.2 * pr, (1 - 0.12 * IN) * (1 - 0.2 * pr), 1 - 0.2 * pr);
        drop(cap, t, 1.55, 2.5, 2.0, 0);
        return true;
      }
      if (mode === 'perio') {
        var sweepP = -3.8 + 7.6 * seg(t, 1.0, 3.0);
        GF.uSore.value = IN * (1 - seg(t, 3.0, 3.3)); GF.uSweep.value = t < 1.0 ? -9 : sweepP; GF.uClean.value = seg(t, 0.9, 1.1) * (1 - seg(t, 2.9, 3.2));
        gum.scale.y = 1 + 0.035 * IN * (1 - seg(t, 1.0, 3.0));
        return t < 3.4;
      }
      if (mode === 'family') {
        var z = 2.9 - 5.6 * seg(t, 0.2, 2.0), fade = 1 - seg(t, 1.8, 2.1);
        teeth.forEach(function (m) { m.getWorldPosition(tmp); var d = Math.abs(tmp.z - arch.position.z - z); m.material.emissive.setRGB(0.36, 0.8, 0.83); m.material.emissiveIntensity = 0.7 * fade * Math.exp(-d * d * 2.5); });
        GF.uScan.value = seg(t, 2.0, 2.2) * (1 - seg(t, 3.3, 3.6)); GF.uSweep.value = t < 2.0 ? -9 : -3.8 + 7.6 * seg(t, 2.0, 3.5);
        return t < 3.7;
      }
      return false;
    }
    // compile every material once, up front and in the background, so nothing stalls later
    imp.visible = abut.visible = impCrown.visible = cap.visible = tray.visible = sockG.visible = true; shells.forEach(function (s) { s.visible = true; }); glass.opacity = 0.5;
    await nap();
    try { if (renderer.compileAsync) await renderer.compileAsync(scene, camera); else renderer.compile(scene, camera); } catch (er) { }
    reset();

    // ---------- framing: work out how far back the camera must sit so the whole arch is in view ----------
    var FITPTS = [], fitCache = {}, fitNow = 0, fitDy = null, fcam = camera.clone(), fv = new THREE.Vector3(), flook = new THREE.Vector3();
    (function () {
      var gpos = gGeo.attributes.position, step = Math.max(1, Math.floor(gpos.count / 400));
      for (var gi2 = 0; gi2 < gpos.count; gi2 += step) FITPTS.push(new THREE.Vector3(gpos.getX(gi2), gpos.getY(gi2), gpos.getZ(gi2)));
      teeth.forEach(function (m) { FITPTS.push(m.userData.p0.clone().add(new THREE.Vector3(0, m.userData.h * 1.05, 0))); });
    })();
    function lookFor(v, out) { if (v[2]) { v[2].getWorldPosition(out); out.y = 0.3; out.lerp(new THREE.Vector3(0, 0.05, -0.25), 0.75); } else out.set(0, 0.05, -0.25); return out; }
    function place(cam, lk, e, cf, dy) { dy = dy || 0; cam.position.set(lk.x * 0.6, e * cf + dy, 10.4 * cf + lk.z * 0.3); cam.lookAt(lk.x, lk.y - 0.25 * (cf - 1) + dy, lk.z); cam.updateMatrixWorld(true); }
    function fitFor(m) {
      var key = m + '|' + camera.aspect.toFixed(3); if (fitCache[key]) return fitCache[key];
      var v = VIEW[m] || [0, 1, null], keep = arch.rotation.y; arch.rotation.x = 0;
      arch.rotation.y = v[0]; arch.updateMatrixWorld(true); lookFor(v, flook);
      fcam.aspect = camera.aspect; fcam.updateProjectionMatrix();
      function span(cf, dy) {
        place(fcam, flook, v[3] || 6.4, cf, dy); var w = 0, y0 = 9, y1 = -9;
        for (var i = 0; i < FITPTS.length; i++) {
          fv.copy(FITPTS[i]).applyMatrix4(arch.matrixWorld).project(fcam);
          w = Math.max(w, Math.abs(fv.x) / 0.82); y0 = Math.min(y0, fv.y); y1 = Math.max(y1, fv.y);
        }
        return { w: Math.max(w, (y1 - y0) / 1.28), mid: (y0 + y1) / 2 };
      }
      var lo = 0.4, hi = 4, dy = 0;
      for (var pass = 0; pass < 2; pass++) {
        lo = 0.4; hi = 4;
        for (var it = 0; it < 22; it++) { var mid = (lo + hi) / 2; if (span(mid, dy).w > 1) lo = mid; else hi = mid; }
        var sp = span(hi, dy), dist = fcam.position.distanceTo(flook);
        dy += (sp.mid + 0.05) * dist * Math.tan(fcam.fov * Math.PI / 360);
      }
      arch.rotation.y = keep; arch.updateMatrixWorld(true);
      return (fitCache[key] = { cf: hi, dy: dy });
    }
    // ---------- view, interaction, render loop ----------
    var cvs = renderer.domElement, dragging = false, lx = 0, drag = 0;
    
    var sticky = false, sig = '';
    function resize() { var w = holder.clientWidth, h = holder.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); sticky = PAGE && stage && getComputedStyle(stage).position === 'sticky'; sig = ''; fitCache = {}; kick(); }
    resize(); window.addEventListener('resize', resize, { passive: true });
    var calm = 0;
    function quality() { }
    var idleSince = performance.now();
    var fo = new THREE.Vector3(), FOC = { implants: [M1R], emergency: [M2R], restorative: [P1R] };
    function focus(m, out) { var l = FOC[m] || CEN; out.set(0, 0, 0); l.forEach(function (q) { out.add(q.userData.p0); }); out.multiplyScalar(1 / l.length); out.y += m === 'perio' ? -0.1 : 0.3; return out; }
    var late = 0, seenN = 0, tw = 0;
    function frame(now) {
      raf = 0;
      if (root.classList.contains('is-live') && performance.now() - moved < 140) { last = 0; clearTimeout(tw); tw = setTimeout(kick, 150); return; } // the page scroll always comes first
      if (last && now - last < 1500) { seenN++; if (now - last > 34) late++; if (seenN >= 20) { if (late > 12 && dprNow > 0.8) { dprNow = Math.max(0.75, dprNow * 0.7); renderer.setPixelRatio(dprNow); renderer.setSize(holder.clientWidth, holder.clientHeight, false); sig = ''; } late = seenN = 0; } }
      var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      ctl.tick(dt); mode = ctl.mode; var t = ctl.t;
      var scrolled = sticky;
      if (scrolled && !root.dataset.t) { var rr = root.getBoundingClientRect(), span = root.offsetHeight - stage.offsetHeight; t = 0.6 + cl(span > 0 ? (-rr.top / span - 0.06) / 0.84 : 0, 0, 1) * ((DUR[mode] || 3) - 0.6); }
      if (root.dataset.mode) mode = root.dataset.mode;
      var v = VIEW[mode] || [0, 1, null];
      var k = root.dataset.t ? (root.dataset.dt ? 1 - Math.pow(0.04, +root.dataset.dt) : 1) : 1 - Math.pow(0.04, dt);
      rot += (v[0] - rot) * k; camK += (v[1] - camK) * k; camE += ((v[3] || 6.4) - camE) * k;
      arch.rotation.y = rot + ctl.yaw; arch.rotation.x = ctl.pitch; arch.updateMatrixWorld(true);
      lookFor(v, lookT);
      look.lerp(lookT, k);
      var animating = apply(t); caption(t);
      var ff = fitFor(mode), ft = ff.cf; fitNow = fitNow ? fitNow + (ft - fitNow) * k : ft; if (Math.abs(ft - fitNow) < 0.0005) fitNow = ft;
      fitDy = fitDy === null ? ff.dy : fitDy + (ff.dy - fitDy) * k;
      var cf = fitNow;
      camera.clearViewOffset(); camera.zoom = 1; camera.updateProjectionMatrix(); place(camera, look, camE, cf, fitDy);
      if (Math.abs(ctl.zoom - 1) > 0.001) { // zoom always heads for the tooth being treated and stays on it
        var z = ctl.zoom, W = holder.clientWidth, H = holder.clientHeight; focus(mode, fo); arch.localToWorld(fo).project(camera);
        var pull = 1 - sm(1, 2, z); camera.zoom = z; camera.setViewOffset(W, H, (fo.x * z - fo.x * pull) * W / 2, ((fo.y * pull - 0.06 * (1 - pull)) - fo.y * z) * H / 2, W, H);
      }
      var s2 = [t.toFixed(3), (rot + ctl.yaw).toFixed(4), ctl.pitch.toFixed(4), ctl.zoom.toFixed(4), fitNow.toFixed(4), fitDy.toFixed(4), camE.toFixed(3), look.x.toFixed(3), look.z.toFixed(3), dprNow, mode, pulsing ? now.toFixed(0) : 0].join('|');
      if (s2 !== sig || root.dataset.t) { sig = s2; renderer.render(scene, camera); }
      var settling = Math.abs(fitFor(mode).cf - fitNow) > 0.0005 || Math.abs(fitFor(mode).dy - fitDy) > 0.0005 || Math.abs(v[0] - rot) > 0.002 || ctl.busy() || Math.abs(v[1] - camK) > 0.002 || look.distanceTo(lookT) > 0.003;
      if (visible && !root.dataset.t && ((animating && !scrolled) || pulsing || settling || dragging)) raf = requestAnimationFrame(frame);
      else if (false && !picked && !reduce && !root.dataset.t) { clearTimeout(root._zdAuto); root._zdAuto = setTimeout(function () { if (!picked && visible) select((cur + 1) % rows.length, false); }, 4500); }
    }
    function kick() { if (!raf && visible) raf = requestAnimationFrame(frame); }
    root._zdKick = kick; root._zdFrame = function () { frame(performance.now()); };
    function flush() { var g = renderer.getContext(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); } // finish drawing now, not when it first scrolls into view
    await nap(); ctl.t = 0.8; renderer.render(scene, camera); flush(); await nap(); ctl.t = 0; ctl.live();
    var io = new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) { last = 0; kick(); } else clearTimeout(root._zdAuto); }, { rootMargin: '0px 0px' });
    io.observe(root);
    frame(performance.now()); flush(); root.classList.add('is-live');
    var onScroll = function () { };
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    var prevStop = self._stop;
    self._stop = function () { if (prevStop) prevStop(); io.disconnect(); clearTimeout(root._zdAuto); clearTimeout(calm); if (raf) cancelAnimationFrame(raf); window.removeEventListener('resize', resize); window.removeEventListener('scroll', onScroll, true); renderer.dispose(); };
  }
}).call(this);
