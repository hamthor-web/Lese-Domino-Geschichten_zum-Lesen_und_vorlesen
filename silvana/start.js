'use strict';
(() => {
  const restart = document.getElementById('silvana-restart');
  restart.addEventListener('click', event => {
    if (!SilvanaProgress.resumeTarget()) return;
    try { SilvanaProgress.restart(); } catch { event.preventDefault(); }
  });
  const resume = document.getElementById('silvana-resume');
  function update() {
    const target = SilvanaProgress.resumeTarget();
    restart.textContent = target ? 'Spiel noch einmal starten' : 'Spiel beginnen';
    resume.disabled = !target;
    resume.onclick = () => { if (target) location.assign(target); };
  }
  update();
  for (const event of ['pageshow', 'storage', 'game-reset']) addEventListener(event, update);
})();
