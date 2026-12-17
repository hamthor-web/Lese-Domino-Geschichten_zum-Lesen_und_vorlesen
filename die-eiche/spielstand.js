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
  let newExtraVisit = visit.get('lesetreppe') === '1';
  const extraStairs = section === 9 && (newExtraVisit || visit.get('lesetreppe') === 'weiter');
  let extraSource = newExtraVisit ? null : visit.get('stand');
  const nextExtra = state => window.EicheLesetreppen?.nextExtra(state?.stairs?.stairs) ?? null;
  if (section && visit.get('neu') === '1') {
    // The restart at the story entrance has its own action. Old replay links remain valid.
    replay = crypto.randomUUID();
    try {
      store.write(data => {
        if (!data.unlocked?.includes(section)) return false;
        if (section === 9) preserveStairs(data);
        (data.replays ??= {})[section] = {id: replay};
      });
    } catch {}
  }

  function applyUrl() {
    const url = new URL(location.href);
    for (const parameter of ['neu', 'einstieg', 'zurueck']) url.searchParams.delete(parameter);
    if (replay) url.searchParams.set('wiederholung', replay);
    if (extraStairs) url.searchParams.set('lesetreppe', 'weiter');
    if (extraSource) url.searchParams.set('stand', extraSource);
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

  function stairsSources(data) {
    const replayProgress = data.replays?.[9];
    const practice = data.stairsPractice;
    return [
      {id: 'spiel', state: data.checkpoints?.[9], owner: data},
      {id: replayProgress?.id, state: replayProgress?.state, owner: replayProgress},
      {id: 'uebung', state: practice?.state, owner: practice},
    ];
  }

  function bestStairs(data) {
    const lesetreppen = window.EicheLesetreppen;
    if (!lesetreppen) return null;
    let best = null;
    for (const source of stairsSources(data)) {
      const stairs = source.state?.stairs?.stairs;
      if (!Array.isArray(stairs) || !lesetreppen.solved(0, stairs[0])) continue;
      const next = nextExtra(source.state);
      const rank = next ?? lesetreppen.puzzles.length + 1;
      const partial = next === null ? 0 : (stairs[next - 1]?.letters?.length ?? stairs[next - 1]?.placed?.length ?? 0);
      if (!best || rank > best.rank || (rank === best.rank && partial > best.partial)) {
        best = {...source, rank, partial};
      }
    }
    return best;
  }

  function preserveStairs(data) {
    const progress = bestStairs(data);
    if (progress && progress.owner !== data.stairsPractice) {
      data.stairsPractice = {state: {stairs: progress.state.stairs}};
    }
  }

  function extraProgress(data) {
    const id = replay || extraSource;
    if (!id) return bestStairs(data);
    return stairsSources(data).find(source => source.id === id && source.state);
  }

  function readForVisit(number) {
    const data = store.get();
    if (replay && !current(data)) {
      location.replace('../');
      return null;
    }
    const saved = replay ? data.replays?.[number]?.state : data.checkpoints?.[number];
    if (extraStairs) {
      const progress = extraProgress(data);
      const cursor = newExtraVisit ? null : progress?.owner.extraStairs;
      const currentStair = cursor?.current ?? nextExtra(progress?.state);
      if (currentStair === null) {
        location.replace(extraReturnUrl());
        return null;
      }
      if (!replay && !extraSource) {
        extraSource = progress.id;
        applyUrl();
      } else if (newExtraVisit) applyUrl();
      newExtraVisit = false;
      return {...saved, screen: 'stairs', stairs: {...progress.state.stairs, current: currentStair, selected: cursor?.selected}};
    }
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
    return !replay && !extraStairs && Object.hasOwn(store.get().checkpoints ?? {}, number - 1);
  }

  function previousPage(number) {
    if (canGoBack(number)) location.assign('../abschnitt-' + (number - 1) + '/?zurueck=1');
  }

  function save(number, state) {
    try {
      store.write(data => {
        if (!current(data)) return false;
        if (extraStairs) {
          const progress = extraProgress(data);
          const checkpoint = progress?.state?.stairs;
          if (!checkpoint || !state.stairs || state.stairs.current < 2) return false;
          const index = state.stairs.current - 1;
          checkpoint.stairs[index] = state.stairs.stairs[index];
          progress.owner.extraStairs = {current: state.stairs.current, selected: state.stairs.selected};
        } else if (replay) data.replays[number].state = state;
        else {
          (data.checkpoints ??= {})[number] = state;
          data.latest = number;
        }
      });
    } catch {}
    if (number === 9) dispatchEvent(new Event('eiche-stairs-progress'));
  }

  function latest() {
    return store.get().latest ?? null;
  }

  function complete(number) {
    try {
      if (!replay && !extraStairs && store.write(data => {
        if (!current(data) || data.unlocked?.includes(number)) return false;
        (data.unlocked ??= []).push(number);
      })) dispatchEvent(new Event('eiche-complete'));
    } catch {}
  }

  function newRun(keepUnlocks) {
    const next = crypto.randomUUID();
    if (!store.write(data => {
      if (keepUnlocks) preserveStairs(data);
      else {
        data.unlocked = [];
        delete data.stairsPractice;
      }
      Object.assign(data, {generation: next, checkpoints: {}, latest: null, replays: {}});
      delete data.extraStairs;
    })) return;
    generation = next;
  }

  function resumeUrl() {
    const number = latest();
    return number ? '../abschnitt-' + number + '/' : '../';
  }

  function advance(number) {
    const next = number + 1;
    const repeatNext = replay && store.get().unlocked?.includes(next);
    location.assign('../abschnitt-' + next + (repeatNext ? '/?neu=1' : '/?einstieg=1'));
  }

  function extraReturnUrl() {
    return replay ? '../abschnitt-9/?wiederholung=' + encodeURIComponent(replay) : resumeUrl();
  }

  function updateReplay() {
    const data = store.get();
    const activeReplay = section === 9 && replay && current(data);
    const replayAvailable = activeReplay && nextExtra(data.replays[9].state) !== null;
    const available = replayAvailable || nextExtra(bestStairs(data)?.state) !== null;
    const status = document.querySelector('[data-replay-note]');
    if (status) status.hidden = Boolean(data.unlocked?.length || available);
    const links = [...document.querySelectorAll('[data-replay-section]')];
    for (const link of links) link.hidden = !data.unlocked?.includes(Number(link.dataset.replaySection));
    const chapter = links.find(link => link.dataset.replaySection === '9');
    let extra = document.getElementById('more-stairs-menu');
    let chapterLabel = document.getElementById('more-stairs-chapter');
    if (!extra && available && chapter) {
      chapterLabel = document.createElement('span');
      chapterLabel.id = 'more-stairs-chapter';
      chapterLabel.textContent = chapter.textContent;
      extra = document.createElement('a');
      extra.id = 'more-stairs-menu';
      extra.textContent = 'Noch eine Lesetreppe legen';
      chapter.after(chapterLabel, extra);
    }
    if (extra) {
      extra.hidden = !available;
      chapterLabel.hidden = !available || !chapter.hidden;
      const target = new URL('../abschnitt-9/?lesetreppe=1', location.href);
      if (replayAvailable) target.searchParams.set('wiederholung', replay);
      extra.href = target.href;
    }
  }


  // A chapter contains multiple screens in one document. Keep exactly one
  // same-document back entry and let the currently visible Back button decide
  // how to move (including returning to the previous chapter or replay).
  const backKey = section ? JSON.stringify([section, store.profileId, generation, replay, extraStairs]) : null;
  let backArmed = false;
  function armBack() {
    if (!backKey || backArmed) return;
    if (history.state?.eicheBack?.key !== backKey || history.state.eicheBack.base) {
      history.replaceState({...history.state, eicheBack: {key: backKey, base: true}}, '');
      history.pushState({...history.state, eicheBack: {key: backKey, base: false}}, '');
    }
    backArmed = true;
  }
  function gameBack(event) {
    if (!backArmed || event.state?.eicheBack?.key !== backKey || !event.state.eicheBack.base) return;
    backArmed = false;
    const dialog = document.querySelector('dialog[open]');
    const button = [...document.querySelectorAll('button#back, button#readBack, button#bookBack, button#chapterBack, button#summer-back, button#blatt-back, button#change-back, button#book-back')]
      .find(node => node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden');
    if (dialog || window.EichePageTurn?.busy || (button && !button.disabled)) {
      armBack();
      if (dialog) dialog.close();
      else if (!window.EichePageTurn?.busy) button.click();
    } else {
      // At the entrance, where the game offers no Back action, permit the
      // browser's normal back navigation rather than trapping the player.
      history.back();
    }
  }
  if (backKey && typeof document !== 'undefined') {
    addEventListener('DOMContentLoaded', armBack);
    addEventListener('popstate', gameBack);
  }

  addEventListener('DOMContentLoaded', updateReplay);
  addEventListener('eiche-complete', updateReplay);
  addEventListener('eiche-stairs-progress', updateReplay);
  addEventListener('game-reset', updateReplay);
  addEventListener('storage', updateReplay);
  addEventListener('pageshow', event => {
    updateReplay();
    if (event.persisted && store.current() && !current(store.get())) location.reload();
  });
  return {readForVisit, returningToBook, canGoBack, previousPage, save, latest, complete, isComplete,
    advance, extraStairs, leaveExtraStairs: () => location.assign(extraReturnUrl()), isReplay: Boolean(replay), restart: () => newRun(true), reset: () => newRun(false)};
})();
