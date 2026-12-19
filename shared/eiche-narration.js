'use strict';

const eicheNarrationRanges = {
  4: [91.55, 121.40],
  5: [121.40, 154.15],
  6: [154.15, 168.30],
  7: [168.30, 209.94],
  8: [209.94, 233.18]
};

function createEicheNarration(section, onChange) {
  const [startTime, endTime] = eicheNarrationRanges[section];
  const audio = new Audio('../../assets/die-eiche/die-eiche-sprachfassung.mp3#t=' + startTime + ',' + endTime);
  audio.preload = 'none';
  let state = 'idle';
  let request = 0;

  function update(next) {
    state = next;
    onChange(state);
  }

  function stop() {
    request++;
    audio.pause();
    audio.currentTime = startTime;
    update('idle');
  }

  function play() {
    const currentRequest = ++request;
    update('playing');
    audio.play().catch(() => {
      if (request === currentRequest) update('error');
    });
  }

  function start() {
    stop();
    if (audio.error) {
      audio.load();
      audio.currentTime = startTime;
    }
    play();
  }

  function togglePause() {
    if (state === 'paused') play();
    else if (state === 'playing') {
      request++;
      audio.pause();
      update('paused');
    }
  }

  audio.addEventListener('timeupdate', () => {
    if (state === 'playing' && audio.currentTime >= endTime) stop();
  });
  audio.addEventListener('pause', () => {
    if (state === 'playing' && audio.currentTime >= endTime - 0.1) stop();
  });
  audio.addEventListener('ended', stop);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'playing') togglePause();
  });
  window.addEventListener('pagehide', stop);
  return {start, stop, togglePause};
}

// Use the same story buttons for the complete recordings and the first three
// chapters. The original audio element and its source stay unchanged.
function mountEicheNarrationButtons(audio, feedback) {
  const controls = document.createElement('div');
  controls.className = 'eiche-narration-controls';
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', 'Vorlesen');
  const button = label => {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = label;
    controls.append(element);
    return element;
  };
  const read = button('Vorlesen');
  const pause = button('Pause');
  const end = button('Beenden');
  let active = false;
  let request = 0;
  if (!feedback) {
    feedback = document.createElement('p');
    feedback.className = 'eiche-narration-status';
    feedback.setAttribute('role', 'status');
    audio.after(feedback);
  }
  audio.after(controls);
  audio.controls = false;
  audio.hidden = true;

  function update() {
    pause.disabled = end.disabled = !active;
    pause.textContent = active && audio.paused ? 'Fortsetzen' : 'Pause';
  }
  function stop() {
    request++;
    active = false;
    audio.pause();
    audio.currentTime = 0;
    update();
  }
  function play() {
    const currentRequest = ++request;
    active = true;
    feedback.textContent = '';
    update();
    audio.play().catch(() => {
      if (request !== currentRequest) return;
      active = false;
      feedback.textContent = 'Die Aufnahme konnte nicht abgespielt werden. Tippe auf Vorlesen, um es erneut zu versuchen.';
      update();
    });
  }
  read.onclick = () => {
    stop();
    if (audio.error) audio.load();
    play();
  };
  pause.onclick = () => {
    if (!active) return;
    if (audio.paused) play();
    else { request++; audio.pause(); update(); }
  };
  end.onclick = stop;
  audio.addEventListener('play', update);
  audio.addEventListener('pause', update);
  audio.addEventListener('ended', () => { active = false; update(); });
  audio.addEventListener('error', () => {
    active = false;
    feedback.textContent = 'Die Aufnahme konnte nicht geladen werden. Tippe auf Vorlesen, um es erneut zu versuchen.';
    update();
  });
  update();
  return {stop};
}
