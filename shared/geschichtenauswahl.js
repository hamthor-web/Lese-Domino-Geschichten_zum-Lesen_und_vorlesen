'use strict';

(() => {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const parentButton = document.getElementById('eltern-button');
  const parentInfo = document.getElementById('eltern-informationen');
  parentButton.addEventListener('click', () => {
    const open = parentInfo.hidden;
    parentInfo.hidden = !open;
    parentButton.setAttribute('aria-expanded', String(open));
    if (open) {
      parentInfo.querySelector('h2').focus({preventScroll: true});
      parentInfo.scrollIntoView({block: 'start', behavior: reducedMotion.matches ? 'instant' : 'smooth'});
    }
  });


  const profiles = document.getElementById('spielerprofile');
  if (profiles?.open) profiles.addEventListener('close', startIntro, {once: true});
  else startIntro();

  function startIntro() {
    try {
      if (sessionStorage.getItem('lesegeschichten-begruesst-blick1')) return;
      sessionStorage.setItem('lesegeschichten-begruesst-blick1', 'yes');
    } catch {}
    const clip = document.getElementById('begrüßung');
    const still = document.getElementById('lesebild');
    const choices = document.getElementById('geschichten');
    const sound = document.getElementById('intro-klang');
    const toggle = document.getElementById('intro-ton');
    let stopped = false;
    function stopSound() {
      stopped = true;
      sound.pause();
      toggle.style.visibility = 'hidden';
    }
    function playSound() {
      toggle.hidden = false;
      toggle.textContent = 'Ton aus';
      sound.play().catch(error => {
        if (stopped) return;
        if (error.name !== 'NotAllowedError') return stopSound();
        toggle.textContent = 'Ton an';
      });
    }
    toggle.onclick = () => {
      if (sound.paused) playSound();
      else {
        sound.pause();
        toggle.textContent = 'Ton an';
      }
    };
    sound.addEventListener('ended', stopSound);
    sound.addEventListener('error', stopSound);
    choices.addEventListener('click', stopSound);
    document.getElementById('profil-wechsel').addEventListener('click', stopSound);
    window.addEventListener('pagehide', stopSound, {once: true});
    playSound();
    if (reducedMotion.matches) return;
    const deadline = setTimeout(finish, 6500);
    function finish() {
      clearTimeout(deadline);
      clip.pause();
      clip.hidden = true;
      still.hidden = false;
      choices.hidden = false;
    }
    clip.addEventListener('playing', () => {
      if (!clip.hidden && !choices.contains(document.activeElement)) choices.hidden = true;
    }, {once: true});
    clip.addEventListener('ended', finish, {once: true});
    clip.addEventListener('error', finish, {once: true});
    still.hidden = true;
    clip.hidden = false;
    clip.play().catch(finish);
  }
})();
