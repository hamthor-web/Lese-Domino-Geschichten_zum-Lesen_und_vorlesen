window.EicheFeedback = (() => {
  const praise = ['Richtig!', 'Passt alles!', 'Klasse!', 'Gut gemacht!', 'Toll!', 'Prima!'];

  return {
    praise() {
      return praise[Math.floor(Math.random() * praise.length)];
    }
  };
})();
