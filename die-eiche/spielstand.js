'use strict';

window.EicheProgress = (() => {
  const section = Number(location.pathname.match(/\/abschnitt-(\d+)\/(?:index\.html)?$/)?.[1]);
  const store = window.Spielerprofile.story('eiche', section ? '../../' : '../');
  const visit = new URLSearchParams(location.search);
  const firstPages = {
    1: {step: 0}, 2: {screen: 'game', pageIndex: 0, question: false},
    3: {step: 0}, 4: {page: 'read1'}, 5: {page: 0}, 6: {page: 0},
    7: {step: 0}, 8: {current: 0}, 9: {screen: 'stairs', stairsEntry: true}, 10: {index: 0},
  };
  const lastPages = {
    1: {step: 7}, 2: {screen: 'bookPage'}, 3: {step: 8},
    4: {page: 'finish'}, 5: {page: 10}, 6: {page: 3},
    7: {step: 9}, 8: {current: 7}, 9: {screen: 'book'},
  };
  const generationOf = data => data.generation ?? '';
  let generation = generationOf(store.get());
  let replay = visit.get('wiederholung');
  if (section && visit.get('neu') === '1') {
    // The restart at the story entrance has its own action. Old replay links remain valid.
    replay = crypto.randomUUID();
    try {
      store.write(data => {
        if (!data.unlocked?.includes(section)) return false;
        (data.replays ??= {})[section] = {id: replay};
      });
    } catch {}
  }

  function applyUrl() {
    const url = new URL(location.href);
    for (const parameter of ['neu', 'einstieg', 'zurueck']) url.searchParams.delete(parameter);
    if (replay) url.searchParams.set('wiederholung', replay);
    history.replaceState(history.state, '', url);
  }

  function current(data) {
    return store.current() && generationOf(data) === generation &&
      (!replay || data.replays?.[section]?.id === replay);
  }

  function isComplete(number) {
    return store.get().unlocked?.includes(number) ?? false;
  }

  function returningToBook(number) {
    return !replay && visit.get('zurueck') === '1' && Object.hasOwn(lastPages, number);
  }

  function readForVisit(number) {
    const data = store.get();
    if (replay && !current(data)) {
      location.replace('../');
      return null;
    }
    const saved = replay ? data.replays?.[number]?.state : data.checkpoints?.[number];
    if (visit.has('neu') || visit.has('einstieg') || visit.has('zurueck')) applyUrl();
    if (!replay && visit.get('einstieg') === '1' && Object.hasOwn(firstPages, number)) {
      const entry = {...saved, ...firstPages[number]};
      if (number === 2) entry.answerPageIndex = saved?.pageIndex;
      return entry;
    }
    if (returningToBook(number) && saved) return {...saved, ...lastPages[number]};
    return saved ?? null;
  }

  function canGoBack(number) {
    return !replay && Object.hasOwn(store.get().checkpoints ?? {}, number - 1);
  }

  function previousPage(number) {
    if (canGoBack(number)) location.assign('../abschnitt-' + (number - 1) + '/?zurueck=1');
  }

  function save(number, state) {
    try {
      store.write(data => {
        if (!current(data)) return false;
        if (replay) data.replays[number].state = state;
        else {
          (data.checkpoints ??= {})[number] = state;
          data.latest = number;
        }
      });
    } catch {}
  }

  function latest() {
    return store.get().latest ?? null;
  }

  function complete(number) {
    try {
      if (!replay && store.write(data => {
        if (!current(data) || data.unlocked?.includes(number)) return false;
        (data.unlocked ??= []).push(number);
      })) dispatchEvent(new Event('eiche-complete'));
    } catch {}
  }

  function newRun(keepUnlocks) {
    const next = crypto.randomUUID();
    if (!store.write(data => {
      Object.assign(data, {generation: next, checkpoints: {}, latest: null, replays: {}});
      if (!keepUnlocks) data.unlocked = [];
    })) return;
    generation = next;
  }

  function resumeUrl() {
    const number = latest();
    return number ? '../abschnitt-' + number + '/' : '../';
  }

  function advance(number) {
    location.assign(replay ? resumeUrl() : '../abschnitt-' + (number + 1) + '/?einstieg=1');
  }

  function updateReplay() {
    const status = document.querySelector('[data-replay-note]');
    if (status) status.hidden = Boolean(store.get().unlocked?.length);
    for (const link of document.querySelectorAll('[data-replay-section]')) {
      link.hidden = !isComplete(Number(link.dataset.replaySection));
    }
  }

  addEventListener('DOMContentLoaded', () => {
    updateReplay();
    if (!replay) return;
    const link = document.createElement('a');
    link.className = 'wiederholung-beenden';
    link.textContent = 'Wiederholung beenden';
    link.href = resumeUrl();
    document.querySelector('.scene-menu')?.before(link);
  });
  addEventListener('eiche-complete', updateReplay);
  addEventListener('game-reset', updateReplay);
  addEventListener('storage', updateReplay);
  addEventListener('pageshow', event => {
    updateReplay();
    if (event.persisted && store.current() && !current(store.get())) location.reload();
  });
  return {readForVisit, returningToBook, canGoBack, previousPage, save, latest, complete, isComplete,
    advance, isReplay: Boolean(replay), restart: () => newRun(true), reset: () => newRun(false)};
})();
