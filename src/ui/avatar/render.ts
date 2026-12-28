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
  bun,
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
    f: blend(dark, skin, 0.42),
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

const headByHair = {
  短い: 'aki',
  刈り上げ: 'fade',
  つんつん: 'spike',
  センター分け: 'center',
  くせ毛: 'natsu',
  ボブ: 'haru',
  ぱっつん: 'haru',
  長い: 'haru',
  ウェーブ: 'haru',
  一つ結び: 'up',
  二つ結び: 'up',
  三つ編み: 'up',
  おだんご: 'up',
  ハーフアップ: 'haru',
} as const satisfies Record<Avatar['hair'], keyof typeof heads>;

function sway(y: number) {
  const phase = y % 6;
  if (phase === 0 || phase === 3) return 0;
  return phase < 3 ? 1 : -1;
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
  const { hair } = a;
  const hat = ['ベレー帽', 'ニット帽', 'キャップ'].includes(a.item);
  const base = hat && hair === 'つんつん' ? 'aki' : headByHair[hair];
  const slim = base === 'haru' || base === 'up';
  const wave = hair === 'ウェーブ';
  const length =
    hair === 'ボブ' || hair === 'ぱっつん'
      ? 1
      : { 5: 4, 10: 5, 15: 8, 18: 8, 22: 8, 30: 8, 45: 6, 65: 3 }[age];

  // 後ろ髪は体の後ろに置く。
  if (base === 'haru') {
    for (let y = 19; y < 19 + length; y++) {
      const left = wave ? 3 - sway(y) : 3;
      const right = wave ? 24 + sway(y) : 25;
      for (let x = left; x <= right; x++)
        paint(x, y, x === left || x === right ? 'o' : x < 20 ? 'd' : 'h');
    }
    for (let x = 4; x < 25; x++)
      paint(x, 19 + length - (wave && x % 6 < 2 ? 1 : 0), 'o');
  }
  if (hair === '一つ結び') stamp(pony);
  if (hair === '二つ結び') stamp(twins);
  if (hair === 'おだんご' && !hat) stamp(bun);
  stamp(bodies[age][pose === '座る' ? 1 : 0]);
  stamp(heads[base]);
  if (hair === 'ぱっつん') {
    for (let y = 8; y < 12; y++)
      for (let x = 4; x < 16; x++)
        paint(x, y, y === 11 || (y > 8 && x % 4 === 3) ? 'd' : 'h');
  }

  // 耳を隠し、頬にかかる毛束を描く。
  if (base === 'haru') {
    for (let y = 13; y < 20; y++) {
      for (let x = y < 17 ? 15 : 16; x < 24; x++) {
        if (['s', 'd', 'h'].includes(read(x, y)))
          paint(x, y, x === 15 || x === 19 || (x === 22 && y > 15) ? 'd' : 'h');
      }
    }
  }
  if (hair === 'くせ毛') {
    for (let y = 12; y < 18; y++)
      for (let x = 14; x < 24; x++)
        if (read(x, y) === 's') paint(x, y, (x + y) % 5 === 0 ? 'd' : 'h');
  }
  if (wave) {
    for (let y = 8; y < 20; y++) {
      const shift = sway(y),
        left = 3 - shift,
        right = 24 + shift;
      for (let x = right + 1; x < 29; x++) paint(x, y, '');
      for (let x = 0; x < left; x++) paint(x, y, '');
      for (let x = 20; x < right; x++) paint(x, y, 'h');
      for (let x = left + 1; x < 4; x++) paint(x, y, 'h');
      paint(left, y, 'o');
      paint(right, y, 'o');
      if (y > 10) paint(18 + shift, y, 'd');
      if (y > 9) paint(22 + shift, y, 'd');
    }
    for (let y = 20; y < 18 + length; y++) {
      paint(22 + sway(y), y, 'd');
      if (sway(y) > 0) paint(4, y, 'h');
    }
  }
  if (hair === 'ハーフアップ') {
    for (let x = 14; x <= 19; x++) paint(x, 10 - Math.floor((x - 14) / 2), 'd');
    stamp([
      19,
      5,
      ['.oo.oo.', 'ouuouuo', 'ouuouuo', '.oouoo.', '.ououo.', '..o.o..'],
    ]);
    for (let y = 11; y < 19; y++) paint(y < 15 ? 21 : 22, y, 'd');
  }
  if (hair === '一つ結び') stamp([22, 3, ['u..', 'uu.', '.u.', '.uu']]);
  if (hair === '二つ結び') {
    for (let y = 9; y <= 12; y++) {
      paint(3, y, 'u');
      paint(y < 11 ? 24 : 23, y, 'u');
    }
  }
  if (hair === '三つ編み') {
    const plait = ['ohhho', 'odhdo', 'ohdho', '.odo.'];
    for (const x of [2, 19]) {
      stamp([
        x,
        17,
        [
          '.ooo.',
          ...plait,
          ...plait,
          ...(age <= 10 ? [] : plait),
          '.ouo.',
          'ohhho',
          '.ooo.',
        ],
      ]);
    }
  }
  expression(a, age, pose === '喜ぶ', slim ? 7 : 6, paint, read);
  if (a.item === 'カチューシャ') {
    for (const y of [4, 5])
      for (let x = 2; x < 27; x++)
        if (['h', 'd', 'l'].includes(read(x, y)))
          paint(x, y, y === 4 ? 'u' : 'v');
  }
  const item =
    items[
      a.item + (slim && ['キャップ', 'ニット帽'].includes(a.item) ? '小' : '')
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
