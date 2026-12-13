'use strict';

function createStorySpeech(onChange) {
  const engine = window.speechSynthesis;
  const Utterance = window.SpeechSynthesisUtterance;
  const available = Boolean(engine && Utterance);
  let state = 'idle';
  let sentences = [];
  let sentenceIndex = 0;
  let wordOffset = 0;
  let active = null;

  function changeState(next) {
    state = next;
    if (state === 'playing') document.addEventListener('visibilitychange', pauseWhenHidden);
    else document.removeEventListener('visibilitychange', pauseWhenHidden);
    onChange();
  }

  function cancel() {
    if (!active) return;
    active = null;
    engine.cancel();
  }

  function stop() {
    cancel();
    sentences = [];
    sentenceIndex = 0;
    wordOffset = 0;
    changeState('idle');
  }

  function readSentence() {
    // Ein neuer Auftrag funktioniert auch dann, wenn resume() wirkungslos bleibt.
    const startOffset = wordOffset;
    const utterance = new Utterance(sentences[sentenceIndex].slice(startOffset));
    utterance.lang = 'de-DE';
    utterance.rate = .85;
    const voice = engine.getVoices().find(voice => /^de(?:[-_]|$)/i.test(voice.lang));
    if (voice) utterance.voice = voice;
    active = utterance;

    utterance.onboundary = event => {
      if (active !== utterance || event.name !== 'word') return;
      const offset = startOffset + event.charIndex;
      if (offset > wordOffset && offset < sentences[sentenceIndex].length) wordOffset = offset;
    };
    utterance.onend = () => {
      if (active !== utterance) return;
      active = null;
      wordOffset = 0;
      sentenceIndex++;
      if (sentenceIndex < sentences.length) readSentence();
      else changeState('ended');
    };

    const fail = () => {
      if (active !== utterance) return;
      active = null;
      changeState('error');
    };
    utterance.onerror = fail;
    try {
      engine.speak(utterance);
    } catch {
      fail();
    }
  }

  function start(text) {
    if (!available) return;
    cancel();
    const parts = typeof Intl.Segmenter === 'function'
      ? Array.from(new Intl.Segmenter('de', {granularity: 'sentence'}).segment(text), part => part.segment)
      : text.split(/(?<=[.!?…»“”])\s+|\n+/u);
    sentences = parts.map(part => part.trim()).filter(Boolean);
    sentenceIndex = 0;
    wordOffset = 0;
    if (!sentences.length) {
      changeState('error');
      return;
    }
    changeState('playing');
    readSentence();
  }

  function pause() {
    cancel();
    changeState('paused');
  }

  function toggle(text) {
    if (!available) return;
    if (state === 'playing') pause();
    else if (state === 'paused') {
      changeState('playing');
      readSentence();
    } else start(text);
  }

  function pauseWhenHidden() {
    if (document.hidden && state === 'playing') pause();
  }

  return {available, get state() { return state; }, start, stop, toggle};
}

function createSilvanaRecording(update, scene) {
  const audio = new Audio();
  audio.preload = 'none';
  audio.src = scene ? `../silvana/endbearbeitung-20261213/szene-${scene}.mp3` : '../silvana/endbearbeitung-20261213/silvana.mp3';
  let state = 'idle';
  let attempt = 0;
  function change(next) {
    state = next;
    update();
  }
  function pause() {
    ++attempt;
    audio.pause();
    change('paused');
  }
  function toggle() {
    if (state === 'playing') return pause();
    if (state === 'error') audio.load();
    if (state === 'ended') audio.currentTime = 0;
    const token = ++attempt;
    change('playing');
    audio.play().catch(() => {
      if (token === attempt) change('error');
    });
  }
  audio.onended = () => change('ended');
  audio.onpause = () => {
    if (audio.paused && !audio.ended && state === 'playing') change('paused');
  };
  audio.onerror = () => change('error');
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'playing') pause();
  });
  return {available: true, get state() { return state; }, toggle, stop() {
    ++attempt;
    audio.pause();
    if (audio.readyState) audio.currentTime = 0;
    change('idle');
  }};
}

function mountStoryReading(container, text, {id = 'audioToggle', title = 'Vorlesegeschichte', label = 'Geschichte vorlesen', statusId = 'audioStatus', readingId, textId, readingLabel = 'Geschichte mitlesen', beforeToggle, recording = false} = {}) {
  const section = document.createElement('section');
  section.className = 'story-end';
  const heading = document.createElement('h2');
  heading.textContent = title;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'primary';
  button.id = id;
  const status = document.createElement('p');
  status.id = statusId;
  status.setAttribute('role', 'status');
  const details = document.createElement('details');
  details.className = 'story-reading';
  if (readingId) details.id = readingId;
  const summary = document.createElement('summary');
  summary.textContent = readingLabel;
  const original = document.createElement('div');
  original.className = 'original';
  if (textId) original.id = textId;
  original.textContent = text;
  details.append(summary, original);
  section.append(heading, button, status, details);
  const actions = Array.from(container.children).find(el => el.matches('.actions, .controls, .scene-transition, .adventure-link'));
  container.insertBefore(section, actions || null);

  const labels = {
    playing: 'Pause',
    paused: 'Weiterhören',
    ended: 'Noch einmal hören',
    error: 'Erneut vorlesen'
  };
  button.dataset.actionLabel = [label, ...Object.values(labels)].join('|');
  // The finale offers both scene 14 and the complete recording.
  const scene = Number(document.querySelector('.scene-menu[data-scene]')?.dataset.scene);
  const folder = scene === 1 ? 'vorschau-einfuehrung' : 'szene-' + scene;
  const isScene = Number.isInteger(scene) && scene >= 1 && scene <= 14 &&
    location.pathname.split('/').includes(folder);
  const speech = recording || isScene
    ? createSilvanaRecording(update, recording ? null : scene) : createStorySpeech(update);
  function update() {
    button.textContent = labels[speech.state] || label;
    button.disabled = !speech.available;
    status.textContent = !speech.available ? 'Die Vorlesestimme ist hier nicht verfügbar.'
      : speech.state === 'error' ? 'Die Vorlesestimme konnte nicht starten.' : '';
    status.hidden = !status.textContent;
  }
  button.onclick = () => {
    beforeToggle?.();
    speech.toggle(text);
  };
  update();
  return speech;
}
