'use strict';

const assert = require('node:assert/strict');

module.exports = async function checkSpring(context, base) {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', dialog => dialog.accept());
  page.setDefaultTimeout(8000);
  try {
    await page.setViewportSize({width: 390, height: 844});
    const oak = new URL('die-eiche/', base).href;
    const spring = oak + 'abschnitt-5/';
    const fourth = oak + 'abschnitt-4/';
    const next = page.locator('#next');
    const counter = page.locator('#counter');
    const replay = page.locator('.scene-menu');
    const springChoice = replay.getByRole('link', {name: 'Der Frühling beginnt'});
    await page.goto(oak);

    // Open the preceding chapter's closing page with an existing spring save.
    await page.evaluate(() => {
      EicheProgress.save(4, {page: 'finish'});
      EicheProgress.save(5, {page: 8, found: [1, 2]});
    });
    await page.goto(fourth);
    await page.getByRole('button', {name: 'Weiter zu Der Frühling beginnt', exact: true}).click();
    await page.waitForURL(spring);
    assert.equal(await counter.innerText(), '1 / 11');
    assert.equal(new URL(page.url()).search, '');

    await next.click();
    await page.getByRole('button', {name: 'Falsch', exact: true}).click();
    assert.ok(await next.isDisabled());
    await page.getByRole('button', {name: 'Wahr', exact: true}).click();
    await next.click();
    assert.match(await page.locator('#springVideo').getAttribute('src'), /fisch\.mp4$/);
    const filmSound = page.locator('#filmSound');
    assert.ok(await filmSound.isVisible());
    const fish = page.locator('#springVideo');
    assert.equal(await page.locator('#film .film-controls input, #film .film-controls output').count(), 0);
    if (await fish.evaluate(video => video.muted)) await filmSound.click();
    assert.equal(await filmSound.getAttribute('aria-label'), 'Ton ausschalten');
    await filmSound.click();
    assert.equal(await filmSound.getAttribute('aria-label'), 'Ton einschalten');
    assert.ok(await fish.evaluate(video => video.muted));
    await next.click();
    await page.getByRole('button', {name: 'Fliegen', exact: true}).click();
    await next.click();
    assert.match(await page.locator('#springVideo').getAttribute('src'), /knospe\.mp4$/);
    assert.ok(await filmSound.isHidden());
    await next.click();
    for (const answer of ['faltig', 'grüne', 'Licht']) {
      await page.getByRole('button', {name: answer, exact: true}).click();
      assert.equal(await page.locator('.filled').innerText(), answer);
      await next.click();
    }

    assert.ok(await next.isDisabled());
    const originalImage = page.getByRole('group', {name: 'Frühlingsbild', exact: true});
    const searchImage = page.getByRole('group', {name: 'Suchbild', exact: true});
    const hit = (image, index) => image.locator('[data-find="' + index + '"]');
    assert.ok(await page.getByText('Klicke die Fehler im zweiten Bild an.', {exact: true}).isVisible());
    assert.equal(await originalImage.getByRole('button').count(), 0);
    await originalImage.tap();
    assert.equal(await page.locator('#foundCount').innerText(), '2 von 4 gefunden');
    await hit(searchImage, 3).tap();
    assert.ok(await hit(searchImage, 3).isHidden());
    await hit(searchImage, 3).dispatchEvent('click');
    assert.equal(await page.locator('#foundCount').innerText(), '3 von 4 gefunden');
    await page.getByRole('link', {name: 'Zur Spielauswahl'}).click();
    await page.getByRole('link', {name: 'Die Eiche', exact: true}).click();
    await page.getByRole('button', {name: 'Spiel fortsetzen'}).click();
    await page.waitForURL(spring);
    assert.equal(await counter.innerText(), '9 / 11');
    assert.ok(await page.locator('[data-patch="3"]').evaluate(image => image.classList.contains('visible')));
    assert.equal(await page.locator('#foundCount').innerText(), '3 von 4 gefunden');
    for (const index of [0]) {
      await hit(searchImage, index).press('Enter');
      assert.ok(await page.locator('[data-patch="' + index + '"].visible').count());
    }
    assert.equal(await page.locator('#foundCount').innerText(), '4 von 4 gefunden');
    assert.match(await page.locator('#springResult.visible').getAttribute('src'), /fruehling\.webp$/);
    assert.equal(await page.locator('.image-pair .hit:visible').count(), 0);
    await next.click();

    await page.getByRole('heading', {name: 'Mach es dir gemütlich und höre der Geschichte zu'}).waitFor();
    assert.match(await page.locator('.paper p').innerText(), /dann streckten sie sich voller Lebenslust ins Licht\.$/);
    await page.locator('#infoButton').click();
    const info = page.getByRole('dialog');
    assert.deepEqual(await info.getByRole('link').allTextContents(), [
      'Impressum', 'Datenschutz', 'Website der Entwicklerin', 'Nachricht an die Entwicklerin'
    ]);
    await info.getByRole('button', {name: 'Schließen'}).click();
    await next.click();
    await page.locator('#bookTitle').waitFor();
    assert.deepEqual(await page.locator('#bookTitle span').allTextContents(), ['Die Freude', 'der Eiche']);

    await page.goto(fourth);
    await replay.locator('summary').click();
    await springChoice.click();
    await page.waitForURL(url => url.searchParams.has('wiederholung'));
    assert.equal(await counter.innerText(), '1 / 11');
    await page.goto(oak);

    const joy = oak + 'abschnitt-6/';
    await page.evaluate(() => {
      EicheProgress.save(5, {page: 10});
      EicheProgress.save(6, {
        page: 2, pairs: [[1, 5], [3, 7], [9, 2], [8, 0]], nonsenseWord: 'Wolkensocken'
      });
    });
    await page.goto(spring);
    await page.getByRole('button', {name: 'Weiter zu Die Freude der Eiche'}).click();
    await page.waitForURL(url => url.pathname.endsWith('/abschnitt-6/') && !url.searchParams.has('einstieg'));
    assert.equal(await counter.innerText(), '1 / 4');
    assert.equal(new URL(page.url()).search, '');
    await next.click();
    assert.ok(await page.locator('[data-joined="Mutterliebe"]').isVisible());
    await page.evaluate(() => EicheProgress.save(6, {page: 0}));
    await page.goto(joy);
    await next.click();
    const word = name => page.getByRole('button', {name, exact: true}).and(page.locator('[data-part]'));
    async function combineWords(first, second) {
      await word(first).click();
      await word(second).click();
    }
    await combineWords('Liebe', 'Mutter');
    await page.getByRole('button', {name: 'Liebemutter wieder trennen'}).click();
    await combineWords('Mutter', 'Liebe');
    await combineWords('Socken', 'Wolken');
    const sockenwolken = page.locator('#nonsenseResult video');
    await sockenwolken.waitFor();
    assert.match(await sockenwolken.getAttribute('src'), /sockenwolken\.mp4$/);
    const reward = page.locator('#nonsenseResult');
    const rewardControls = reward.getByRole('group', {name: 'Filmsteuerung'});
    const videoBox = await sockenwolken.boundingBox();
    const controlsBox = await rewardControls.boundingBox();
    assert.ok(controlsBox.y >= videoBox.y + videoBox.height, 'Filmsteuerung steht unter dem Bild.');
    assert.equal(await sockenwolken.getAttribute('controls'), null);
    await rewardControls.getByRole('button', {name: 'Abspielen', exact: true}).click();
    await page.waitForFunction(() => document.querySelector('#nonsenseResult video').currentTime > 0);
    await rewardControls.getByRole('button', {name: 'Pause', exact: true}).click();
    assert.ok(await sockenwolken.evaluate(video => video.paused));
    assert.equal(await rewardControls.locator('input, output').count(), 0);
    const control = await rewardControls.getByRole('button', {name: 'Abspielen', exact: true}).boundingBox();
    assert.ok(Math.abs(control.x + control.width / 2 - (videoBox.x + videoBox.width / 2)) < 2);
    await sockenwolken.evaluate(video => { video.currentTime = video.duration - .1; return video.play(); });
    const replayFilm = rewardControls.getByRole('button', {name: 'Noch einmal abspielen', exact: true});
    await replayFilm.click();
    assert.ok(await sockenwolken.evaluate(video => video.currentTime < 1));

    await page.getByRole('link', {name: 'Zur Spielauswahl'}).click();
    await page.getByRole('link', {name: 'Die Eiche', exact: true}).click();
    await page.getByRole('button', {name: 'Spiel fortsetzen'}).click();
    await page.waitForURL(url => url.pathname.endsWith('/abschnitt-6/') && !url.searchParams.has('einstieg'));
    assert.equal(await counter.innerText(), '2 / 4');
    await page.getByRole('button', {name: 'Mutterliebe auseinandernehmen', exact: true}).waitFor();
    await sockenwolken.waitFor();
    assert.match(await sockenwolken.getAttribute('src'), /sockenwolken\.mp4$/);
    assert.ok(await sockenwolken.evaluate(video => video.paused));
    assert.ok(await next.isDisabled());
    await combineWords('Baum', 'Eichen');
    const wrongNotice = page.locator('#attemptNotice');
    assert.match(await wrongNotice.innerText(), /^Lies noch einmal\./);
    await page.waitForFunction(() => {
      const bounds = document.getElementById('attemptNotice').getBoundingClientRect();
      return bounds.top >= 0 && bounds.bottom <= window.innerHeight;
    });
    await page.getByRole('button', {name: 'Baumeichen wieder trennen'}).click();

    await combineWords('Eichen', 'Baum');
    const feedback = page.locator('#feedback');
    assert.equal(await feedback.innerText(), 'Eichenbaum ist richtig!');
    await page.waitForFunction(() => {
      const bounds = document.getElementById('feedback').getBoundingClientRect();
      return bounds.top >= 0 && bounds.bottom <= window.innerHeight;
    });
    await combineWords('hell', 'grün');
    await combineWords('Sonnen', 'Schein');
    assert.ok(await next.isEnabled());
    await reward.getByRole('button', {name: 'Sockenwolken wieder trennen'}).click();
    assert.ok(await next.isDisabled());
    assert.ok(await reward.isHidden());
    assert.ok(await word('Socken').isVisible());
    assert.ok(await word('Wolken').isVisible());
    await page.reload();
    assert.ok(await next.isDisabled());
    assert.ok(await reward.isHidden());
    await combineWords('Wolken', 'Socken');
    assert.ok(await next.isEnabled());
    await next.click();
    await page.getByRole('heading', {name: 'Jetzt höre der Geschichte zu!'}).waitFor();
    await page.reload();
    assert.equal(await counter.innerText(), '3 / 4');
    await next.click();
    await page.getByRole('heading', {name: 'Sommer', exact: true}).waitFor();
    await page.reload();
    await page.getByRole('heading', {name: 'Sommer', exact: true}).waitFor();
    assert.equal(await counter.innerText(), '4 / 4');

    await page.evaluate(() => EicheProgress.complete(6));
    await page.goto(joy + '?neu=1');
    await next.click();
    await combineWords('Wolken', 'Socken');
    const wolkensocken = page.locator('#nonsenseResult video');
    assert.match(await wolkensocken.getAttribute('src'), /wolkensocken\.mp4$/);
    await rewardControls.getByRole('button', {name: 'Abspielen', exact: true}).click();
    await page.waitForFunction(() => document.querySelector('#nonsenseResult video').currentTime > 0);
    await reward.getByRole('button', {name: 'Wolkensocken wieder trennen'}).click();
    assert.equal(await wolkensocken.count(), 0);
    assert.ok(await word('Wolken').isVisible());
    assert.ok(await word('Socken').isVisible());

    await page.goto(oak);
    await page.getByRole('button', {name: 'Spiel zurücksetzen'}).click();
    assert.ok(await page.getByRole('button', {name: 'Spiel fortsetzen'}).isDisabled());
    assert.equal(await page.evaluate(() => Spielerprofile.story('eiche', '../').get().checkpoints[5]), undefined);
    assert.equal(await page.evaluate(() => Spielerprofile.story('eiche', '../').get().checkpoints[6]), undefined);
    assert.deepEqual(errors, []);
    console.log('PASS: Frühlingsabschnitt und Die Freude der Eiche, Spielstand, Abschnittswahl, Info-I und Buchausblicke.');
  } finally {
    await page.evaluate(() => EicheProgress.reset()).catch(() => {});
    await page.close();
  }
};
