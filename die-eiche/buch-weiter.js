'use strict';

function createEicheBookAdvance(button, advance) {
  if (window.EicheProgress?.isReplay) {
    button.setAttribute('aria-label', 'Zurück zur Geschichte');
  }
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'none';
  video.setAttribute('aria-hidden', 'true');
  const source = '../../assets/die-eiche/abschnitt-8/wuerstchen-weiter-frei.webm';
  const alternate = '../../assets/die-eiche/abschnitt-8/wuerstchen-weiter-animation.webp';
  const agent = navigator.userAgent;
  // WebKit can play VP9 without rendering its alpha channel.
  const useImage = /iPhone|iPad|iPod/.test(agent) ||
    (/AppleWebKit/.test(agent) && !/Chrome|Chromium|Android/.test(agent)) ||
    !video.canPlayType('video/webm; codecs="vp9"');
  if (!useImage) video.src = source;

  const still = new Image(540, 289);
  const animation = new Image(still.width, still.height);
  animation.alt = '';
  animation.hidden = true;
  still.alt = '';
  still.src = '../../assets/die-eiche/abschnitt-8/wuerstchen-weiter-standbild.webp';
  video.width = still.width;
  video.height = still.height;
  video.hidden = true;
  button.replaceChildren(video, animation, still);

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let playback = 0;

  function showStill() {
    video.hidden = true;
    animation.hidden = true;
    still.hidden = false;
  }

  video.addEventListener('error', showStill);
  animation.addEventListener('error', showStill);
  button.addEventListener('click', advance);

  return {
    show() {
      const currentPlayback = ++playback;
      showStill();
      button.hidden = false;
      if (reducedMotion.matches || video.error) return;

      if (useImage) {
        animation.addEventListener('load', () => {
          if (playback !== currentPlayback || button.hidden) return;
          animation.hidden = false;
          still.hidden = true;
        }, {once: true});
        animation.src = alternate;
        return;
      }

      video.currentTime = 0;
      video.play().then(() => {
        if (playback !== currentPlayback || button.hidden || video.error) return;
        video.hidden = false;
        still.hidden = true;
      }, () => {
        if (playback === currentPlayback) showStill();
      });
    },
    hide() {
      playback++;
      button.hidden = true;
      video.pause();
      animation.removeAttribute('src');
    }
  };
}
