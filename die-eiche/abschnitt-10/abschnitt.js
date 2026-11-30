'use strict';

(() => {
  const get = id => document.getElementById(id);
  const screens = ['intro', 'feelings', 'hunt', 'snow', 'listen-section', 'finale', 'listen'].map(get);
  const chapter = get('chapter');
  const back = get('back');
  const next = get('next');
  const fresh = () => ({ version: 2, index: 0, feeling: '', animal: '', found: false, snowFinished: false });
  const saved = EicheProgress.readForVisit(10);
  let state = { ...fresh(), ...saved, version: 2 };
  if (saved && saved.version !== 2 && saved.index === 6) state.index = 5;
  if (!screens[state.index]) state = fresh();
  if (state.index === 6 || (saved && state.index === 5 && saved.snowFinished === undefined && EicheProgress.isComplete(10))) state.snowFinished = true;
  if (new URLSearchParams(location.search).has('einstieg')) {
    const url = new URL(location.href);
    url.searchParams.delete('einstieg');
    history.replaceState(history.state, '', url);
    state.index = 0;
  }
  const save = () => EicheProgress.save(10, state);
  let revealing = false;
  let revealTimer;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  const video = get('opening-film');
  const filmStatus = get('film-status');
  function filmError(error) {
    filmStatus.textContent = error?.name === 'NotAllowedError'
      ? 'Tippe auf „Abspielen“, um den Film zu starten.'
      : 'Der Film konnte nicht abgespielt werden.';
  }
  const film = EicheFilmControls.connect(video, screens[0].querySelector('.film-controls'), { onError: filmError });
  video.addEventListener('error', () => filmError(video.error));
  video.addEventListener('playing', () => { filmStatus.textContent = ''; });

  const feelings = {
    sad: 'Ein Abschied kann traurig machen. Im Text findet die Eiche auch etwas Tröstliches: Ihre Blätter helfen den Igeln und geben ihr später wieder Kraft.',
    proud: 'Die Eiche blickt zuversichtlich nach vorn. Sie weiß, dass ihre Blätter den Igeln helfen und später als Erde zu ihr zurückkommen.',
  };
  function showFeeling() {
    for (const button of document.querySelectorAll('[data-feeling]')) {
      button.setAttribute('aria-pressed', String(button.dataset.feeling === state.feeling));
    }
    get('feeling-feedback').textContent = feelings[state.feeling] ?? '';
  }
  document.querySelectorAll('[data-feeling]').forEach(button => {
    button.onclick = () => {
      state.feeling = button.dataset.feeling;
      showFeeling();
      updateNav();
      save();
    };
  });

  const leaf = get('glitter-leaf');
  const hidingPlace = get('hiding-place');
  const snore = get('snore');
  const snoreToggle = get('snore-toggle');
  const snoreStatus = get('snore-status');
  let snoreMuted = false;
  function showSnoreControl() {
    const silent = snoreMuted || snore.paused;
    const label = silent ? 'Schnarchen einschalten' : 'Schnarchen ausschalten';
    snoreToggle.textContent = silent ? '🔇' : '🔊';
    snoreToggle.title = label;
    snoreToggle.setAttribute('aria-label', label);
  }
  function playSnore() {
    if (snoreMuted) return;
    snore.volume = .65;
    snore.play().then(() => {
      if (state.index === 2) snoreStatus.textContent = '';
      showSnoreControl();
    }).catch(error => {
      if (error.name === 'AbortError' || state.index !== 2) return;
      snoreStatus.textContent = 'Tippe auf den Lautsprecher, um das Schnarchen zu hören.';
      showSnoreControl();
    });
  }
  snoreToggle.onclick = () => {
    if (snore.paused || snoreMuted) {
      snoreMuted = false;
      if (snore.ended) snore.currentTime = 0;
      playSnore();
    } else {
      snoreMuted = true;
      snore.pause();
      showSnoreControl();
    }
  };
  snore.addEventListener('ended', showSnoreControl);
  const oak = hidingPlace.querySelector('.oak-scene');
  const bedroom = hidingPlace.querySelector('.bedroom');
  const huntFeedback = get('hunt-feedback');
  const huntInstruction = get('hunt-instruction');
  const animals = [...document.querySelectorAll('[data-animal]')];
  function showHunt() {
    const found = state.found && !revealing;
    hidingPlace.classList.toggle('revealing', revealing);
    leaf.classList.toggle('lift', revealing);
    leaf.hidden = found;
    leaf.disabled = revealing;
    oak.hidden = found;
    bedroom.hidden = !state.found;
    get('snore-controls').hidden = !found;
    huntInstruction.hidden = state.found;
    huntFeedback.textContent = found ? 'Da schläft der Igel! Sogar seine Decke und sein Kissen sind Eichenblätter.' : '';
    for (const button of animals) {
      button.setAttribute('aria-pressed', String(button.dataset.animal === state.animal));
      button.disabled = state.found;
    }
  }
  for (const button of animals) {
    button.onclick = () => {
      if (state.found) return;
      state.animal = button.dataset.animal;
      leaf.classList.remove('stuck');
      showHunt();
      save();
    };
  }
  leaf.onclick = () => {
    if (state.found || EichePageTurn.busy) return;
    if (!state.animal) {
      huntFeedback.textContent = 'Wähle zuerst ein Tier.';
      return;
    }
    if (state.animal !== 'igel') {
      leaf.classList.remove('stuck');
      void leaf.offsetWidth;
      leaf.classList.add('stuck');
      huntFeedback.textContent = 'Das Blatt sitzt fest. Welches Tier könnte es noch sein?';
      return;
    }
    state.found = true;
    revealing = !reduced.matches;
    save();
    showHunt();
    updateNav();
    if (revealing) {
      revealTimer = setTimeout(() => {
        revealing = false;
        showHunt();
        updateNav();
        playSnore();
        next.focus({ preventScroll: true });
      }, 2700);
    } else {
      playSnore();
      next.focus({ preventScroll: true });
    }
  };

  const flakes = screens[3].querySelector('.flakes');
  for (let i = 0; i < 36; i++) {
    const flake = document.createElement('span');
    flake.style.setProperty('--left', (i * 29 % 100) + '%');
    flake.style.setProperty('--size', (2 + i * 7 % 6) + 'px');
    flake.style.setProperty('--duration', (5 + i % 5) + 's');
    flake.style.setProperty('--delay', '-' + (i * .57 % 8) + 's');
    flake.style.setProperty('--rest', (i * 31 % 95) + '%');
    flakes.append(flake);
  }

  const endTitle = get('snow-end-title');
  const encore = get('whole-encore');
  const snowVideo = get('snow-finale');
  const snowStatus = get('snow-status');
  const snowFilm = EicheFilmControls.connect(snowVideo, get('finale').querySelector('.film-controls'), {
    onError(error) {
      snowStatus.textContent = error?.name === 'NotAllowedError'
        ? 'Tippe auf „Abspielen“, um das Schneefinale zu starten.'
        : 'Das Schneefinale konnte nicht abgespielt werden.';
    },
  });
  function showSnowEnding(finished) {
    endTitle.hidden = encore.hidden = !finished;
  }
  snowVideo.addEventListener('playing', () => {
    snowStatus.textContent = '';
    showSnowEnding(false);
  });
  snowVideo.addEventListener('ended', () => {
    if (state.index !== 5) return;
    state.snowFinished = true;
    save();
    showSnowEnding(true);
    if (state.feeling && state.found) EicheProgress.complete(10);
  });
  encore.onclick = () => {
    if (!encore.hidden && state.index === 5) turn(() => { state.index = 6; });
  };

  function connectNarration(audio, read, pause, stop, status) {
    let active = false;
    function finish() {
      active = false;
      pause.hidden = stop.hidden = true;
      pause.textContent = 'Pause';
    }
    function reset() {
      finish();
      audio.pause();
      audio.currentTime = 0;
      status.textContent = '';
    }
    function playbackError() {
      if (!active) return;
      finish();
      status.textContent = 'Die Aufnahme konnte nicht abgespielt werden. Tippe auf den Vorleseknopf, um es erneut zu versuchen.';
    }
    function play() {
      audio.play().catch(error => {
        if (error.name !== 'AbortError') playbackError();
      });
    }
    read.onclick = () => {
      reset();
      if (audio.error) audio.load();
      active = true;
      pause.hidden = stop.hidden = false;
      play();
    };
    pause.onclick = () => {
      if (!active) return;
      if (audio.paused) {
        pause.textContent = 'Pause';
        play();
      } else {
        audio.pause();
        pause.textContent = 'Fortsetzen';
      }
    };
    stop.onclick = reset;
    audio.addEventListener('error', playbackError);
    audio.addEventListener('ended', () => {
      if (!active) return;
      finish();
    });
    return reset;
  }

  const stopSection = connectNarration(get('section-audio'), get('read-section'), get('pause-section'), get('stop-section'), get('section-reading-status'));
  const stopWholeStory = connectNarration(get('whole-story'), get('read-aloud'), get('pause-reading'), get('stop-reading'), get('reading-status'));
  function stopReading() {
    stopSection();
    stopWholeStory();
  }
  addEventListener('pagehide', stopReading);

  function updateNav() {
    back.disabled = state.index === 0 && !EicheProgress.canGoBack(10);
    get('counter').textContent = (state.index + 1) + ' / ' + screens.length;
    next.hidden = (state.index === 1 && !state.feeling) ||
      (state.index === 2 && (!state.found || revealing)) ||
      state.index >= 5;
  }

  function render(focus = true) {
    video.pause();
    snowVideo.pause();
    snore.pause();
    showSnoreControl();
    snoreStatus.textContent = '';
    stopReading();
    clearTimeout(revealTimer);
    revealing = false;
    leaf.classList.remove('stuck');
    screens.forEach((screen, index) => { screen.hidden = index !== state.index; });
    showFeeling();
    showHunt();
    updateNav();
    if (state.index === 2 && state.found) playSnore();
    if (state.index === 5) {
      showSnowEnding(state.snowFinished);
      if (state.snowFinished && !snowVideo.ended) {
        const showLastFrame = () => {
          if (state.index === 5 && snowVideo.paused) snowVideo.currentTime = Math.max(0, snowVideo.duration - .04);
        };
        if (snowVideo.readyState) showLastFrame();
        else snowVideo.addEventListener('loadedmetadata', showLastFrame, { once: true });
      } else if (!state.snowFinished) snowFilm.play();
    }
    if (state.index === 0) {
      if (video.ended) video.currentTime = 0;
      film.play();
    }
    if (focus) {
      const target = screens[state.index].querySelector('h2') ?? chapter;
      target.focus({ preventScroll: true });
      scrollTo(0, 0);
    }
    save();
  }

  function turn(change, backward = false) {
    EichePageTurn.run(() => {
      change();
      render();
    }, backward);
  }
  next.onclick = () => {
    if (!next.hidden) turn(() => { state.index++; });
  };
  back.onclick = () => {
    if (state.index === 0) {
      if (!EichePageTurn.busy) EicheProgress.previousPage(10);
    } else turn(() => { state.index--; }, true);
  };
  const info = get('info');
  get('infoBtn').onclick = () => info.showModal();
  get('infoClose').onclick = () => info.close();
  const settings = get('settings');
  const settingsButton = get('settingsButton');
  settingsButton.onclick = () => {
    settings.hidden = !settings.hidden;
    settingsButton.setAttribute('aria-expanded', String(!settings.hidden));
  };
  get('letters').oninput = event => {
    const value = event.target.valueAsNumber;
    document.documentElement.style.setProperty('--letters', value / 100);
    get('lettersOut').value = value + ' %';
  };
  get('boardSize').oninput = event => {
    const value = event.target.value + '%';
    document.documentElement.style.setProperty('--board', value);
    get('boardOut').value = value.replace('%', ' %');
  };
  render(false);
})();

