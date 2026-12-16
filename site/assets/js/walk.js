/* Zuri Dental: scroll-driven walk through the clinic.
   Each room photo is projected onto simple 3D room shapes and one camera moves through them.
   Falls back to a plain picture when WebGL2 is missing or the visitor prefers less motion. */
(function () {
  var sec = document.querySelector('.zd-walk');
  if (!sec || sec.dataset.ready) return;
  sec.dataset.ready = '1';
  var stage = sec.querySelector('.zd-walk-stage'), cv = sec.querySelector('.zd-walk-gl');
  var cards = [].slice.call(sec.querySelectorAll('.zd-walk-card'));
  var marks = [].slice.call(sec.querySelectorAll('.zd-walk-steps li'));
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var base = sec.getAttribute('data-walk') || './assets/img/walk/';

  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function sm(a, b, x) { var t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }

  /* ---------- text cards and progress marker ---------- */
  var CARD = [[-1, -1, 0.1, 0.17], [0.47, 0.52, 0.62, 0.67], [0.9, 0.95, 2, 3]];
  var STOP = [0, 0.4, 0.78, 1];
  var TAIL = 0.7, next = document.querySelector('.zd-help'), shade = sec.querySelector('.zd-walk-shade'), rail = sec.querySelector('.zd-walk-steps'), TOT = 4.6, split = 1;
  function parts(p) { var u = p * TOT, B = TOT - TAIL; return { q: Math.min(1, u / B), v: reduce ? 0 : Math.max(0, u - B) }; }
  function ui(all) {
    var m = parts(all), p = m.q, v = m.v, gone = sm(0.02, 0.17, v);
    if (!reduce && next) { var n = sm(0.23, 0.5, v); next.style.opacity = n > 0.995 ? '' : n.toFixed(3); next.style.pointerEvents = n < 0.6 ? 'none' : ''; }
    var lit = cl((v - 0.03) / 0.52); stage.classList.toggle('is-lit', lit > 0.998); if (next && !reduce && next.classList.contains('is-merging') !== (lit <= 0.998)) { next.classList.toggle('is-merging', lit <= 0.998); if (lit > 0.998) next.dispatchEvent(new Event('zd-lit')); }
    shade.style.opacity = rail.style.opacity = (1 - gone).toFixed(3);
    for (var i = 0; i < cards.length; i++) {
      var a = CARD[i], o = (a[0] < 0 ? 1 : sm(a[0], a[1], p)) * (1 - sm(a[2], a[3], p)) * (i === 2 ? 1 - gone : 1), c = cards[i];
      c.style.opacity = o.toFixed(3); c.style.visibility = o < 0.01 ? 'hidden' : 'visible';
      c.style.translate = '0 ' + (reduce ? 0 : (1 - o) * (p > (a[0] + a[3]) / 2 ? -22 : 22)).toFixed(1) + 'px';
    }
    var cur = p < STOP[1] ? 0 : p < STOP[2] ? 1 : 2;
    for (i = 0; i < marks.length; i++) {
      marks[i].classList.toggle('is-on', i === cur);
      marks[i].style.setProperty('--f', cl((p - STOP[i]) / (STOP[i + 1] - STOP[i])).toFixed(3));
    }
  }

  /* ---------- the rooms ---------- */
  var VS = '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var FS = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 R; uniform vec3 C; uniform float F,PY,O1,O2,L,SP; uniform sampler2D B1,G1,D1,B2,G2,B3,G3,GL;
out vec4 o;
const vec2 S=vec2(1672.,941.); const float FS=1300.;
// world: x right, y up, z forward. Floor y=0. Door 1 at z=0, door 2 at z=ZB, back wall at z=ZC
const float K1=1./228., K2=1.3/408., K3=.00325;
const float Z1=FS*K1, Z2=FS*K2, Z3=FS*K3, T=.16;
const float ZB=Z2-.5, ZC=ZB+Z3-.42;
const vec3 E1=vec3(0.,220.*K1,-Z1), E2=vec3(0.,332.*K2,-.5), E3=vec3(0.,342.*K3,ZB-.42);
const vec2 P1=vec2(837.,430.), P2=vec2(836.,400.), P3=vec2(836.,380.);
vec2 px(vec3 h,vec3 e,vec2 p,out float off){ vec3 d=h-e; off=d.z; float z=max(d.z,.02); return p+vec2(d.x,-d.y)*FS/z; }
float lod(float dz,float cz){ return max(0.,log2((FS/max(dz,.05))/(F/max(cz,.02))));}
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
  vec2 f=gl_FragCoord.xy; vec3 rd=vec3((f.x-R.x*.5)/F,(f.y-PY)/F,1.); vec3 ro=C; vec4 A=vec4(0.); int s; float t; vec3 h;
  // reception
  if(ro.z<0.){
    over(A,cut(G1,ro,rd,E1,P1,vec3(680.*K1*.36,E1.y,-Z1*.46),vec3(9.,4.,-Z1*.46+.001),vec4(1460.,0.,1580.,262.)));
    over(A,cut(G1,ro,rd,E1,P1,vec3(0.,E1.y,-Z1*.37),vec3(9.,4.,-Z1*.37+.001),vec4(1360.,20.,1450.,286.)));
    over(A,cut(G1,ro,rd,E1,P1,vec3(0.,E1.y,-Z1*.28),vec3(9.,4.,-Z1*.28+.001),vec4(1270.,80.,1350.,310.)));
    over(A,cut(G1,ro,rd,E1,P1,vec3(0.,.2,-Z1*.24),vec3(9.,3.,-Z1*.24+.001),vec4(1160.,320.,1360.,476.)));
    over(A,cut(G1,ro,rd,E1,P1,vec3(1.262,-.02,-Z1*.575),vec3(9.,.95,-.62),vec4(1168.,450.,1672.,941.)));
    over(A,cut(G1,ro,rd,E1,P1,vec3(-9.,0.,-Z1*.5),vec3(-1.35,.9,-Z1*.2),vec4(0.,540.,366.,941.)));
    over(A,cut(G1,ro,rd,E1,P1,vec3(-9.,-.05,-Z1*.19),vec3(0.,1.,-Z1*.19+.001),vec4(364.,570.,500.,715.)));
    t=room(ro,rd,-476.*K1,669.*K1,289.*K1+E1.y,0.,s); h=ro+rd*t;
    if(s==0&&inD1(h.xy)&&O1>.001){
      // door leaf, hinged on the left, swings away from us
      float an=O1*1.5; vec2 hg=vec2(-99.*K1,.02), dir=vec2(cos(an),sin(an)); vec2 q=ro.xz-hg; float den=rd.x*dir.y-rd.z*dir.x;
      float tl=-(q.x*dir.y-q.y*dir.x)/den; vec3 L=ro+rd*tl; float u=dot(L.xz-hg,dir);
      if(tl>0.&&u>0.&&u<198.*K1&&L.y>3.*K1&&L.y<437.*K1){ vec2 w=vec2(738.+u/K1,650.-L.y/K1); vec2 g=(vec2(836.+(w.x-837.)*1.658,454.+(w.y-423.)*1.5507)-vec2(560.,60.))/vec2(552.,760.);
        vec3 c=textureLod(D1,g,lod(Z1,tl)).rgb*(1.-.34*sin(an)); over(A,vec4(c,1.)); }
      else { vec2 ed=hg+dir*198.*K1; }
    } else {
      vec3 c; if(s==0){ vec2 w=vec2(837.+h.x/K1,650.-h.y/K1); vec2 q=vec2(836.+(w.x-837.)*1.658,454.+(w.y-423.)*1.5507)-vec2(560.,60.); vec2 g=q/vec2(552.,760.);
          c=textureLod(B1,w/S,lod(Z1,t)).rgb; vec2 e=min(q,vec2(552.,760.)-q); float m=smoothstep(4.,60.,e.x)*smoothstep(0.,30.,e.y); 
          if(m>0.) c=mix(c,textureLod(D1,g,max(0.,log2(1.6*(FS/Z1)/(F/t)))).rgb,m); }
      else c=bgTex(B1,h,E1,P1,t);
      over(A,vec4(c,1.)); }
    if(A.a>.995){ o=vec4(A.rgb,1.); return; }
  }
  // oak lining of the first doorway
  if(ro.z<T){ float tz=(T-ro.z)/rd.z; vec3 j=ro+rd*tz; if(!inD1(j.xy)&&ro.z<T){ float nx=rd.x>0.?(99.*K1-ro.x)/rd.x:(-99.*K1-ro.x)/rd.x, ny=rd.y>0.?(437.*K1-ro.y)/rd.y:(3.*K1-ro.y)/rd.y; bool fl=ny<nx&&rd.y<0.;
      if(!(fl)){ float sh=ny<nx?.62:(rd.x>0.?.92:.74); vec3 q=ro+rd*min(nx,ny); vec3 c=vec3(.80,.63,.45)*sh*(.97+.03*sin(q.y*9.+sin(q.z*70.)*.6)); over(A,vec4(c,1.)); o=vec4(A.rgb,1.); return; } } }
  // consultation
  if(ro.z<ZB){
    over(A,cut(G2,ro,rd,E2,P2,vec3(0.,-.4,ZB-Z2*.29),vec3(9.,3.,ZB-Z2*.29+.001),vec4(1090.,400.,1672.,941.)));
    t=room(ro,rd,-576.*K2,567.*K2,352.*K2+E2.y,ZB,s); h=ro+rd*t;
    if(s==0&&inD2(h.xy)){
      float sl=O2*386.*K2; vec3 g=vec3(h.x-sl,h.y,0.);
      if(g.x>-190.*K2){ vec2 w=vec2(836.+g.x/K2,732.-g.y/K2); vec4 k=textureLod(B2,w/S,lod(Z2,t)); float hb=smoothstep(654.,656.,w.x)*(1.-smoothstep(668.5,670.5,w.x))*smoothstep(383.,385.,w.y)*(1.-smoothstep(539.,541.,w.y));
        vec3 c=milk(ro,rd); float ed=1.-smoothstep(0.,.012,min(g.x+190.*K2,abs(196.*K2-g.x))); c=mix(c,vec3(.50,.66,.66),ed*.7); c+=.05*smoothstep(.25,0.,abs(fract((w.x+w.y*.6)/620.)-.5));
        over(A,vec4(mix(c,k.rgb,hb),1.)); }
    } else { vec3 c; if(s==0) c=textureLod(B2,vec2(836.+h.x/K2,732.-h.y/K2)/S,lod(Z2,t)).rgb; else c=bgTex(B2,h,E2,P2,t); over(A,vec4(c,1.)); }
    if(A.a>.995){ o=vec4(A.rgb,1.); return; }
  }
  if(ro.z<ZB+T){ float tz=(ZB+T-ro.z)/rd.z; vec3 j=ro+rd*tz; if(!inD2(j.xy)){ float nx=rd.x>0.?(196.*K2-ro.x)/rd.x:(-190.*K2-ro.x)/rd.x, ny=rd.y>0.?(610.*K2-ro.y)/rd.y:(10.*K2-ro.y)/rd.y; bool fl=ny<nx&&rd.y<0.;
      if(!fl){ float sh=ny<nx?.66:(rd.x>0.?1.:.78); over(A,vec4(vec3(.74,.60,.41)*sh,1.)); o=vec4(A.rgb,1.); return; } } }
  // treatment room
  over(A,cut(G3,ro,rd,E3,P3,vec3(-9.,-.6,ZC-Z3*.27),vec3(9.,4.,ZC-Z3*.27+.001),vec4(640.,90.,1290.,925.)));
  t=room(ro,rd,-486.*K3,564.*K3,337.*K3+E3.y,ZC,s); h=ro+rd*t;
  vec3 c=s==0?textureLod(B3,vec2(836.+h.x/K3,722.-h.y/K3)/S,lod(Z3,t)).rgb:bgTex(B3,h,E3,P3,t); over(A,vec4(c,1.));
  o=vec4(A.rgb,1.); }
// daylight from the window fills the room and settles into the colours of the next section
void main(){
  vec2 u=gl_FragCoord.xy/R; o=vec4(1.); if(L<.999) scene(); if(L<=0.) return;
  vec2 as=vec2(min(R.x/R.y,1.8),1.); float d=length((u-vec2(.06,.66))*as),far=length(vec2(.94,.66)*as);
  float b=smoothstep(0.,1.,L*1.5*(far*1.15+1.)-d*1.15); vec3 c=o.rgb;
  c=1.-(1.-c)*(1.-b*.55); c=mix(c,vec3(1.,.992,.972),b*b);
  float w=mix(.42,.0004,smoothstep(.35,1.,L)); vec3 next=SP>.99?vec3(1.):mix(vec3(1.),vec3(93.,205.,211.)/255.,smoothstep(SP-w,SP+w,u.x));
  o=vec4(mix(c,next,smoothstep(.42,.97,L)),1.); }`;

  var gl, U = {}, ok = false, K1 = 1 / 228, K2 = 1.3 / 408, K3 = 0.00325, FSRC = 1300;
  var Z1 = FSRC * K1, ZB = FSRC * K2 - 0.5, Y = [220 * K1, 332 * K2, 342 * K3];
  // camera path: scroll position, distance. Slow at the doors, steady between them.
  var PATH = [[0, -Z1], [0.06, -Z1 + 0.12], [0.3, -1.75], [0.4, -0.35], [0.47, 0.3], [0.64, 1.0], [0.75, ZB - 1.25], [0.85, ZB - 0.2], [0.95, ZB + 0.16], [1, ZB + 0.2]];
  function path(p) { // smooth curve through the points, never backwards
    var n = PATH.length, i = 0; while (i < n - 2 && p > PATH[i + 1][0]) i++;
    function sl(k) { if (k <= 0 || k >= n - 1) return 0; var a = (PATH[k][1] - PATH[k - 1][1]) / (PATH[k][0] - PATH[k - 1][0]), b = (PATH[k + 1][1] - PATH[k][1]) / (PATH[k + 1][0] - PATH[k][0]); return 2 * a * b / (a + b); }
    var A = PATH[i], B = PATH[i + 1], h = B[0] - A[0], t = cl((p - A[0]) / h), t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * A[1] + (t3 - 2 * t2 + t) * h * sl(i) + (3 * t2 - 2 * t3) * B[1] + (t3 - t2) * h * sl(i + 1);
  }
  var budget = 1.5e6, slow = 0, count = 0;
  function size() {
    var w = stage.clientWidth, h = stage.clientHeight, d = Math.min(window.devicePixelRatio || 1, 1.5);
    d = Math.min(d, Math.sqrt(budget / (w * h))); var W = Math.round(w * d), H = Math.round(h * d);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; gl.viewport(0, 0, W, H); }
  }
  function pace(ms) { // keeps motion smooth: if frames run late, draw slightly fewer pixels
    if (ms > 200) return; count++; if (ms > 22) slow++;
    if (count >= 24) { if (slow > 9 && budget > 5e5) { budget *= 0.62; size(); render(cur); } count = slow = 0; }
  }
  function render(all) {
    if (!ok) return; var m = parts(all), p = m.q, drift = sm(0, 0.6, m.v); var W = cv.width, H = cv.height, s = Math.max(W / 1672, H / 941), z = path(p) + 0.5 * drift;
    var y = Y[0] + (Y[1] - Y[0]) * sm(-1, 0.6, z) + (Y[2] - Y[1]) * sm(ZB - 1, ZB + 0.2, z);
    var v = 430 + (400 - 430) * sm(-1.5, 0.6, z) + (380 - 400) * sm(ZB - 1, ZB + 0.2, z);
    gl.uniform2f(U.R, W, H); gl.uniform3f(U.C, -0.42 * drift, y, z); gl.uniform1f(U.L, cl((m.v - 0.03) / 0.52)); gl.uniform1f(U.SP, split); gl.uniform1f(U.F, FSRC * s); gl.uniform1f(U.PY, H / 2 + (470.5 - v) * s);
    gl.uniform1f(U.O1, sm(0.25, 0.385, p)); gl.uniform1f(U.O2, sm(0.665, 0.785, p)); if (m.v < 0.548) gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function start(done) {
    try { gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); } catch (e) { }
    if (!gl) return;
    function sh(t, src) { var x = gl.createShader(t); gl.shaderSource(x, src); gl.compileShader(x); gl.attachShader(pr, x); }
    var pr = gl.createProgram(); sh(gl.VERTEX_SHADER, VS); sh(gl.FRAGMENT_SHADER, FS); gl.linkProgram(pr);
    var par = gl.getExtension('KHR_parallel_shader_compile');
    (function wait() { if (par && !gl.getProgramParameter(pr, par.COMPLETION_STATUS_KHR)) { setTimeout(wait, 30); return; } if (gl.getProgramParameter(pr, gl.LINK_STATUS)) ready0(); })();
    function ready0() {
    gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    ['R', 'C', 'F', 'PY', 'O1', 'O2', 'L', 'SP'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
    var T = { B1: 'r1-bg', G1: 'r1-fg', D1: 'r1-door', B2: 'r2-bg', G2: 'r2-fg', B3: 'r3-bg', G3: 'r3-fg', GL: 'glass' }, n = 0, names = Object.keys(T);
    function put(i, im) {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(gl.getUniformLocation(pr, names[i]), i); if (im.close) im.close();
    }
    var ready = [], q = 0;
    function pump() { if (ready.length) { var r = ready.shift(); put(r[0], r[1]); if (++n === names.length) { ok = true; done(); return; } } if (n < names.length) { q = 1; requestAnimationFrame(pump); } }
    names.forEach(function (k, i) {
      fetch(base + T[k] + '.webp').then(function (r) { return r.blob(); }).then(function (b) { return createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); })
        .then(function (im) { ready.push([i, im]); if (!q) pump(); }).catch(function () { });
    });
    }
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); ok = false; sec.classList.remove('is-live'); });
  }

  /* ---------- scroll ---------- */
  var raf = 0, near = true, cur = -1, then = 0, span = 1, top = 0;
  function measure() { span = Math.max(1, sec.offsetHeight - stage.offsetHeight); TOT = Math.max(2, span / stage.offsetHeight); var nx = next && next.querySelector('.zd-help-stage'), w = stage.clientWidth; split = nx && w > 900 ? nx.offsetLeft / w : 1; stage.style.setProperty('--split', split < 1 ? nx.offsetLeft + 'px' : '100%'); top = sec.getBoundingClientRect().top + window.pageYOffset; }
  function tick(now) {
    raf = 0; now = now || performance.now(); var t = cl((window.pageYOffset - top) / span), ms = now - then, moving = then && ms < 200; then = now; if (cur < 0) cur = t;
    var d = t - cur; cur = Math.abs(d) < 0.0003 || reduce ? t : cur + d * (1 - Math.exp(-(moving ? ms : 16) / 55));
    ui(cur); if (!reduce && ok) { render(cur); if (moving) pace(ms); }
    if (cur !== t) kick(); else then = 0;
  }
  function kick() { if (!raf && near) raf = requestAnimationFrame(tick); }
  if (window.IntersectionObserver) new IntersectionObserver(function (es) { near = es[0].isIntersecting; kick(); }, { rootMargin: '200px 0px' }).observe(sec);
  window.addEventListener('scroll', kick, { passive: true });
  measure(); window.addEventListener('load', measure);
  window.addEventListener('resize', function () { measure(); if (ok) size(); kick(); if (ok) render(cur); }, { passive: true });
  sec._walk = function (p) { cur = p; ui(p); render(p); };
  if (reduce) sec.classList.add('is-still');
  else {
    var begun = false, go = function () { if (begun) return; begun = true; start(function () { size(); [0.2, 0.4, 0.6, 0.75, 1].forEach(render); render(Math.max(cur, 0)); sec.classList.add('is-live'); kick(); }); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { requestAnimationFrame(function () { setTimeout(go, 0); }); }); else requestAnimationFrame(function () { setTimeout(go, 0); });
  }
  tick();
})();
