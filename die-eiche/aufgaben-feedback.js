window.EicheFeedback = (() => {
  const praise = ['Richtig!', 'Passt alles!', 'Klasse!', 'Gut gemacht!', 'Toll!', 'Prima!'];

  return {
    praise() {
      return praise[Math.floor(Math.random() * praise.length)];
    },
    moveCard(card, origin) {
      if (!card || !origin.width || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const destination = card.getBoundingClientRect();
      if (!destination.width) return;
      card.animate([
        {transform: 'translate(' + (origin.left - destination.left) + 'px, ' +
          (origin.top - destination.top) + 'px)'},
        {transform: 'translate(0, 0)'}
      ], {duration: 260, easing: 'ease-out'});
    }
  };
})();
