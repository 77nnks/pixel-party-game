/**
 * 場面に置く人物の仮の絵。Codexが作る分身（src/ui/avatar/）ができたら置き換える。
 */
export interface Look {
  readonly hair: string;
  readonly own: string;
}

const HEAD = [
  '....oooooo....',
  '..oohhhhhhoo..',
  '.ohhhhhhhhhho.',
  '.ohhhhhhhhhho.',
  'ohhhhhhhhhhhho',
  'ohhshhshhhhhho',
  'ohsssssshhhhho',
  'ohsesseshhshho',
  'ohsesseshhssho',
  '.osssssssssso.',
  '..oosssssoo...',
];
const BODY = [
  '...ooaaaaoo...',
  '..oaaaaaaaao..',
  '..oaaaaaaaao..',
  '..osaaaaaaso..',
  '...oaaaaaao...',
  '...oppooppo...',
  '...oppooppo...',
  '...oooooooo...',
];

export function drawCharacter(
  context: CanvasRenderingContext2D,
  { hair, own }: Look,
  left: number,
  top: number,
  part: 'whole' | 'face' = 'whole',
): void {
  const colors: Readonly<Record<string, string>> = {
    o: '#46304a',
    h: hair,
    s: '#fccb91',
    e: '#46304a',
    a: own,
    p: '#6d5560',
  };
  const rows = part === 'face' ? HEAD : [...HEAD, ...BODY];
  rows.forEach((row, y) =>
    [...row].forEach((code, x) => {
      const color = colors[code];
      if (!color) return;
      context.fillStyle = color;
      context.fillRect(left + x, top + y, 1, 1);
    }),
  );
}

export const CHARACTER_HEIGHT = HEAD.length + BODY.length;
export const FACE = { width: 14, height: HEAD.length } as const;
