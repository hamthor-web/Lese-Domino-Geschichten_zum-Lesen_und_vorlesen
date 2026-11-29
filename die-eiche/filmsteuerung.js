'use strict';

const EicheFilmControls = {
  playTransition(video, controls, revealTitle) {
    const play = () => video.play().then(() => {
      controls.hidden = true;
    }).catch(error => {
      if (!video.isConnected || video.closest('[hidden]') || error.name === 'AbortError') return;
      if (error.name === 'NotAllowedError') controls.hidden = false;
      else revealTitle();
    });
    controls.querySelector('button').onclick = play;
    play();
  },

  connect(video, controls, {replayOnly = false, onMute, onError} = {}) {
    const toggle = controls.querySelector('.film-toggle');
    const sound = controls.querySelector('.film-sound');

    function update() {
      toggle.textContent = replayOnly || video.ended ? 'Noch einmal abspielen' : video.paused ? 'Abspielen' : 'Pause';
      if (sound) {
        sound.textContent = video.muted ? '🔇' : '🔊';
        const label = video.muted ? 'Ton einschalten' : 'Ton ausschalten';
        sound.setAttribute('aria-label', label);
        sound.title = label;
      }
    }

    function play(allowMutedFallback = false) {
      const source = video.src;
      return video.play().catch(error => {
        if (error.name === 'AbortError' || !video.isConnected || video.src !== source) return;
        if (allowMutedFallback && error.name === 'NotAllowedError' && !video.muted) {
          video.muted = true;
          return play();
        }
        if (error.name !== 'NotAllowedError') onError?.(error);
      }).finally(update);
    }

    for (const event of ['emptied', 'play', 'pause', 'ended', 'volumechange']) {
      video.addEventListener(event, update);
    }
    toggle.addEventListener('click', () => {
      if (replayOnly || video.ended) video.currentTime = 0;
      if (replayOnly || video.paused) play();
      else video.pause();
    });
    sound?.addEventListener('click', () => {
      video.muted = !video.muted;
      update();
      onMute?.(video.muted);
    });
    update();
    return {play, update};
  }
};
