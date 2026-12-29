// Blocky 5x7 glyphs drawn for this app: digits plus the letters of LEVEL UP.
const GLYPHS = {
  0: '01110 10001 10011 10101 11001 10001 01110',
  1: '00100 01100 00100 00100 00100 00100 11111',
  2: '01110 10001 00001 00110 01000 10001 11111',
  3: '01110 10001 00001 00110 00001 10001 01110',
  4: '00011 00101 01001 10001 11111 00001 00001',
  5: '11111 10000 11110 00001 00001 10001 01110',
  6: '00110 01000 10000 11110 10001 10001 01110',
  7: '11111 10001 00001 00010 00100 00100 00100',
  8: '01110 10001 10001 01110 10001 10001 01110',
  9: '01110 10001 10001 01111 00001 00010 01100',
  L: '10000 10000 10000 10000 10000 10000 11111',
  E: '11111 10000 10000 11110 10000 10000 11111',
  V: '10001 10001 10001 10001 10001 01010 00100',
  U: '10001 10001 10001 10001 10001 10001 01110',
  P: '11110 10001 10001 11110 10000 10000 10000',
};
export const ROWS = 7;

/** Filled cells as [x, y] plus the width of the text in cells. */
export const cellsOf = (text) => {
  const cells = [];
  [...String(text)].forEach((char, i) =>
    (GLYPHS[char] || '').split(' ').forEach((row, y) =>
      [...row].forEach((on, x) => on === '1' && cells.push([x + i * 6, y]))
    )
  );
  return { cells, width: String(text).length * 6 - 1 };
};

/** Shape and viewBox for an SVG. One extra cell on each side leaves room for the outline. */
export const pixelShape = (text) => {
  const { cells, width } = cellsOf(text);
  return { d: cells.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join(''), viewBox: `-1 -1 ${width + 2} ${ROWS + 2}` };
};
