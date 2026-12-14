'use strict';

(() => {
  const dialog = document.querySelector('dialog#info, dialog#appInfo');
  const closeControl = dialog.querySelector(':scope > form[method="dialog"], :scope > button');

  closeControl.insertAdjacentHTML('beforebegin', `
    <section aria-labelledby="infoQuellen">
      <h3 id="infoQuellen">Quellen und Mitwirkende</h3>
      <ul>
        <li><strong>Text</strong> · Heike Amthor</li>
        <li><strong>Bilder</strong> · KI-generiert</li>
        <li><strong>Sounds</strong> · Pixabay (Vögel, Wind, Gewitter, Umblättern und Schnarchen)</li>
        <li><strong>Idee und Umsetzung</strong> · Heike Amthor mit KI-Unterstützung</li>
      </ul>
    </section>
  `);
})();
