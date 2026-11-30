(function heroGradient() {
  var canvas = document.getElementById('hero-bg');
  var gl = canvas && canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false });
  if (!gl) return;
  var vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var fs = 'precision highp float;\n'
    + 'uniform vec2 uRes;uniform float uTime;\n'
    + 'const vec3 C1=vec3(0.682,0.643,0.196);const vec3 C2=vec3(0.808,0.855,1.0);const vec3 C3=vec3(0.808,0.855,1.0);\n'
    + 'const float STRENGTH=1.7,DENSITY=1.1,FREQ=5.5,BRIGHT=1.3,REFL=0.1;\n'
    + 'vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}\n'
    + 'vec4 perm(vec4 x){return mod289(((x*34.)+1.)*x);}vec4 tis(vec4 r){return 1.79284291400159-0.85373472095314*r;}\n'
    + 'float snoise(vec3 v){const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);\n'
    + 'vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;\n'
    + 'vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;\n'
    + 'i=mod289(i);vec4 p=perm(perm(perm(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));\n'
    + 'float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);\n'
    + 'vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);\n'
    + 'vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;\n'
    + 'vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);\n'
    + 'vec4 nr=tis(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=nr.x;p1*=nr.y;p2*=nr.z;p3*=nr.w;\n'
    + 'vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;\n'
    + 'return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}\n'
    + 'float height(vec2 q,float t){\n'
    + '  float n=snoise(vec3(q*DENSITY*0.38,t));\n'
    + '  return n*STRENGTH*0.11+sin(q.x*FREQ*0.16+n*1.6+t*1.5)*0.06;}\n'
    + 'void main(){\n'
    + '  vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y;\n'
    + '  float a=radians(50.);mat2 rz=mat2(cos(a),-sin(a),sin(a),cos(a));\n'
    + '  vec2 q=rz*(uv*3.36)+vec2(1.4,0.)+vec2(0.,uv.x*0.17);\n'
    + '  float t=uTime*0.6;\n'
    + '  float h=height(q,t);\n'
    + '  float e=0.02;vec3 nrm=normalize(vec3(-(height(q+vec2(e,0.),t)-h)/e,-(height(q+vec2(0.,e),t)-h)/e,2.2));\n'
    + '  float g=q.y*0.34+h;\n'
    + '  vec3 col=mix(C1,C2,smoothstep(-0.75,0.12,g));\n'
    + '  col=mix(col,C3,smoothstep(0.18,0.95,g));\n'
    + '  vec3 L=normalize(vec3(-0.4,0.6,0.8));\n'
    + '  float diff=0.72+0.38*max(dot(nrm,L),0.);\n'
    + '  float spec=pow(max(dot(reflect(-L,nrm),vec3(0.,0.,1.)),0.),24.)*REFL*3.;\n'
    + '  col=col*diff*BRIGHT+spec;\n'
    + '  gl_FragColor=vec4(clamp(col,0.,1.),1.);}';
  var sh = function(type, src) { var o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null; };
  var v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs);
  if (!v || !f) return;
  var prog = gl.createProgram(); gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var uRes = gl.getUniformLocation(prog, 'uRes'), uTime = gl.getUniformLocation(prog, 'uTime');
  var PD = 0.8;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  var resize = function() {
    var w = Math.max(1, Math.round(canvas.clientWidth * PD)), h = Math.max(1, Math.round(canvas.clientHeight * PD));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
  };
  var visible = true, lastFrame = 0, t0 = performance.now(), raf = 0;
  var frame = function(now) {
    raf = 0;
    if (now - lastFrame >= 33) {
      lastFrame = now; resize();
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, reduce.matches ? 12.0 : (now - t0) / 1000);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    if (visible && !reduce.matches && !document.hidden) raf = requestAnimationFrame(frame);
  };
  var kick = function() { if (!raf) raf = requestAnimationFrame(frame); };
  if ('IntersectionObserver' in window) new IntersectionObserver(function(entries) { visible = entries[0].isIntersecting; if (visible) kick(); }).observe(canvas);
  document.addEventListener('visibilitychange', kick);
  if (reduce.addEventListener) reduce.addEventListener('change', kick);
  addEventListener('resize', function() { lastFrame = 0; kick(); });
  kick();
})();
