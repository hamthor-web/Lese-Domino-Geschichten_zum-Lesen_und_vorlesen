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
