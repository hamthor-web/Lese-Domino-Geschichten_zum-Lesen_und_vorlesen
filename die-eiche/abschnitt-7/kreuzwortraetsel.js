'use strict';

const words = [
  {answer: 'SPECHT', question: 'Welcher Vogel klopft gegen den Baum?', row: 2, column: 0, image: 'specht'},
  {answer: 'SONNE', question: 'Was geht am Abend unter?', row: 6, column: 1, image: 'sonne'},
  {answer: 'EIER', question: 'Was legen die Tauben?', row: 0, column: 2, down: true, image: 'eier'},
  {answer: 'KÜKEN', question: 'Wer schlüpft aus den Eiern?', row: 8, column: 0, image: 'kueken'},
  {answer: 'TAUBEN', question: 'Welche Vögel haben den Streit mit den Krähen gewonnen?', row: 2, column: 5, down: true, image: 'tauben'},
  {answer: 'RINDE', question: 'Wie heißt die raue Haut des Baumes?', row: 4, column: 3, down: true, image: 'rinde'},
  {answer: 'NEST', question: 'Was bauen die Tauben in der Eiche?', row: 0, column: 1, image: 'nest'}
];
const byId = id => document.getElementById(id);
const crosswordScene = byId('summer-crossword');
const grid = byId('grid');
const finale = byId('crossword-finale');
const finaleVideo = byId('crossword-finale-video');
const finaleSound = byId('crossword-finale-sound');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const board = new Map();
const solved = new Set();
const rewardQueue = [];
let showingReward = false;
let finaleTimer;

for (const [index, word] of words.entries()) {
  word.index = index;
  word.cells = Array.from(word.answer, (letter, offset) => {
    const row = word.row + (word.down ? offset : 0);
    const column = word.column + (word.down ? 0 : offset);
    const key = row + ',' + column;
    if (!board.has(key)) board.set(key, {key, row, column, letter, words: []});
    const cell = board.get(key);
    if (cell.letter !== letter) throw new Error('Ungültige Kreuzung bei ' + key);
    cell.words.push(index);
    return cell;
  });
}
grid.style.setProperty('--columns', 2 + Math.max(...Array.from(board.values(), cell => cell.column)));
grid.style.gridTemplateRows = 'repeat(' + (2 + Math.max(...Array.from(board.values(), cell => cell.row))) + ', var(--tile))';

const saved = summerStory.savedCrossword;
let selected = words[saved?.selected]?.index ?? 0;
let skippedCrossings;

function lettersFrom(value) {
  return String(value ?? '').normalize('NFC').toLocaleUpperCase('de-DE').replace(/[^A-ZÄÖÜẞ]/g, '');
}

for (const cell of board.values()) {
  const box = document.createElement('div');
  box.className = 'cell';
  box.style.gridArea = (cell.row + 2) + ' / ' + (cell.column + 2);
  cell.box = box;
  const starts = cell.words.filter(index => words[index].cells[0] === cell);
  if (starts.length) {
    const number = document.createElement('small');
    number.textContent = starts.map(index => index + 1).join('/');
    number.setAttribute('aria-hidden', 'true');
    box.append(number);
  }

  const input = document.createElement('input');
  input.autocomplete = 'off';
  input.autocapitalize = 'characters';
  input.spellcheck = false;
  input.setAttribute('autocorrect', 'off');
  input.inputMode = 'text';
  input.enterKeyHint = 'next';
  input.setAttribute('aria-label', 'Buchstabenfeld ' + (cell.row + 1) + ', ' + (cell.column + 1));
  input.value = lettersFrom(saved?.letters?.[cell.key]).slice(-1);
  cell.input = input;

  input.addEventListener('focus', () => {
    skippedCrossings = null;
    if (!cell.words.includes(selected)) select(cell.words.find(index => !solved.has(index)) ?? cell.words[0]);
    input.select();
    if (!input.readOnly) {
      const word = words[selected];
      const index = word.cells.indexOf(cell);
      let crossedFrom = index;
      while (crossedFrom > 0 && word.cells[crossedFrom - 1].input.readOnly) crossedFrom--;
      rememberCrossings(word, crossedFrom, index);
    }
  });
  input.addEventListener('click', () => {
    if (!input.readOnly) return;
    const unfinished = cell.words.find(index => !solved.has(index));
    if (solved.has(selected) && unfinished !== undefined) select(unfinished);
    const word = words[selected];
    const index = word.cells.indexOf(cell);
    if (!focusNextCell(word, index)) focusNextCell(word, 0);
  });
  // Mobile keyboards (e.g. Android/Gboard) may emit composing input for
  // ordinary letters. Commit each valid letter immediately; do not wait
  // for the keyboard to finish a whole word in a single crossword cell.
  let compositionCommit = null;
  input.addEventListener('compositionstart', () => { compositionCommit = null; });
  input.addEventListener('input', event => {
    if (compositionCommit && (document.activeElement !== input || input.readOnly)) {
      // The old field can receive a trailing input after focus has moved.
      if (!compositionCommit.processing) input.value = compositionCommit.value;
      return;
    }
    const data = event.data || input.value;
    if (event.isComposing || event.inputType === 'insertCompositionText') {
      if (!lettersFrom(data)) return;
      // Set the guard before moving focus: some browsers synchronously
      // dispatch compositionend from the old field during focus().
      compositionCommit = {value: input.value, processing: true};
      enterLetter(cell, data);
      compositionCommit = {value: input.value, processing: false};
      return;
    }
    compositionCommit = null;
    enterLetter(cell, data);
  });
  input.addEventListener('compositionend', event => {
    if (compositionCommit) {
      if (compositionCommit.processing) return;
      if (document.activeElement !== input || input.readOnly) input.value = compositionCommit.value;
      return;
    }
    if (document.activeElement === input && lettersFrom(event.data)) {
      compositionCommit = {value: input.value, processing: true};
      enterLetter(cell, event.data);
      compositionCommit = {value: input.value, processing: false};
    }
  });
  input.addEventListener('keydown', event => {
    if (event.key !== 'Backspace') return;
    skippedCrossings = null;
    if (input.value) return;
    const cells = words[selected].cells;
    const previous = cells.slice(0, cells.indexOf(cell)).reverse().find(item => !item.input.readOnly);
    previous?.input.focus();
    if (previous) event.preventDefault();
  });
  box.append(input);
  grid.append(box);
}

for (const word of words) {
  const button = document.createElement('button');
  button.className = 'clue';
  button.type = 'button';
  word.button = button;
  word.imageUrl = '../../assets/die-eiche/abschnitt-7/' + word.image + '.webp';
  button.textContent = (word.index + 1) + '. ' + (word.down ? '↓ ' : '→ ') + word.question;
  button.onclick = () => select(word.index, true);
  byId('clues').append(button);
}

function save() {
  const letters = Object.fromEntries(Array.from(board.values(), cell => [cell.key, cell.input.value]));
  summerStory.saveCrossword({selected, letters});
}

function select(index, focus = false) {
  skippedCrossings = null;
  selected = index;
  const word = words[index];
  byId('question').textContent = (index + 1) + '. ' + word.question + ' (' + word.answer.length + ' Buchstaben)';
  for (const cell of board.values()) cell.box.classList.toggle('active', cell.words.includes(index));
  for (const item of words) item.button.setAttribute('aria-pressed', String(item === word));
  if (focus) {
    const unfinished = word.cells.findIndex(cell => cell.input.value !== cell.letter);
    if (unfinished >= 0) focusNextCell(word, unfinished, [], 0);
    else word.cells[0].input.focus();
  }
  save();
}

function wordIsCorrect(word) {
  return word.cells.map(cell => cell.input.value).join('') === word.answer;
}

function markSolved(word, animate) {
  solved.add(word.index);
  const check = document.createElement('span');
  check.className = 'clue-check';
  check.setAttribute('role', 'img');
  check.setAttribute('aria-label', 'gelöst');
  check.textContent = '✓';
  word.button.append(' ', check);
  for (const cell of word.cells) cell.input.readOnly = true;
  const marker = document.createElement('img');
  marker.className = 'marker';
  marker.src = word.imageUrl;
  marker.alt = word.answer;
  marker.style.gridArea = (word.row + (word.down ? 1 : 2)) + ' / ' + (word.column + (word.down ? 2 : 1));
  if (animate) {
    marker.style.visibility = 'hidden';
    rewardQueue.push({word, marker});
  }
  grid.append(marker);
}

function renderProgress() {
  byId('progress').value = solved.size;
  byId('count').textContent = solved.size + ' von ' + words.length + ' Wörtern gefunden';
}

function focusNextCell(word, start, carried = [], crossedFrom = start) {
  const index = word.cells.findIndex((cell, i) => i >= start && !cell.input.readOnly);
  if (index === -1) return false;

  word.cells[index].input.focus();
  rememberCrossings(word, crossedFrom, index, carried);
  return true;
}

function rememberCrossings(word, start, end, carried = []) {
  const cell = word.cells[end];
  const crossed = word.cells.slice(start, end).filter(item => item.input.value === item.letter);
  skippedCrossings = {cell, letters: carried.concat(crossed.map(item => item.letter)), value: cell.input.value};
}

function enterLetter(cell, data) {
  if (cell.input.readOnly) return;
  const active = words[selected];
  const typed = lettersFrom(data ?? cell.input.value);
  let nextIndex = active.cells.indexOf(cell) + 1;
  let carried = [];

  if (typed.length <= 1) {
    // A child can type a whole answer or skip the letters already in the grid.
    const pending = skippedCrossings?.cell === cell ? skippedCrossings : null;
    const crossed = pending?.letters.indexOf(typed) ?? -1;
    if (crossed !== -1 && typed !== cell.letter) {
      pending.letters.splice(0, crossed + 1);
      cell.input.value = pending.value;
      cell.input.select();
      return;
    }
    if (crossed !== -1) carried = [typed];
    cell.input.value = typed;
  } else {
    let offset = 0;
    let index = typed.length >= active.cells.length ? 0 : nextIndex - 1;
    for (; index < active.cells.length && offset < typed.length; index++) {
      const target = active.cells[index];
      if (!target.input.readOnly) target.input.value = typed[offset++];
      else if (target.input.value === typed[offset]) offset++;
    }
    nextIndex = index;
  }
  skippedCrossings = null;

  let found = false;
  for (const word of words) {
    if (!solved.has(word.index) && wordIsCorrect(word)) {
      markSolved(word, true);
      found = true;
    }
  }
  save();

  if (typed) focusNextCell(active, nextIndex, carried);
  if (found) {
    renderProgress();
    if (solved.size === words.length) {

      document.activeElement?.blur();
    }
    void playRewards();
  }
}

function rewardCenter() {
  const boardBounds = grid.getBoundingClientRect();
  const viewport = window.visualViewport;
  const left = viewport?.offsetLeft ?? 0;
  const top = viewport?.offsetTop ?? 0;
  const width = viewport?.width ?? innerWidth;
  const height = viewport?.height ?? innerHeight;
  const size = Math.min(280, width * .7, height * .55);
  return {
    left: Math.max(left, Math.min(left + width - size, boardBounds.left + (boardBounds.width - size) / 2)),
    top: Math.max(top, Math.min(top + height - size, boardBounds.top + (boardBounds.height - size) / 2)),
    width: size,
    height: size
  };
}

function presentReward(image, marker) {
  return new Promise(resolve => {
    let start;
    function draw(now) {
      if (crosswordScene.hidden) {
        resolve();
        return;
      }
      start ??= now;
      const elapsed = now - start;
      const moving = !motion.matches;
      const progress = Math.min(1, Math.max(0, (elapsed - 1500) / 950));
      const eased = progress * progress * (3 - 2 * progress);
      const center = rewardCenter();
      const target = marker.getBoundingClientRect();
      for (const property of ['left', 'top', 'width', 'height']) {
        image.style[property] = (center[property] + (moving ? (target[property] - center[property]) * eased : 0)) + 'px';
      }
      if (elapsed >= (moving ? 2450 : 1500)) resolve();
      else requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  });
}

async function playRewards() {
  if (showingReward) return;
  showingReward = true;
  while (rewardQueue.length) {
    const {word, marker} = rewardQueue.shift();
    if (!crosswordScene.hidden) {
      const image = document.createElement('img');
      image.className = 'reward';
      image.alt = '';
      image.src = word.imageUrl;
      document.body.append(image);
      await presentReward(image, marker);
      image.remove();
    }
    marker.style.visibility = '';
  }
  showingReward = false;
  if (solved.size === words.length) showFinale();
}

function finishFinale() {
  clearTimeout(finaleTimer);
  finaleVideo.pause();
  finale.hidden = true;
  summerStory.finishCrossword();
}

function showFinale() {
  if (crosswordScene.hidden) {
    finishFinale();
    return;
  }
  const still = motion.matches;
  byId('crossword-finale-still').hidden = !still;
  finaleVideo.hidden = still;
  finale.hidden = false;
  finaleTimer = setTimeout(finishFinale, still ? 1800 : 6500);
  if (still) return;

  finaleVideo.play().catch(error => {
    if (finale.hidden) return;
    if (error.name !== 'NotAllowedError') {
      finishFinale();
      return;
    }
    finaleVideo.muted = true;
    finaleSound.hidden = false;
    finaleVideo.play().catch(finishFinale);
  });
}

finaleVideo.addEventListener('ended', finishFinale);
finaleSound.addEventListener('click', () => {
  finaleVideo.currentTime = 0;
  finaleVideo.muted = false;
  finaleSound.hidden = true;
  finaleVideo.play().catch(finishFinale);
});

for (const word of words) {
  if (wordIsCorrect(word)) markSolved(word, false);
}
if (solved.size === words.length) {

  summerStory.finishCrossword();
}
select(selected);
renderProgress();
byId('summer-back').addEventListener('click', () => {
  if (!finale.hidden) finishFinale();
});
addEventListener('pagehide', () => {
  if (!finale.hidden) finishFinale();
});
