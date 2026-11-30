'use strict';

(() => {
  const profiles = window.Spielerprofile;
  const dialog = document.getElementById('spielerprofile');
  const list = document.getElementById('profil-liste');
  const switchButton = document.getElementById('profil-wechsel');
  const deleteButton = document.getElementById('profil-loeschen');
  const closeButton = document.getElementById('profil-schliessen');
  document.getElementById('profil-altstaende').hidden = !profiles.hasUnassignedProgress();
  const status = document.getElementById('profil-status');

  function update() {
    const active = profiles.active();
    switchButton.textContent = active ? 'Profil: ' + active.name : 'Profil wählen';
    deleteButton.hidden = !active;
    closeButton.hidden = !active;
    return active;
  }

  function open() {
    const active = update();
    list.replaceChildren(...profiles.list().map(profile => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = profile.name;
      if (profile.id === active?.id) button.setAttribute('aria-current', 'true');
      button.onclick = () => {
        profiles.select(profile.id);
        finish();
      };
      return button;
    }));
    status.textContent = '';
    if (!dialog.open) dialog.showModal();
  }

  function finish() {
    dialog.close();
    update();
    switchButton.focus();
  }

  dialog.addEventListener('cancel', event => {
    if (!profiles.active()) event.preventDefault();
  });
  document.getElementById('profil-anlegen').onsubmit = event => {
    event.preventDefault();
    try {
      profiles.create(new FormData(event.currentTarget).get('name'));
      event.currentTarget.reset();
      finish();
    } catch (error) {
      status.textContent = error.message;
    }
  };
  deleteButton.onclick = () => {
    const profile = profiles.active();
    if (!profile || !confirm('Profil „' + profile.name + '“ und alle zugehörigen Spielstände löschen?')) return;
    profiles.remove(profile.id);
    open();
  };
  closeButton.onclick = finish;
  switchButton.onclick = open;
  function refresh() {
    if (!update() || dialog.open) open();
  }
  addEventListener('pageshow', refresh);
  addEventListener('storage', refresh);
  refresh();
})();
