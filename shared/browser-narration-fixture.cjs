'use strict';
const assert = require('node:assert/strict');

// Observe the actual Audio instance, including detached Audio objects.
// The real browser play() proceeds unchanged.
async function observeNarration(context) {
  await context.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      if (this instanceof HTMLAudioElement &&
          new URL(this.currentSrc || this.src, location.href).pathname.includes('/silvana/endbearbeitung-20261213/')) {
        window.lastNarration = this;
      }
      return play.apply(this, args);
    };
  });
}
async function checkNarration(page, scene, start) {
  await page.waitForFunction(number => {
    const audio = window.lastNarration;
    return audio && !audio.paused && audio.currentTime > 0 &&
      new URL(audio.currentSrc).pathname.endsWith('/silvana/endbearbeitung-20261213/szene-' + number + '.mp3');
  }, scene, {timeout: 10000});
  if (start) assert.match(await page.locator('.original').textContent(), start);
}
async function verifyNarrationControls(page, selector, scene, start, {finish = true} = {}) {
  const button = page.locator(selector);
  await button.click();
  assert.match(await button.innerText(), /Pause/);
  await checkNarration(page, scene, start);
  await button.click();
  assert.match(await button.innerText(), /Weiterhören/);
  const pausedTime = await page.evaluate(() => {
    const audio = window.lastNarration;
    if (!audio.paused) throw Error('Aufnahme spielt trotz Pause weiter');
    return audio.currentTime;
  });
  await button.click();
  assert.match(await button.innerText(), /Pause/);
  await page.waitForFunction(time => !window.lastNarration.paused &&
    window.lastNarration.currentTime > time, pausedTime, {timeout: 10000});
  if (!finish) return;
  // The local HTTP fixture does not reliably serve byte ranges, so do not
  // seek to the end. Let the recording reach its real ended event while
  // playing faster, then restore normal speed before testing replay.
  await page.waitForFunction(() => Number.isFinite(window.lastNarration.duration) &&
    window.lastNarration.duration > 1, null, {timeout: 10000});
  await page.evaluate(() => { window.lastNarration.playbackRate = 8; });
  try {
    await page.waitForFunction(() => window.lastNarration.ended, null, {timeout: 30000});
  } catch (error) {
    console.error('Aufnahmeende:', await page.evaluate(() => {
      const audio = window.lastNarration;
      return {duration: audio.duration, time: audio.currentTime, paused: audio.paused,
        ended: audio.ended, ready: audio.readyState, rate: audio.playbackRate,
        error: audio.error?.message};
    }));
    throw error;
  }
  await page.evaluate(() => { window.lastNarration.playbackRate = 1; });
  assert.match(await button.innerText(), /Noch einmal/);
  await button.click();
  assert.match(await button.innerText(), /Pause/);
  await checkNarration(page, scene, start);
  assert.ok(await page.evaluate(() => window.lastNarration.currentTime < 3),
    'Wiederholung muss am Anfang der Originalaufnahme starten');
}
module.exports = {observeNarration, checkNarration, verifyNarrationControls};
