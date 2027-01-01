(() => {
  const canvas = document.querySelector('#shoreline');
  const backing = document.querySelector('#shoreline-paint');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const context = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true });
  const driver = context?.getExtension('WEBGL_debug_renderer_info');
  const renderer = driver && context.getParameter(driver.UNMASKED_RENDERER_WEBGL);
  let gl = /swiftshader|llvmpipe|software/i.test(renderer || '') ? null : context;
  const marks = [];
  const springs = [];
  let seed = 39409;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const between = (a, b) => a + (b - a) * rand();
  const pick = colors => colors[Math.floor(rand() * colors.length)];
  const TAU = Math.PI * 2;
  const W = 840, H = 590;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const color = hex => [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

  function stroke(x, y, w, h, angle, ink, alpha = 1, kind = 0, group = 0) {
    marks.push({ x, y, w, h, angle, ink, alpha, kind, group, seed: rand() });
  }

  const sea = ['4f6d73', '577c80', '6b8e87', '88a09a', 'adc0ae', 'c1c6ad', '77878a', '8ea1a0'];
  const gold = ['d2ba86', 'd9c395', 'e5d4a6', 'b2a988', 'eddab2'];
  const distance = ['99a5a3', '829195', 'a0a7a2', 'b8b6aa', '8b969a', 'a9a7a5'];
  const stone = ['4f5045', '73705c', '928970', 'ada489', 'c4b699', '605e52', '8d9381'];
  const greens = ['354741', '4c5c48', '617153', '7e8663', '95936b', 'af9e71', '6e7756'];

  function waterSpan(z) {
    return 344 * Math.pow(Math.max(.01, 1 - ((z - .34) / .72) ** 2), .52);
  }

  for (let y = 317; y <= 483; y += 7) {
    const z = clamp((y - 319) / 163, 0, 1);
    const span = waterSpan(z);
    for (let offset = -span; offset <= span; offset += 18) {
      const u = offset / span, x = 394 + z * 22 + offset + between(-5, 5);
      const fade = clamp((1 - Math.abs(u)) * 5, 0, 1) * clamp((1 - z) * 5, 0, 1);
      const reflection = Math.abs(x - (275 + 69 * z)) < between(24, 49 + z * 32);
      stroke(x, y + between(-2.5, 2.5), between(49, 68), between(15, 23), between(-.07, .07),
        pick(reflection ? ['d9c49b', 'd9cba3', 'cbb98f'] : ['a2b3af', '93aca9', '8ea5a5', 'a3b1a8']),
        fade * between(.82, 1), 4);
    }
  }

  for (let i = 0; i < 1430; i++) {
    const z = rand(), y = 319 + z * 163;
    const u = between(-1, 1);
    const span = waterSpan(z);
    const x = 394 + z * 22 + u * span;
    const fade = clamp((1 - Math.abs(u)) * 5.5, 0, 1) * clamp((1 - z) * 6, 0, 1);
    const lit = Math.abs(x - (275 + 69 * z)) < between(17, 52 + z * 40);
    stroke(x, y, between(5, 42) * (.65 + z), between(2.5, 9.5) * (.76 + z),
      between(-.09, .09), pick(lit ? gold : sea), fade * between(.3, .88), 1);
  }
  for (let i = 0; i < 205; i++) {
    const x = between(131, 677), u = (x - 131) / 546;
    const hill = 304 - Math.sin(u * 7) * 7 - Math.sin(u * 21) * 3;
    stroke(x, hill + between(-7, 13), between(5, 25), between(2, 11), between(-.64, .24),
      pick(distance), Math.sin(u * Math.PI) * between(.33, .86));
  }

  function cupola(x, y, w, h, tint) {
    for (let i = 0; i < 39; i++) {
      const u = between(-1, 1), ceiling = Math.sqrt(1 - u * u) * h;
      const depth = i < 18 ? ceiling : ceiling * rand();
      stroke(x + u * w, y - depth * .5, 4 + depth, between(2, 4.8), -1.51, tint, between(.43, .8));
    }
    stroke(x, y - h - 3, 8, 1.9, -1.56, tint, .84);
  }
  cupola(301, 303, 22, 23, '778789');
  cupola(273, 306, 11, 13, '8b9698');
  cupola(328, 306, 12, 15, '8b9698');
  for (const [x, y] of [[261, 268], [282, 256], [320, 257], [346, 271]]) {
    stroke(x, (y + 310) / 2, 310 - y, 3.5, -1.56, '778789', .76);
    stroke(x, y + 11, 5, 2, 0, '7d8989', .74);
  }
  for (let i = 0; i < 22; i++) {
    const u = between(-1, 1);
    stroke(498 + u * 6, 288, between(24, 36), between(2, 4), -1.55, pick(distance), .8);
  }
  for (let i = 0; i < 9; i++) stroke(498 + (i - 4) * 2, 271 + Math.abs(i - 4), 18 - Math.abs(i - 4) * 2, 3, -1.57, '778789', .83);
  for (let i = 0; i < 108; i++) stroke(between(144, 618), between(307, 323), between(4, 28), between(1.5, 5), between(-.08, .08),
    pick(['d0cbbb', 'c3c0ae', 'b3b7a9', 'a6ada2']), between(.18, .67));

  function bankRidge(u) {
    return 432 - 41 * u + 8 * Math.sin(u * 7) + 3 * Math.cos(u * 24);
  }
  for (let u = .04; u < 1; u += .052) {
    const taper = Math.sin(u * Math.PI) ** .62;
    for (let v = .13; v < 1; v += .24) {
      stroke(488 + u * 255 + between(-3, 3), bankRidge(u) + v * 43 * taper,
        between(29, 46) * (.55 + taper * .45), between(11, 17), between(-.4, .06),
        pick(v < .36 ? ['9d997c', 'a49b80', '999681'] : ['767564', '87826d', '948b73']), taper * .96);
    }
  }
  for (let i = 0; i < 460; i++) {
    const u = rand(), x = 488 + u * 255, taper = Math.sin(u * Math.PI) ** .62;
    const ridge = bankRidge(u);
    const v = rand(), y = ridge + v * 45 * taper;
    const palette = v < .28 ? stone.slice(2, 5) : stone;
    stroke(x, y, between(5, 40) * (.38 + taper), between(3, 16), between(-.65, .17),
      pick(palette), between(.35, .92) * clamp(taper * 2.8, 0, 1));
  }
  for (let i = 0; i < 78; i++) {
    const u = rand(), x = 490 + u * 249;
    stroke(x, 449 - 32 * u + 8 * Math.sin(u * 6), between(4, 27), between(1, 4), between(-.08, .1),
      pick(['a7b1a0', 'bec1aa', 'd8d0b0', '8a9e95']), between(.4, .88) * Math.sin(u * Math.PI), 1);
  }

  function limb(points, width) {
    for (let j = 1; j < points.length; j++) {
      const [x, y] = points[j - 1], [nx, ny] = points[j];
      const dx = nx - x, dy = ny - y, angle = Math.atan2(dy, dx);
      for (let i = 0; i < 24; i++) {
        const u = between(.04, .97), across = between(-1, 1);
        const spread = width * (1 - (j - 1 + u) / points.length) * across;
        stroke(x + dx * u + Math.sin(angle) * spread, y + dy * u - Math.cos(angle) * spread,
          Math.hypot(dx, dy) * between(.26, .49), between(2, 5.4), angle + between(-.11, .11),
          pick(across > .25 ? ['a59a79', 'b8a884', '807a62'] : ['53564b', '625e50', '73735d']), between(.65, .97), 5);
      }
    }
  }
  limb([[669, 427], [663, 391], [654, 352], [631, 307], [603, 273], [575, 248]], 9);
  limb([[649, 345], [659, 308], [680, 277], [713, 252]], 5);
  limb([[627, 301], [602, 287], [564, 281], [537, 263]], 4);
  limb([[658, 367], [688, 344], [714, 322]], 4);
  limb([[721, 407], [719, 352], [724, 294]], 4);

  function spray(x, y, rx, ry, tilt, count, palette = greens) {
    const group = springs.length;
    springs.push({ x, y, rx, ry, tilt, dx: 0, dy: 0, vx: 0, vy: 0 });
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4, r = .83 * Math.sqrt(i / 16);
      const u = Math.cos(a) * r, v = Math.sin(a) * r;
      stroke(x + u * rx, y + v * ry + u * rx * tilt, 7 + rx * .68, 4 + ry * .62,
        tilt + between(-.4, .4), palette[v > 0 ? 1 : 2], between(.89, 1), 2, group);
    }
    for (let i = 0; i < count; i++) {
      const a = between(0, TAU), r = Math.sqrt(rand());
      const u = Math.cos(a) * r, v = Math.sin(a) * r;
      const ink = palette[clamp(Math.floor(2.8 - v * 2.2 + between(-2.6, 2.7)), 0, palette.length - 1)];
      stroke(x + u * rx, y + v * ry + u * rx * tilt, between(5, 21), between(2.8, 9.5),
        tilt + between(-1.35, .9), ink, between(.57, .96), 2, group);
    }
  }
  for (const [x, y, rx, ry, tilt, n] of [
    [543, 267, 23, 10, .15, 56], [567, 276, 29, 11, .17, 66],
    [551, 253, 25, 11, -.13, 61], [579, 245, 30, 13, -.23, 79],
    [600, 258, 32, 13, .13, 81], [612, 231, 31, 13, -.16, 77],
    [643, 238, 34, 14, .07, 88], [660, 251, 29, 12, .18, 64],
    [675, 229, 28, 12, .10, 69], [699, 250, 24, 12, -.22, 66],
    [713, 240, 19, 8, -.08, 48], [704, 321, 20, 9, -.19, 45],
    [718, 308, 17, 8, -.12, 47],
  ]) spray(x, y, rx, ry, tilt, n);
  for (let i = 0; i < 11; i++) {
    const u = i / 11;
    spray(724 - 6 * u, 279 + u * 119, 3 + Math.sin(u * Math.PI) * 10, 7 + u * 4,
      -.32, 23, ['304641', '435c50', '536b55', '698068', '829178', '8b9877']);
  }
  for (const [x, y] of [[529, 432], [550, 428], [589, 426], [613, 416], [700, 407], [741, 401]]) spray(x, y, 13, 4, -.2, 15);

  for (const [x, y, s] of [[396, 242, 1], [429, 230, .76]]) {
    stroke(x - 4 * s, y, 10 * s, 1.6 * s, .28, '7c8988', .74, 3);
    stroke(x + 4 * s, y - s, 10 * s, 1.6 * s, -.43, '7c8988', .74, 3);
  }

  const vertex = `#version 300 es
  precision highp float;
  layout(location=0) in vec4 pose;
  layout(location=1) in vec4 pigment;
  layout(location=2) in vec4 traits;
  uniform vec2 viewport;
  uniform vec3 view;
  uniform float time;
  uniform float reveal;
  uniform sampler2D field;
  out vec2 uv;
  flat out vec4 ink;
  flat out vec2 bristle;
  void main(){
    vec2 quad=vec2(gl_VertexID==1||gl_VertexID==3?1.:-1., gl_VertexID>=2?1.:-1.);
    vec2 p=pose.xy; float a=traits.x, kind=traits.y, s=traits.z, id=traits.w;
    float w=pose.z,h=pose.w,light=1.,fade=1.;
    if(kind==1.){
      // water: slow swell, mostly carried by light rather than movement
      float d=clamp((p.y-310.)/175.,0.,1.);
      float phase=p.y*.115+p.x*.023;
      float t=time*.95;
      float wave=sin(phase-t)+.38*sin(p.x*.058-p.y*.18+t*1.27);
      p+=vec2(cos(phase-t)*1.1, wave*(.35+.9*d));
      w*=1.+.045*wave; light+=.11*wave;
    }else if(kind==2.||kind==5.){
      // canopy and limbs share one gust, growing with height, so the tree sways as a whole
      vec4 twig=texelFetch(field,ivec2(int(id),0),0);
      vec2 base=kind==2.?twig.zw:p;
      vec2 d=kind==2.?twig.xy:vec2(0.);
      float lever=clamp((445.-base.y)/195.,0.,1.); lever*=lever;
      float gust=sin(time*.85-base.x*.011)+.35*sin(time*1.9-base.x*.017+base.y*.01);
      p+=d+vec2(gust*2.6,gust*.35)*lever;
      if(kind==2.){
        p+=vec2(sin(time*1.3+s*23.),cos(time*1.1+s*19.))*.18;
        a+=gust*.03*lever+d.x*.01; light+=gust*.05*lever;
      }
    }else if(kind==3.){
      // birds glide one way across the sky, fade at the ends and flap
      float bird=step(412.,p.x);
      float cyc=mod(time*11.+bird*160.+120.,760.);
      p.x+=cyc-330.;
      p.y+=sin(time*.7+bird*2.)*4.-cyc*.03;
      fade=smoothstep(0.,80.,cyc)*(1.-smoothstep(640.,760.,cyc));
      float flap=sin(time*(6.5+bird)+bird*1.7);
      a+=(a>0.?-1.:1.)*flap*.32;
    }
    // intro: strokes are laid down in painting order (ground, sea, shore, limbs, leaves, birds)
    float order=kind==4.?0.:kind==1.?.12:kind==0.?.38:kind==5.?.6:kind==2.?.82:1.05;
    float begin=order+s*.42;
    float shown=smoothstep(begin,begin+.38,reveal);
    fade*=shown; w*=mix(.35,1.,shown);
    vec2 local=quad*vec2(w,h)*.5;
    p+=mat2(cos(a),sin(a),-sin(a),cos(a))*local;
    vec2 pixel=view.xy+p*view.z;
    gl_Position=vec4(pixel/viewport*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    uv=quad*.5+.5; ink=vec4(pigment.rgb*light,pigment.a*fade); bristle=vec2(s,kind);
  }`;

  const fragment = `#version 300 es
  precision highp float;
  uniform sampler2D atlas;
  in vec2 uv;
  flat in vec4 ink;
  flat in vec2 bristle;
  out vec4 outColor;
  void main(){
    float lane=floor(bristle.x*8.);
    float bow=(uv.x-.5)*(uv.x-.5)*(bristle.x-.5)*.36;
    vec2 brush=vec2(uv.x,(clamp(uv.y+bow,0.,1.)*31.+.5+lane*32.)/256.);
    vec2 paint=texture(atlas,brush).rg;
    float opacity=paint.r*ink.a;
    if(opacity<.022) discard;
    vec3 color=ink.rgb*(.89+.24*paint.g)+vec3(.064,.05,.033)*paint.g*paint.g;
    outColor=vec4(color*opacity,opacity);
  }`;

  function makeBrushes() {
    const bytes = new Uint8Array(96 * 256 * 2);
    for (let k = 0; k < 8; k++) {
      for (let y = 0; y < 32; y++) {
        const bristle = between(.38, 1), start = between(.02, .15), end = between(.76, 1);
        for (let x = 0; x < 96; x++) {
          const u = x / 95, v = (y + .5) / 16 - 1;
          const lip = .89 * Math.pow(Math.sin(Math.PI * u), .43) + .085 * Math.sin(u * 23 + k);
          const edge = Math.min((lip - Math.abs(v)) * 8, (u - start) * 19, (end - u) * 13);
          const gap = bristle < .63 && u > .39 && k % 3 ? between(.14, .7) : between(.68, 1);
          const i = ((k * 32 + y) * 96 + x) * 2;
          bytes[i] = clamp(edge, 0, 1) * gap * 255;
          bytes[i + 1] = clamp(bristle * .67 + between(-.11, .14) + (1 - v) * .19, 0, 1) * 255;
        }
      }
    }
    return bytes;
  }
  const brushes = makeBrushes();

  function buildProgram() {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    return program;
  }

  function texture(unit, format, width, height, channels, type, pixels, filter) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, format, width, height, 0, channels, type, pixels);
  }

  const field = new Float32Array(springs.length * 4);
  const pointer = { x: -1000, y: -1000 };
  let uniforms, scale, left, top, dpr, frame = 0, previous = 0, time = 0;
  let lost = false;

  function prepare() {
    const program = buildProgram();
    uniforms = Object.fromEntries(['viewport', 'view', 'time', 'reveal', 'field', 'atlas'].map(key => [key, gl.getUniformLocation(program, key)]));
    texture(0, gl.RG8, 96, 256, gl.RG, gl.UNSIGNED_BYTE, brushes, gl.LINEAR);
    texture(1, gl.RGBA32F, springs.length, 1, gl.RGBA, gl.FLOAT, field, gl.NEAREST);
    gl.uniform1i(uniforms.atlas, 0);
    gl.uniform1i(uniforms.field, 1);
    const instances = new Float32Array(marks.flatMap(s => [s.x, s.y, s.w, s.h, ...color(s.ink), s.alpha, s.angle, s.kind, s.seed, s.group]));
    gl.bindVertexArray(gl.createVertexArray());
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, instances, gl.STATIC_DRAW);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
  }

  function stepCanopy(dt) {
    const step = dt * 60, damping = .9 ** step;
    for (let i = 0; i < springs.length; i++) {
      const s = springs[i], x = s.x - pointer.x, y = s.y - pointer.y;
      if (dt) {
        const dist = Math.hypot(x, y) || 1;
        const q = clamp(1 - dist / 95, 0, 1), push = q * q * (3 - 2 * q) * 16;
        s.vx = (s.vx + (x / dist * push - s.dx) * .06 * step) * damping;
        s.vy = (s.vy + (y / dist * push - s.dy) * .06 * step) * damping;
        s.dx += s.vx * step;
        s.dy += s.vy * step;
      }
      field[i * 4] = motion.matches ? 0 : s.dx;
      field[i * 4 + 1] = motion.matches ? 0 : s.dy;
      field[i * 4 + 2] = s.x;
      field[i * 4 + 3] = s.y;
    }
  }

  function draw(dt) {
    stepCanopy(dt);
    if (!gl || lost) {
      paintBackup();
      return;
    }
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, springs.length, 1, gl.RGBA, gl.FLOAT, field);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(uniforms.time, motion.matches ? 0 : time);
    gl.uniform1f(uniforms.reveal, motion.matches ? 99 : time);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, marks.length);
  }

  function tick(now) {
    frame = 0;
    if (document.hidden || motion.matches) return;
    const dt = previous ? Math.min(.032, (now - previous) / 1000) : 1 / 60;
    previous = now;
    time += dt;
    draw(dt);
    wake();
  }
  function wake() {
    if (scale && !frame && !motion.matches && !document.hidden) frame = requestAnimationFrame(tick);
  }

  let backup;
  function bake(strokes, stamps, kind, group = 0) {
    if (!strokes.length) return null;
    let x = Infinity, y = Infinity, right = -Infinity, bottom = -Infinity;
    for (const s of strokes) {
      const cos = Math.abs(Math.cos(s.angle)), sin = Math.abs(Math.sin(s.angle));
      const dx = (cos * s.w + sin * s.h) / 2, dy = (sin * s.w + cos * s.h) / 2;
      x = Math.min(x, s.x - dx);
      y = Math.min(y, s.y - dy);
      right = Math.max(right, s.x + dx);
      bottom = Math.max(bottom, s.y + dy);
    }
    const w = right - x, h = bottom - y;
    const image = document.createElement('canvas');
    image.width = Math.ceil(w * 1.5);
    image.height = Math.ceil(h * 1.5);
    const ctx = image.getContext('2d');
    ctx.setTransform(image.width / w, 0, 0, image.height / h, -x * image.width / w, -y * image.height / h);
    for (const s of strokes) {
      const lane = Math.floor(s.seed * 8);
      const key = s.ink + lane;
      if (!stamps.has(key)) {
        const tile = document.createElement('canvas');
        tile.width = 96;
        tile.height = 32;
        const ink = tile.getContext('2d');
        const imageData = ink.createImageData(96, 32);
        const rgb = color(s.ink);
        for (let i = 0; i < 96 * 32; i++) {
          const j = (lane * 96 * 32 + i) * 2, ridge = brushes[j + 1] / 255;
          for (let channel = 0; channel < 3; channel++) {
            imageData.data[i * 4 + channel] = 255 * (rgb[channel] * (.89 + .24 * ridge) + .054 * ridge * ridge);
          }
          imageData.data[i * 4 + 3] = brushes[j];
        }
        ink.putImageData(imageData, 0, 0);
        stamps.set(key, tile);
      }
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.globalAlpha = s.alpha;
      ctx.drawImage(stamps.get(key), -s.w / 2, -s.h / 2, s.w, s.h);
      ctx.restore();
    }
    return { image, x, y, w, h, kind, group };
  }

  function buildBackup() {
    const items = [];
    const stamps = new Map();
    const water = marks.filter(s => s.kind === 1);
    items.push(bake(marks.filter(s => s.kind === 4), stamps, 0));
    for (let y = 310; y < 490; y += 9) {
      const row = water.filter(s => s.y >= y && s.y < y + 9);
      items.push(bake(row, stamps, 1));
    }
    items.push(bake(marks.filter(s => s.kind === 0 || s.kind === 5), stamps, 0));
    springs.forEach((_, group) => {
      items.push(bake(marks.filter(s => s.kind === 2 && s.group === group), stamps, 2, group));
    });
    items.push(bake(marks.filter(s => s.kind === 3), stamps, 3));
    return items.filter(Boolean);
  }

  function paintBackup() {
    backup ??= buildBackup();
    const ctx = backing.getContext('2d');
    ctx.resetTransform();
    ctx.clearRect(0, 0, backing.width, backing.height);
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, left * dpr, top * dpr);
    const t = motion.matches ? 0 : time;
    for (const p of backup) {
      let dx = 0, dy = 0, alpha = 1;
      if (p.kind === 1) {
        const wave = p.y * .115 - t * 2.9;
        dx = Math.cos(wave) * 3.5;
        dy = Math.sin(wave) * 2.6;
        alpha = .86 + .14 * Math.sin(wave);
      } else if (p.kind === 2) {
        const i = p.group * 4;
        const wind = Math.sin(t * 1.55 - field[i + 2] * .037 + field[i + 3] * .024);
        dx = field[i] + wind * 3.2;
        dy = field[i + 1] + wind * .83;
      } else if (p.kind === 3) {
        dx = Math.sin(t * .21) * 31;
        dy = Math.sin(t * 1.24) * 3.2;
      }
      ctx.globalAlpha = alpha;
      ctx.drawImage(p.image, p.x + dx, p.y + dy, p.w, p.h);
    }
  }

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const desktop = getComputedStyle(canvas.parentElement).position === 'fixed';
    dpr = Math.min(devicePixelRatio || 1, 2);
    scale = Math.min(w * (desktop ? .69 : 1.15) / W, h * 1.13 / H);
    left = w * (desktop ? .667 : .5) - W * scale / 2;
    top = h * (desktop ? .52 : .43) - 342 * scale;
    backing.width = Math.round(w * dpr);
    backing.height = Math.round(h * dpr);
    canvas.width = backing.width;
    canvas.height = backing.height;
    if (!gl || lost) {
      draw(0);
      wake();
      return;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.viewport, canvas.width, canvas.height);
    gl.uniform3f(uniforms.view, left * dpr, top * dpr, scale * dpr);
    draw(0);
    wake();
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = previous = 0;
  }
  function release() {
    pointer.x = pointer.y = -1000;
    soundPoint = null;
  }
  let soundPoint, lastRustle = -Infinity;
  function move(event) {
    if (!scale || (event.pointerType === 'touch' && event.type === 'pointermove' && !event.buttons)) return;
    const box = canvas.getBoundingClientRect();
    pointer.x = (event.clientX - box.left - left) / scale;
    pointer.y = (event.clientY - box.top - top) / scale;
    const now = performance.now(), previousPoint = soundPoint;
    soundPoint = { x: pointer.x, y: pointer.y, time: now };
    if (now - lastRustle < 180 || !springs.some(s => {
      const x = pointer.x - s.x - s.dx, y = pointer.y - s.y - s.dy - x * s.tilt;
      return (x / (s.rx + 9)) ** 2 + (y / (s.ry + 8)) ** 2 <= 1;
    })) return;
    const speed = previousPoint
      ? Math.hypot(pointer.x - previousPoint.x, pointer.y - previousPoint.y) / Math.max(12, now - previousPoint.time)
      : event.type === 'pointerdown' ? .36 : 0;
    if (speed < .065) return;
    lastRustle = now;
    canvas.dispatchEvent(new CustomEvent('shoreline:rustle', { bubbles: true, detail: clamp(speed, .18, 1) }));
  }
  function prepareRenderer() {
    try {
      prepare();
    } catch {
      gl = null;
    }
  }
  if (gl) {
    prepareRenderer();
  }
  if (gl) {
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      lost = true;
      stop();
      resize();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      lost = false;
      prepareRenderer();
      resize();
    });
  }
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerdown', move);
  canvas.addEventListener('pointerleave', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerup', event => {
    if (event.pointerType !== 'mouse') release();
  });
  motion.addEventListener('change', () => {
    stop();
    release();
    for (const s of springs) s.dx = s.dy = s.vx = s.vy = 0;
    draw(0);
    wake();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stop();
      release();
    } else wake();
  });
  new ResizeObserver(resize).observe(canvas);
  resize();
})();
