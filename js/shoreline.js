(() => {
  const canvas = document.querySelector('#shoreline');
  const brush = canvas.getContext('2d', { alpha: true });
  if (!brush) return;

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const strokes = [];
  const pointer = { x: -999, y: -999 };
  let seed = 1417;
  const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  const range = (from, to) => from + random() * (to - from);
  const pick = (palette) => palette[Math.floor(random() * palette.length)];
  let scale, left, top, density, width, height, frame;
  const warmAir = ['#e2c3aa', '#e6d1bd', '#d3bbb3', '#d7c7b6', '#eee2d5', '#bbb5b6', '#f2e1cd', '#f9ede0'];
  const blueWater = ['#647e83', '#839b9c', '#a8b0a6', '#bec7bf', '#45636b', '#597781', '#d7d6c1', '#728b86'];
  const stone = ['#756d65', '#645d5e', '#77757d', '#a29385', '#8b7c71', '#58565b'];
  const foliage = ['#364c43', '#445b4d', '#54664c', '#637459', '#797c55', '#3a534c', '#879071', '#a39b6e'];
  const rocks = ['#6c625a', '#85766a', '#a58b6c', '#bba58a', '#ccba9e', '#8a8a66', '#514d46'];

  function stroke(x, y, length, width, angle, color, alpha = 1, movement = 0) {
    const path = new Path2D();
    path.moveTo(-length * .49, -width * .14);
    path.lineTo(-length * range(.32, .48), -width * range(.29, .55));
    path.quadraticCurveTo(length * .1, -width * range(.44, .69), length * .36, -width * .33);
    path.lineTo(length * range(.45, .53), -width * .17);
    path.lineTo(length * .45, width * range(.16, .44));
    path.quadraticCurveTo(-length * .07, width * range(.46, .72), -length * .44, width * .33);
    path.closePath();
    strokes.push({
      x, y, angle, color, alpha, path, movement, length, width,
      phase: range(0, 6.28), ridge: range(.25, .7), dx: 0, dy: 0, vx: 0, vy: 0,
    });
  }

  for (let i = 0; i < 330; i++) {
    const y = range(95, 311);
    const spread = 285 + 1.18 * (y - 95);
    const x = 465 + range(-1, 1) * spread * Math.pow(random(), .22);
    const opacity = .57 - Math.abs(x - 465) / spread * .32;
    stroke(x, y, range(21, 143), range(1, 13), range(-.043, .044), pick(warmAir), opacity);
  }
  for (let i = 0; i < 90; i++) {
    const y = range(212, 306);
    stroke(range(152, 790), y, range(20, 90), range(1, 5), -.018, pick(warmAir), .52);
  }

  function building(x, y, w, h, roof) {
    for (let i = 0; i < h; i += range(1.6, 3.6)) {
      let breadth = w;
      if (roof === 'dome' && i < h * .54) {
        breadth *= Math.sqrt(1 - (1 - i / (h * .54)) ** 2);
      } else if (roof === 'spire' && i < h * .43) {
        breadth *= .15 + .85 * i / (h * .43);
      }
      stroke(x + range(-.8, .8), y + i, breadth + range(-.7, 2), range(2.4, 4.8), range(-.045, .045), pick(stone), .87);
    }
  }
  for (let i = 0; i < 118; i++) {
    const x = range(95, 822);
    const base = 306 + Math.sin(x * .031) * 7 + Math.cos(x * .014) * 7;
    const h = range(4, 26);
    building(x, base - h, range(6, 22), h, 'flat');
  }
  for (const [x, y, w, h] of [[274, 264, 39, 46], [302, 249, 52, 60], [330, 269, 33, 41], [516, 261, 32, 48], [544, 269, 22, 38]]) {
    building(x, y, w, h, 'dome');
    stroke(x, y - 4, 10, 1.4, Math.PI / 2, '#6b6160');
  }
  for (const [x, y] of [[255, 224], [284, 216], [326, 215], [349, 230], [496, 238], [554, 226]]) {
    stroke(x, (y + 302) / 2, 303 - y, 3.8, Math.PI / 2, '#625c5e', .86);
    building(x, y - 10, 5, 14, 'spire');
    stroke(x, y + 17, 7, 2.8, 0, '#6b6160');
  }
  building(641, 242, 20, 66, 'flat');
  building(641, 220, 23, 29, 'spire');
  stroke(641, 219, 16, 1.7, Math.PI / 2, '#615550');
  for (let i = 0; i < 4; i++) stroke(636 + i * 3.4, 251, 7, 1.5, Math.PI / 2, '#d2b094', .74);

  for (let i = 0; i < 970; i++) {
    const depth = random();
    const y = 310 + depth * 221;
    const middle = 454 + depth * 20;
    const edge = 356 + 48 * Math.sin(depth * Math.PI) - 102 * depth * depth;
    const x = middle + range(-1, 1) * edge;
    const glow = Math.abs(x - (460 + depth * 39)) < 22 + depth * 58;
    const colors = glow && random() > .42 ? ['#b9aba0', '#d8c5aa', '#e2cdb0', '#ded9c1'] : blueWater;
    const alpha = .96 - depth * depth * .63 - (Math.abs(x - middle) / edge) ** 3 * .28;
    stroke(x, y, range(7, 70) * (.53 + depth), range(1.5, 8.4), range(-.036, .03), pick(colors), alpha, .66);
  }

  for (let i = 0; i < 225; i++) {
    const reach = random();
    const x = 546 + reach * 323;
    const crest = 514 - reach * 104 + Math.sin(x * .037) * 7;
    const y = crest + range(-2, 33 + 12 * reach);
    stroke(x, y, range(6, 50), range(2, 11), range(-.48, .06), pick(rocks), range(.53, .98), .12);
  }
  for (let i = 0; i < 90; i++) {
    const x = range(65, 216);
    const rim = 408 + (x - 65) * .38 + Math.sin(x * .069) * 8;
    stroke(x, rim + range(0, 22), range(8, 37), range(2, 8), range(.1, .34), pick(rocks), range(.4, .89), .12);
  }

  function tree(x, ground, h, w, lean, pine = false) {
    stroke(x + lean * .41, ground - h * .33, h * .66, w * .105, Math.atan2(-h * .66, lean * .78), '#555d47', .97);
    for (let i = 0; i < (pine ? 290 : 140); i++) {
      const height = Math.pow(random(), 1.2) * (pine ? .63 : .92);
      const y = ground - h * (.98 - height);
      const span = pine ? Math.sin((height / .68 + .1) * Math.PI) : Math.sin((height * .85 + .025) * Math.PI);
      const offset = range(-1, 1) * w * Math.max(.06, span) * (pine ? .66 : .54);
      stroke(x + lean * (1 - height) + offset, y, range(5, pine ? 28 : 16), range(2, 8),
        offset * (pine ? .007 : .037) + range(-.65, .51), pick(foliage), range(.65, 1), 1);
    }
  }
  tree(119, 438, 99, 25, -8);
  tree(99, 429, 146, 23, 8);
  tree(140, 445, 68, 19, -1);
  tree(774, 452, 141, 29, 6);
  tree(815, 437, 187, 103, -17, true);
  tree(848, 428, 157, 38, -9);
  tree(750, 459, 78, 19, -3);
  for (let i = 0; i < 100; i++) {
    const x = range(680, 871);
    stroke(x, 468 - (x - 680) * .21 + range(-10, 10), range(4, 21), range(1.5, 5), range(-.77, .39), pick(foliage), .79, 1);
  }

  for (const [x, y, span, tilt] of [[474, 196, 19, -.12], [509, 181, 13, .08], [527, 210, 10, .15], [381, 228, 9, -.16]]) {
    const bird = new Path2D();
    bird.moveTo(-span / 2, -3);
    bird.quadraticCurveTo(-span * .19, -3.5, 0, 1);
    bird.quadraticCurveTo(span * .21, -3.2, span / 2, -3.7);
    bird.quadraticCurveTo(span * .23, -2, .2, 2.4);
    bird.quadraticCurveTo(-span * .23, -1.9, -span / 2, -3);
    strokes.push({
      x, y, angle: tilt, color: '#66686a', alpha: .82, path: bird, movement: 1.15,
      length: span, width: 2, phase: range(0, 6.28), ridge: 0, dx: 0, dy: 0, vx: 0, vy: 0,
    });
  }

  function render(now) {
    brush.setTransform(density, 0, 0, density, 0, 0);
    brush.clearRect(0, 0, width, height);
    const animate = !motion.matches;
    const radius = 68;
    for (const s of strokes) {
      let drift = 0;
      if (animate && s.movement) {
        const px = s.x - pointer.x;
        const py = s.y - pointer.y;
        const distance = Math.hypot(px, py);
        const force = distance < radius ? (1 - distance / radius) ** 2 * 37 * s.movement : 0;
        s.vx = (s.vx + (px / Math.max(distance, 1) * force - s.dx) * .11) * .79;
        s.vy = (s.vy + (py / Math.max(distance, 1) * force - s.dy) * .11) * .79;
        s.dx += s.vx;
        s.dy += s.vy;
        drift = Math.sin(now * .0012 + s.phase) * s.movement;
      }
      const angle = s.angle + drift * .018;
      const x = s.x + (animate ? s.dx + drift * 1.7 : 0);
      const y = s.y + (animate ? s.dy + drift * .48 : 0);
      const a = Math.cos(angle) * scale * density;
      const b = Math.sin(angle) * scale * density;
      brush.setTransform(a, b, -b, a, (left + x * scale) * density, (top + y * scale) * density);
      brush.globalAlpha = s.alpha;
      brush.fillStyle = s.color;
      brush.fill(s.path);
      if (s.ridge && s.width > 3.6) {
        brush.globalAlpha = s.alpha * .16;
        brush.fillStyle = '#fff5df';
        brush.fillRect(-s.length * .32, -s.width * .21, s.length * s.ridge, Math.min(1.1, s.width * .19));
      }
    }
    frame = animate && !document.hidden ? requestAnimationFrame(render) : 0;
  }

  function redraw() {
    cancelAnimationFrame(frame);
    render(performance.now());
  }
  function resize() {
    ({ clientWidth: width, clientHeight: height } = canvas);
    density = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    const desktop = getComputedStyle(canvas.parentElement).position === 'fixed';
    scale = desktop ? Math.min(width * .65 / 920, height * .96 / 590) : Math.min(width / 920, height / 590);
    left = width * (desktop ? .66 : .5) - 460 * scale;
    top = height * (desktop ? .53 : .5) - 300 * scale;
    redraw();
  }
  function move(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = (event.clientX - rect.left - left) / scale;
    pointer.y = (event.clientY - rect.top - top) / scale;
  }
  function release() {
    pointer.x = pointer.y = -999;
  }

  canvas.addEventListener('pointerdown', move);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerleave', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerup', (event) => {
    if (event.pointerType !== 'mouse') release();
  });
  document.addEventListener('visibilitychange', redraw);
  motion.addEventListener('change', redraw);
  new ResizeObserver(resize).observe(canvas);
  resize();
})();
