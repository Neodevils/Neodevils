(() => {
  const canvas = document.querySelector('#shoreline');
  const paper = document.querySelector('#shoreline-paint');
  const live = canvas.getContext('2d');
  const base = paper.getContext('2d');
  if (!live || !base) return;

  const W = 1000, H = 667, shore = 375;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: -1000, y: -1000 };
  const leafDabs = [], glints = [];
  const surface = (width, height) => Object.assign(document.createElement('canvas'), { width, height });
  const painting = surface(1400, 933);
  const paint = painting.getContext('2d');
  const waves = surface(1, 1), water = waves.getContext('2d');
  const mask = surface(W, H - shore);
  const art = new Image();
  const clamp = n => Math.max(0, Math.min(1, n));
  const smooth = n => {
    const i = clamp(n);
    return i * i * (3 - 2 * i);
  };
  let seed = 1447;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  let scale, left, top, dpr, frame, previous, started, waveScale, ready;

  function prepare() {
    paint.drawImage(art, 0, 0, painting.width, painting.height);
    const pixels = paint.getImageData(0, 0, painting.width, painting.height);
    const { width, height, data } = pixels;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const edge = Math.min(x, width - 1 - x, y, height - 1 - y);
        const white = Math.min(data[i], data[i + 1], data[i + 2]);
        data[i + 3] = 255 * smooth(edge / 28) * (1 - smooth((white - 239) / 14));
      }
    }
    paint.putImageData(pixels, 0, 0);

    const alpha = mask.getContext('2d');
    const feather = alpha.createImageData(mask.width, mask.height);
    for (let y = 0; y < mask.height; y++) {
      for (let x = 0; x < W; x++) {
        const bankHeight = 398 + 38 * smooth((x - 570) / 387);
        const edge = Math.min(x, W - x, mask.height - y);
        feather.data[(y * W + x) * 4 + 3] = 255 * smooth((shore + y - bankHeight) / 31) * smooth(edge / 38);
      }
    }
    alpha.putImageData(feather, 0, 0);

    for (let i = 0; i < 2300 && leafDabs.length < 165; i++) {
      const x = 585 + random() * 358, y = 64 + random() * 319;
      const crown = ((x - 727) / 151) ** 2 + ((y - 137) / 76) ** 2 < 1;
      const cypress = Math.abs(x - (885 + (y - 167) * .12)) < 57 && y > 105;
      if (!crown && !cypress) continue;
      const j = (Math.floor(y / H * height) * width + Math.floor(x / W * width)) * 4;
      const [r, g, b] = [data[j], data[j + 1], data[j + 2]];
      if (g < 42 || g > 177 || g < b * 1.13 || r > g * 1.19) continue;
      const dab = surface(22, 16), ctx = dab.getContext('2d');
      ctx.drawImage(painting, x / W * width - 11, y / H * height - 8, 22, 16, 0, 0, 22, 16);
      ctx.globalCompositeOperation = 'destination-in';
      const falloff = ctx.createRadialGradient(11, 8, 2, 11, 8, 8);
      falloff.addColorStop(0, '#fff');
      falloff.addColorStop(1, '#fff0');
      ctx.fillStyle = falloff;
      ctx.fillRect(0, 0, 22, 16);
      leafDabs.push({ x, y, dab, phase: random() * 6.28, dx: 0, dy: 0, vx: 0, vy: 0 });
    }

    for (let i = 0; i < 75; i++) {
      const y = 427 + random() * 174, depth = (y - 427) / 174;
      const reflection = i % 4 ? 180 + depth * 40 : 719 + depth * 17;
      const x = reflection + (random() - .5) * (37 + depth * 91);
      glints.push({ x, y, width: 3 + random() * 9, phase: random() * 6.28 });
    }
  }

  const sparkle = surface(32, 8);
  const glow = sparkle.getContext('2d');
  const pigment = glow.createRadialGradient(16, 4, 0, 16, 4, 15);
  pigment.addColorStop(0, '#fff1bd');
  pigment.addColorStop(.48, '#f5cb87b8');
  pigment.addColorStop(1, '#f5cb8700');
  glow.fillStyle = pigment;
  glow.fillRect(0, 0, 32, 8);

  function paintWater(t) {
    water.setTransform(waveScale, 0, 0, waveScale, 0, 0);
    water.clearRect(0, 0, W, H - shore);
    const sourceRatio = painting.height / H;
    for (let y = shore; y < H; y += 4) {
      const h = Math.min(4, H - y), depth = (y - shore) / (H - shore);
      const drift = (Math.sin(y * .126 - t * 3.1) * 3.9 + Math.sin(y * .27 + t * 2.4) * 1.5) * (.3 + depth);
      const cursorY = y - pointer.y;
      if (Math.abs(cursorY) < 82 && pointer.y > 407 && pointer.y < 629) {
        const lo = Math.round(clamp((pointer.x - 122) / W) * W);
        const hi = Math.round(clamp((pointer.x + 122) / W) * W);
        for (let x = 0; x < W;) {
          const local = x >= lo && x < hi;
          const end = local ? Math.min(hi, x + 40) : x < lo ? lo : W;
          const distance = local ? Math.hypot((x + end) / 2 - pointer.x, cursorY * 1.4) : 125;
          const ripple = Math.sin(distance * .13 - t * 7) * 8 * (1 - clamp(distance / 115)) ** 2;
          waterSlice(x, end - x, y, h, drift + ripple, sourceRatio);
          x = end;
        }
      } else {
        waterSlice(0, W, y, h, drift, sourceRatio);
      }
    }
    water.globalCompositeOperation = 'destination-in';
    water.drawImage(mask, 0, 0);
    water.globalCompositeOperation = 'source-over';
    live.drawImage(waves, 0, shore, W, H - shore);
  }

  function waterSlice(x, width, y, h, drift, sourceRatio) {
    const ratio = painting.width / W;
    water.drawImage(painting, (x - drift) * ratio, y * sourceRatio, width * ratio, h * sourceRatio,
      x, y - shore, width, h + .42);
  }

  function tick(now) {
    frame = 0;
    if (document.hidden || motion.matches || !scale) return;
    const step = previous ? Math.min(2, (now - previous) / 16.667) : 1;
    previous = now;
    const t = (now - started) / 1000, damp = .77 ** step;
    live.setTransform(dpr * scale, 0, 0, dpr * scale, left * dpr, top * dpr);
    live.clearRect(0, 0, W, H);
    paintWater(t);
    for (const fleck of glints) {
      const pulse = .5 + .5 * Math.sin(t * 4 + fleck.phase);
      live.globalAlpha = pulse ** 3 * .72;
      live.drawImage(sparkle, fleck.x + Math.sin(t * 2 + fleck.phase) * 7, fleck.y,
        fleck.width * (1 + pulse * .4), 1.4 + pulse * 1.2);
    }
    for (const leaf of leafDabs) {
      const dx = leaf.x - pointer.x, dy = leaf.y - pointer.y;
      const distance2 = dx * dx + dy * dy;
      let force = 0;
      if (distance2 < 6100) {
        const distance = Math.sqrt(distance2);
        force = (1 - distance / 79) ** 2 * (28 + 12 * Math.sin(leaf.phase)) / Math.max(8, distance);
      }
      leaf.vx = (leaf.vx + (dx * force - leaf.dx) * .15 * step) * damp;
      leaf.vy = (leaf.vy + (dy * force - leaf.dy) * .15 * step) * damp;
      leaf.dx += leaf.vx * step;
      leaf.dy += leaf.vy * step;
      const wind = t * 1.6 + leaf.x * .031 + leaf.y * .013;
      live.globalAlpha = .54 + Math.min(.42, Math.abs(leaf.dx) * .04);
      live.drawImage(leaf.dab, leaf.x - 9 + leaf.dx + Math.sin(wind) * 3.6,
        leaf.y - 6 + leaf.dy + Math.sin(wind + 1.2) * 1.6, 18, 12);
    }
    live.globalAlpha = 1;
    frame = requestAnimationFrame(tick);
  }

  function wake() {
    if (ready && scale && !frame && !document.hidden && !motion.matches) frame = requestAnimationFrame(tick);
  }

  function resize() {
    if (!ready) return;
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = paper.width = Math.round(width * dpr);
    canvas.height = paper.height = Math.round(height * dpr);
    const desktop = getComputedStyle(canvas.parentElement).position === 'fixed';
    scale = Math.min(width * (desktop ? .715 : 1) / W, height / H);
    left = width * (desktop ? .635 : .5) - W * scale / 2;
    top = height * (desktop ? .53 : .48) - H * scale / 2;
    waveScale = Math.min(1.5, dpr * scale);
    waves.width = Math.ceil(W * waveScale);
    waves.height = Math.ceil((H - shore) * waveScale);
    base.setTransform(dpr, 0, 0, dpr, 0, 0);
    base.drawImage(painting, left, top, W * scale, H * scale);
    wake();
  }

  function move(event) {
    if (!scale || motion.matches) return;
    const box = canvas.getBoundingClientRect();
    pointer.x = (event.clientX - box.left - left) / scale;
    pointer.y = (event.clientY - box.top - top) / scale;
  }
  function release() {
    pointer.x = pointer.y = -1000;
  }
  function playback() {
    cancelAnimationFrame(frame);
    frame = previous = 0;
    if (motion.matches) {
      live.resetTransform();
      live.clearRect(0, 0, canvas.width, canvas.height);
      release();
      for (const leaf of leafDabs) leaf.dx = leaf.dy = leaf.vx = leaf.vy = 0;
    } else {
      wake();
    }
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
  art.onload = () => {
    prepare();
    started = performance.now();
    ready = true;
    resize();
  };
  art.src = './public/assets/images/istanbul-shoreline-oil.webp';
})();
