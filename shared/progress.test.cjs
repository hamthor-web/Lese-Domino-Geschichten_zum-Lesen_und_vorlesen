'use strict';

const {readFileSync} = require('node:fs');
const {randomUUID} = require('node:crypto');
const vm = require('node:vm');
const assert = require('node:assert/strict');

function storage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  };
}
const localStorage = storage();
const sessionStorage = storage();
function visit(path) {
  const url = new URL('https://example.test/game/' + path);
  const location = {
    pathname: url.pathname, search: url.search, href: url.href,
    assign(target) { this.target = target; },
    replace(target) { this.target = target; },
  };
  const history = {
    state: null,
    replaceState(state, _, url) { this.state = state; if (url) location.href = String(url); },
    pushState(state) { this.state = state; },
  };
  const context = {
    window: {}, localStorage, sessionStorage, history, location, URL, URLSearchParams, Event,
    crypto: {randomUUID}, dispatchEvent() {}, addEventListener() {},
  };
  vm.runInNewContext(readFileSync('shared/spielerprofile.js', 'utf8'), context);
  if (path) {
    if (path.startsWith('die-eiche/')) vm.runInNewContext(readFileSync('die-eiche/lesetreppen.js', 'utf8'), context);
    const script = path.startsWith('die-eiche/') ? 'die-eiche/spielstand.js' : 'shared/progress.js';
    vm.runInNewContext(readFileSync(script, 'utf8'), context);
  }
  return {...context.window, location};
}

const {Spielerprofile: profiles} = visit('');
localStorage.setItem('die-eiche-checkpoint-v1-9', '{"screen":"book"}');
localStorage.setItem('silvana-intro-v1', '{"solved":true}');
profiles.create('Ada');
const ada = profiles.active().id;
let {EicheProgress: oak} = visit('die-eiche/abschnitt-9/');
assert.equal(oak.readForVisit(9), null);
const stairs = {stairs: {current: 1, stairs: [{letters: [{word: 2, from: 0, to: 0}]}]}, screen: 'stairs'};
oak.save(9, stairs);
oak.save(8, {current: 7});
oak.complete(8);
oak.save(9, stairs);
const {EicheProgress: replay, location} = visit('die-eiche/abschnitt-8/?neu=1');
assert.equal(replay.readForVisit(8), null);
replay.save(8, {current: 1});
replay.complete(8);
assert.equal(visit('die-eiche/abschnitt-8/' + new URL(location.href).search).EicheProgress.readForVisit(8).current, 1);
assert.equal(oak.latest(), 9);
assert.equal(oak.readForVisit(8).current, 7);
assert.equal(JSON.stringify(oak.readForVisit(9)), JSON.stringify(stairs));
replay.advance(8);
assert.equal(location.target, '../abschnitt-9/?einstieg=1');
const invalid = visit('die-eiche/abschnitt-10/?neu=1');
assert.equal(invalid.EicheProgress.readForVisit(10), null);
invalid.EicheProgress.save(10, {index: 0});
assert.equal(oak.latest(), 9);

const {EicheLesetreppen: ladders} = visit('die-eiche/abschnitt-9/');
const completeStairs = ladders.puzzles.map(puzzle => ({
  starter: 0, order: puzzle.words.map((_, index) => index),
  placed: puzzle.words.map((_, index) => index),
}));
assert.equal(ladders.nextExtra(stairs.stairs.stairs), null);
assert.equal(ladders.nextExtra(completeStairs), null);
const skipped = completeStairs.slice();
skipped[1] = {starter: 0, order: completeStairs[1].order, letters: []};
skipped[3] = {starter: 0, order: completeStairs[3].order, letters: []};
assert.equal(ladders.nextExtra(skipped), 2);
oak.save(9, {screen: 'book', stairs: {current: 1, stairs: skipped}});
oak.save(10, {index: 4});
const extra = visit('die-eiche/abschnitt-9/?lesetreppe=1');
const extraCheckpoint = extra.EicheProgress.readForVisit(9);
assert.equal(extraCheckpoint.stairs.current, 2);
extraCheckpoint.stairs.stairs[1] = completeStairs[1];
extra.EicheProgress.save(9, extraCheckpoint);
assert.equal(oak.latest(), 10);
assert.equal(oak.readForVisit(9).screen, 'book');
assert.equal(oak.readForVisit(9).stairs.current, 1);
assert.equal(ladders.nextExtra(oak.readForVisit(9).stairs.stairs), 4);
extra.EicheProgress.leaveExtraStairs();
assert.equal(extra.location.target, '../abschnitt-10/');

let {SilvanaProgress: silvana} = visit('vorschau-einfuehrung/');
assert.equal(silvana.task(), undefined);
silvana.connect(0, () => {});
silvana.saveTask({placed: [0]});
silvana.checkpoint(2);
silvana.finish(1);
silvana = visit('vorschau-einfuehrung/?fortsetzen=1').SilvanaProgress;
let restored;
assert.equal(silvana.connect(0, screen => { restored = screen; }), true);
assert.equal(restored, 2);
assert.equal(silvana.task().placed[0], 0);
const silvanaReplay = visit('vorschau-einfuehrung/?neu=1').SilvanaProgress;
silvanaReplay.connect(0, () => {});
silvanaReplay.saveTask({placed: [1]});
assert.equal(silvana.task().placed[0], 0);

profiles.create('Ben');
const ben = profiles.active().id;
assert.equal(visit('die-eiche/').EicheProgress.latest(), null);
assert.equal(visit('silvana/').SilvanaProgress.resumeTarget(), null);
const benOak = visit('die-eiche/abschnitt-1/').EicheProgress;
benOak.save(1, {step: 1});
profiles.select(ada);
oak = visit('die-eiche/').EicheProgress;
oak.restart();
assert.equal(oak.latest(), null);
assert.equal(oak.isComplete(8), true);
assert.equal(oak.readForVisit(9), null);
replay.save(8, {current: 3});
assert.equal(oak.readForVisit(8), null);
oak.reset();
assert.equal(oak.isComplete(8), false);
assert.equal(visit('silvana/').SilvanaProgress.resumeTarget(), '../vorschau-einfuehrung/?fortsetzen=1');
assert.equal(localStorage.getItem('die-eiche-checkpoint-v1-9'), '{"screen":"book"}');
assert.equal(localStorage.getItem('silvana-intro-v1'), '{"solved":true}');
profiles.select(ben);
assert.equal(visit('die-eiche/abschnitt-1/').EicheProgress.readForVisit(1).step, 1);
// Confirm the approved 13 Dec rule: replay advances to the directly
// following section; already completed sections are replayed separately.
profiles.create('Übergänge');
const oakMain = visit('die-eiche/abschnitt-8/').EicheProgress;
oakMain.complete(8);
const oakReplay = visit('die-eiche/abschnitt-8/?neu=1');
oakReplay.EicheProgress.advance(8);
assert.equal(oakReplay.location.target, '../abschnitt-9/?einstieg=1');
oakMain.complete(9);
oakReplay.EicheProgress.advance(8);
assert.equal(oakReplay.location.target, '../abschnitt-9/?neu=1');
const silvanaMain = visit('vorschau-einfuehrung/').SilvanaProgress;
silvanaMain.finish(1);
const replaySilvana = visit('vorschau-einfuehrung/?neu=1');
replaySilvana.SilvanaProgress.advance(2);
assert.equal(replaySilvana.location.target, '../szene-2/?einstieg=1');
visit('szene-2/').SilvanaProgress.finish(2);
replaySilvana.SilvanaProgress.advance(2);
assert.equal(replaySilvana.location.target, '../szene-2/?neu=1');
assert.equal(silvanaMain.resumeTarget(), '../szene-2/?fortsetzen=1');
console.log('PASS: Profil, Geschichte, Hauptlauf, Wiederholung, Neustart, Reset, unzugeordnete Altstände und direkte Folgeabschnitte.');
