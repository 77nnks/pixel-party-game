import { hairAt, type Avatar } from '../../domain/avatar/index.ts';
import type { Milestone } from '../../domain/shared/types';
import {
  hairColors,
  skins,
  ownColors,
  heads,
  bodies,
  arm,
  items,
  pony,
  twins,
  type Sprite,
} from './sprites.ts';
export const poses = ['立つ', '座る', '喜ぶ'] as const;
export type Pose = (typeof poses)[number];
const outline = '#46304a',
  cream = '#fff0d8';
function blend(from: string, to: string, ratio: number) {
  return (
    '#' +
    [1, 3, 5]
      .map((i) => {
        const channel = (color: string) => parseInt(color.slice(i, i + 2), 16);
        return Math.round(channel(from) * (1 - ratio) + channel(to) * ratio)
          .toString(16)
          .padStart(2, '0');
      })
      .join('')
  );
}
function palette(a: Avatar, age: Milestone): Record<string, string> {
  const white = hairAt(a, age) === '白';
  const base = hairColors[a.hairColor];
  const hair = white ? blend(base, '#efe6e0', 0.72) : base;
  const dark = blend(hair, outline, white ? 0.28 : 0.42);
  const skin = skins[a.skin],
    own = ownColors[a.own],
    shade = blend(own, outline, 0.18);
  const shirt = age === 15 ? '#4b4a63' : age === 30 ? '#fde2ba' : own;
  const trim = {
    5: '#fde2ba',
    10: '#fff6e2',
    15: own,
    18: cream,
    22: cream,
    30: own,
    45: cream,
    65: shade,
  }[age];
  return {
    o: outline,
    h: hair,
    d: dark,
    l: blend(hair, '#fff3dc', white ? 0.45 : 0.25),
    s: skin,
    n: blend(skin, '#c8553d', 0.3),
    u: own,
    v: shade,
    a: shirt,
    t: trim,
    w: cream,
    p: age === 22 ? '#3f4663' : '#6d5560',
    b: '#8a4f3d',
    f: blend(dark, skin, 0.45),
    j: blend(shirt, outline, 0.16),
    i: blend(own, '#7a2030', 0.65),
    k: blend(own, cream, 0.35),
    g: '#f6d15c',
    z: '#fff0e0',
    y: '#f0b43c',
  };
}
type Paint = (x: number, y: number, color: string) => void;
function expression(
  a: Avatar,
  age: Milestone,
  happy: boolean,
  left: number,
  paint: Paint,
  read: (x: number, y: number) => string,
) {
  const skin = skins[a.skin],
    eye = happy ? 'にっこり' : a.eye;
  const cheek = blend(skin, '#ef6f56', 0.42);
  const mid = 9;
  for (const x of [left, 12]) {
    const side = x === left ? -1 : 1;
    if (eye === 'にっこり') {
      paint(x - 1, 15, 'o');
      paint(x, 14, 'o');
      paint(x + 1, 15, 'o');
    } else if (eye === 'まる') {
      for (const y of [14, 15]) {
        paint(x, y, 'o');
        paint(x + side, y, 'o');
      }
    } else {
      for (let y = age === 65 ? 14 : 13; y <= 15; y++) paint(x, y, 'o');
      if (age <= 10) {
        paint(x - 1, 13, '#fff6e2');
        paint(x - 1, 14, 'o');
        paint(x - 1, 15, 'o');
      }
      if (eye === 'たれ目') paint(x + side, 14, 'o');
      if (eye === 'つり目') {
        paint(x + side, 12, 'o');
        paint(x, 15, 's');
      }
      if (eye === 'まつげ') {
        paint(x + side, 13, 'o');
        paint(x + side, 12, 'o');
      }
    }
  }
  for (const x of [left - 1, 13, ...(a.face === 'ほお紅' ? [left - 2] : [])]) {
    if (read(x, 16) === 's')
      paint(x, 16, a.face === 'ほお紅' ? cheek : blend(skin, cheek, 0.55));
  }
  if (a.face === 'そばかす') {
    for (const x of [left - 1, left + 1, 11, 13, mid + 1]) {
      const y = x === mid + 1 ? 15 : 16;
      if (read(x, y) === 's') paint(x, y, blend(skin, '#8a4a30', 0.5));
    }
  }
  if (a.face === '泣きぼくろ') paint(13, 16, 'o');
  if (a.face === 'ばんそうこう')
    ['#e8b98a', 'w', 'w', '#e8b98a'].forEach((c, i) =>
      paint(mid - 1 + i, 15, c),
    );
  if (happy)
    for (const x of [mid, mid + 1]) {
      paint(x, 16, '#b5503f');
      paint(x, 17, '#ea7f63');
    }
  for (const x of [left, 12]) {
    if (age >= 45) {
      paint(x - 1, 12, 'd');
      paint(x, 12, 'd');
    }
    if (age === 65 && eye !== 'にっこり') paint(x + 1, 16, 'n');
    if (a.item === '眼鏡' || a.item === 'サングラス') {
      const tinted = a.item === 'サングラス',
        rim = tinted ? 'o' : '#5f6f94';
      for (let i = -1; i <= 1; i++) {
        paint(x + i, 12, rim);
        paint(x + i, 16, rim);
        paint(x - 2, 14 + i, rim);
        paint(x + 2, 14 + i, rim);
        if (tinted)
          for (let y = 13; y <= 15; y++)
            paint(x + i, y, y === 13 && i < 1 ? '#7d6c8c' : '#5a4663');
      }
    }
  }
}

export function pixels(a: Avatar, age: Milestone, pose: Pose) {
  const colors = palette(a, age);
  const grid = Array.from({ length: 54 }, () => Array<string>(42).fill(''));
  const top = 7 + (age === 5 ? 5 : age === 10 ? 3 : age === 65 ? 2 : 0);
  const paint: Paint = (x, y, c) => {
    const row = grid[y + top];
    if (row) row[x + 6] = c;
  };
  const read = (x: number, y: number) => grid[y + top]?.[x + 6] ?? '';
  function stamp([x, y, rows]: Sprite) {
    rows.forEach((line, j) =>
      [...line].forEach((c, i) => {
        if (c !== '.') paint(x + i, y + j, c);
      }),
    );
  }
  const bob = ![
    '短い',
    '刈り上げ',
    'つんつん',
    'センター分け',
    'くせ毛',
    'ウェーブ',
  ].includes(a.hair);
  const wave = a.hair === 'ウェーブ';
  if (bob || wave) {
    const long = wave || a.hair === '長い' || a.hair === 'ハーフアップ';
    const length = long
      ? { 5: 4, 10: 5, 15: 8, 18: 8, 22: 8, 30: 8, 45: 6, 65: 3 }[age]
      : 1;
    for (let y = 19; y < 19 + length; y++) {
      const edge = wave && (y + top - 7) % 4 < 2 ? 4 : 3;
      for (let x = edge; x <= 28 - edge; x++)
        paint(x, y, x === edge || x === 28 - edge ? 'o' : x < 20 ? 'd' : 'h');
    }
    for (let x = 4; x < 25; x++) paint(x, 19 + length, 'o');
  }
  if (a.hair === '一つ結び') stamp(pony);
  if (a.hair === '二つ結び') stamp(twins);
  stamp(bodies[age][pose === '座る' ? 1 : 0]);
  stamp(heads[a.hair]);
  expression(a, age, pose === '喜ぶ', bob ? 7 : 6, paint, read);
  if (a.item === 'カチューシャ') {
    for (const y of [4, 5])
      for (let x = 2; x < 27; x++)
        if (['h', 'd', 'l'].includes(read(x, y)))
          paint(x, y, y === 4 ? 'u' : 'v');
  }
  const item =
    items[
      a.item + (bob && ['キャップ', 'ニット帽'].includes(a.item) ? '小' : '')
    ];
  if (item) stamp(item);
  if (pose === '喜ぶ') {
    for (let y = 22; y < 30; y++) {
      for (let x = 18; x <= 20; x++) paint(x, y, '');
      if (y < 29) paint(17, y, 'o');
    }
    stamp(arm);
  }
  return grid.map((row) => row.map((c) => colors[c] ?? c));
}
