'use strict';

const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.SILVANA_BASE_URL || 'http://127.0.0.1:8779/';
const oak = new URL('die-eiche/', base).href;
const server = process.env.SILVANA_BASE_URL ? null :
  spawn('python3', ['-m', 'http.server', '8779', '--bind', '127.0.0.1'], {stdio: 'ignore'});

async function ready() {
  for (let attempt = 0; attempt < 50; attempt++) {
    try { if ((await fetch(base)).ok) return; } catch {}
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  throw Error('Lokaler Server nicht erreichbar');
}

async function run(browser) {
  const context = await browser.newContext({
    viewport: {width: 393, height: 852}, isMobile: true, hasTouch: true,
    reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  const errors = [];
  let page;
  async function newPage() {
    page = await context.newPage();
    page.on('pageerror', error => errors.push(page.url() + ': ' + error.message));
  }
  const link = name => page.getByRole('link', {name, exact: true});
  const button = name => page.getByRole('button', {name, exact: true});
  const click = selector => page.locator(selector).click();
  async function resumeOak() {
    await link('Zur Spielauswahl').click();
    await link('Die Eiche').click();
    await button('Spiel fortsetzen').click();
  }
  async function create(name) {
    await page.getByRole('textbox', {name: 'Neues Profil'}).fill(name);
    await button('Profil anlegen').click();
    await page.getByRole('dialog', {name: 'Wer spielt heute?'}).waitFor({state: 'hidden'});
  }

  // An installed copy can still serve the old script at its unversioned URL.
  await context.route(new URL('shared/spielerauswahl.js', base).href, route => route.fulfill({
    contentType: 'text/javascript',
    body: "document.getElementById('profil-altstaende').hidden = !window.Spielerprofile.hasUnassignedProgress();",
  }));
  await newPage();
  await page.goto(base);
  await page.evaluate(() => {
    localStorage.setItem('die-eiche-checkpoint-v1-9', '{"screen":"book"}');
    localStorage.setItem('silvana-intro-v1', '{"solved":true}');
  });
  await create('Ada');
  await button('Profil: Ada').tap();
  const chooser = page.getByRole('dialog', {name: 'Wer spielt heute?'});
  await chooser.waitFor();
  assert.equal(await chooser.getByRole('button', {name: 'Ada', exact: true}).getAttribute('aria-current'), 'true');
  await chooser.getByRole('button', {name: 'Schließen'}).tap();
  await chooser.waitFor({state: 'hidden'});
  await link('Die Eiche').click();
  assert.ok(await button('Spiel fortsetzen').isDisabled());
  await link('Spiel beginnen').click();
  await page.locator('#counter').filter({hasText: '1 / 8'}).waitFor();
  await page.goto(oak + 'abschnitt-9/');
  await click('#infoBtn');
  await page.getByRole('dialog').waitFor();
  await click('#infoClose');
  await click('#next');
  await page.locator('#exercise').waitFor();
  assert.ok(!await page.locator('#next').isVisible());
  assert.equal(await page.locator('#more-stairs-menu').count(), 0);
  async function stairMoves(index) {
    const {puzzle, starter, order} = await page.evaluate(index => {
      const puzzle = EicheLesetreppen.puzzles[index];
      const state = EicheProgress.readForVisit(9).stairs.stairs[index];
      return {puzzle, starter: state.starter, order: state.order};
    }, index);
    const occupied = new Set(puzzle.paths[starter].map(String));
    return order.filter(word => word !== starter).flatMap(word =>
      puzzle.paths[word].flatMap((coords, index) => {
        const cell = String(coords);
        if (occupied.has(cell)) return [];
        occupied.add(cell);
        return [{word, index, cell, letter: puzzle.words[word][index]}];
      }));
  }
  const place = async ({word, index, cell, letter}) => {
    await click(`[data-word="${word}"] [data-letter="${index}"]`);
    await click(`[data-cell="${cell}"]`);
    await page.locator(`[data-cell="${cell}"] span`).filter({hasText: letter}).waitFor();
  };
  const moves = await stairMoves(0);
  await place(moves[0]);
  await page.close();
  await newPage();
  await page.goto(base);
  await button('Ada').click();
  await link('Die Eiche').click();
  await button('Spiel fortsetzen').click();
  await page.locator('#exercise').waitFor();
  assert.equal(await page.locator(`[data-cell="${moves[0].cell}"] span`).textContent(), moves[0].letter);
  for (const move of moves.slice(1)) await place(move);
  await page.locator('#words.solved').waitFor();
  await page.reload();
  await page.locator('#words.solved').waitFor();
  await click('#next');
  await page.locator('#blattspiel').waitFor();
  await click('#blatt-back');
  await page.locator('#words.solved').waitFor();

  // An earlier completed section is a fixture. The Lesetreppe above was solved using its controls.
  await page.evaluate(() => EicheProgress.complete(8));
  await click('.scene-menu summary');
  await link('Herbst').click();
  await page.waitForURL(url => url.searchParams.has('wiederholung'));
  await page.locator('#counter').filter({hasText: '1 / 8'}).waitFor();
  await click('#next');
  await page.reload();
  await page.locator('#counter').filter({hasText: '2 / 8'}).waitFor();
  assert.equal(await page.locator('.wiederholung-beenden').count(), 0);
  await click('.scene-menu summary');
  await link('Noch eine Lesetreppe legen').tap();
  await page.locator('#counter').filter({hasText: 'Lesetreppe 2 / 5'}).waitFor();
  await button('Zurück zur Geschichte').tap();
  await page.locator('#words.solved').waitFor();
  await click('#next');
  await click('#blatt-next');
  for (const word of ['Frau', 'Nebel', 'Baum', 'Gold', 'Wind']) {
    await page.waitForFunction(() => document.querySelector('#film video')?.readyState >= 2);
    await page.locator('#film video').evaluate(video => { video.currentTime = video.duration - .2; });
    await page.getByRole('button', {name: word, exact: true}).click();
    await click('#blatt-next');
  }
  await click('#change-next');
  await button('Weiter zu Abschied').click();

  await click('#infoBtn');
  await page.getByRole('dialog').waitFor();
  await click('#infoClose');
  async function showSnowFinale() {
    await page.locator('#intro').waitFor();
    await click('#next');
    await click('[data-feeling="proud"]');
    await click('#next');
    await click('[data-animal="igel"]');
    await click('#glitter-leaf');
    await click('#next');
    await click('#next');
    await page.emulateMedia({reducedMotion: 'no-preference'});
    await click('#next');
    await page.locator('.turn-layer .turn-sheet').waitFor();
    await page.locator('#finale').waitFor();
    await page.locator('.turn-layer').waitFor({state: 'detached'});
    await page.emulateMedia({reducedMotion: 'reduce'});
    await page.waitForFunction(() => document.querySelector('#snow-finale').currentTime > .4);
  }

  await showSnowFinale();
  await page.locator('#snow-end-title').waitFor({timeout: 20000});
  assert.equal(await page.locator('#snow-finale').evaluate(video => video.ended), true);
  await click('#whole-encore');
  await page.locator('#listen').waitFor();
  await click('#back');
  await page.locator('#snow-end-title').waitFor();
  await page.reload();
  await page.locator('#snow-end-title').waitFor();
  const mainEnd = await page.evaluate(() => EicheProgress.readForVisit(10));
  await click('.scene-menu summary');
  await link('Noch eine Lesetreppe legen').tap();
  await page.locator('#counter').filter({hasText: 'Lesetreppe 2 / 5'}).waitFor();
  assert.ok(!await button('Noch eine?').isVisible());
  await click('.scene-menu summary');
  await link('Noch eine Lesetreppe legen').waitFor();
  await click('.scene-menu summary');
  const secondStair = await stairMoves(1);
  await place(secondStair[0]);
  assert.ok(!await button('Noch eine?').isVisible());
  await button('Zurück zur Geschichte').tap();
  await page.locator('#snow-end-title').waitFor();
  assert.deepEqual(await page.evaluate(() => EicheProgress.readForVisit(10)), mainEnd);
  await click('.scene-menu summary');
  await link('Noch eine Lesetreppe legen').tap();
  await page.locator('#counter').filter({hasText: 'Lesetreppe 2 / 5'}).waitFor();
  assert.equal(await page.locator(`[data-cell="${secondStair[0].cell}"] span`).textContent(), secondStair[0].letter);
  for (const move of secondStair.slice(1)) await place(move);
  await page.locator('#words.solved').waitFor();
  await button('Noch eine?').tap();
  await page.locator('#counter').filter({hasText: 'Lesetreppe 3 / 5'}).waitFor();
  assert.ok(!await button('Noch eine?').isVisible());
  await button('Zurück zur Geschichte').tap();
  await page.locator('#snow-end-title').waitFor();
  await click('.scene-menu summary');
  await link('Noch eine Lesetreppe legen').tap();
  await page.locator('#counter').filter({hasText: 'Lesetreppe 3 / 5'}).waitFor();
  await button('Zurück zur Geschichte').tap();
  await page.locator('#snow-end-title').waitFor();

  await click('.scene-menu summary');
  await link('Abschied').click();
  await page.waitForURL(url => url.searchParams.has('wiederholung'));
  await showSnowFinale();
  await page.locator('#snow-finale').evaluate(video => { video.currentTime = video.duration - .2; });
  await page.locator('#snow-end-title').waitFor();
  assert.equal(await page.locator('.wiederholung-beenden').count(), 0);
  await resumeOak();
  await page.locator('#snow-end-title').waitFor();
  assert.deepEqual(await page.evaluate(() => EicheProgress.readForVisit(10)), mainEnd);

  await link('Zur Spielauswahl').click();
  await link('Silvana').click();
  assert.ok(await button('Spiel fortsetzen').isDisabled());
  await link('Spiel beginnen').click();
  await click('#toRead');
  await link('Zur Spielauswahl').click();
  await button('Profil: Ada').click();
  await create('Ben');
  await link('Die Eiche').click();
  assert.ok(await button('Spiel fortsetzen').isDisabled());
  await link('Spiel beginnen').click();
  await page.locator('#counter').filter({hasText: '1 / 8'}).waitFor();
  await link('Zur Spielauswahl').click();
  await button('Profil: Ben').click();
  await button('Ada').click();
  await link('Die Eiche').click();
  await link('Spiel noch einmal starten').click();
  await click('.scene-menu summary');
  assert.ok(await link('Abschied').isVisible());
  assert.equal(await page.evaluate(() => EicheProgress.readForVisit(9)), null);
  const extra = link('Noch eine Lesetreppe legen');
  await extra.tap();
  await page.locator('#counter').filter({hasText: 'Lesetreppe 3 / 5'}).waitFor();
  await button('Zurück zur Geschichte').tap();
  await page.locator('#counter').filter({hasText: '1 / 8'}).waitFor();
  assert.equal(await page.evaluate(() => EicheProgress.readForVisit(9)), null);
  await page.evaluate(() => {
    // Reproduce a profile from before the application kept Lesetreppen on restart.
    Spielerprofile.story('eiche', '../../').write(data => { delete data.stairsPractice; });
  });
  await click('.scene-menu summary');
  await link('Veränderung').tap();
  await page.waitForURL(url => url.searchParams.has('wiederholung'));
  await click('#next');
  await page.locator('#exercise').waitFor();
  for (const move of await stairMoves(0)) await place(move);
  await page.locator('#words.solved').waitFor();
  await button('Noch eine Lesetreppe legen').tap();
  await page.locator('#counter').filter({hasText: 'Lesetreppe 2 / 5'}).waitFor();
  await page.reload();
  await page.locator('#counter').filter({hasText: 'Lesetreppe 2 / 5'}).waitFor();
  await click('.scene-menu summary');
  await extra.waitFor();
  assert.ok(await extra.evaluate(link => {
    const chapter = link.parentElement.querySelector('[data-replay-section="9"]');
    return link.getBoundingClientRect().left > chapter.getBoundingClientRect().left &&
      getComputedStyle(link).textDecorationLine === 'underline';
  }));
  const replayId = new URL(page.url()).searchParams.get('wiederholung');
  await extra.tap();
  await page.waitForURL(url => url.searchParams.get('wiederholung') === replayId &&
    url.searchParams.get('lesetreppe') === 'weiter');
  await page.locator('#counter').filter({hasText: 'Lesetreppe 2 / 5'}).waitFor();
  assert.ok(!await button('Noch eine?').isVisible());
  await button('Zurück zur Geschichte').tap();
  await page.waitForURL(url => url.searchParams.get('wiederholung') === replayId &&
    !url.searchParams.has('lesetreppe'));
  await page.locator('#counter').filter({hasText: 'Lesetreppe 2 / 5'}).waitFor();
  assert.equal(await page.evaluate(() => EicheProgress.latest()), 1);
  await resumeOak();
  await page.locator('#counter').filter({hasText: '1 / 8'}).waitFor();
  await click('.scene-menu summary');
  await extra.tap();
  await page.locator('#counter').filter({hasText: 'Lesetreppe 2 / 5'}).waitFor();
  await button('Zurück zur Geschichte').tap();
  await page.locator('#counter').filter({hasText: '1 / 8'}).waitFor();
  await link('Zur Spielauswahl').click();
  await link('Die Eiche').click();
  page.once('dialog', dialog => dialog.accept());
  await button('Spiel zurücksetzen').click();
  await page.locator('#app-status').filter({hasText: 'Der Spielfortschritt wurde zurückgesetzt.'}).waitFor();
  assert.ok(await button('Spiel fortsetzen').isDisabled());
  assert.equal(await page.evaluate(() => EicheProgress.isComplete(10)), false);
  await link('Spiel beginnen').click();
  await click('.scene-menu summary');
  assert.ok(!await extra.isVisible());
  await link('Zur Spielauswahl').click();
  await link('Silvana').click();
  await button('Spiel fortsetzen').click();
  await page.locator('#toDomino').waitFor();
  assert.deepEqual(await page.evaluate(() => [
    localStorage.getItem('die-eiche-checkpoint-v1-9'),
    localStorage.getItem('silvana-intro-v1'),
  ]), ['{"screen":"book"}', '{"solved":true}']);
  assert.deepEqual(errors, []);
  await context.close();
  console.log('PASS: Mobile Profilwahl, Teilstand nach Tab-Schließen, Lesetreppe, Wiederholung, Abschlussvideo, Neustart und Reset.');
}

(async () => {
  let browser;
  try {
    await ready();
    browser = await chromium.launch(process.env.CHROMIUM_PATH
      ? {executablePath: process.env.CHROMIUM_PATH}
      : {channel: 'chrome'});
    await run(browser);
  } finally {
    await browser?.close();
    server?.kill();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
