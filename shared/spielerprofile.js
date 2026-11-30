'use strict';

window.Spielerprofile = (() => {
  const profilesKey = 'lesegeschichten-profile-v1';
  const selectionKey = 'lesegeschichten-aktives-profil-v1';
  const prefix = 'lesegeschichten-spielstand-v1:';

  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  }

  function list() {
    const profiles = read(profilesKey);
    return Array.isArray(profiles) ? profiles : [];
  }

  function hasUnassignedProgress() {
    try {
      return Array.from({length: 10}, (_, index) => 'die-eiche-checkpoint-v1-' + (index + 1))
        .concat('silvana-intro-v1', 'silvana-last-screen-v1', 'silvana-completed-scenes-v1')
        .some(key => localStorage.getItem(key) !== null);
    } catch { return false; }
  }

  function active() {
    try {
      const id = sessionStorage.getItem(selectionKey);
      return list().find(profile => profile.id === id) ?? null;
    } catch { return null; }
  }

  function select(id) {
    if (!list().some(profile => profile.id === id)) return;
    sessionStorage.setItem(selectionKey, id);
  }

  function create(value) {
    const name = value.trim().slice(0, 32);
    if (!name) throw new Error('Bitte gib einen Namen ein.');
    const profiles = list();
    if (profiles.some(profile => profile.name.toLocaleLowerCase('de') === name.toLocaleLowerCase('de'))) {
      throw new Error('Diesen Namen gibt es schon.');
    }
    const profile = { id: crypto.randomUUID(), name };
    localStorage.setItem(profilesKey, JSON.stringify([...profiles, profile]));
    select(profile.id);
  }

  function remove(id) {
    localStorage.setItem(profilesKey, JSON.stringify(list().filter(profile => profile.id !== id)));
    for (const story of ['eiche', 'silvana']) localStorage.removeItem(prefix + id + ':' + story);
    if (sessionStorage.getItem(selectionKey) === id) sessionStorage.removeItem(selectionKey);
  }

  function story(name, home) {
    const profile = active();
    if (!profile) location.replace(home);
    const key = prefix + profile?.id + ':' + name;
    const get = () => profile ? read(key) ?? {} : {};
    const current = () => Boolean(profile && active()?.id === profile.id);
    function write(change) {
      if (!current()) return false;
      const next = get();
      if (change(next) === false) return false;
      localStorage.setItem(key, JSON.stringify(next));
      return true;
    }
    addEventListener('pageshow', event => {
      if (event.persisted && !current()) location.replace(home);
    });
    return {get, write, current, profileId: profile?.id};
  }

  return {list, active, select, create, remove, story, hasUnassignedProgress};
})();
