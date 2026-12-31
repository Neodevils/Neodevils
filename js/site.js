(() => {
  const clock = document.querySelector('#clock');
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true,
  });
  const updateClock = () => {
    const now = new Date();
    clock.dateTime = now.toISOString();
    clock.textContent = format.format(now);
  };
  updateClock();
  setInterval(updateClock, 1000);

  const copy = document.querySelector('.copy');
  const label = copy.querySelector('span');
  const email = 'neodevils_contact@icloud.com';
  copy.addEventListener('click', async () => {
    copy.disabled = true;
    try {
      await navigator.clipboard.writeText(email);
      label.textContent = 'Copied';
    } catch {
      label.textContent = email;
    } finally {
      setTimeout(() => {
        label.textContent = 'Email';
        copy.disabled = false;
      }, 2000);
    }
  });

  const sound = document.querySelector('.sound');
  if (!sound) return;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) {
    sound.hidden = true;
    return;
  }

  let context;
  let volume;
  let noise;
  let enabled = true;
  let started = false;
  let hoverAttempted = false;
  let muteTimer;
  function createAmbience() {
    const audio = new AudioContext();
    noise = audio.createBuffer(1, audio.sampleRate * 7, audio.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

    volume = audio.createGain();
    volume.gain.value = 0;
    volume.connect(audio.destination);

    const water = audio.createBufferSource();
    water.buffer = noise;
    water.loop = true;
    const swell = audio.createOscillator();
    swell.frequency.value = .23;
    const lap = audio.createOscillator();
    lap.frequency.value = .46;
    const drift = audio.createOscillator();
    drift.frequency.value = .071;

    function layer(frequency, level, q) {
      const filter = audio.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = frequency;
      filter.Q.value = q;
      const gain = audio.createGain();
      gain.gain.value = level;
      water.connect(filter).connect(gain).connect(volume);
      return { filter, gain };
    }
    function modulate(source, amount, param) {
      const depth = audio.createGain();
      depth.gain.value = amount;
      source.connect(depth).connect(param);
    }
    const wash = layer(220, .35, .62);
    const ripples = layer(920, .13, .85);
    modulate(swell, .18, wash.gain.gain);
    modulate(drift, 63, wash.filter.frequency);
    modulate(swell, .062, ripples.gain.gain);
    modulate(lap, .038, ripples.gain.gain);
    modulate(lap, 280, ripples.filter.frequency);
    water.start();
    swell.start();
    lap.start();
    drift.start();
    return audio;
  }

  document.addEventListener('shoreline:rustle', ({ detail }) => {
    if (!enabled || !started || context?.state !== 'running' || !Number.isFinite(detail)) return;
    const start = context.currentTime;
    const intensity = Math.max(0, Math.min(1, detail));
    const duration = .17 + intensity * .18;
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = .82;
    filter.frequency.setValueAtTime(1550 + intensity * 850, start);
    filter.frequency.exponentialRampToValueAtTime(940, start + duration);
    const dryLeaves = context.createGain();
    dryLeaves.gain.setValueAtTime(.0001, start);
    dryLeaves.gain.exponentialRampToValueAtTime(.055 + intensity * .16, start + .025);
    dryLeaves.gain.exponentialRampToValueAtTime(.016, start + .083);
    dryLeaves.gain.exponentialRampToValueAtTime(.03 + intensity * .055, start + .112);
    dryLeaves.gain.exponentialRampToValueAtTime(.0001, start + duration);
    source.connect(filter).connect(dryLeaves).connect(volume);
    source.start(start, Math.random() * (noise.duration - duration), duration);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      dryLeaves.disconnect();
    };
  });

  function setVolume(level) {
    volume.gain.setTargetAtTime(level, context.currentTime, .18);
  }

  const activationEvents = ['pointermove', 'mouseenter', 'pointerdown', 'pointerup', 'keydown', 'touchend', 'click'];
  function stopListeningForActivation() {
    for (const type of activationEvents) document.removeEventListener(type, activate, true);
  }
  function wake() {
    if (enabled && context.state === 'running') {
      started = true;
      setVolume(.42);
      stopListeningForActivation();
    }
  }
  function activate(event) {
    if (!event.isTrusted || !enabled || sound.contains(event.target)) return;
    if (context.state === 'running') {
      wake();
      return;
    }
    if (event.type === 'pointermove' || event.type === 'mouseenter') {
      if (hoverAttempted) return;
      hoverAttempted = true;
    }
    context.resume().then(wake).catch(() => {});
  }

  try {
    context = createAmbience();
    for (const type of activationEvents) document.addEventListener(type, activate, true);
  } catch {
    sound.hidden = true;
    return;
  }

  sound.addEventListener('click', () => {
    enabled = !enabled;
    sound.setAttribute('aria-pressed', String(enabled));
    clearTimeout(muteTimer);
    try {
      if (enabled) {
        context.resume().then(wake).catch(() => {});
      } else {
        setVolume(0);
        muteTimer = setTimeout(() => context.suspend().catch(() => {}), 1000);
      }
    } catch {
      sound.hidden = true;
    }
  });
})();
