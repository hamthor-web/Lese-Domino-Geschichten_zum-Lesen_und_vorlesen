'use strict';

async function useTestProfile(context) {
  await context.addInitScript(() => {
    localStorage.setItem('lesegeschichten-profile-v1', JSON.stringify([{id: 'browser-test', name: 'Testprofil'}]));
    sessionStorage.setItem('lesegeschichten-aktives-profil-v1', 'browser-test');
  });
}

async function completeSilvanaScene(page, number) {
  await page.evaluate(number => {
    Spielerprofile.story('silvana', '../').write(data => {
      const path = number === 1 ? 'vorschau-einfuehrung' : 'szene-' + number;
      ((data.scenes ??= {})[path] ??= {}).complete = true;
      if (!data.unlocked?.includes(number)) (data.unlocked ??= []).push(number);
    });
  }, number);
}

module.exports = {useTestProfile, completeSilvanaScene};
