'use strict';

function createEicheBookAdvance(button, advance) {
  const video = button.querySelector('video');
  const label = button.querySelector('span');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function enable() {
    if (!button.hidden) button.disabled = false;
  }

  function showFallback() {
    video.hidden = true;
    label.hidden = false;
    enable();
  }

  video.addEventListener('ended', enable);
  video.addEventListener('error', showFallback);
  button.addEventListener('click', advance);

  return {
    show() {
      button.hidden = false;
      button.disabled = true;
      if (reducedMotion.matches || video.error) {
        showFallback();
        return;
      }
      video.hidden = false;
      label.hidden = true;
      video.currentTime = 0;
      video.play().catch(showFallback);
    },
    hide() {
      button.hidden = true;
      video.pause();
    }
  };
}
