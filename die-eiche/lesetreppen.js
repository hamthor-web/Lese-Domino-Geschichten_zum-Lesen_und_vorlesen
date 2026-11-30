'use strict';

window.EicheLesetreppen = (() => {
  const puzzles = [
    {
      words: ["BLÄTTER", "REGEN", "NOVEMBER", "REGNET", "TEPPICH"],
      rows: 20, columns: 10,
      paths: [
        [[0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0]],
        [[6,0],[6,1],[6,2],[6,3],[6,4]],
        [[6,4],[7,4],[8,4],[9,4],[10,4],[11,4],[12,4],[13,4]],
        [[13,4],[13,5],[13,6],[13,7],[13,8],[13,9]],
        [[13,9],[14,9],[15,9],[16,9],[17,9],[18,9],[19,9]],
      ],
      art: "../../assets/die-eiche/abschnitt-9/dc9107880017.webp",
    },
    {
      words: ["FRAU", "UNTER", "ROTEN", "NEBEL", "LETZTE", "EICHE"],
      rows: 13, columns: 13,
      paths: [
        [[0,0],[0,1],[0,2],[0,3]],
        [[0,3],[1,3],[2,3],[3,3],[4,3]],
        [[4,3],[4,4],[4,5],[4,6],[4,7]],
        [[4,7],[5,7],[6,7],[7,7],[8,7]],
        [[8,7],[8,8],[8,9],[8,10],[8,11],[8,12]],
        [[8,12],[9,12],[10,12],[11,12],[12,12]],
      ],
      art: "../../assets/die-eiche/abschnitt-9/2a0b3d6d239a.webp",
    },
    {
      words: ["GELB", "BAUM", "MANCHMAL", "LEUCHTET", "TANZEN", "NEBEL"],
      rows: 16, columns: 15,
      paths: [
        [[0,0],[1,0],[2,0],[3,0]],
        [[3,0],[3,1],[3,2],[3,3]],
        [[3,3],[4,3],[5,3],[6,3],[7,3],[8,3],[9,3],[10,3]],
        [[10,3],[10,4],[10,5],[10,6],[10,7],[10,8],[10,9],[10,10]],
        [[10,10],[11,10],[12,10],[13,10],[14,10],[15,10]],
        [[15,10],[15,11],[15,12],[15,13],[15,14]],
      ],
      art: "../../assets/die-eiche/abschnitt-9/50f28dafe86c.webp",
    },
    {
      words: ["HERBST", "TANZEN", "NEBEL", "LUSTIG", "GOLDEN"],
      rows: 11, columns: 15,
      paths: [
        [[0,0],[0,1],[0,2],[0,3],[0,4],[0,5]],
        [[0,5],[1,5],[2,5],[3,5],[4,5],[5,5]],
        [[5,5],[5,6],[5,7],[5,8],[5,9]],
        [[5,9],[6,9],[7,9],[8,9],[9,9],[10,9]],
        [[10,9],[10,10],[10,11],[10,12],[10,13],[10,14]],
      ],
      art: "../../assets/die-eiche/abschnitt-9/057d399b1fcb.webp",
    },
    {
      words: ["HERBST", "TEPPICH", "HIN", "NEBEL", "LICHT", "TANZEN"],
      rows: 16, columns: 12,
      paths: [
        [[0,0],[0,1],[0,2],[0,3],[0,4],[0,5]],
        [[0,5],[1,5],[2,5],[3,5],[4,5],[5,5],[6,5]],
        [[6,5],[6,6],[6,7]],
        [[6,7],[7,7],[8,7],[9,7],[10,7]],
        [[10,7],[10,8],[10,9],[10,10],[10,11]],
        [[10,11],[11,11],[12,11],[13,11],[14,11],[15,11]],
      ],
      art: "../../assets/die-eiche/abschnitt-9/3b70825b59fb.webp",
    },
  ];
  const keyOf = cell => cell.join(',');
  for (const puzzle of puzzles) {
    puzzle.expected = new Map(puzzle.paths.flatMap((path, word) =>
      path.map((cell, index) => [keyOf(cell), puzzle.words[word][index]])));
  }

  function cells(puzzle, state) {
    const starter = puzzle.paths[state?.starter];
    if (!starter) return new Map();
    const filled = new Map(starter.map((cell, index) => [keyOf(cell), {letter: puzzle.words[state.starter][index]}]));
    if (Array.isArray(state.letters)) {
      for (const move of state.letters) {
        const originalCell = puzzle.paths[move.word]?.[move.to];
        const key = move.cell ?? (originalCell ? keyOf(originalCell) : '');
        const letter = puzzle.words[move.word]?.[move.from];
        if (letter && puzzle.expected.has(key) && !filled.has(key)) filled.set(key, {letter, move});
      }
    } else {
      for (const word of state.placed ?? []) {
        puzzle.paths[word]?.forEach((cell, index) => {
          const key = keyOf(cell);
          if (!filled.has(key)) filled.set(key, {letter: puzzle.words[word][index]});
        });
      }
    }
    return filled;
  }

  function solved(index, state) {
    const puzzle = puzzles[index];
    const filled = cells(puzzle, state);
    return [...puzzle.expected].every(([key, letter]) => filled.get(key)?.letter === letter);
  }

  function nextExtra(states) {
    if (!Array.isArray(states) || !solved(0, states[0])) return null;
    const index = puzzles.findIndex((_, index) => index > 0 && !solved(index, states[index]));
    return index === -1 ? null : index + 1;
  }

  return {puzzles, cells, solved, nextExtra};
})();
