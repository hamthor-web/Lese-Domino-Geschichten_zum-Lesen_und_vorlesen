'use strict';

const chapterState = EicheProgress.readForVisit(9) ?? {};
const openAtBeginning = chapterState.stairsEntry === true;
delete chapterState.stairsEntry;
if (openAtBeginning) delete chapterState.optionalReturn;

const stairsGame = (() => {
  const media = JSON.parse(document.querySelector('#media').textContent);
  const cellKey = cell => cell.join(',');
  const {puzzles, cells, solved, nextExtra} = EicheLesetreppen;
  const get = id => document.getElementById(id);
  const intro = get('intro');
  const exercise = get('exercise');
  const words = get('words');
  const board = get('board');
  const next = get('next');
  const back = get('back');
  const feedback = get('feedback');
  const more = get('more-stairs');
  if (EicheProgress.extraStairs) more.textContent = 'Noch eine?';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function newPuzzle(puzzle) {
    const order = puzzle.words.map((_, index) => index);
    for (let item = order.length - 1; item > 0; item--) {
      const other = Math.floor(Math.random() * (item + 1));
      [order[item], order[other]] = [order[other], order[item]];
    }
    return { starter: order[0], order, letters: [] };
  }

  function restorePuzzle(puzzle, state) {
    if (!Array.isArray(state?.order) || state.order.length !== puzzle.words.length ||
        !Number.isInteger(state.starter) || !puzzle.words[state.starter]) return newPuzzle(puzzle);
    if (Array.isArray(state.letters)) return state;
    const letters = [];
    const occupied = new Set(puzzle.paths[state.starter].map(cell => cell.join(',')));
    for (const word of state.placed ?? []) {
      if (word === state.starter || !puzzle.words[word]) continue;
      puzzle.paths[word].forEach((cell, index) => {
        const key = cell.join(',');
        if (!occupied.has(key)) letters.push({ word, from: index, to: index });
        occupied.add(key);
      });
    }
    return { starter: state.starter, order: state.order, letters };
  }

  const saved = chapterState.stairs;
  let states = puzzles.map((puzzle, index) => restorePuzzle(puzzle, saved?.stairs?.[index]));
  let current = !openAtBeginning && Number.isInteger(saved?.current) && saved.current >= 0 && saved.current <= puzzles.length ? saved.current : 0;
  let selected = !openAtBeginning ? saved?.selected ?? null : null;
  let activePlacement;
  let clearQuestion;
  let squares;
  let sprigs;
  let directions;
  let sourceRows;
  let currentPraise = '';

  const video = intro.querySelector('video');
  const controls = intro.querySelector('.film-controls');
  const mediaStatus = get('mediaStatus');
  const videoError = error => {
    if (intro.hidden) return;
    mediaStatus.textContent = error?.name === 'NotAllowedError'
      ? 'Tippe auf „Abspielen“, um das Video zu starten.'
      : 'Das Video konnte nicht abgespielt werden. Tippe auf „Abspielen“, um es erneut zu versuchen.';
  };
  const film = EicheFilmControls.connect(video, controls, { onError: videoError });
  video.addEventListener('error', () => videoError(video.error));
  video.addEventListener('playing', () => { mediaStatus.textContent = ''; });
  controls.querySelector('.film-toggle').addEventListener('click', () => {
    if (video.error) video.load();
  }, { capture: true });
  video.src = media.storm;

  const activePuzzle = () => puzzles[current - 1];
  const activeState = () => states[current - 1];
  const currentCells = (page = current) => cells(puzzles[page - 1], states[page - 1]);
  const wordComplete = (index, cells) => {
    const puzzle = activePuzzle();
    return puzzle.paths[index].every((cell, position) =>
      cells.get(cellKey(cell))?.letter === puzzle.words[index][position]);
  };
  const complete = (page = current) => page > 0 && solved(page - 1, states[page - 1]);

  function save() {
    chapterState.stairs = { current, stairs: states, selected };
    saveChapter('stairs');
    get('counter').textContent = current > 1 ? 'Lesetreppe ' + current + ' / ' + puzzles.length : (current + 1) + ' / 10';
  }

  function stopPlacement() {
    activePlacement?.abort();
    activePlacement = undefined;
    window.clearTimeout(clearQuestion);
  }

  function updateNavigation() {
    const optionalReturn = current > 1 && (EicheProgress.extraStairs || chapterState.optionalReturn);
    back.disabled = current === 0 && !EicheProgress.canGoBack(9);
    next.hidden = current === 1 && (!complete() || Boolean(activePlacement));
    next.textContent = optionalReturn ? 'Zurück zur Geschichte' : 'Weiter';
    const another = EicheProgress.extraStairs ? nextExtra(states) !== null : current < puzzles.length;
    get('stair-options').hidden = current === 0 || !another || !complete() || Boolean(activePlacement);
  }

  function usedSources(puzzle, state, wordIndex, occupied) {
    const word = puzzle.words[wordIndex];
    const used = new Set(state.letters.filter(move => move.word === wordIndex).map(move => move.from));
    puzzle.paths[wordIndex].forEach((cell, index) => {
      const entry = occupied.get(cellKey(cell));
      if (entry?.letter !== word[index] || entry.move?.word === wordIndex) return;
      const source = !used.has(index) ? index : [...word].findIndex((letter, i) => letter === word[index] && !used.has(i));
      if (source >= 0) used.add(source);
    });
    return used;
  }

  function updatePuzzle(pending = '', animate = false) {
    const puzzle = activePuzzle();
    const state = activeState();
    const occupied = currentCells();
    const finished = !activePlacement && complete();
    for (const [key, square] of squares) {
      const entry = occupied.get(key);
      square.firstElementChild.textContent = entry?.letter ?? '';
      square.classList.toggle('seed', Boolean(entry && !entry.move));
      square.classList.toggle('pending', pending === key);
      const corner = square.classList.contains('joint') ? ' an der Ecke' : '';
      const label = entry ? (entry.move && !finished ? entry.letter + ' zurücklegen' : entry.letter) : 'Leeres Kästchen' + corner;
      square.setAttribute('aria-label', label);
      const disabled = finished || Boolean(entry && !entry.move);
      square.setAttribute('aria-disabled', String(disabled));
      square.tabIndex = disabled ? -1 : 0;
    }
    if (!activePlacement) {
      sprigs.forEach((sprig, index) => {
        const visible = index !== state.starter && wordComplete(index, occupied);
        if (sprig.hidden === visible) {
          sprig.hidden = !visible;
          sprig.classList.toggle('growing', visible && animate);
        }
        directions[index].hidden = index === state.starter || wordComplete(index, occupied);
      });
    }
    words.classList.toggle('solved', finished);
    sourceRows.forEach((row, wordIndex) => {
      const used = usedSources(puzzle, state, wordIndex, occupied);
      row.classList.toggle('active', selected?.word === wordIndex);
      [...row.children].forEach((button, index) => {
        const moved = used.has(index);
        button.classList.toggle('used', moved);
        button.disabled = moved;
        button.setAttribute('aria-pressed', String(selected?.word === wordIndex && selected.from === index));
      });
    });
    feedback.classList.remove('visually-hidden');
    feedback.textContent = finished ? currentPraise || ('Gut gemacht!') : '';
    updateNavigation();
  }

  function makeSprig(puzzle, path, index) {
    const [startRow, startColumn] = path[0];
    const [endRow, endColumn] = path.at(-1);
    const horizontal = startRow === endRow;
    const edge = horizontal ? startRow : startColumn;
    const limit = horizontal ? puzzle.rows : puzzle.columns;
    const side = edge === 0 ? 1 : edge === limit - 1 ? -1 : index % 4 < 2 ? -1 : 1;
    const row = (startRow + endRow) / 2 + .5 + (horizontal ? side * .91 : 0);
    const column = (startColumn + endColumn) / 2 + .5 + (horizontal ? 0 : side * .91);
    const angle = horizontal ? (side > 0 ? 0 : 180) : side > 0 ? -90 : 90;

    const sprig = document.createElement('div');
    sprig.className = 'sprig';
    sprig.hidden = true;
    sprig.style.setProperty('--x', `${column / puzzle.columns * 100}%`);
    sprig.style.setProperty('--y', `${row / puzzle.rows * 100}%`);
    sprig.style.setProperty('--angle', `${angle}deg`);
    sprig.innerHTML = '<span class="sprig-stem"></span><span class="sprig-leaf leaf-first"></span><span class="sprig-leaf leaf-second"></span><span class="sprig-acorn"></span>';
    return sprig;
  }

  function drawPuzzle() {
    const puzzle = activePuzzle();
    const state = activeState();
    board.setAttribute('aria-label', `Lesetreppe ${current} von ${puzzles.length}`);
    board.style.setProperty('--columns', puzzle.columns);
    board.style.setProperty('--rows', puzzle.rows);
    board.style.setProperty('--tiles', `url("${puzzle.art}")`);
    squares = new Map();
    sourceRows = new Map();
    const cellUses = new Map();
    puzzle.paths.flat().forEach(cell => {
      const key = cellKey(cell);
      cellUses.set(key, (cellUses.get(key) ?? 0) + 1);
    });
    const tiles = document.createDocumentFragment();
    for (const [key, use] of cellUses) {
      const [row, column] = key.split(',').map(Number);
      const square = document.createElement('button');
      square.type = 'button';
      square.className = use === 2 ? 'square joint' : 'square';
      square.style.gridArea = `${row + 1} / ${column + 1}`;
      square.dataset.cell = key;
      const glyph = document.createElement('span');
      glyph.setAttribute('aria-hidden', 'true');
      square.append(glyph);
      square.onclick = () => chooseCell(key);
      squares.set(key, square);
      tiles.append(square);
    }
    directions = puzzle.paths.map(path => {
      const [row, column] = path.find(cell => cellUses.get(cellKey(cell)) === 1);
      const direction = document.createElement('span');
      direction.className = 'direction';
      const down = path[0][0] !== path[1][0];
      direction.textContent = down ? '↓' : '→';
      direction.classList.toggle('path-down', down);
      direction.setAttribute('aria-hidden', 'true');
      direction.style.gridArea = `${row + 1} / ${column + 1}`;
      tiles.append(direction);
      return direction;
    });
    const decorations = document.createElement('div');
    decorations.className = 'decorations';
    decorations.setAttribute('aria-hidden', 'true');
    sprigs = puzzle.paths.map((path, index) => makeSprig(puzzle, path, index));
    decorations.append(...sprigs);
    board.replaceChildren(decorations, tiles);
    words.replaceChildren(...state.order.filter(index => index !== state.starter).map(wordIndex => {
      const word = puzzle.words[wordIndex];
      const row = document.createElement('div');
      row.className = 'word-card';
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', word);
      row.dataset.word = wordIndex;
      row.append(...[...word].map((letter, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'source-letter';
        button.dataset.letter = index;
        button.setAttribute('aria-label', `${letter} aus ${word}, ${index + 1}. Buchstabe`);
        const glyph = document.createElement('span');
        glyph.textContent = letter;
        glyph.setAttribute('aria-hidden', 'true');
        button.append(glyph);
        button.onclick = () => {
          if (activePlacement || EichePageTurn.busy) return;
          selected = selected?.word === wordIndex && selected.from === index ? null : { word: wordIndex, from: index };
          updatePuzzle();
          save();
        };
        return button;
      }));
      sourceRows.set(wordIndex, row);
      return row;
    }));
    updatePuzzle();
  }

  function fly(node, frames, options, signal) {
    document.body.append(node);
    const animation = node.animate(frames, options);
    const cancel = () => animation.cancel();
    signal.addEventListener('abort', cancel, { once: true });
    return animation.finished.catch(error => {
      if (!signal.aborted) console.warn('Buchstabenbewegung:', error);
    }).finally(() => {
      signal.removeEventListener('abort', cancel);
      node.remove();
    });
  }

  function rectCenter(rect) {
    return [rect.left + rect.width / 2, rect.top + rect.height / 2];
  }

  function flyLetter(letter, source, target, signal) {
    if (reducedMotion.matches) return Promise.resolve();
    const [startX, startY] = rectCenter(source.getBoundingClientRect());
    const [endX, endY] = rectCenter(target.getBoundingClientRect());
    const fontSize = parseFloat(getComputedStyle(source).fontSize);
    const scale = parseFloat(getComputedStyle(target).fontSize) / fontSize;
    const glyph = document.createElement('span');
    glyph.className = 'flying-letter';
    glyph.setAttribute('aria-hidden', 'true');
    glyph.textContent = letter;
    Object.assign(glyph.style, {
      left: `${startX}px`, top: `${startY}px`, fontSize: `${fontSize}px`,
    });
    const atStart = { transform: 'translate(-50%, -50%)' };
    const atTarget = {
      transform: `translate(calc(-50% + ${endX - startX}px), calc(-50% + ${endY - startY}px)) scale(${scale})`,
    };
    return fly(glyph, [atStart, atTarget], { duration: 350, easing: 'ease-in-out' }, signal);
  }

  function showQuestion(target) {
    const question = document.createElement('span');
    question.className = 'question';
    question.textContent = '?';
    question.setAttribute('aria-hidden', 'true');
    target.append(question);
    feedback.classList.add('visually-hidden');
    feedback.textContent = 'Überlege noch einmal.';
    window.clearTimeout(clearQuestion);
    clearQuestion = window.setTimeout(() => question.remove(), 950);
  }

  async function chooseCell(key) {
    if (activePlacement || EichePageTurn.busy || complete()) return;
    const puzzle = activePuzzle();
    const state = activeState();
    const existing = currentCells().get(key);
    if (existing && !existing.move || !existing && !selected) return;

    board.querySelectorAll('.question').forEach(question => question.remove());
    const target = squares.get(key);
    activePlacement = new AbortController();
    const { signal } = activePlacement;
    if (existing) {
      const { word, from } = existing.move;
      const card = sourceRows.get(word).children[from];
      state.letters = state.letters.filter(move => move !== existing.move);
      save();
      updatePuzzle();
      await flyLetter(existing.letter, target, card, signal);
      if (signal.aborted) return;
      activePlacement = undefined;
      updatePuzzle();
      if (!selected) card.focus({ preventScroll: true });
      return;
    }

    const { word, from } = selected;
    const letter = puzzle.words[word][from];
    const card = sourceRows.get(word).children[from];
    selected = null;
    state.letters.push({ word, from, cell: key });
    save();
    updatePuzzle(reducedMotion.matches ? '' : key);
    await flyLetter(letter, card, target, signal);
    if (signal.aborted) return;
    activePlacement = undefined;
    if (complete()) {
      currentPraise = EicheFeedback.praise();
      if (puzzles.every((_, index) => complete(index + 1))) currentPraise += ' Alle Lesetreppen sind fertig!';
    }
    updatePuzzle('', true);
    if (letter !== puzzle.expected.get(key)) showQuestion(target);
  }

  function render(moveFocus = true) {
    stopPlacement();
    video.pause();
    currentPraise = '';
    intro.hidden = current !== 0;
    exercise.hidden = current === 0;
    if (!exercise.hidden) drawPuzzle();
    if (!intro.hidden) {
      if (video.ended) video.currentTime = 0;
      film.play(true);
    }
    updateNavigation();
    if (moveFocus) {
      const title = !exercise.hidden ? get('instruction') : get('chapter');
      title.focus({ preventScroll: true });
      scrollTo(0, 0);
    }
    save();
  }

  function turn(change, backward = false) {
    if (EichePageTurn.busy) return;
    EichePageTurn.run(() => {
      selected = null;
      change();
      render();
    }, backward);
  }

  more.onclick = () => {
    const nextPage = EicheProgress.extraStairs ? nextExtra(states) : current < puzzles.length ? current + 1 : null;
    if (!activePlacement && complete() && nextPage !== null) turn(() => { current = nextPage; });
  };
  next.onclick = () => {
    if (activePlacement) return;
    if (EicheProgress.extraStairs) {
      EicheProgress.leaveExtraStairs();
    } else if (current > 1 && chapterState.optionalReturn) {
      chapterNavigation.returnFromStairs();
    } else if (current === 0) {
      turn(() => { current = 1; });
    } else if (current > 1 || complete()) {
      chapterNavigation.turn('leaves', { firstPage: true, stairPage: current });
    }
  };
  back.onclick = () => {
    const optional = chapterState.optionalReturn;
    if (EicheProgress.extraStairs) EicheProgress.leaveExtraStairs();
    else if (optional && current === (optional.entry ?? current)) chapterNavigation.returnFromStairs();
    else if (current > 0) turn(() => { current--; }, true);
    else if (!EichePageTurn.busy) EicheProgress.previousPage(9);
  };

  return {
    open: render,
    get page() { return current; },
    firstSolved() { return complete(1); },
    setPage(page) {
      if (page !== current) selected = null;
      current = page;
    },
    close() {
      stopPlacement();
      video.pause();
    },
  };
})();

'use strict';

const leavesGame = (() => {
  const media = JSON.parse(document.querySelector('#blatt-media').textContent);
  const rounds = [
    { word: 'Frau', options: ['Bau', 'Frau', 'Tau'], clip: 'Frau_und_Igel', hasSound: true },
    { word: 'Nebel', options: ['Nebel', 'Nagel', 'Nadel'], clip: 'Nebel_und_Kaefer', hasSound: true },
    { word: 'Baum', options: ['Bauch', 'Raum', 'Baum'], clip: 'Baum_und_Kraehe', hasSound: true },
    { word: 'Gold', options: ['Gold', 'Held', 'Geld'], clip: 'Gold_und_Mueckenschwarm', hasSound: true },
    { word: 'Wind', options: ['Wand', 'Wind', 'Kind'], clip: 'Wind', hasSound: true },
  ];
  const praise = ['Stimmt!', 'Super gemerkt!', 'Jawohl!', 'Klasse!'];
  const leafPositions = [
    [21, 92, -17], [31, 94, 25], [42, 92, -16],
    [51, 94, 22], [62, 94, -28], [74, 96, 12],
    [13, 95, 21], [26, 96, -12], [38, 96, 12],
    [47, 97, -16], [57, 97, 15], [67, 97, -12],
    [23, 88, 17], [35, 90, -14], [46, 89, 17],
  ];

  const get = id => document.getElementById('blatt-' + id);
  const reading = get('reading');
  const exercise = get('exercise');
  const navigation = document.querySelector('#blattspiel .page-nav');
  const back = get('back');
  const next = get('next');
  const answers = get('answers');
  const carpet = get('carpet');
  const film = get('film');
  const feedback = get('feedback');
  const nextPrompt = get('nextPrompt');
  const mediaStatus = get('mediaStatus');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const saved = chapterState.leaves;
  let solved = Number.isInteger(saved?.solved) ? Math.max(0, Math.min(saved.solved, rounds.length)) : 0;
  let page = Number.isInteger(saved?.current) ? Math.max(0, Math.min(saved.current, solved + 1, rounds.length)) : 0;
  let video;
  let roundReady = false;
  let roundPassed = false;
  let placing = false;
  let activeFlight = [];
  let leafVideoMuted = false;
  let filmUrl;
  let retryActiveFilm;
  const preloadStatus = get('preloadStatus') || Object.assign(document.createElement('p'),{id:'blatt-preloadStatus',hidden:true});
  if (!preloadStatus.isConnected) { preloadStatus.setAttribute('role','status'); reading.after(preloadStatus); }
  const preloadRetry = get('preloadRetry') || Object.assign(document.createElement('button'),{id:'blatt-preloadRetry',type:'button',className:'game-button',textContent:'Erneut laden',hidden:true});
  if (!preloadRetry.isConnected) preloadStatus.after(preloadRetry);
  preloadRetry.onclick = () => { void prepareAll(); };
  const prepared = new Map();
  const pending = new Map();
  let preparing = false;
  // Use the same versioned full-media cache as the Eiche worker. Writing a
  // film here does not mark the entire app as offline ready.
  const clipCacheName = 'die-eiche:' + new URL('../',location.href).href + ':complete-20261219-v6';
  function updatePreparation() {
    const ready = prepared.size === rounds.length;
    preloadStatus.hidden = page !== 0 || ready;
    next.disabled = page === 0 && !ready;
    preloadRetry.hidden = page !== 0 || ready || preparing;
    preloadStatus.textContent = ready ? '' : preparing
      ? 'Die fünf Wortfilme werden geladen (' + prepared.size + ' von 5).'
      : 'Noch nicht alle Wortfilme sind verfügbar. Bitte kurz online gehen.';
  }
  async function prepareClip(key) {
    if (prepared.has(key)) return prepared.get(key);
    if (pending.has(key)) return pending.get(key);
    const task = (async () => {
      const url = new URL(media.clips[key],location.href).href;
      let cache;
      try { cache = await caches.open(clipCacheName); } catch {}
      const valid = response => response?.status === 200 && (response.headers.get('Content-Type') || '').toLowerCase().includes('video/mp4');
      let response = await cache?.match(url);
      if (!valid(response)) {
        if (response) await cache?.delete(url);
        if (!navigator.onLine) throw new Error('Film fehlt im Offline-Speicher');
        response = await fetch(url,{cache:'no-cache'});
        if (!valid(response)) throw new Error('Film nicht vollständig verfügbar');
        try { await cache?.put(url,response.clone()); } catch {}
      }
      const blob = await response.blob();
      const bytes = new Uint8Array(await blob.slice(4,8).arrayBuffer());
      const size = Number(response.headers.get('Content-Length'));
      if (blob.size < 1024 || (size > 0 && size !== blob.size) || String.fromCharCode(...bytes) !== 'ftyp') {
        await cache?.delete(url);
        throw new Error('Filmdatei unvollständig');
      }
      prepared.set(key,blob);
      updatePreparation();
      return blob;
    })();
    pending.set(key,task);
    try { return await task; } finally { pending.delete(key); }
  }
  async function prepareAll() {
    if (preparing || prepared.size === rounds.length) return;
    preparing = true;
    updatePreparation();
    await Promise.allSettled(rounds.map(round => prepareClip(round.clip)));
    preparing = false;
    updatePreparation();
  }
  addEventListener('online', () => { void prepareAll(); retryActiveFilm?.(); });

  const svgNS = 'http://www.w3.org/2000/svg';
  const measure = document.createElement('canvas').getContext('2d');
  const wordMetrics = new Map();
  function fitWord(word) {
    if (wordMetrics.has(word)) return wordMetrics.get(word);
    measure.font = '700 100px Andika';
    measure.textAlign = 'center';
    const metrics = measure.measureText(word);
    const width = metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight;
    const height = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
    const fit = {
      size: Math.min(9000 / width, 3600 / height),
      dx: (metrics.actualBoundingBoxLeft - metrics.actualBoundingBoxRight) / 200,
      dy: (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 200,
    };
    wordMetrics.set(word, fit);
    return fit;
  }

  function sizeLabel(label) {
    const { size, dx, dy } = fitWord(label.textContent);
    label.setAttribute('dx', `${dx}em`);
    label.setAttribute('dy', `${dy}em`);
    label.style.setProperty('--word-size', `${size * .9}px`);
    label.style.setProperty('--word-limit', `${size}px`);
  }

  function makeLeaf(word) {
    const leaf = document.createElementNS(svgNS, 'svg');
    leaf.setAttribute('viewBox', '0 0 160 92');
    leaf.setAttribute('aria-hidden', 'true');
    leaf.classList.add('leaf');
    const image = document.createElementNS(svgNS, 'image');
    image.setAttribute('width', '160');
    image.setAttribute('height', '92');
    image.setAttribute('href', media.leaf);
    const label = document.createElementNS(svgNS, 'text');
    label.setAttribute('x', '91');
    label.setAttribute('y', '46');
    label.setAttribute('text-anchor', 'middle');
    label.textContent = word;
    sizeLabel(label);
    leaf.append(image, label);
    return leaf;
  }

  document.fonts.load('700 24px Andika').then(() => {
    wordMetrics.clear();
    document.querySelectorAll('.leaf text').forEach(sizeLabel);
  });

  function save() {
    chapterState.leaves = { current: page, solved };
    saveChapter('leaves');
    get('counter').textContent = (page + 3) + ' / 10';
  }

  function drawCarpet() {
    const words = rounds.slice(0, Math.min(solved, Math.max(0, page - (roundPassed ? 0 : 1)))).flatMap(round => round.options);
    carpet.replaceChildren(...words.map((word, index) => {
      const leaf = makeLeaf(word);
      const [x, y, angle] = leafPositions[index];
      leaf.style.setProperty('--x', `${x}%`);
      leaf.style.setProperty('--y', `${y}%`);
      leaf.style.setProperty('--angle', `${angle}deg`);
      return leaf;
    }));
  }

  function updateNavigation() {
    navigation.hidden = false;
    const finished = page === rounds.length && roundPassed;
    const ready = page > 0 && roundPassed && !placing;
    next.hidden = page !== 0 && !ready;
    updatePreparation();
    nextPrompt.hidden = !ready || finished;
    feedback.textContent = page > 0 && roundPassed ? praise[(page - 1) % praise.length] : '';
    if (finished && ready) feedback.textContent += ' Alle fünf Runden geschafft!';
  }

  function showAnswers(round) {
    answers.replaceChildren(...round.options.map(word => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'leaf-choice';
      button.setAttribute('aria-label', word);
      button.append(makeLeaf(word));
      button.onclick = () => choose(button, word, round);
      return button;
    }));
    answers.hidden = false;
    if ([get('instruction'), video, film.querySelector('.film-toggle')].includes(document.activeElement)) {
      answers.firstElementChild.focus();
    }
  }

  function openFilm(round) {
    film.append(get('filmTemplate').content.cloneNode(true));
    const player = film.querySelector('video');
    video = player;
    const controls = film.querySelector('.film-controls');
    const sound = controls.querySelector('.film-sound');
    sound.hidden = !round.hasSound;
    player.muted = round.hasSound && leafVideoMuted;
    player.poster = media.posters[round.clip];

    const reportError = error => {
      if (video !== player) return;
      mediaStatus.textContent = error?.name === 'NotAllowedError'
        ? 'Tippe auf „Abspielen“, um das Video zu starten.'
        : 'Das Video konnte nicht abgespielt werden. Tippe auf „Abspielen“, um es erneut zu versuchen.';
    };
    const playback = EicheFilmControls.connect(player, controls, {
      replayOnly: false,
      onMute: muted => { leafVideoMuted = muted; },
      onError: reportError,
    });
    player.addEventListener('error', () => reportError(player.error));
    // A click on the regular playback control also retries a failed load.
    controls.querySelector('.film-toggle').addEventListener('click', event => {
      if (!player.getAttribute('src')) {
        event.stopImmediatePropagation();
        void start();
      } else if (player.error) player.load();
    }, { capture: true });
    let startTimer;
    function clearStartTimer() { clearTimeout(startTimer); }
    function watchStart() {
      clearStartTimer();
      startTimer = setTimeout(() => {
        if (video === player && !player.ended && player.currentTime < .05) {
          mediaStatus.textContent = 'Das Video startet nicht. Tippe auf „Abspielen“, um es erneut zu versuchen.';
          player.pause();
        }
      }, 12000);
    }
    player.addEventListener('play', watchStart);
    player.addEventListener('pause', clearStartTimer);
    player.addEventListener('error', clearStartTimer);
    player.addEventListener('playing', () => {
      clearStartTimer();
      mediaStatus.textContent = '';
      roundReady = false;
      answers.hidden = true;
      if (roundPassed && !placing) {
        roundPassed = false;
        drawCarpet();
        updateNavigation();
      }
    });
    player.addEventListener('seeking', () => {
      if (!player.ended) {
        roundReady = false;
        answers.hidden = true;
      }
    });
    player.addEventListener('ended', () => {
      if (video !== player || roundPassed || placing) return;
      roundReady = true;
      showAnswers(round);
    });
    player.dataset.source = media.clips[round.clip];
    let loading = false;
    async function start() {
      if (loading || video !== player || player.getAttribute('src')) return;
      loading = true;
      mediaStatus.textContent = 'Das Video wird geladen.';
      try {
        const blob = await prepareClip(round.clip);
        if (video !== player) return;
        // A full local Blob avoids fresh byte-range network requests when
        // internet is switched off mid-game or an older worker is active.
        filmUrl = URL.createObjectURL(blob);
        player.src = filmUrl;
        watchStart();
        void playback.play(true);
      } catch {
        if (video === player) mediaStatus.textContent = 'Dieses Video ist noch nicht verfügbar. Bitte kurz online gehen und erneut abspielen.';
      } finally { loading = false; }
    }
    retryActiveFilm = start;
    void start();
  }

  function choose(button, word, round) {
    if (!roundReady || placing || roundPassed || EichePageTurn.busy) return;
    if (word !== round.word) {
      button.classList.remove('retry');
      const retry = () => button.classList.add('retry');
      requestAnimationFrame(() => requestAnimationFrame(retry));
      return;
    }
    roundReady = false;
    const sources = [...answers.querySelectorAll('.leaf')].map(leaf => ({
      copy: leaf.cloneNode(true),
      rect: leaf.getBoundingClientRect(),
    }));
    answers.hidden = true;
    solved = Math.max(solved, page);
    roundPassed = true;
    placing = !reducedMotion.matches;
    save();
    updateNavigation();
    drawCarpet();
    if (!placing) {
      finishPlacement();
      return;
    }

    const targets = [...carpet.children].slice(-3);
    targets.forEach((target, index) => {
      const { copy, rect } = sources[index];
      const treeRect = get('tree').getBoundingClientRect();
      const [x, y, angle] = leafPositions[(page - 1) * 3 + index];
      const endX = treeRect.left + treeRect.width * x / 100;
      const endY = treeRect.top + treeRect.height * y / 100;
      const dx = endX - (rect.left + rect.width / 2);
      const dy = endY - (rect.top + rect.height / 2);
      const scale = treeRect.width * .16 / rect.width;
      copy.classList.add('flying-leaf');
      Object.assign(copy.style, {
        top: `${rect.top}px`, left: `${rect.left}px`, width: `${rect.width}px`,
      });
      const finish = () => {
        copy.remove();
        target.style.visibility = '';
        activeFlight = activeFlight.filter(item => item.copy !== copy);
        if (placing && !activeFlight.length) finishPlacement();
      };
      target.style.visibility = 'hidden';
      document.body.append(copy);
      const flight = copy.animate([
        { transform: 'none' },
        { transform: `translate(${dx * .48}px, ${dy * .38 - 15}px) rotate(${angle + 8}deg) scale(${(1 + scale) / 2})`, offset: .48 },
        { transform: `translate(${dx}px, ${dy}px) rotate(${angle}deg) scale(${scale})` },
      ], { duration: 620 + index * 100, easing: 'ease-in-out' });
      flight.onfinish = finish;
      activeFlight.push({ copy, flight });
    });
  }

  function finishPlacement() {
    placing = false;
    updateNavigation();
    next.focus();
  }

  function close() {
    placing = false;
    for (const { copy, flight } of activeFlight) {
      flight.cancel();
      copy.remove();
    }
    activeFlight = [];
    const previousVideo = video;
    video = null;
    retryActiveFilm = null;
    if (previousVideo) {
      previousVideo.pause();
      previousVideo.removeAttribute('src');
      previousVideo.load();
    }
    if (filmUrl) { URL.revokeObjectURL(filmUrl); filmUrl = null; }
    film.replaceChildren();
  }

  function render(target) {
    close();
    page = target;
    roundReady = false;
    roundPassed = false;
    mediaStatus.textContent = '';
    answers.hidden = true;
    answers.replaceChildren();
    reading.hidden = page !== 0;
    exercise.hidden = !(page > 0);
    drawCarpet();
    updateNavigation();
    save();
    if (page > 0) {
      get('instruction').focus({ preventScroll: true });
      openFilm(rounds[page - 1]);
    } else {
      document.getElementById('chapter').focus({ preventScroll: true });
    }
    scrollTo(0, 0);
  }

  function turn(target) {
    if (EichePageTurn.busy) return;
    video?.pause();
    EichePageTurn.run(() => render(target), target < page);
  }

  back.onclick = () => {
    if (page === 0) chapterNavigation.turn('stairs', { backward: true, stairPage: chapterState.leavesReturn ?? 1 });
    else turn(page - 1);
  };
  next.onclick = () => {
    if (placing || (page > 0 && !roundPassed) || (page === 0 && prepared.size !== rounds.length)) return;
    if (page === rounds.length) chapterNavigation.turn('narration');
    else turn(page + 1);
  };

  void prepareAll();
  return {
    open(firstPage = false) {
      void prepareAll();
      render(firstPage ? 0 : page);
    },
    close,
  };
})();

'use strict';

const chapterNavigation = (() => {
  const get = id => document.getElementById(id);
  const screens = { stairs: get('lesetreppen'), leaves: get('blattspiel'), narration: get('veraenderung-vorlesen'), book: get('abschied-uebergang') };
  const games = { stairs: stairsGame, leaves: leavesGame };
  let active;
  const previous = !openAtBeginning && Object.hasOwn(screens, chapterState.screen) ? chapterState.screen : 'stairs';
  const bookClip = get('bookClip');
  const advance = createEicheBookAdvance(get('farewell-advance'), () => {
    if (!EichePageTurn.busy) EicheProgress.advance(9);
  });
  function revealBook() {
    if (active !== 'book' || bookClip.hidden) return;
    bookClip.hidden = true;
    get('bookStill').hidden = false;
    get('bookTitle').hidden = false;
    advance.show();
    if (chapterState.leaves?.solved === 5 && stairsGame.firstSolved()) EicheProgress.complete(9);
  }
  bookClip.addEventListener('ended', revealBook);
  bookClip.addEventListener('error', revealBook);
  const story = get('change-audio');
  const pause = get('change-pause');
  const stop = get('change-stop');
  const status = get('change-reading-status');
  const play = () => story.play().catch(error => {
    if (error.name === 'AbortError' || active !== 'narration') return;
    stopNarration();
    status.textContent = 'Die Aufnahme konnte nicht abgespielt werden.';
  });
  function stopNarration() {
    story.pause();
    story.currentTime = 0;
    pause.hidden = stop.hidden = true;
    pause.textContent = 'Pause';
    status.textContent = '';
  }
  get('change-read').onclick = () => {
    stopNarration();
    if (story.error) story.load();
    pause.hidden = stop.hidden = false;
    play();
  };
  pause.onclick = () => {
    if (story.paused) { pause.textContent = 'Pause'; play(); }
    else { story.pause(); pause.textContent = 'Fortsetzen'; }
  };
  stop.onclick = stopNarration;
  story.addEventListener('ended', stopNarration);
  addEventListener('pagehide', stopNarration);
  get('change-back').onclick = () => turn('leaves', { backward: true });
  get('change-next').onclick = () => turn('book');
  get('book-back').onclick = () => turn('narration', { backward: true });

  function show(screen, firstPage = false) {
    games[active]?.close();
    if (active === 'narration') stopNarration();
    for (const [name, element] of Object.entries(screens)) element.hidden = name !== screen;
    active = screen;
    if (screen === 'stairs') stairsGame.open();
    else if (screen === 'leaves') leavesGame.open(firstPage);
    else if (screen === 'narration') {
      saveChapter(screen);
      screens.narration.querySelector('h2').focus({preventScroll:true});
    }
    else {
      saveChapter('book');
      advance.hide();
      bookClip.hidden = false;
      get('bookStill').hidden = true;
      get('bookTitle').hidden = true;
      if (EicheProgress.returningToBook(9) || matchMedia('(prefers-reduced-motion: reduce)').matches) revealBook();
      else {
        bookClip.currentTime = 0;
        bookClip.play().catch(revealBook);
      }
    }
    if (screen !== 'book') {
      bookClip.pause();
      advance.hide();
    }
    scrollTo(0, 0);
  }

  function turn(screen, { firstPage = false, backward = false, stairPage } = {}) {
    EichePageTurn.run(() => {
      if (stairPage !== undefined) {
        if (screen === 'leaves') chapterState.leavesReturn = stairPage;
        else stairsGame.setPage(stairPage);
      }
      show(screen, firstPage);
    }, backward);
  }

  function returnFromStairs() {
    const previous = chapterState.optionalReturn;
    if (!previous) return;
    EichePageTurn.run(() => {
      delete chapterState.optionalReturn;
      stairsGame.setPage(previous.page);
      show(previous.screen);
    }, true);
  }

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
    get('lettersOut').value = `${value} %`;
  };
  get('boardSize').oninput = event => {
    const value = event.target.value;
    document.documentElement.style.setProperty('--board', value + '%');
    get('boardOut').value = value + ' %';
  };
  show(previous);
  return { turn, returnFromStairs };
})();

function saveChapter(screen) {
  chapterState.screen = screen;
  EicheProgress.save(9, chapterState);
}
