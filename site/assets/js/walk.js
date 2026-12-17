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

  /* ---------- timeline ---------- */
  var STOP = [0, 0.3, 0.72, 1];
  var TAIL = 0.9, next = document.querySelector('.zd-help'), shade = sec.querySelector('.zd-walk-shade'), rail = sec.querySelector('.zd-walk-steps'), TOT = 4.6;
  var first = sec.querySelector('.zd-walk-first');
  var hits = [].slice.call(sec.querySelectorAll('.zd-hit')).map(function (a) { return { el: a, i: +a.getAttribute('data-i'), r: a.getAttribute('data-r').split(',').map(Number), on: null }; });
  function parts(p) { var u = p * TOT, B = TOT - TAIL; return { q: Math.min(1, u / B), v: reduce ? 0 : Math.max(0, u - B) }; }
  function ui(all) {
    var m = parts(all), p = m.q, v = m.v, gone = sm(0.02, 0.2, v), i;
    if (!reduce && next) {
      // first the colours of the two places mix, then the words arrive
      var n = sm(0.12, 0.58, v), c2 = sm(0.38, 0.8, v), lit = c2 > 0.995; next.style.opacity = n > 0.995 ? '' : n.toFixed(3); next.style.setProperty('--c', c2.toFixed(3)); next.style.pointerEvents = c2 < 0.6 ? 'none' : '';
      if (next.classList.contains('is-merging') === lit) { next.classList.toggle('is-merging', !lit); if (lit) next.dispatchEvent(new Event('zd-lit')); }
    }
    shade.style.opacity = rail.style.opacity = (1 - gone).toFixed(3);
    var cur = p < STOP[1] ? 0 : p < STOP[2] ? 1 : 2;
    for (i = 0; i < marks.length; i++) {
      marks[i].classList.toggle('is-on', i === cur);
      marks[i].style.setProperty('--f', cl((p - STOP[i]) / (STOP[i + 1] - STOP[i])).toFixed(3));
    }
    if (reduce) return;
    // the printed buttons are real links: keep each one exactly over its place on the banner
    var c = view(m, stage.clientWidth, stage.clientHeight);
    if (!ok && first) { var N0 = SET.N[0], k0 = c.f / (N0[1] - c.z); first.style.transform = 'translate(' + (stage.clientWidth / 2 + (N0[0] - 0.6 - c.x) * k0).toFixed(1) + 'px,' + (c.py - (1.78 - c.y) * k0).toFixed(1) + 'px)'; first.style.width = (1.2 * k0).toFixed(1) + 'px'; first.style.opacity = 1; }
    hits.forEach(function (k) {
      var N = SET.N[k.i], d = N[1] - c.z, on = d > 1 && d < SET.d + 0.9 && (k.i === 0 || c.z > SET.N[k.i - 1][1]) && v < 0.15;
      if (on !== k.on) { k.on = on; k.el.style.display = on ? 'block' : 'none'; } if (!on) return;
      function at(u, w) { var a = (u - 0.5) * 1.2, x = N[0] + a * Math.cos(N[2]) - c.x, z = N[1] + a * Math.sin(N[2]) - c.z, y = (1 - w) * 1.78 - c.y; return [stage.clientWidth / 2 + x / z * c.f, c.py - y / z * c.f]; }
      var A = at(k.r[0], k.r[1]), B = at(k.r[2], k.r[3]); k.el.style.transform = 'translate(' + A[0].toFixed(1) + 'px,' + A[1].toFixed(1) + 'px)'; k.el.style.width = (B[0] - A[0]).toFixed(1) + 'px'; k.el.style.height = (B[1] - A[1]).toFixed(1) + 'px';
    });
  }

  /* ---------- the rooms ---------- */
  var VS = '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var FS = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 R; uniform vec3 C; uniform float F,PY,O1,O2,L; uniform vec3 N1,N2,N3; uniform sampler2D B1,G1,D1,B2,G2,B3,G3,GL,S1,S2,S3;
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
// printed banner on its own stand: N = x, z, turn
const vec2 BN=vec2(1.2,1.78);
vec4 banner(sampler2D t,vec3 ro,vec3 rd,vec3 N,out float y){
  vec2 c=N.xy,dir=vec2(cos(N.z),sin(N.z)),q=ro.xz-c; float den=rd.x*dir.y-rd.z*dir.x,s=-(q.x*dir.y-q.y*dir.x)/den; y=9.;
  if(s<.06) return vec4(0.); vec3 h=ro+rd*s; vec2 u=vec2(dot(h.xz-c,dir)/BN.x+.5,1.-h.y/BN.y); if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) return vec4(0.);
  y=h.y; vec4 k=textureLod(t,u,max(0.,log2(1000.*s/F)-.35)+L*4.6); k.rgb*=mix(1.,.93,u.x)*mix(.94,1.,smoothstep(0.,.5,h.y)); return vec4(k.rgb*k.a,k.a); }
// its shadow and soft reflection on the wooden floor
vec3 ground(vec3 c,sampler2D t,vec3 h,vec3 rd,vec3 N){
  vec2 dir=vec2(cos(N.z),sin(N.z)),q=h.xz-N.xy; float a=dot(q,dir),b=q.y*dir.x-q.x*dir.y,dx=max(abs(a)-.5,0.);
  c*=1.-.62*exp(-length(vec2(dx,b))*13.); float f=b>0.?b:-b*2.4; vec2 w=vec2(max(abs(a-f*.45)-.5,0.),0.); c*=1.-.26*exp(-w.x*7.)*exp(-f*1.5);
  float y; vec4 m=banner(t,vec3(h.x,0.,h.z),vec3(rd.x,-rd.y,rd.z),N,y); if(y<9.) c=mix(c,m.rgb+c*(1.-m.a),.16*exp(-y*1.5)); return c; }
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
  vec2 f=FC; vec3 rd=vec3((f.x-R.x*.5)/F,(f.y-PY)/F,1.); vec3 ro=C; vec4 A=vec4(0.); int s; float t,by; vec3 h;
  // reception
  if(ro.z<0.){
    over(A,banner(S1,ro,rd,N1,by));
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
      else { c=bgTex(B1,h,E1,P1,t); if(s==2&&rd.y<0.) c=ground(c,S1,h,rd,N1); }
      over(A,vec4(c,1.)); }
    if(A.a>.995){ o=vec4(A.rgb,1.); return; }
  }
  // oak lining of the first doorway
  if(ro.z<T){ float tz=(T-ro.z)/rd.z; vec3 j=ro+rd*tz; if(!inD1(j.xy)&&ro.z<T){ float nx=rd.x>0.?(99.*K1-ro.x)/rd.x:(-99.*K1-ro.x)/rd.x, ny=rd.y>0.?(437.*K1-ro.y)/rd.y:(3.*K1-ro.y)/rd.y; bool fl=ny<nx&&rd.y<0.;
      if(!(fl)){ float sh=ny<nx?.62:(rd.x>0.?.92:.74); vec3 q=ro+rd*min(nx,ny); vec3 c=vec3(.80,.63,.45)*sh*(.97+.03*sin(q.y*9.+sin(q.z*70.)*.6)); over(A,vec4(c,1.)); o=vec4(A.rgb,1.); return; } } }
  // consultation
  if(ro.z<ZB){
    over(A,banner(S2,ro,rd,N2,by));
    over(A,cut(G2,ro,rd,E2,P2,vec3(0.,-.4,ZB-Z2*.29),vec3(9.,3.,ZB-Z2*.29+.001),vec4(1090.,400.,1672.,941.)));
    t=room(ro,rd,-576.*K2,567.*K2,352.*K2+E2.y,ZB,s); h=ro+rd*t;
    if(s==0&&inD2(h.xy)){
      float sl=O2*386.*K2; vec3 g=vec3(h.x-sl,h.y,0.);
      if(g.x>-190.*K2){ vec2 w=vec2(836.+g.x/K2,732.-g.y/K2); vec4 k=textureLod(B2,w/S,lod(Z2,t)); float hb=smoothstep(654.,656.,w.x)*(1.-smoothstep(668.5,670.5,w.x))*smoothstep(383.,385.,w.y)*(1.-smoothstep(539.,541.,w.y));
        vec3 c=milk(ro,rd); float ed=1.-smoothstep(0.,.012,min(g.x+190.*K2,abs(196.*K2-g.x))); c=mix(c,vec3(.50,.66,.66),ed*.7); c+=.05*smoothstep(.25,0.,abs(fract((w.x+w.y*.6)/620.)-.5));
        over(A,vec4(mix(c,k.rgb,hb),1.)); }
    } else { vec3 c; if(s==0) c=textureLod(B2,vec2(836.+h.x/K2,732.-h.y/K2)/S,lod(Z2,t)).rgb; else { c=bgTex(B2,h,E2,P2,t); if(s==2&&rd.y<0.) c=ground(c,S2,h,rd,N2); } over(A,vec4(c,1.)); }
    if(A.a>.995){ o=vec4(A.rgb,1.); return; }
  }
  if(ro.z<ZB+T){ float tz=(ZB+T-ro.z)/rd.z; vec3 j=ro+rd*tz; if(!inD2(j.xy)){ float nx=rd.x>0.?(196.*K2-ro.x)/rd.x:(-190.*K2-ro.x)/rd.x, ny=rd.y>0.?(610.*K2-ro.y)/rd.y:(10.*K2-ro.y)/rd.y; bool fl=ny<nx&&rd.y<0.;
      if(!fl){ float sh=ny<nx?.66:(rd.x>0.?1.:.78); over(A,vec4(vec3(.74,.60,.41)*sh,1.)); o=vec4(A.rgb,1.); return; } } }
  // treatment room
  over(A,banner(S3,ro,rd,N3,by));
  over(A,cut(G3,ro,rd,E3,P3,vec3(-9.,-.6,ZC-Z3*.27),vec3(9.,4.,ZC-Z3*.27+.001),vec4(640.,90.,1290.,925.)));
  t=room(ro,rd,-486.*K3,564.*K3,337.*K3+E3.y,ZC,s); h=ro+rd*t;
  vec3 c=s==0?textureLod(B3,vec2(836.+h.x/K3,722.-h.y/K3)/S,lod(Z3,t)).rgb:bgTex(B3,h,E3,P3,t); if(s==2&&rd.y<0.) c=ground(c,S3,h,rd,N3); over(A,vec4(c,1.));
  o=vec4(A.rgb,1.); }
// at the end the room softens into its own colours, with a little more daylight
void main(){ FC=gl_FragCoord.xy; scene(); if(L<=0.) return;
  if(L>.12){ float r=exp2(L*4.6)*.62*F/FS; vec3 c=o.rgb; vec2 g=vec2(r,r*.45); for(int k=0;k<4;k++){ FC=gl_FragCoord.xy+g; g=vec2(-g.y,g.x); scene(); c+=o.rgb; } o.rgb=c/5.; }
  vec2 u=gl_FragCoord.xy/R; float d=length(u-vec2(.06,.66)); o.rgb=mix(o.rgb,1.-(1.-o.rgb)*(1.-.45*smoothstep(1.3,0.,d)),L); }`;

  var gl, U = {}, ok = false, K1 = 1 / 228, K2 = 1.3 / 408, K3 = 0.00325, FSRC = 1300;
  var Z1 = FSRC * K1, ZB = FSRC * K2 - 0.5, Y = [220 * K1, 332 * K2, 342 * K3];
  /* Where the banners stand and how the camera walks past them. Worked out from the screen shape,
     so each banner is fully readable, below the menu, on a wide monitor or a phone. */
  var SET = null;
  function setup() {
    var w = stage.clientWidth, h = stage.clientHeight, s = Math.max(w / 1672, h / 941), f = FSRC * s, hw = w / 2 / f, small = w <= 900, py = h / 2 - 36 * s, yaw = small ? 0 : 0.1;
    var d = Math.max(0.83 * f / Math.max(60, py - (small ? 92 : 90)), 1.0 * f / Math.max(60, h - (small ? 92 : 14) - py), 1.26 / (2 * hw)); d = Math.min(4.1, Math.max(2.5, d));
    var sx = -Math.min(Math.max(0, hw - 0.6 / d - 0.05), 0.34), x1 = small ? -0.95 : Math.max(-1.2, sx * d), c1 = x1 - sx * d;
    var z3 = 6.05 - d, n2 = Math.min(2.7, z3 - 0.5), z2 = n2 - d, c2 = sx > -0.15 ? -0.2 : 0, x2 = Math.max(-1.2, sx * d + c2), c3 = Math.max(-0.4, Math.min(0.4, -0.98 - sx * d)), x3 = Math.max(-0.98, c3 + sx * d), n1 = -Z1 + d;
    SET = { d: d, N: [[x1, n1, yaw], [x2, n2, yaw], [x3, 6.05, yaw]],
      Z: [[0, -Z1], [0.05, -Z1 + 0.12], [0.2, n1 + 0.25], [0.32, z2 - 0.3], [0.47, z2 + 0.3], [0.63, n2 + 0.05], [0.76, z3 - 0.25], [0.93, z3 + 0.22], [1, z3 + 0.26]],
      X: [[0, c1], [0.05, c1], [0.15, Math.max(c1, x1 + 0.74)], [0.3, c2], [0.47, c2], [0.6, Math.max(c2, x2 + 0.76)], [0.74, c3], [1, c3]] };
  }
  function along(P, p) { // smooth curve through the points, without overshoot
    var n = P.length, i = 0; while (i < n - 2 && p > P[i + 1][0]) i++;
    function sl(k) { if (k <= 0 || k >= n - 1) return 0; var a = (P[k][1] - P[k - 1][1]) / (P[k][0] - P[k - 1][0]), b = (P[k + 1][1] - P[k][1]) / (P[k + 1][0] - P[k][0]); return a * b <= 0 ? 0 : 2 * a * b / (a + b); }
    var A = P[i], B = P[i + 1], h = B[0] - A[0], t = cl((p - A[0]) / h), t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * A[1] + (t3 - 2 * t2 + t) * h * sl(i) + (3 * t2 - 2 * t3) * B[1] + (t3 - t2) * h * sl(i + 1);
  }
  function view(m, W, H) { // camera for this moment, in pixels of a W x H picture
    var s = Math.max(W / 1672, H / 941), z = along(SET.Z, m.q) + 0.35 * sm(0, 0.7, m.v), x = along(SET.X, m.q);
    var y = Y[0] + (Y[1] - Y[0]) * sm(-1, 0.6, z) + (Y[2] - Y[1]) * sm(ZB - 1, ZB + 0.2, z), v = 430 - 30 * sm(-1.5, 0.6, z) - 20 * sm(ZB - 1, ZB + 0.2, z);
    return { x: x, y: y, z: z, f: FSRC * s, py: H / 2 - (470.5 - v) * s };
  }
  var budget = 1.5e6, slow = 0, count = 0;
  var sharp = false, soft = 1, rest = 0;
  function size() { // lighter while moving, full sharpness when the page is still
    var w = stage.clientWidth, h = stage.clientHeight, d = Math.min(window.devicePixelRatio || 1, sharp ? 2 : 1.5);
    d = Math.min(d, Math.sqrt((sharp ? 5.2e6 : budget) / (w * h))); d *= soft; var W = Math.round(w * d), H = Math.round(h * d);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; gl.viewport(0, 0, W, H); }
  }
  function settle() { clearTimeout(rest); if (budget < 1.5e6) return; rest = setTimeout(function () { if (!ok || raf || parts(cur).v > 0.1) return; sharp = true; size(); render(cur); }, 140); }
  function pace(ms) { // keeps motion smooth: if frames run late, draw slightly fewer pixels
    if (ms > 200) return; count++; if (ms > 22) slow++;
    if (count >= 24) { if (slow > 9 && budget > 5e5) { budget *= 0.62; size(); render(cur); } count = slow = 0; }
  }
  function render(all) {
    if (!ok) return; var m = parts(all); if (m.v > 0.62) return; var hz = m.v > 0.14 ? 0.5 : 1; if (hz !== soft) { soft = hz; size(); } var W = cv.width, H = cv.height, c = view(m, W, H), p = m.q;
    gl.uniform2f(U.R, W, H); gl.uniform3f(U.C, c.x, c.y, c.z); gl.uniform1f(U.L, sm(0, 0.36, m.v)); gl.uniform1f(U.F, c.f); gl.uniform1f(U.PY, H - c.py);
    for (var i = 0; i < 3; i++) gl.uniform3fv(U['N' + (i + 1)], SET.N[i]);
    gl.uniform1f(U.O1, sm(0.15, 0.31, p)); gl.uniform1f(U.O2, sm(0.53, 0.7, p)); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function flat() { sec.classList.remove('is-live', 'is-gl'); sec.classList.add('is-flat'); } // plain picture with a normal text card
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
    ['R', 'C', 'F', 'PY', 'O1', 'O2', 'L', 'N1', 'N2', 'N3'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
    var T = { B1: 'r1-bg', G1: 'r1-fg', D1: 'r1-door', B2: 'r2-bg', G2: 'r2-fg', B3: 'r3-bg', G3: 'r3-fg', GL: 'glass', S1: 'stand1', S2: 'stand2', S3: 'stand3' }, n = 0, names = Object.keys(T);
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
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); ok = false; flat(); });
  }

  /* ---------- scroll ---------- */
  var raf = 0, near = true, cur = -1, then = 0, span = 1, top = 0;
  function measure() { span = Math.max(1, sec.offsetHeight - stage.offsetHeight); TOT = Math.max(2, span / stage.offsetHeight); top = sec.getBoundingClientRect().top + window.pageYOffset; setup(); }
  function tick(now) {
    raf = 0; now = now || performance.now(); var t = cl((window.pageYOffset - top) / span), ms = now - then, moving = then && ms < 200; then = now; if (cur < 0) cur = t;
    var d = t - cur; cur = Math.abs(d) < 0.0003 || reduce ? t : cur + d * (1 - Math.exp(-(moving ? ms : 16) / 55));
    if (sharp && cur !== t) { sharp = false; size(); }
    ui(cur); if (!reduce && ok && !(sharp && cur === t)) { render(cur); if (moving) pace(ms); }
    if (cur !== t) kick(); else { then = 0; if (ok && !sharp) settle(); }
  }
  function kick() { if (!raf && near) raf = requestAnimationFrame(tick); }
  if (window.IntersectionObserver) new IntersectionObserver(function (es) { near = es[0].isIntersecting; kick(); }, { rootMargin: '200px 0px' }).observe(sec);
  window.addEventListener('scroll', kick, { passive: true });
  measure(); window.addEventListener('load', measure);
  window.addEventListener('resize', function () { measure(); if (ok) size(); kick(); if (ok) render(cur); }, { passive: true });
  sec._walk = function (p) { cur = p; ui(p); render(p); }; sec._set = function () { return SET; };
  if (reduce) { flat(); sec.classList.add('is-still'); }
  else {
    var begun = false, go = function () { if (begun) return; begun = true; start(function () { size(); [0.15, 0.35, 0.5, 0.65, 0.78].forEach(render); render(Math.max(cur, 0)); sec.classList.add('is-live'); kick(); }); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { requestAnimationFrame(function () { setTimeout(go, 0); }); }); else requestAnimationFrame(function () { setTimeout(go, 0); });
  }
  tick();
})();
