(() => {
  const restart = document.getElementById('eiche-restart');
  restart.addEventListener('click', event => {
    if (EicheProgress.latest() === null) return;
    try { EicheProgress.restart(); } catch { event.preventDefault(); }
  });

  const resume = document.getElementById('eiche-resume');

  function updateStart() {
    const section = EicheProgress.latest();
    resume.disabled = section === null;
    restart.textContent = section === null ? 'Spiel beginnen' : 'Spiel noch einmal starten';
    resume.onclick = () => { if (section !== null) location.assign('./abschnitt-' + section + '/'); };
  }

  updateStart();
  addEventListener('pageshow', updateStart);
  addEventListener('storage', updateStart);
  addEventListener('game-reset', updateStart);
})();
