window.EicheProgress = (() => {
  const sections = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const prefix = 'die-eiche-checkpoint-v1-';
  const resetKey = 'die-eiche-reset-v1';
  const latestKey = 'die-eiche-last-section';
  const completionKey = section => 'die-eiche-completed-section-' + section;
  const version = localStorageValue(resetKey);

  function localStorageValue(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function read(section) {
    try { return JSON.parse(localStorageValue(prefix + section)); } catch { return null; }
  }
  const firstPages = {
    2: {screen: 'game', pageIndex: 0, question: false},
    3: {step: 0}, 4: {page: 'read1'}, 5: {page: 0},
    6: {page: 0}, 7: {step: 0}, 8: {current: 0},
  };
  const lastPages = {
    1: {step: 7}, 2: {screen: 'bookPage'}, 3: {step: 8},
    4: {page: 'finish'}, 5: {page: 10}, 6: {page: 3},
    7: {step: 9}, 8: {current: 7}, 9: {screen: 'book'},
  };
  const visit = new URLSearchParams(location.search);
  function returningToBook(section) {
    return visit.get('zurueck') === '1' && isComplete(section) && Object.hasOwn(lastPages, section);
  }
  function readForVisit(section) {
    const url = new URL(location.href);
    const fresh = visit.get('neu') === '1';
    const onEntry = visit.get('einstieg') === '1' && Object.hasOwn(firstPages, section);
    const onBack = visit.get('zurueck') === '1';
    if (fresh || onEntry || onBack) {
      url.searchParams.delete('neu');
      if (onEntry) url.searchParams.delete('einstieg');
      url.searchParams.delete('zurueck');
      history.replaceState(history.state, '', url);
    }
    if (fresh) return null;
    const saved = read(section);
    if (onEntry) {
      const entryState = {...saved, ...firstPages[section]};
      if (section === 2) entryState.answerPageIndex = saved?.pageIndex;
      return entryState;
    }
    if (returningToBook(section)) return {...saved, ...lastPages[section]};
    return saved;
  }
  function canGoBack(section) {
    return section > 1 && isComplete(section - 1);
  }
  function previousPage(section) {
    if (canGoBack(section)) location.assign('../abschnitt-' + (section - 1) + '/?zurueck=1');
  }
  function save(section, state) {
    if (localStorageValue(resetKey) !== version) return;
    try {
      localStorage.setItem(prefix + section, JSON.stringify({...state, updated: Date.now()}));
      localStorage.setItem(latestKey, String(section));
    } catch {}
  }
  function latest() {
    const section = Number(localStorageValue(latestKey));
    if (sections.includes(section) && read(section)) return section;
    return sections.filter(n => read(n)).sort((a,b) => (read(b).updated ?? 0) - (read(a).updated ?? 0))[0] ?? null;
  }
  function updateReplay() {
    for (const link of document.querySelectorAll('[data-replay-section]')) {
      const section = Number(link.dataset.replaySection);
      link.hidden = !isComplete(section);
    }
  }
  function complete(section) {
    if (localStorageValue(resetKey) !== version) return;
    try { localStorage.setItem(completionKey(section), 'yes'); } catch {}
    dispatchEvent(new Event('eiche-complete'));
  }
  function isComplete(section) {
    return localStorageValue(completionKey(section)) === 'yes';
  }
  function secondUnlocked() {
    return isComplete(1) || isComplete(2) || Boolean(read(2));
  }
  function thirdUnlocked() {
    return isComplete(2) || isComplete(3) || Boolean(read(3));
  }
  function reset() {
    localStorage.setItem(resetKey, String(Date.now()));
    for (const section of sections) {
      localStorage.removeItem(prefix + section);
      localStorage.removeItem(completionKey(section));
    }
    localStorage.removeItem(latestKey);
  }
  addEventListener('DOMContentLoaded', updateReplay);
  addEventListener('eiche-complete', updateReplay);
  addEventListener('storage', updateReplay);
  addEventListener('pageshow', event => {
    updateReplay();
    if (event.persisted && localStorageValue(resetKey) !== version) location.reload();
  });
  return {readForVisit, returningToBook, canGoBack, previousPage, save, latest, complete, isComplete, secondUnlocked, thirdUnlocked, reset};
})();
