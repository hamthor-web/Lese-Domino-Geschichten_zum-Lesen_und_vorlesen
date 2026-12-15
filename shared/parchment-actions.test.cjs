'use strict';
const {useTestProfile} = require('./browser-profile-fixture.cjs');

const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const checkSpring = require('../die-eiche/abschnitt-5/browser.test.cjs');
const checkSummer = require('../die-eiche/abschnitt-7/browser.test.cjs');
const checkAutumn = require('../die-eiche/abschnitt-8/browser.test.cjs');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const live = process.env.SILVANA_BASE_URL;
const base = (live || 'http://127.0.0.1:8768/').replace(/\/?$/, '/');
const server = live ? null : spawn('python3', ['-m', 'http.server', '8768', '--bind', '127.0.0.1'], {stdio: 'ignore'});
const scenes = [
  ['vorschau-einfuehrung', [0, 1, 2, 3]], ['szene-2', [1, 2, 3, 4]],
  ['szene-3', [0, 1, 3]], ['szene-4', [1, 2, 3]], ['szene-5', [0, 1, 3]],
  ['szene-6', [0, 1, 3]], ['szene-7', [1, 2, 3]], ['szene-8', [0, 1, 2, 3]],
  ['szene-9', ['reading', 'activity', 'finish']], ['szene-10', ['reading', 'activity', 'finish']],
  ['szene-11', ['reading', 'fall:0', 'puzzle:0', 'finish']], ['szene-12', ['reading', 'activity', 'finish']],
  ['szene-13', ['reading', 'activity', 'telling', 'finish']],
  ['szene-14', ['reading', 'activity', 'question', 'finish']]
];
const devices = [[320, 640], [412, 915], [844, 390], [768, 1024], [1024, 768], [1440, 900]];
const zooms = [[100, 100], [160, 100], [100, 160], [160, 160]];
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function checkStoryEntrances(page) {
  const stories = [
    ['Die Eiche', 'die-eiche/', 'die-eiche/abschnitt-1/'],
    ['Silvana', 'silvana/', 'vorschau-einfuehrung/']
  ];
  let silvanaWelcome;
  const selection = page.getByRole('navigation', {name: 'Geschichte auswählen'});
  for (const [name, welcomePath, firstPath] of stories) {
    const response = await page.goto(base);
    assert.ok(response?.ok(), 'Spielauswahl nicht erreichbar: ' + base);
    const link = selection.getByRole('link', {name, exact: true});
    const welcome = new URL(welcomePath, base);
    assert.equal(await link.evaluate(element => element.href), welcome.href, name + ' · Adresse der Begrüßungsseite');
    await link.click();
    await page.waitForURL(welcome.href);
    assert.equal(await page.getByRole('heading', {level: 1}).innerText(), name);
    await checkGameSelectionLink(page, name);
    if (name === 'Silvana') silvanaWelcome = page.url();
    const start = page.getByRole('link', {name: 'Spiel beginnen', exact: true});
    assert.ok(await start.isVisible(), name + ' · Spiel beginnen fehlt');
    await start.click();
    const first = new URL(firstPath, base);
    await page.waitForURL(url => url.origin === first.origin && url.pathname === first.pathname);
    assert.ok(await page.getByRole('heading', {level: 1}).isVisible(), name + ' · Erster Abschnitt nicht sichtbar');
  }
  return silvanaWelcome;
}

async function layout(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

const layoutProblems = new Map();

async function checkActions(page, description) {
  const issues = await page.evaluate(() => {
    const problems = [];
    const groups = '#main, .topbar, .welcome, dialog, [data-parchment-group]';
    for (const group of document.querySelectorAll(groups)) {
      const controls = [...group.querySelectorAll('[data-parchment]')].filter(control =>
        control.getClientRects().length && control.closest(groups) === group
      );
      const bounds = controls.map(control => control.getBoundingClientRect());
      for (const [index, control] of controls.entries()) {
        const style = getComputedStyle(control);
        const glanz = getComputedStyle(control, '::before');
        const {width, height, left, right} = bounds[index];
        const label = control.textContent.trim();
        if (!style.borderImageSource.includes('button-pergament.webp') ||
            !glanz.backgroundImage.includes('button-glanz.webp')) {
          problems.push(['Gestaltung', label]);
        }
        if (Math.abs(width - bounds[0].width) >= 0.1 || Math.abs(height - bounds[0].height) >= 0.1) {
          problems.push(['Maße', label, width, height, controls[0].textContent.trim(), bounds[0].width, bounds[0].height]);
        }
        if (height < 55 || left < -1 || right > innerWidth + 1 ||
            control.scrollWidth > control.clientWidth + 1 || control.scrollHeight > control.clientHeight + 1) {
          problems.push(['Platz', label, width, height, left, right, control.scrollWidth, control.scrollHeight]);
        }
        const range = document.createRange();
        range.selectNodeContents(control);
        const sparkleEnd = left + parseFloat(glanz.left) + parseFloat(glanz.width);
        if ([...range.getClientRects()].some(rect => rect.width > 0 && rect.left < sparkleEnd - 1)) {
          problems.push(['Text über der Verzierung', label]);
        }
      }
      for (const control of group.querySelectorAll('button.primary, button.secondary, #main summary, .welcome .start')) {
        if (control.getClientRects().length && !control.hasAttribute('data-parchment') && !control.querySelector('video')) {
          problems.push(['Fehlende Gestaltung', control.textContent.trim()]);
        }
      }
    }
    return problems;
  });
  for (const issue of issues) {
    const key = [description.split(' ')[0], ...issue.slice(0, 2)].join(' ');
    if (!layoutProblems.has(key)) layoutProblems.set(key, [description, issue]);
  }
}


async function checkGameSelectionLink(page, description) {
  const link = page.getByRole('link', {name: 'Zur Spielauswahl', exact: true});
  const info = page.getByRole('button', {name: /Informationen (?:&|und) Kontakt/});
  await info.waitFor();
  assert.equal(await link.count(), 1, description);
  assert.equal(await link.evaluate(node => node.href), new URL(base).href, description);
  assert.ok(await link.evaluate(node => node.closest('header') && getComputedStyle(node).position !== 'fixed'),
    description + ' · Spielauswahl gehört in den Kopfbereich');
  const exit = await link.boundingBox();
  const trigger = await info.boundingBox();
  assert.ok(exit && trigger && exit.x + exit.width <= trigger.x &&
    Math.abs(exit.y + exit.height / 2 - trigger.y - trigger.height / 2) <= 1,
    description + ' · Spielauswahl links neben dem Info-Knopf');
}

async function checkAppInfo(page, description) {
  await checkGameSelectionLink(page, description);
  const trigger = page.getByRole('button', {name: 'Informationen & Kontakt', exact: true});
  const dialog = page.getByRole('dialog', {name: 'Informationen & Kontakt'});
  const bounds = await trigger.boundingBox();
  const header = await page.locator('.has-app-info').boundingBox();
  const {width, height} = page.viewportSize();
  assert.ok(bounds && header && bounds.x >= 0 && bounds.x + bounds.width <= width &&
    bounds.x + bounds.width <= header.x + header.width &&
    header.x + header.width - (bounds.x + bounds.width) <= 32 &&
    bounds.y >= header.y && bounds.y < header.y + 32 && bounds.width >= 44, description + ' i-Button');
  const historyState = await page.evaluate(() => history.state);
  await trigger.tap();
  await dialog.waitFor();
  assert.equal(await dialog.getByText('Sprecherin: Nadine Weder', {exact: true}).count(), 1, description);
  assert.deepEqual(await dialog.getByRole('link').evaluateAll(links => links.map(a => [a.getAttribute('href'), a.target])), [
    ['https://www.nadine-weder.de/', '_blank'],
    ['https://lesespiele.heike-amthor.de/impressum', '_blank'],
    ['https://lesespiele.heike-amthor.de/datenschutz', '_blank'],
    ['https://lesespiele.heike-amthor.de/', '_blank'],
    ['mailto:lesespiele.heike.amthor@gmx.de', '']
  ], description);
  const box = await dialog.boundingBox();
  assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height, description);
  assert.ok(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth), description);
  await dialog.getByRole('button', {name: 'Schließen'}).tap();
  await dialog.waitFor({state: 'hidden'});
  await page.waitForFunction(() => document.activeElement.id === 'appInfoButton');
  assert.deepEqual(await page.evaluate(() => history.state), historyState, description);
}

async function checkOakOrderingFeedback(context) {
  const page = await context.newPage();
  const praise = /^(Richtig|Passt alles|Klasse|Gut gemacht|Toll|Prima)!$/;
  const next = page.locator('#next');
  const feedback = page.locator('#feedback');
  try {
    async function resume(section, checkpoint) {
      await page.goto(base + 'die-eiche/abschnitt-' + section + '/');
      await page.evaluate(({section, checkpoint}) => EicheProgress.save(section, checkpoint), {section, checkpoint});
      await page.reload();
    }

    async function checkBlank(card) {
      assert.ok(await card.isVisible());
      assert.ok(await card.isDisabled());
      assert.equal(await card.innerText(), '');
    }

    await resume(1, {step: 5, found: 3, dreamCorrect: true});
    await page.getByText(/Tippe die Buchstaben in der richtigen Reihenfolge an/).waitFor();
    const cloud = page.locator('.cloud').first();
    await cloud.getByRole('button', {name: 'B', exact: true}).click();
    await checkBlank(cloud.locator('.tile').nth(4));
    assert.equal(await cloud.locator('.slot').first().innerText(), 'B');
    await cloud.locator('.slot').first().click();
    assert.ok(await cloud.getByRole('button', {name: 'B', exact: true}).isEnabled());
    for (const letter of 'BLUMEN') await cloud.getByRole('button', {name: letter, exact: true}).click();
    assert.ok(!await cloud.locator('.tiles').isVisible());
    assert.equal((await cloud.locator('.slot').allTextContents()).join(''), 'BLUMEN');

    const checkSentence = page.getByRole('button', {name: 'Satz prüfen'});
    const domino = page.locator('#domino button');
    await resume(3, {step: 2, joined: []});
    await domino.nth(1).click();
    await checkBlank(domino.nth(1));
    assert.equal(await page.locator('#slots button').first().innerText(), 'Die Kinder auf dem Eis');
    assert.ok(!await checkSentence.isVisible());
    await domino.nth(0).click();
    await domino.nth(2).click();
    await checkSentence.click();
    for (const card of await domino.all()) await checkBlank(card);
    assert.match(await feedback.textContent(), /Passt das so/);
    assert.ok(await next.isDisabled());
    await page.locator('#slots button').nth(1).click();
    assert.equal(await page.locator('#slots button').nth(2).innerText(), 'haben dicke Mützen');
    await page.locator('#slots button').nth(2).click();
    await domino.nth(2).click();
    await domino.nth(0).click();
    assert.ok(!await page.locator('#domino').isVisible());
    assert.ok(!await checkSentence.isVisible());
    assert.match(await feedback.textContent(), praise);
    assert.ok(await next.isEnabled());

    await resume(3, {step: 5, placed: [0]});
    await checkBlank(page.locator('#piece0'));
    const matchTarget = index => page.locator('#targets [data-target="' + index + '"]');
    assert.equal(await matchTarget(0).innerText(), '');
    assert.equal(await matchTarget(1).innerText(), '');
    await page.getByRole('button', {name: 'Kinder zurücklegen'}).tap();
    assert.ok(await page.locator('#piece0').isEnabled());
    await page.locator('#piece0').tap();
    await matchTarget(0).tap();
    await checkBlank(page.locator('#piece0'));
    await page.locator('#piece3').click();
    await page.locator('#targets [data-target="2"]').click();
    await checkBlank(page.locator('#piece3'));
    assert.ok(await page.getByRole('button', {name: 'Trauben zurücklegen'}).isVisible());
    for (const index of [1, 2]) {
      await page.locator('#piece' + index).click();
      await page.locator('#targets [data-target="1"]').click();
    }
    assert.ok(!await page.locator('#pieces').isVisible());
    assert.ok(await next.isEnabled());

    const check = page.locator('[data-check]');
    const slot = index => page.locator('[data-slot="' + index + '"]');
    await resume(4, {page: 'ice'});
    await page.getByRole('button', {name: 'Weil der Kühlschrank offen stand.'}).tap();
    assert.match(await feedback.textContent(), /Überlege noch einmal/);
    await page.getByRole('button', {name: 'Weil es sehr kalt ist.'}).tap();
    assert.ok(await page.getByText('Warum passen die anderen Antworten nicht?', {exact: true}).isVisible());

    await resume(4, {page: 'order', order: [2, 1, null]});
    const bank = page.locator('.word-bank');
    assert.equal(await bank.locator('button').count(), 3);
    for (const card of await bank.locator('button:disabled').all()) await checkBlank(card);
    assert.ok(!await check.isVisible());
    await bank.locator('[data-word="0"]').tap();
    assert.equal(await slot(2).innerText(), 'Ein Sonnenstrahl trifft die Eiche.');
    await check.click();
    for (const card of await bank.locator('button').all()) await checkBlank(card);
    assert.match(await feedback.textContent(), /Was passiert zuerst/);
    assert.ok(await next.isDisabled());
    await slot(0).tap();
    await slot(2).tap();
    assert.equal(await slot(1).innerText(), 'Der Baum wird wach.');
    await bank.locator('[data-word="0"]').tap();
    await bank.locator('[data-word="2"]').tap();
    assert.ok(!await bank.isVisible());
    assert.ok(!await check.isVisible());
    assert.match(await feedback.textContent(), praise);
    assert.ok(await next.isEnabled());
    await page.reload();
    assert.ok(await next.isEnabled());
    assert.match(await feedback.textContent(), praise);

    // Ein korrekter alter Spielstand kann noch als ungeprüft gespeichert sein.
    await resume(4, {page: 'pairs', pairs: [7, 6, 4, 5, 2, 3, 1, 0], pairsSolved: false});
    assert.ok(!await check.isVisible());
    assert.match(await feedback.textContent(), praise);
    assert.ok(await next.isEnabled());
    await slot(7).click();
    assert.equal(await bank.locator('button:disabled').count(), 7);
    assert.ok(await bank.locator('button[data-word="0"]').isVisible());
    assert.ok(!await check.isVisible());
    assert.ok(await next.isDisabled());
    await bank.locator('[data-word="0"]').tap();
    assert.equal(await slot(7).innerText(), '');
    await slot(7).tap();
    assert.ok(!await bank.isVisible());
    assert.ok(!await check.isVisible());
    assert.match(await feedback.textContent(), praise);
    assert.ok(await next.isEnabled());

    await resume(6, {page: 1, pairs: [[1, 5], [3, 7], [9, 2]]});
    const compoundBank = page.locator('.compound-bank');
    const part = id => page.locator('[data-part="' + id + '"]');
    const attempt = page.locator('[data-split-word]');
    await checkBlank(part(1));
    assert.ok(await page.locator('[data-joined="Mutterliebe"]').isVisible());
    await part(0).click();
    await part(8).click();
    await checkBlank(part(0));
    await checkBlank(part(8));
    assert.equal(await attempt.innerText(), 'Scheinsonnen');
    await attempt.click();
    assert.equal(await part(0).innerText(), 'Schein');
    await part(8).click();
    await part(0).click();
    assert.ok(await page.locator('[data-joined="Sonnenschein"]').isVisible());
    assert.ok(await compoundBank.isVisible());
    await part(6).click();
    await part(4).click();
    assert.ok(!await compoundBank.isVisible());
    assert.ok(await next.isEnabled());
    await page.locator('[data-joined="Sonnenschein"]').tap();
    assert.equal(await part(0).innerText(), 'Schein');
    assert.equal(await part(8).innerText(), 'Sonnen');
    assert.ok(await next.isDisabled());
    await part(8).tap();
    await part(0).tap();
    assert.ok(await next.isEnabled());
    await page.locator('[data-split-nonsense]').click();
    assert.ok(await compoundBank.isVisible());
    assert.equal(await part(6).innerText(), 'Wolken');
    assert.ok(await next.isDisabled());
    console.log('PASS: Leere Ausgangskarten bleiben bis zur richtigen Lösung sichtbar und lassen sich beim Korrigieren wieder füllen.');
  } finally {
    await page.evaluate(() => EicheProgress.reset()).catch(() => {});
    await page.close();
  }
}

async function checkOakPageTurns(context) {
  const page = await context.newPage();
  try {
    for (let section = 1; section <= 7; section++) {
      await page.emulateMedia({reducedMotion: 'no-preference'});
      await page.goto(base + 'die-eiche/abschnitt-' + section + '/');
      await checkGameSelectionLink(page, 'Eichenabschnitt ' + section);
      const next = page.locator(section === 2 ? '#showQuestion' : section === 7 ? '#summer-next' : '#next');
      const back = page.locator(section === 7 ? '#summer-back' : '#back');
      const counter = page.locator(section === 7 ? '#summer-counter' : '#counter');
      await counter.filter({hasText: /\d+\s*\/\s*\d+/}).waitFor({state: 'attached'});
      const title = await counter.textContent();
      const layer = page.locator('.turn-layer');
      await next.click();
      await layer.locator('.turn-sheet').waitFor();
      assert.ok(!await layer.evaluate(node => node.classList.contains('reverse')), 'Vorwärts in Abschnitt ' + section);
      await layer.waitFor({state: 'detached'});
      if (section === 2) assert.ok(await page.locator('#questionPanel').isVisible());
      else assert.notEqual(await counter.textContent(), title);
      await back.click();
      await page.locator('.turn-layer.reverse .turn-sheet').waitFor();
      await layer.waitFor({state: 'detached'});
      assert.equal(await counter.textContent(), title);
      if (section === 2) assert.ok(!await page.locator('#questionPanel').isVisible());
    }

    await page.evaluate(() => EicheProgress.save(7, {step: 7}));
    await page.reload();
    await page.locator('#summer-next').click();
    await page.locator('.turn-layer .turn-sheet').waitFor();
    await page.locator('#crossword-title').waitFor();
    assert.equal(await page.evaluate(() => document.activeElement.id), 'crossword-title');
    await page.locator('.turn-layer').waitFor({state: 'detached'});
    await page.emulateMedia({reducedMotion: 'reduce'});
    await page.locator('#summer-back').click();
    assert.equal(await page.locator('.turn-layer').count(), 0);
    assert.ok(await page.locator('#summer-screen').isVisible());
    console.log('PASS: Umblättern vorwärts und rückwärts in allen sieben Eichenabschnitten, Kreuzworträtsel und reduzierte Bewegung.');
  } finally {
    await page.evaluate(() => EicheProgress.reset()).catch(() => {});
    await page.close();
  }
}

(async () => {
  let browser;
  try {
    for (let i = 0; i < 120; i++) {
      try {
        const response = await fetch(new URL('?test=' + Date.now(), base));
        if (response.ok) break;
      } catch {}
      if (i === 119) throw Error('Spielauswahl nicht erreichbar: ' + base);
      await delay(500);
    }
    browser = await chromium.launch({...(process.env.CHROMIUM_PATH ? {executablePath: process.env.CHROMIUM_PATH} : {channel: 'chrome'})});
    const context = await browser.newContext({hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block'});
await useTestProfile(context);
    await context.addInitScript(() => {
      const screen = new URL(location.href).searchParams.get('test-screen');
      if (screen !== null) {
        try {
          const value = /^\d+$/.test(screen) ? Number(screen) : screen;
          const key = 'lesegeschichten-spielstand-v1:browser-test:silvana';
          const path = location.pathname.split('/').filter(Boolean).at(-1);
          const data = JSON.parse(localStorage.getItem(key)) || {};
          data.unlocked = Array.from({length: 14}, (_, i) => i + 1);
          (data.scenes ??= {})[path] = {screen: value};
          localStorage.setItem(key, JSON.stringify(data));
        } catch {}
      }
      Object.defineProperty(window, 'speechSynthesis', {value: {
        getVoices: () => [], cancel() {}, pause() {}, resume() {}, speak() {}
      }});
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(page.url() + ': ' + error.message));
    const welcome = await checkStoryEntrances(page);
    console.log('PASS: Spielauswahl, beide Begrüßungsseiten und erste Abschnitte erreichbar.');
    if (!live) {
      await page.goto(base + 'die-eiche/abschnitt-3/');
      await page.locator('#infoButton').click();
      const oakInfo = await page.locator('#info').innerText();
      assert.match(oakInfo, /künstlicher Intelligenz/);
      assert.doesNotMatch(oakInfo, /Nadine Weder/);
      await page.locator('#closeInfo').click();
      await checkOakPageTurns(context);
      await checkOakOrderingFeedback(context);
      await checkSpring(context, base);
      await checkSummer(context, base);
      await checkAutumn(browser, base);
    }
    for (const [width, height] of devices) {
      await page.setViewportSize({width, height});
      await page.goto(welcome);
      await layout(page);
      await checkActions(page, 'Begrüßung ' + width + '×' + height);
      await checkAppInfo(page, 'Begrüßung ' + width + '×' + height);
      for (const [path, screens] of scenes) {
        for (const screen of screens) {
          await page.goto(base + path + '/?test-screen=' + screen, {waitUntil: 'domcontentloaded'});
          await page.waitForFunction(() => document.querySelector('#main [data-parchment]:not(summary)') &&
            (!document.getElementById('game') || document.getElementById('game').children.length));
          for (const [text, board] of zooms) {
            await page.evaluate(([text, board]) => {
              for (const [id, value] of [['textSize', text], ['boardSize', board]]) {
                const input = document.getElementById(id);
                input.value = value;
                input.dispatchEvent(new Event('input', {bubbles: true}));
              }
            }, [text, board]);
            await layout(page);
            const description = [path, screen, width, height, text, board].join(' ');
            await checkActions(page, description);
            if (screen === screens[0]) await checkAppInfo(page, description);
          }
        }
      }
    }
    assert.deepEqual([...layoutProblems.values()], []);
    await page.setViewportSize({width: 320, height: 640});
    await page.goto(base + 'szene-6/?test-screen=1');
    await page.locator('.zoom-open[data-parchment]').first().waitFor();
    await layout(page);
    const reread = await page.locator('#game summary').boundingBox();
    const back = await page.locator('#back').boundingBox();
    const next = await page.locator('#next').boundingBox();
    const magnifier = await page.locator('.zoom-open').first().boundingBox();
    assert.equal(reread.x, back.x);
    assert.equal(back.x, next.x);
    assert.ok(reread.y < back.y && back.y < next.y);
    assert.ok(next.width > magnifier.width && next.height < 100);
    await page.goto(base + 'szene-10/?test-screen=finish');
    for (const [width, height] of devices) {
      await page.setViewportSize({width, height});
      for (const [text, board] of zooms) {
        await page.evaluate(([text, board]) => {
          for (const [id, value] of [['textSize', text], ['boardSize', board]]) {
            const input = document.getElementById(id);
            input.value = value;
            input.dispatchEvent(new Event('input', {bubbles: true}));
          }
        }, [text, board]);
        const tops = await page.locator('.drop-target img').evaluateAll(images =>
          images.map(image => image.getBoundingClientRect().top));
        assert.equal(tops.length, 3);
        assert.ok(Math.max(...tops) - Math.min(...tops) < 1, 'Tropfenbilder stehen bündig');
      }
    }
    await page.setViewportSize({width: 320, height: 640});
    const stateTest = async (selector, label) => {
      const control = page.locator(selector);
      const before = await control.boundingBox();
      await control.click();
      await layout(page);
      assert.match(await control.innerText(), label);
      const after = await control.boundingBox();
      assert.equal(after.width, before.width);
      assert.equal(after.height, before.height);
    };
    await page.goto(base + 'szene-6/?test-screen=3');
    await layout(page);
    const speech = 'button[data-action-label*="Weiterhören"]';
    await stateTest(speech, /Pause/);
    await stateTest(speech, /Weiterhören/);
    await stateTest(speech, /Pause/);
    await page.goto(base + 'szene-9/?test-screen=activity');
    await layout(page);
    await stateTest('#showText', /Lesetext schließen/);
    await stateTest('#showText', /Zum Lesetext/);
    assert.deepEqual(errors, []);
    console.log('PASS: Pergament, gleiche Maße und erreichbare Texte in allen Szenen. Vorlesen und Lesetext behalten ihre Maße beim Wechsel.');
  } finally {
    await browser?.close();
    server?.kill();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
