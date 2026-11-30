'use strict';

const reading = 'Die Eiche freut sich über ihre neuen Blätter. Sie ist stolz auf jedes einzelne. Sie liebt ihre Blätter wie eine Mutter ihre Kinder. Wenn der Wind weht, rauschen die Blätter laut. Die Eiche ist größer als im letzten Jahr.';
const original = 'Die Eiche sah es mit Vergnügen. Und mit Stolz. Denn sie liebte jedes ihrer Blätter wie eine Mutter ihre Kinder. Wenn der Wind nun durch die Äste fuhr, rauschte sie mächtig und machte sich noch größer, als sie das letzte Jahr gewesen war.';
const parts = ['Schein', 'Mutter', 'grün', 'Eichen', 'Socken', 'Liebe', 'Wolken', 'Baum', 'Sonnen', 'hell'];
const compounds = [
  {first: 'Mutter', second: 'Liebe', word: 'Mutterliebe'},
  {first: 'Eichen', second: 'Baum', word: 'Eichenbaum'},
  {first: 'hell', second: 'grün', word: 'hellgrün'},
  {first: 'Sonnen', second: 'Schein', word: 'Sonnenschein'}
];
const nonsense = ['Wolken', 'Socken'].map(part => parts.indexOf(part));
const reviewPrompts = [
  'Gibt es das?',
  'Hast du schon mal so etwas gesehen?',
  'Das kenne ich gar nicht!',
  'Komisches Wort, oder?',
  'Das ist merkwürdig.',
  'Seltsames Wort, oder?'
];
const byId = id => document.getElementById(id);
const screen = byId('screen');
const next = byId('next');
const back = byId('back');
const film = byId('springVideo');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const section = 6;
const lastPage = 3;
const speech = createStorySpeech(() => {
  const feedback = byId('speechFeedback');
  if (feedback) {
    feedback.textContent = speech.state === 'error'
      ? 'Die Vorlesestimme ist gerade nicht verfügbar. Du kannst die Geschichte mitlesen.'
      : '';
  }
});

function emptyState() {
  return {page: 0, pairs: [], nonsenseWord: null};
}

function findCompound(first, second) {
  return compounds.find(pair => pair.first === parts[first] && pair.second === parts[second]);
}

function restore() {
  const saved = EicheProgress.readForVisit(section);
  if (!Array.isArray(saved?.pairs)) return emptyState();

  const used = new Set();
  const pairs = saved.pairs.filter(pair => {
    if (!Array.isArray(pair) || pair.length !== 2) return false;
    const [first, second] = pair;
    if (!Number.isInteger(first) || !Number.isInteger(second) ||
        !findCompound(first, second) || used.has(first) || used.has(second)) return false;
    used.add(first);
    used.add(second);
    return true;
  });
  const nonsenseWord = ['Wolkensocken', 'Sockenwolken'].includes(saved.nonsenseWord) ? saved.nonsenseWord : null;
  const canResumeAfterExercise = pairs.length === compounds.length && nonsenseWord;
  const page = canResumeAfterExercise && (saved.page === 2 || saved.page === lastPage)
    ? saved.page : saved.page > 0 ? 1 : 0;
  return {page, pairs, nonsenseWord};
}

let state = restore();
let selected = null;
let attempt = null;

function save() {
  EicheProgress.save(section, state);
}

function navigate(page) {
  if (EichePageTurn.busy) return;
  speech.stop();
  film.pause();
  screen.querySelector('.nonsense-reward video')?.pause();
  byId('bookClip')?.pause();
  EichePageTurn.run(() => {
    selected = null;
    attempt = null;
    state.page = page;
    save();
    render();
    byId('stepTitle').focus({preventScroll: true});
    window.scrollTo(0, 0);
  }, page < state.page);
}

function paper(title, content = '') {
  return '<div class="paper"><h2 id="stepTitle" tabindex="-1">' + title + '</h2>' + content + '</div>';
}

function drawExercise() {
  screen.innerHTML = paper('Setze Wörter zusammen',
    '<p>Tippe zwei Wörter in der richtigen Reihenfolge an. Tippe auf ein zusammengesetztes Wort, um seine Karten zurückzulegen. Aus zwei Karten kannst du ein Quatschwort bauen. Finde es!</p>') +
    '<div class="word-game"><div class="compound-bank" role="group" aria-label="Lose Wörter"></div>' +
    '<p class="feedback" id="feedback" role="status"></p>' +
    '<div class="compound-results" role="group" aria-label="Zusammengesetzte Wörter"></div>' +
    '<div id="wordAttempt" class="compound-attempt" hidden></div>' +
    '<div id="nonsenseResult" hidden></div></div>';
  const bank = screen.querySelector('.compound-bank');
  for (const [id, part] of parts.entries()) {
    const button = makeButton('');
    const label = document.createElement('span');
    label.textContent = part;
    button.append(label);
    button.classList.add('compound-part');
    button.dataset.part = id;
    button.setAttribute('aria-pressed', 'false');
    bank.append(button);
  }
  for (const [first, second] of state.pairs) showJoinedWord(first, second);
  if (state.nonsenseWord) showNonsense();
  if (exerciseComplete()) announce(EicheFeedback.praise() + ' Du hast alle Wörter sortiert.');
  updateExerciseCompletion();
}

function makeButton(label) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'game-button';
  button.textContent = label;
  return button;
}

function partButton(id) {
  return screen.querySelector('[data-part="' + id + '"]');
}

function exerciseComplete() {
  return state.pairs.length === compounds.length && Boolean(state.nonsenseWord);
}

function updateExerciseCompletion() {
  const complete = exerciseComplete();
  screen.querySelector('.compound-bank').hidden = complete;
  next.disabled = !complete;
}

function setPartsUsed(ids, used) {
  for (const id of ids) {
    const button = partButton(id);
    button.disabled = used;
    if (used) button.setAttribute('aria-hidden', 'true');
    else button.removeAttribute('aria-hidden');
  }
}

function showJoinedWord(first, second) {
  setPartsUsed([first, second], true);
  const {word} = findCompound(first, second);
  const button = makeButton(word);
  button.dataset.joined = word;
  button.setAttribute('aria-label', word + ' auseinandernehmen');
  screen.querySelector('.compound-results').append(button);
  return button;
}

function showNonsense({newlySolved = false} = {}) {
  setPartsUsed(nonsense, true);
  const result = byId('nonsenseResult');
  result.replaceChildren(byId(state.nonsenseWord).content.cloneNode(true));
  const figure = result.querySelector('figure');
  figure.append(byId('rewardFilmControls').content.cloneNode(true));
  const controls = EicheFilmControls.connect(figure.querySelector('video'), figure.querySelector('.film-controls'));
  result.hidden = false;
  if (newlySolved) {
    figure.querySelector('[data-split-nonsense]').focus();
    if (!motion.matches) controls.play();
  }
}

function announce(message) {
  byId('feedback').textContent = message;
}

function select(id) {
  if (selected !== null) partButton(selected).setAttribute('aria-pressed', 'false');
  selected = id;
  if (selected !== null) partButton(selected).setAttribute('aria-pressed', 'true');
}

function reviewAttempt(first, second) {
  attempt = {first, second};
  setPartsUsed([first, second], true);
  screen.querySelector('.compound-bank').inert = true;

  const word = parts[first] + parts[second].toLowerCase();
  const combined = makeButton(word);
  combined.dataset.splitWord = '';
  combined.setAttribute('aria-label', word + ' wieder trennen');
  combined.setAttribute('aria-describedby', 'attemptNotice');
  const questionMark = document.createElement('span');
  questionMark.className = 'clay-question';
  questionMark.setAttribute('aria-hidden', 'true');
  questionMark.textContent = '?';
  const panel = byId('wordAttempt');
  const notice = document.createElement('p');
  notice.id = 'attemptNotice';
  notice.className = 'feedback';
  notice.setAttribute('role', 'status');
  panel.replaceChildren(questionMark, combined, notice);
  panel.hidden = false;
  announce('');
  const prompt = reviewPrompts[Math.floor(Math.random() * reviewPrompts.length)];
  notice.textContent = 'Lies noch einmal. ' + prompt;
  combined.focus();
  notice.scrollIntoView({block: 'nearest'});
}

function resolveAttempt({focus = true} = {}) {
  if (!attempt) return;
  const {first, second} = attempt;
  attempt = null;
  byId('wordAttempt').hidden = true;
  byId('wordAttempt').replaceChildren();
  screen.querySelector('.compound-bank').inert = false;
  setPartsUsed([first, second], false);
  if (focus) partButton(first).focus();
}

function splitNonsense() {
  const first = state.nonsenseWord === 'Wolkensocken' ? nonsense[0] : nonsense[1];
  select(null);
  resolveAttempt({focus: false});
  const result = byId('nonsenseResult');
  result.querySelector('video').pause();
  result.replaceChildren();
  result.hidden = true;
  state.nonsenseWord = null;
  setPartsUsed(nonsense, false);
  announce('');
  updateExerciseCompletion();
  save();
  partButton(first).focus();
}

function combine(first, second, keyboard = false) {
  select(null);
  if (nonsense.includes(first) && nonsense.includes(second)) {
    state.nonsenseWord = parts[first] + parts[second].toLowerCase();
    showNonsense({newlySolved: true});
    save();
    updateExerciseCompletion();
    announce(exerciseComplete() ? EicheFeedback.praise() + ' Du hast alle Wörter sortiert.' : '');
    return;
  }

  const pair = findCompound(first, second);
  if (!pair) {
    reviewAttempt(first, second);
    return;
  }

  state.pairs.push([first, second]);
  const joined = showJoinedWord(first, second);
  joined.classList.add('just-joined');
  if (keyboard) joined.focus();
  announce(exerciseComplete() ? EicheFeedback.praise() + ' Du hast alle Wörter sortiert.' : pair.word + ' ist richtig!');
  byId('feedback').scrollIntoView({block: 'nearest'});
  save();
  updateExerciseCompletion();
}

function drawOriginal() {
  screen.innerHTML = paper('Jetzt höre der Geschichte zu!',
    '<h3 class="story-title">Frühlingsbeginn</h3><p>' + original + '</p>') +
    '<div class="read-aloud"><button type="button" class="game-button" data-speech="start">Vorlesen</button>' +
    '<button type="button" class="game-button" data-speech="stop">Stopp</button></div>' +
    '<p class="feedback" id="speechFeedback" role="status"></p>';
  if (!speech.available) {
    screen.querySelectorAll('[data-speech]').forEach(button => button.disabled = true);
    byId('speechFeedback').textContent = 'Auf diesem Gerät kannst du die Geschichte mitlesen.';
  }
}

function drawBook() {
  screen.replaceChildren(byId('bookTransition').content.cloneNode(true));
  const clip = byId('bookClip');
  const controls = byId('bookFilmControls');
  next.hidden = true;

  function revealTitle() {
    if (!clip.isConnected || clip.hidden) return;
    EicheProgress.complete(section);
    clip.hidden = true;
    controls.hidden = true;
    byId('bookStill').hidden = false;
    byId('bookTitle').hidden = false;
    bookAdvance.show();
  }

  if (EicheProgress.returningToBook(section) || motion.matches) {
    revealTitle();
    return;
  }
  clip.addEventListener('ended', revealTitle, {once: true});
  clip.addEventListener('error', revealTitle, {once: true});
  EicheFilmControls.playTransition(clip, controls, revealTitle);
}

function render() {
  const page = state.page;
  byId('film').hidden = page !== 0;
  byId('layout').classList.toggle('wide', page !== 0);
  byId('counter').textContent = (page + 1) + ' / ' + (lastPage + 1);
  back.disabled = page === 0 && !EicheProgress.canGoBack(section);
  bookAdvance.hide();
  next.hidden = false;
  next.disabled = false;
  next.textContent = 'Weiter';

  if (page === 0) {
    screen.innerHTML = paper('Lies selbst', '<p>' + reading + '</p>');
    if (!motion.matches) {
      if (film.readyState) film.currentTime = 0;
      oakFilmControls.play();
    }
    oakFilmControls.update();
  } else if (page === 1) drawExercise();
  else if (page === 2) drawOriginal();
  else {
    drawBook();
  }
}

screen.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.hasAttribute('data-part')) {
    const id = Number(button.dataset.part);
    if (selected === id) select(null);
    else if (selected === null) {
      select(id);
      announce('');
    } else combine(selected, id, event.detail === 0);
  } else if (button.hasAttribute('data-split-nonsense')) {
    splitNonsense();
  } else if (button.hasAttribute('data-split-word')) {
    resolveAttempt();
  } else if (button.dataset.joined) {
    if (attempt) return;
    const index = state.pairs.findIndex(([first, second]) => findCompound(first, second).word === button.dataset.joined);
    const [[first, second]] = state.pairs.splice(index, 1);
    const origin = button.getBoundingClientRect();
    button.remove();
    select(null);
    setPartsUsed([first, second], false);
    updateExerciseCompletion();
    save();
    announce('');
    partButton(first).focus({preventScroll: true});
    EicheFeedback.moveCard(partButton(first), origin);
    EicheFeedback.moveCard(partButton(second), origin);
  } else if (button.dataset.speech === 'start') speech.start(original);
  else if (button.dataset.speech === 'stop') speech.stop();
});

const oakFilmControls = EicheFilmControls.connect(film, byId('film').querySelector('.film-controls'));

back.addEventListener('click', () => {
  if (EichePageTurn.busy) return;
  if (state.page === 0) EicheProgress.previousPage(section);
  else navigate(state.page - 1);
});
const bookAdvance = createEicheBookAdvance(byId('bookAdvance'), () => {
  if (!EichePageTurn.busy) location.assign('../abschnitt-7/?einstieg=1');
});
next.addEventListener('click', () => {
  if (EichePageTurn.busy) return;
  if (state.page < lastPage) navigate(state.page + 1);
});
addEventListener('pagehide', () => {
  speech.stop();
  film.pause();
  screen.querySelector('.nonsense-reward video')?.pause();
  byId('bookClip')?.pause();
});

byId('infoButton').addEventListener('click', () => byId('info').showModal());
const settings = byId('settings');
byId('settingsButton').addEventListener('click', event => {
  settings.hidden = !settings.hidden;
  event.currentTarget.setAttribute('aria-expanded', String(!settings.hidden));
});
for (const [id, variable, percent] of [['letters', '--letters', false], ['boardSize', '--board', true]]) {
  byId(id).addEventListener('input', event => {
    const {value, nextElementSibling} = event.target;
    document.documentElement.style.setProperty(variable, percent ? value + '%' : Number(value) / 100);
    nextElementSibling.value = value + ' %';
  });
}

save();
render();
