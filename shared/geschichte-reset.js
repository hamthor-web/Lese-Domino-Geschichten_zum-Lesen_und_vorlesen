'use strict';

(() => {
  const isEiche = document.documentElement.dataset.app === 'eiche';
  const title = isEiche ? 'Die Eiche' : 'Silvana';
  const status = document.getElementById('app-status');
  document.getElementById('zuruecksetzen').addEventListener('click', () => {
    const profile = window.Spielerprofile.active();
    if (!profile || !confirm('Möchtest du „' + title + '“ für das Profil „' + profile.name + '“ zurücksetzen?')) return;
    try {
      if (isEiche) EicheProgress.reset();
      else SilvanaProgress.reset();
      dispatchEvent(new Event('game-reset'));
      status.textContent = 'Der Spielfortschritt wurde zurückgesetzt.';
    } catch {
      status.textContent = 'Der Spielfortschritt konnte nicht zurückgesetzt werden.';
    }
  });
})();
