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
  function createAmbience() {
    const audio = new AudioContext();
    const buffer = audio.createBuffer(1, audio.sampleRate * 5, audio.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

    const breeze = audio.createBufferSource();
    breeze.buffer = buffer;
    breeze.loop = true;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 390;
    filter.Q.value = 0.3;

    const swell = audio.createOscillator();
    const depth = audio.createGain();
    const water = audio.createGain();
    swell.frequency.value = 0.21;
    depth.gain.value = 0.19;
    water.gain.value = 0.35;
    swell.connect(depth).connect(water.gain);

    volume = audio.createGain();
    volume.gain.value = 0;
    breeze.connect(filter).connect(water).connect(volume).connect(audio.destination);
    breeze.start();
    swell.start();
    return audio;
  }

  sound.addEventListener('click', async () => {
    const enabled = sound.getAttribute('aria-pressed') === 'true';
    sound.disabled = true;
    try {
      context ??= createAmbience();
      if (!enabled) await context.resume();
      volume.gain.setTargetAtTime(enabled ? 0 : 0.32, context.currentTime, 0.18);
      sound.setAttribute('aria-pressed', String(!enabled));
      if (enabled) {
        setTimeout(() => {
          if (sound.getAttribute('aria-pressed') === 'false') context.suspend().catch(() => {});
        }, 900);
      }
    } catch {
      sound.hidden = true;
    } finally {
      sound.disabled = false;
    }
  });
})();
