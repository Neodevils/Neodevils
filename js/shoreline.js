(() => {
  const canvas = document.querySelector('#shoreline');
  const paper = document.querySelector('#shoreline-paint');
  const live = canvas.getContext('2d');
  const base = paper.getContext('2d');
  if (!live || !base) return;

  const W = 960, H = 640;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: -1000, y: -1000 };
  const moving = [];
  const stamps = new Map();
  let seed = 21739;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const range = (a, b) => a + (b - a) * random();
  const pick = colors => colors[Math.floor(random() * colors.length)];
  const tau = Math.PI * 2;
  const surface = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const study = surface(W * 2, H * 2);
  const oils = study.getContext('2d');
  oils.scale(2, 2);
  let scale, left, top, dpr, frame = 0, previous = 0, cleared;

  function stamp(kind, color) {
    const variation = Math.floor(random() * 4);
    const key = kind + color + variation;
    if (stamps.has(key)) return stamps.get(key);
    const image = surface(96, 40);
    const ctx = image.getContext('2d');
    const pixels = ctx.createImageData(96, 40);
    const pigment = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
    const threads = Array.from({ length: 40 }, () => range(.51, 1));
    for (let y = 0; y < 40; y++) {
      for (let x = 0; x < 96; x++) {
        const u = x / 48 - 1;
        const v = y / 20 - 1 - Math.sin(u * 4 + variation) * .12;
        const taper = Math.max(0, 1 - Math.abs(u) ** (kind === 'dab' ? 1.8 : 3.8));
        const edge = taper * (kind === 'knife' ? .58 + u * .28 : .83);
        const wobble = .06 * Math.sin(u * 19 + y * .36);
        const body = Math.min(1, Math.max(0, (edge - Math.abs(v) + wobble) * 8));
        const grain = random();
        const bristle = threads[y];
        const raised = (bristle - .76) * 31 + (grain - .49) * 14 - v * 7;
        const i = (y * 96 + x) * 4;
        for (let channel = 0; channel < 3; channel++) pixels.data[i + channel] = pigment[channel] + raised;
        pixels.data[i + 3] = body * 255 * (kind === 'rake' ? bristle ** 2.5 : .69 + bristle * .3)
          * (grain < .13 ? .34 : .84 + grain * .16) * Math.min(1, taper * 5);
      }
    }
    ctx.putImageData(pixels, 0, 0);
    stamps.set(key, image);
    return image;
  }

  function blit(ctx, s, x = s.x, y = s.y) {
    ctx.globalAlpha = s.alpha;
    if (s.angle) {
      ctx.save();
      ctx.translate(x, y);
      ctx.transform(s.cos, s.sin, -s.sin, s.cos, 0, 0);
      ctx.drawImage(s.image, -s.w / 2, -s.h / 2, s.w, s.h);
      ctx.restore();
    } else {
      ctx.drawImage(s.image, x - s.w / 2, y - s.h / 2, s.w, s.h);
    }
  }

  function lay(kind, color, x, y, w, h, angle = 0, alpha = 1, layer = 0, wind = 0) {
    const s = { image: stamp(kind, color), x, y, w, h, angle, alpha, cos: Math.cos(angle), sin: Math.sin(angle) };
    if (layer) {
      moving.push({ ...s, layer, phase: (x * .071 + y * .13) % tau, wind, dx: 0, dy: 0, vx: 0, vy: 0 });
    } else {
      blit(oils, s);
    }
  }

  function wash(x, y, rx, ry, color, alpha) {
    oils.save();
    oils.translate(x, y);
    oils.scale(rx, ry);
    const glaze = oils.createRadialGradient(0, 0, .05, 0, 0, 1);
    glaze.addColorStop(0, color);
    glaze.addColorStop(.55, color + 'a0');
    glaze.addColorStop(1, color + '00');
    oils.globalAlpha = alpha;
    oils.fillStyle = glaze;
    oils.fillRect(-1, -1, 2, 2);
    oils.restore();
  }

  const sky = ['#e8cdb3', '#f6dcba', '#efdcc5', '#c3bec6', '#d1cbd0', '#f0e8df', '#aebec6', '#fff3d6'];
  const mist = ['#8d8995', '#a69ca2', '#817f94', '#9c8b89', '#b5a6aa', '#a8a1ae'];
  const water = ['#153f57', '#2b6177', '#406f80', '#43868e', '#559b9a', '#699b99', '#8aafb0', '#a8c0ba'];
  const light = ['#ffe1a0', '#e7b373', '#f6c788', '#fef1c6', '#d8a477', '#ead0a7'];
  const bank = ['#665247', '#91745b', '#ad9070', '#d4b58a', '#574f49', '#968770', '#c3a780'];
  const leaves = ['#1b3d36', '#244c40', '#355947', '#426958', '#607857', '#81906a', '#9c9e6c', '#b0a775'];

  wash(474, 288, 440, 244, '#ead8c8', .75);
  wash(348, 226, 296, 168, '#b8c6cd', .42);
  wash(626, 179, 340, 152, '#c4bbc3', .45);
  wash(480, 271, 199, 123, '#fff0bd', .88);
  for (let i = 0; i < 790; i++) {
    const a = range(0, tau), r = Math.sqrt(random());
    const x = 470 + Math.cos(a) * r * 410, y = 255 + Math.sin(a) * r * 139;
    const sun = Math.hypot((x - 480) * .74, y - 249) < 82;
    lay(i % 4 ? 'dab' : 'rake', pick(sun ? ['#fff3d6', '#f6dcba', '#efdcc5'] : sky),
      x, y, range(17, 107), range(6, 39), range(-.65, .4), (.14 + (1 - r) * .37) * Math.min(1, (1 - r) * 8));
  }

  function shape(points, color, alpha = 1) {
    oils.beginPath();
    oils.moveTo(...points[0]);
    for (const point of points.slice(1)) oils.lineTo(...point);
    oils.closePath();
    oils.fillStyle = color;
    oils.globalAlpha = alpha;
    oils.fill();
  }

  for (let i = 0; i < 480; i++) {
    const x = range(86, 865), ridge = 346 - 14 * Math.sin(x * .012) + 6 * Math.sin(x * .039);
    const fade = Math.sin((x - 86) / 779 * Math.PI) ** .55;
    lay('knife', pick(mist), x, ridge + range(-18, 13), range(7, 38), range(3, 12), range(-1.5, .18), fade * range(.23, .66));
  }

  function dome(x, y, w, h, color) {
    oils.beginPath();
    oils.moveTo(x - w, y + h * .85);
    oils.lineTo(x - w, y);
    oils.bezierCurveTo(x - w * .93, y - h * .54, x - w * .43, y - h * .89, x, y - h);
    oils.bezierCurveTo(x + w * .6, y - h * .9, x + w * .96, y - h * .42, x + w, y);
    oils.lineTo(x + w, y + h * .85);
    oils.fillStyle = color;
    oils.globalAlpha = .84;
    oils.fill();
    for (let i = 0; i < 16; i++) {
      const u = range(-.76, .78);
      lay('rake', pick(mist), x + u * w, y + range(-h * .43, h * .62), range(7, w), range(2, 6), range(-1.4, -.3), .48);
    }
    lay('rake', '#716878', x, y - h - 3, 10, 2.5, Math.PI / 2, .85);
  }
  dome(322, 327, 20, 16, '#89818f');
  dome(350, 314, 23, 24, '#7e7686');
  dome(378, 329, 17, 14, '#91848b');
  dome(576, 333, 18, 16, '#9d8b8d');
  for (const [x, y, bottom] of [[307, 273, 343], [330, 259, 333], [376, 263, 341], [398, 280, 344], [558, 289, 347], [596, 284, 345]]) {
    shape([[x - 2.5, bottom], [x - 1.4, y + 9], [x, y], [x + 2, y + 9], [x + 2.5, bottom]], '#766e83', .86);
    lay('rake', '#cbc0bc', x + .9, (y + bottom) / 2, bottom - y, 1.5, Math.PI / 2, .65);
    lay('knife', '#766e83', x, y + 22, 7, 3, 0, .84);
  }
  shape([[694, 353], [696, 294], [692, 294], [704, 274], [716, 294], [711, 295], [714, 353]], '#817382', .88);
  lay('rake', '#c6ad9a', 699, 319, 45, 9, Math.PI / 2, .78);
  lay('rake', '#674e61', 707, 298, 23, 4, .08, .84);
  wash(488, 351, 398, 37, '#dbc5a9', .64);

  wash(459, 443, 385, 121, '#286478', .95);
  wash(473, 389, 396, 53, '#80a39c', .87);
  wash(487, 429, 142, 106, '#c6ab80', .84);
  for (let i = 0; i < 2390; i++) {
    const z = random(), y = 355 + z * 190;
    const edge = 389 - z * z * 109 + Math.sin(z * 13) * 14;
    const u = range(-1, 1), x = 473 + u * edge;
    const rim = Math.min(1, (1 - Math.abs(u)) * 6) * Math.min(1, (1 - z) * 5, (y - 351) / 12);
    const shine = Math.abs(x - (478 + 32 * z)) < (11 + z * 103 + 15 * Math.sin(z * 21)) * range(.54, 1.3);
    const w = range(5, 40) * (.53 + z * 1.4);
    const gilded = shine && random() < .79;
    const animated = rim > .35 && i % (gilded ? 4 : 13) === 0;
    lay(i % 3 ? 'flat' : 'rake', pick(gilded ? light : water), x, y, w,
      range(1.8, 8.8) * (.62 + z), range(-.16, .15) * z, rim * range(.29, .91), animated ? 1 : 0);
  }
  for (let i = 0; i < 32; i++) {
    const y = range(388, 514);
    lay('knife', pick(light), range(438, 566), y, range(8, 35), range(2, 5), range(-.09, .08), range(.4, .85), 1);
  }

  for (const side of [-1, 1]) {
    for (let i = 0; i < (side === 1 ? 405 : 116); i++) {
      const u = random(), x = side === 1 ? 653 + 234 * u : 118 + 175 * u;
      const y = side === 1 ? 533 - u * 104 : 450 + u * 45;
      const rim = Math.sin(u * Math.PI) ** .4;
      lay('knife', pick(bank), x, y + range(-22, 32) * rim, range(12, 63), range(4, 21),
        side * range(-.63, .03), rim * range(.4, 1));
    }
  }

  function cluster(x, y, w, h, count, angle) {
    for (let i = 0; i < count; i++) {
      const a = range(0, tau), r = Math.sqrt(random());
      const u = Math.cos(a) * r, v = Math.sin(a) * r;
      const shade = Math.max(0, Math.min(7, Math.floor(3.5 - v * 2 - u + range(-2.5, 2.5))));
      lay(i % 3 ? 'dab' : 'rake', leaves[shade], x + u * w, y + v * h, range(9, 25), range(5, 14),
        angle + range(-1, 1), range(.63, 1), 2, x * .027 + y * .008);
    }
  }

  function cypress(x, y, w, h, count, lean) {
    lay('rake', '#514f41', x, y - h * .4, h * .91, w * .47, -Math.PI / 2 + lean * .01, .96);
    for (let i = 0; i < count; i++) {
      const t = random(), span = Math.sin(t * Math.PI) ** .61;
      const u = range(-1, 1);
      const shade = Math.min(7, Math.max(0, Math.floor(3.1 - u * 2 + range(-2.5, 2.5))));
      lay(i % 3 ? 'dab' : 'rake', leaves[shade], x + lean * (1 - t) + u * w * span,
        y - h * (1 - t * .91), range(7, 18), range(4, 11), -1 + u * .62 + range(-.42, .42), range(.68, 1), 2, x * .027 + t * 2);
    }
  }
  cypress(147, 467, 15, 118, 60, 8);
  cypress(170, 472, 13, 88, 39, -4);
  cypress(858, 461, 19, 145, 87, -7);
  const joints = [[814, 475], [810, 422], [791, 374], [773, 351], [750, 340]];
  for (let i = 1; i < joints.length; i++) {
    const [x, y] = joints[i - 1], [u, v] = joints[i];
    const angle = Math.atan2(v - y, u - x), length = Math.hypot(v - y, u - x);
    lay('rake', '#453e39', (x + u) / 2, (y + v) / 2, length + 17, 19 - i * 2, angle);
    lay('knife', '#a48a66', (x + u) / 2 - 3, (y + v) / 2, length + 7, 7 - i, angle, .77);
  }
  for (const [x, y, w, h] of [[798, 373, 33, 13], [825, 355, 29, 13], [768, 351, 44, 17], [746, 337, 37, 16], [792, 329, 47, 17], [823, 335, 31, 13], [772, 317, 33, 13], [727, 331, 29, 11]]) {
    cluster(x, y, w, h, 27, -.17);
  }
  for (const [x, y] of [[709, 501], [748, 494], [783, 475], [834, 467], [879, 441]]) {
    cluster(x, y, 20, 8, 12, -.34);
  }

  for (const [x, y, w] of [[511, 223, 19], [542, 207, 14], [555, 239, 11]]) {
    const bird = surface(64, 32), ctx = bird.getContext('2d');
    ctx.strokeStyle = '#756c7a';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(5, 9);
    ctx.quadraticCurveTo(18, 7, 31, 19);
    ctx.quadraticCurveTo(43, 8, 59, 7);
    ctx.stroke();
    moving.push({ image: bird, x, y, w, h: w * .5, angle: 0, cos: 1, sin: 0, alpha: .86,
      layer: 3, phase: range(0, tau), dx: 0, dy: 0, vx: 0, vy: 0 });
  }

  for (const s of moving) {
    if (!s.angle) continue;
    const w = Math.ceil(Math.abs(s.w * s.cos) + Math.abs(s.h * s.sin)) + 2;
    const h = Math.ceil(Math.abs(s.w * s.sin) + Math.abs(s.h * s.cos)) + 2;
    const image = surface(w * 2, h * 2);
    const ctx = image.getContext('2d');
    ctx.scale(2, 2);
    ctx.translate(w / 2, h / 2);
    ctx.rotate(s.angle);
    ctx.drawImage(s.image, -s.w / 2, -s.h / 2, s.w, s.h);
    Object.assign(s, { image, w, h, angle: 0 });
  }

  function paint(now, animate) {
    const factor = dpr * scale, originX = left * dpr, originY = top * dpr;
    live.setTransform(factor, 0, 0, factor, originX, originY);
    if (!cleared) live.clearRect(45, 140, 925, 440);
    cleared = false;
    if (!animate) {
      for (const s of moving) {
        s.dx = s.dy = s.vx = s.vy = 0;
        blit(live, s);
      }
      return;
    }
    const step = previous ? Math.min(2, (now - previous) / 16.667) : 1;
    previous = now;
    const damp = .76 ** step;
    const t = (now - started) / 1000;
    for (const s of moving) {
      let x = s.x, y = s.y, stretch = 1, alpha = s.alpha;
      if (s.layer === 1) {
        const depth = (s.y - 350) / 200;
        const wave = t * 2.35 - s.y * .096 + s.x * .013;
        x += Math.sin(t * 1.42 + s.phase) * (4 + depth * 10) + Math.sin(wave) * 4;
        y += Math.sin(wave) * (1 + depth * 2.1);
        stretch += Math.sin(wave + s.phase) * .24;
        alpha *= .70 + Math.sin(wave + s.phase) * .27;
      } else if (s.layer === 2) {
        x += Math.sin(t * 1.45 + s.wind) * 3.6 + Math.sin(t * 2.7 + s.wind * 1.8) * 1.7;
        y += Math.sin(t * 1.45 + s.wind + 1.4) * 1.55;
      } else {
        const progress = ((s.x - 215 + t * 19) % 530) / 530;
        x = 215 + progress * 530;
        y += Math.sin(t * 1.16 + s.phase) * 5;
        alpha *= Math.min(1, progress * 10, (1 - progress) * 10);
      }
      const px = x - pointer.x, py = y - pointer.y;
      const radius = s.layer === 2 ? 72 : 55;
      const distance2 = px * px + py * py;
      let tx = 0, ty = 0;
      if (distance2 < radius * radius) {
        const distance = Math.sqrt(distance2);
        const force = (1 - distance / radius) ** 2 * (s.layer === 2 ? 31 + 14 * Math.sin(s.phase) : 22)
          / Math.max(9, distance);
        tx = px * force;
        ty = py * force;
      }
      if (tx || ty || Math.abs(s.dx) + Math.abs(s.dy) + Math.abs(s.vx) + Math.abs(s.vy) > .065) {
        s.vx = (s.vx + (tx - s.dx) * .13 * step) * damp;
        s.vy = (s.vy + (ty - s.dy) * .13 * step) * damp;
        s.dx += s.vx * step;
        s.dy += s.vy * step;
      } else {
        s.dx = s.dy = s.vx = s.vy = 0;
      }
      live.globalAlpha = alpha;
      const width = s.w * stretch;
      live.drawImage(s.image, x + s.dx - width / 2, y + s.dy - s.h / 2, width, s.h);
    }
  }

  const started = performance.now();
  function tick(now) {
    frame = 0;
    if (document.hidden || motion.matches) return;
    paint(now, true);
    wake();
  }
  function wake() {
    if (scale && !frame && !document.hidden && !motion.matches) frame = requestAnimationFrame(tick);
  }
  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = paper.width = Math.round(width * dpr);
    canvas.height = paper.height = Math.round(height * dpr);
    const desktop = getComputedStyle(canvas.parentElement).position === 'fixed';
    scale = Math.min(width * (desktop ? .72 : 1.12) / W, height / H);
    left = width * (desktop ? .651 : .5) - W * scale / 2;
    top = height * (desktop ? .545 : .48) - H * scale / 2;
    base.setTransform(dpr, 0, 0, dpr, 0, 0);
    base.drawImage(study, left, top, W * scale, H * scale);
    cleared = true;
    paint(performance.now(), false);
    wake();
  }
  function move(event) {
    if (!scale || motion.matches) return;
    const box = canvas.getBoundingClientRect();
    pointer.x = (event.clientX - box.left - left) / scale;
    pointer.y = (event.clientY - box.top - top) / scale;
    wake();
  }
  function release() {
    pointer.x = pointer.y = -1000;
    wake();
  }
  function playback() {
    cancelAnimationFrame(frame);
    frame = previous = 0;
    if (motion.matches && scale) paint(performance.now(), false);
    else wake();
  }

  canvas.addEventListener('pointerdown', move);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerleave', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerup', event => {
    if (event.pointerType !== 'mouse') release();
  });
  document.addEventListener('visibilitychange', playback);
  motion.addEventListener('change', playback);
  new ResizeObserver(resize).observe(canvas);
  resize();
})();
