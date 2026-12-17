'use strict';

window.SilvanaProgress = (() => {
  const store = window.Spielerprofile.story('silvana', '../');
  const path = location.pathname.match(/\/(vorschau-einfuehrung|szene-(?:[2-9]|1[0-4]))\/(?:index\.html)?$/)?.[1];
  const number = path === 'vorschau-einfuehrung' ? 1 : Number(path?.slice(6));
  const params = new URLSearchParams(location.search);
  const scenePath = scene => scene === 1 ? 'vorschau-einfuehrung' : 'szene-' + scene;
  const generationOf = data => data.generation ?? '';
  let generation = generationOf(store.get());
  let replay = params.get('wiederholung');
  let activeScreen;
  let restoreScreen;
  let restoring = false;
  // The early scenes each have an explicit, screen-specific Back action. A
  // per-document entry routes browser Back to that action instead of undoing
  // the last transition (which may itself have been a Back button click).
  const buttonBack = number >= 1 && number <= 8;
  const backKey = JSON.stringify([path, store.profileId, generation]);
  let backArmed = false;

  if (path && params.get('neu') === '1') {
    replay = crypto.randomUUID();
    try {
      store.write(data => {
        if (!data.unlocked?.includes(number)) return false;
        (data.replays ??= {})[path] = {id: replay};
      });
    } catch {}
  }

  function current(data) {
    return store.current() && generationOf(data) === generation &&
      (!replay || data.replays?.[path]?.id === replay);
  }

  function readScene(data = store.get()) {
    if (!current(data)) return {};
    return (replay ? data.replays?.[path] : data.scenes?.[path]) ?? {};
  }

  function changeScene(change) {
    try {
      store.write(data => {
        if (!path || !current(data)) return false;
        const scene = replay ? data.replays[path] : ((data.scenes ??= {})[path] ??= {});
        change(scene, data);
        if (!replay) data.latest = path;
      });
    } catch {}
  }

  function repeatActivity() {
    location.assign('?neu=1&aufgabe=1');
  }

  function completed() {
    return (store.get().unlocked ?? []).slice();
  }

  function finish(scene) {
    if (restoring) return;
    changeScene((state, data) => {
      state.complete = true;
      if (!replay && !data.unlocked?.includes(scene)) (data.unlocked ??= []).push(scene);
    });
    dispatchEvent(new Event('silvana-progress'));
  }

  function newRun(keepUnlocks) {
    const next = crypto.randomUUID();
    if (!store.write(data => {
      Object.assign(data, {generation: next, scenes: {}, latest: null, replays: {}});
      if (!keepUnlocks) data.unlocked = [];
    })) return;
    generation = next;
  }

  function resumeTarget() {
    const latest = store.get().latest;
    return latest ? '../' + latest + '/?fortsetzen=1' : null;
  }

  function resumeOrHome() {
    return resumeTarget() ?? '../silvana/';
  }

  function previousScene(scene) {
    if (replay) return resumeOrHome();
    const previous = scenePath(scene);
    const ending = store.get().scenes?.[previous]?.complete ? '?abschnitt=abschluss' : '';
    return '../' + previous + '/' + ending;
  }

  function advance(scene) {
    const repeatNext = replay && store.get().unlocked?.includes(scene);
    location.assign('../' + scenePath(scene) + (repeatNext ? '/?neu=1' : '/?einstieg=1'));
  }

  function read(historyState) {
    const saved = historyState?.silvana;
    return saved?.profile === store.profileId && saved?.generation === generation &&
      saved?.replay === replay && saved?.path === path ? saved.screen : undefined;
  }

  function remember(screen) {
    changeScene(state => { state.screen = screen; });
  }

  function checkpoint(screen) {
    if (restoring || screen === activeScreen) return;
    remember(screen);
    const data = {...history.state, silvana: {profile: store.profileId, generation, replay, path, screen}};
    if (buttonBack) {
      if (!backArmed && history.state?.silvanaBack?.key !== backKey) {
        history.replaceState({...data, silvanaBack: {key: backKey, base: true}}, '');
        history.pushState({...data, silvanaBack: {key: backKey, base: false}}, '');
      } else {
        history.replaceState({...data, silvanaBack: {key: backKey, base: false}}, '');
      }
      backArmed = true;
    } else if (activeScreen === undefined) history.replaceState(data, '');
    else history.pushState(data, '');
    activeScreen = screen;
  }

  function show(screen) {
    if (!restoreScreen || screen === undefined) return;
    activeScreen = screen;
    remember(screen);
    restoring = true;
    try { restoreScreen(screen); } finally { restoring = false; }
  }

  function connect(initial, restore, scene = number, ending = 'finish', taskStart) {
    const data = store.get();
    if (replay && !current(data)) {
      location.replace('../silvana/');
      return true;
    }
    restoreScreen = restore;
    const url = new URL(location.href);
    const entry = params.has('neu') || params.has('einstieg');
    const repeatTask = replay && params.has('aufgabe') ? taskStart : undefined;
    const endingRequested = params.get('abschnitt') === 'abschluss' && data.scenes?.[scenePath(scene)]?.complete;
    for (const parameter of ['neu', 'einstieg', 'fortsetzen', 'abschnitt', 'aufgabe']) url.searchParams.delete(parameter);
    if (replay) url.searchParams.set('wiederholung', replay);
    history.replaceState(entry ? null : history.state, '', url);
    const saved = entry ? repeatTask : (endingRequested ? ending : read(history.state) ?? readScene(data).screen);
    checkpoint(saved ?? initial);
    if (saved === undefined || saved === initial) return false;
    show(saved);
    return true;
  }

  addEventListener('popstate', event => {
    if (!buttonBack) { show(read(event.state)); return; }
    if (!backArmed || event.state?.silvanaBack?.key !== backKey || !event.state.silvanaBack.base) return;
    const button = document.getElementById('back');
    const dialog = document.querySelector('dialog[open]');
    if (dialog || (button && !button.disabled && button.getClientRects().length &&
        getComputedStyle(button).visibility !== 'hidden')) {
      // Re-arm the same-document entry before running exactly the same action
      // as the visible button, including the scene's own cleanup and animations.
      history.pushState({...event.state, silvana: {profile: store.profileId, generation, replay, path, screen: activeScreen},
        silvanaBack: {key: backKey, base: false}}, '');
      if (dialog) dialog.close();
      else button.click();
    } else {
      backArmed = false;
      history.back();
    }
  });
  addEventListener('pageshow', event => {
    if (!event.persisted || !store.current()) return;
    if (!current(store.get())) location.reload();
    else if (activeScreen !== undefined) remember(activeScreen);
  });

  return {completed, finish, checkpoint, connect, previousScene, advance, repeatActivity, resumeTarget, resumeOrHome,
    restart: () => newRun(true), reset: () => newRun(false),
    isReplay: Boolean(replay), sceneComplete: () => Boolean(readScene().complete),
    task: () => readScene().task, saveTask: task => { if (!restoring) changeScene(state => { state.task = task; }); }};
})();
