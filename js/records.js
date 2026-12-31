(() => {
  const list = document.querySelector('#track-list');
  const audio = document.querySelector('#preview');
  const play = document.querySelector('#play');
  const canvas = document.querySelector('#waveform');
  const elapsed = document.querySelector('#elapsed');
  const duration = document.querySelector('#duration');
  const message = document.querySelector('#preview-message');
  const storeLink = document.querySelector('#preview-link');
  const cover = document.querySelector('#record-cover');
  const paint = canvas.getContext('2d');

  let selected = 0;
  let activeRequest;
  let artworkRequest;
  let frame = 0;

  const buttons = records.map(({ title, artist }, index) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    for (const value of [title, artist]) {
      const text = document.createElement('span');
      text.textContent = value;
      button.append(text);
    }
    button.addEventListener('click', () => {
      if (index === selected && audio.getAttribute('src')) toggle();
      else load(index);
    });
    item.append(button);
    list.append(item);
    return button;
  });

  const format = (time) => `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`;
  const clipLength = () => Number.isFinite(audio.duration) ? Math.min(30, audio.duration) : 30;

  function render() {
    frame = 0;
    const playing = !audio.paused && !audio.ended;
    play.setAttribute('aria-pressed', String(playing));
    play.setAttribute('aria-label', playing ? 'Pause preview' : 'Play preview');
    const limit = clipLength();
    const time = Math.min(audio.currentTime, limit);
    if (playing && time >= limit) audio.pause();
    elapsed.textContent = format(time);
    duration.textContent = format(limit);
    if (paint) {
      const { clientWidth: width, clientHeight: height } = canvas;
      const density = window.devicePixelRatio || 1;
      const pixels = Math.round(width * density);
      if (canvas.width !== pixels || canvas.height !== Math.round(height * density)) {
        canvas.width = pixels;
        canvas.height = Math.round(height * density);
      }
      paint.setTransform(density, 0, 0, density, 0, 0);
      paint.clearRect(0, 0, width, height);
      for (let index = 0, x = 1; x < width; index++, x += 4) {
        const envelope = 0.4 + 0.6 * Math.abs(Math.sin(index * 0.19 + selected * 0.8));
        const bar = 3 + 19 * envelope * Math.abs(Math.sin(index * 1.89 + selected));
        paint.fillStyle = x / width < time / limit ? '#52524f' : '#d4d4d0';
        paint.fillRect(x, (height - bar) / 2, 2, bar);
      }
    }
    if (!audio.paused) frame = requestAnimationFrame(render);
  }

  function update() {
    if (!frame) render();
  }

  function select(index) {
    if (selected !== index || !artworkRequest) showArtwork(records[index]);
    selected = index;
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  }

  async function lookupTrack(appleId, signal) {
    const url = new URL('https://itunes.apple.com/lookup');
    url.search = new URLSearchParams({ id: appleId, country: 'tr' });
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error('Lookup unavailable');
    const { results } = await response.json();
    return results?.find(track => track.trackId === appleId);
  }

  async function showArtwork({ title, artist, appleId, artworkUrl }) {
    artworkRequest?.abort();
    const request = new AbortController();
    artworkRequest = request;
    const { signal } = request;

    try {
      const url = artworkUrl || (await lookupTrack(appleId, signal))?.artworkUrl100?.replace('100x100bb', '600x600bb');
      if (url && !signal.aborted) {
        const image = new Image();
        image.alt = `Cover art for ${title} by ${artist}`;
        image.src = url;
        await image.decode();
        if (signal.aborted) return;
        cover.replaceChildren(image);
        cover.hidden = false;
        return;
      }
    } catch {
      // Artwork is optional and does not block the preview.
    }
    if (!signal.aborted) {
      cover.replaceChildren();
      cover.hidden = true;
    }
  }

  async function load(index) {
    activeRequest?.abort();
    const request = new AbortController();
    activeRequest = request;
    const { signal } = request;

    select(index);
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    play.disabled = true;
    const { appleId, appleUrl, previewUrl } = records[index];
    storeLink.href = appleUrl;
    storeLink.hidden = false;
    message.textContent = 'Loading preview…';

    let timer;
    try {
      if (previewUrl) {
        audio.src = previewUrl;
        try {
          await audio.play();
          if (!signal.aborted) message.textContent = '';
          return;
        } catch (error) {
          if (signal.aborted || error.name === 'NotAllowedError') throw error;
        }
      }
      message.textContent = 'Finding preview…';
      timer = setTimeout(() => request.abort('timeout'), 8000);
      const refreshed = (await lookupTrack(appleId, signal))?.previewUrl;
      if (signal.aborted) return;
      if (!refreshed) {
        message.textContent = 'No preview is available for this track. Try another song.';
        return;
      }
      if (refreshed === previewUrl) throw new Error('Preview unavailable');
      audio.src = refreshed;
      await audio.play();
      if (!signal.aborted) message.textContent = '';
    } catch (error) {
      if (activeRequest !== request) return;
      message.textContent = error.name === 'NotAllowedError'
        ? 'Press play to start the Apple Music preview.'
        : 'The preview could not be played right now. Try again or pick another song.';
    } finally {
      clearTimeout(timer);
      if (activeRequest === request) {
        play.disabled = false;
        update();
      }
    }
  }

  async function toggle() {
    if (!audio.getAttribute('src') || audio.error) {
      await load(selected);
    } else if (!audio.paused) {
      audio.pause();
    } else {
      if (audio.ended || audio.currentTime >= clipLength()) audio.currentTime = 0;
      try {
        await audio.play();
        message.textContent = '';
      } catch {
        message.textContent = 'The preview could not be played right now. Try again or pick another song.';
      }
    }
  }

  if (buttons.length) {
    select(0);
    play.disabled = false;
    play.addEventListener('click', toggle);
  } else {
    message.textContent = 'No tracks have been added yet.';
  }

  for (const event of ['play', 'pause', 'ended', 'loadedmetadata', 'emptied']) audio.addEventListener(event, update);
  audio.addEventListener('error', () => {
    if (!play.disabled && audio.error && audio.getAttribute('src')) {
      message.textContent = 'The preview could not be played right now. Try again or pick another song.';
    }
  });
  new ResizeObserver(update).observe(canvas);
  update();
})();
