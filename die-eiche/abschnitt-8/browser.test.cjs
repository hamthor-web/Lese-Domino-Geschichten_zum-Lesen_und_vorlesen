'use strict';
const {useTestProfile} = require('../../shared/browser-profile-fixture.cjs');

const assert = require('node:assert/strict');
module.exports = async function checkAutumn(browser, base) {
const ctx = await browser.newContext({viewport: {width: 393, height: 852}, reducedMotion: 'reduce'});
await useTestProfile(ctx);
try {
  const p = await ctx.newPage();
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const oak = base + 'die-eiche/';
  await p.goto(oak+'abschnitt-8/');
  const click = id => p.locator(id).click();
  await click('#next');await click('#next');await click('#next');
  assert.equal(await p.locator('#counter').innerText(),'4 / 8');
  for(const pos of [3,8,12,21,24]) await click('[data-pos="'+pos+'"]');
  assert.equal(await p.locator('.word-row [role=status]').innerText(),'Klasse, lies deinen Satz noch einmal!');
  await click('[data-action="next-sentence"]');
  await click('[data-pos="3"]');
  await p.close();
  const q=await ctx.newPage();q.on('pageerror',e=>errors.push(e.message));
  await q.goto(oak);
  await q.getByRole('button',{name:'Spiel fortsetzen'}).click();
  await q.waitForURL('**/abschnitt-8/');
  assert.equal(await q.locator('#counter').innerText(),'4 / 8');
  assert.equal(await q.locator('.word-prompt').innerText(),'Satz 2 von 3');
  assert.equal(await q.locator('[data-pos="3"]').getAttribute('aria-pressed'),'true');
  assert.equal(await q.evaluate(()=>Spielerprofile.story('eiche', '../../').get().checkpoints[8].words[0].solved),true);
  await q.locator('.scene-menu summary').click();
  assert.equal(await q.locator('[data-replay-section="8"]').isVisible(),false);
  for (const position of [10, 16, 20, 23]) await q.locator('[data-pos="' + position + '"]').click();
  await q.getByRole('button', {name: 'Nächster Satz'}).click();
  for (const position of [3, 6, 12, 19]) await q.locator('[data-pos="' + position + '"]').click();
  await q.getByRole('button', {name: 'Auf den Eichen wachsen Kastanien.'}).click();
  await q.getByRole('button', {name: 'Eicheln', exact: true}).click();
  await q.locator('#next').click();
  for (const index of [0, 1, 2]) await q.locator('[data-choice-index="' + index + '"]').click();
  await q.locator('#next').click();
  for (let pair = 0; pair < 5; pair++) {
    const cards = q.locator('[data-pair="' + pair + '"]');
    await cards.first().click();
    await cards.last().click();
  }
  await q.locator('#next').click();
  assert.equal(await q.locator('[data-replay-section="8"]').isVisible(), false);
  await q.locator('#next').click();
  await q.locator('#bookTitle').waitFor();
  assert.equal(await q.locator('#bookTitle span').innerText(),'Veränderung');
  assert.equal(await q.locator('[data-replay-section="8"]').isVisible(),true);
  await q.locator('[data-replay-section="8"]').click();
  await q.waitForURL(url => url.searchParams.has('wiederholung'));
  assert.equal(await q.locator('#counter').innerText(),'1 / 8');
  assert.equal(await q.evaluate(()=>Spielerprofile.story('eiche', '../../').get().checkpoints[8].words[0].solved),true);
  await q.goto(oak);
  await q.getByRole('link',{name:'Spiel noch einmal starten'}).click();
  await q.waitForURL('**/abschnitt-1/');
  assert.equal(await q.evaluate(()=>Spielerprofile.story('eiche', '../../').get().checkpoints[8]),undefined);
  assert.equal(await q.evaluate(()=>EicheProgress.isComplete(8)),true);
  assert.deepEqual(errors,[]);
  console.log('PASS Herbst: Fortsetzen nach Tab-Schließen, gelöste Aufgabe, Zwischenstand, Freigabe, Abschnittswiederholung, kompletter Neustart');
} finally {
  await ctx.close();
}
};
