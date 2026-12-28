import type { Avatar } from '../../domain/avatar/index.ts';
import type { Milestone } from '../../domain/shared/types.ts';
import livingRoom from '../assets/living-room.png';
import { type Pose, pixels } from '../avatar/render.ts';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter' | 'night';

export interface Actor {
  readonly avatar: Avatar;
  age: Milestone;
  pose: Pose;
  /** 頭の中心の横の位置。 */
  x: number;
  /** 手か足が触れる高さ。 */
  floor: number;
  /** 跳ねた時刻。 */
  hop: number;
  bubble: '' | '!' | '…' | '♪';
}

export interface RoomState {
  season: Season;
  actors: Actor[];
  /** 通帳がちゃぶ台に置かれた時刻。まだなら0。 */
  bankbook: number;
  /** 話している人だけを明るくする。 */
  focus: Actor | null;
}

const WIDTH = 192;
const HEIGHT = 72;
/** 窓の外。枠とカーテンは色で見分けて残す。 */
const WINDOW = { left: 61, right: 117, top: 12, bottom: 38 };
const FRAME = ['481820', '502028', '803828', '904028', '6c2825'];

/** 暗い所から明るい所へ、窓の外の色を塗り替える。 */
const OUTSIDE: Readonly<Record<Season, readonly string[]>> = {
  spring: ['7a6470', 'b98a94', 'e8b0b4', 'bfe0e6', 'e4f3ee'],
  summer: ['2f6b52', '4f9660', '7fbf6b', '7cc7ec', 'd2f0fa'],
  autumn: ['754240', '98584c', 'c07048', 'f79852', 'f7a85b'],
  winter: ['6b7288', '98a2b5', 'dfe6ee', 'b9c6d8', 'f4f8fb'],
  night: ['1d2140', '282e55', '333c69', '3a4678', 'f6d15c'],
};
const FALLING: Readonly<Partial<Record<Season, string>>> = {
  spring: '#f7b6c4',
  autumn: '#d8482c',
  winter: '#ffffff',
};

const rgb = (hex: string) =>
  [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));

const newCanvas = (width: number, height: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('絵を描けません');
  return { canvas, context };
};

/** 季節ごとの部屋を、1枚の背景から作る。 */
function paintSeason(image: HTMLImageElement, season: Season) {
  const { canvas, context } = newCanvas(WIDTH, HEIGHT);
  context.drawImage(image, 0, 0);
  const data = context.getImageData(0, 0, WIDTH, HEIGHT);
  const outside = OUTSIDE[season].map(rgb);
  for (let y = 0; y < HEIGHT; y += 1)
    for (let x = 0; x < WIDTH; x += 1) {
      const i = (y * WIDTH + x) * 4;
      const color = [data.data[i], data.data[i + 1], data.data[i + 2]].map(
        (value) => value ?? 0,
      );
      const [r = 0, g = 0, b = 0] = color;
      const hex = color.map((v) => v.toString(16).padStart(2, '0')).join('');
      // カーテンは斜めに下がるので、端は少し内側から外の景色にする。
      const inset = y < 22 ? 2 : 0;
      const isOutside =
        x >= WINDOW.left + inset &&
        x <= WINDOW.right - inset &&
        y >= WINDOW.top &&
        y <= WINDOW.bottom &&
        !FRAME.includes(hex) &&
        !(hex === 'f0c078' && (x < 63 || x > 115));
      let next = color;
      if (isOutside) {
        const light = (r * 3 + g * 6 + b) / 10;
        const level = light < 90 ? 0 : light < 118 ? 1 : light < 150 ? 2 : 3;
        const window = y > 28 && light > 165;
        next = outside[window ? 4 : level] ?? color;
      } else if (season === 'night') {
        // 電灯の近くだけ、暖かい色を残す。
        const far = Math.hypot((x - 96) / 1.7, y - 44);
        const dark = far < 26 ? 0.05 : far < 38 ? 0.25 : 0.45;
        const [nr = 0, ng = 0, nb = 0] = rgb('2b2748');
        next = [
          r * (1 - dark) + nr * dark,
          g * (1 - dark) + ng * dark,
          b * (1 - dark) + nb * dark,
        ];
      } else if (season === 'winter' || season === 'summer') {
        const [nr = 0, ng = 0, nb = 0] = rgb(
          season === 'winter' ? 'c9d3e6' : 'fff6d8',
        );
        next = [
          r * 0.86 + nr * 0.14,
          g * 0.86 + ng * 0.14,
          b * 0.86 + nb * 0.14,
        ];
      }
      next.forEach((value, k) => {
        data.data[i + k] = value;
      });
    }
  context.putImageData(data, 0, 0);
  return canvas;
}

const BUBBLES: Readonly<Record<string, readonly string[]>> = {
  '!': ['..#..', '..#..', '..#..', '.....', '..#..'],
  '…': ['.....', '.....', '#.#.#', '.....', '.....'],
  '♪': ['..##.', '..#.#', '..#..', '###..', '##...'],
};
const BANKBOOK = [
  'oooooooooooo',
  'obbbbbbbbbbo',
  'obwwwwwwbbbo',
  'obbbbbbbbbbo',
  'obbwwwwbbbbo',
  'oooooooooooo',
];
const INK: Readonly<Record<string, string>> = {
  o: '#46304a',
  b: '#4f9a94',
  w: '#fff0d8',
};

export function createRoom(calm: boolean) {
  const canvas = document.createElement('canvas');
  canvas.className = 'room';
  canvas.setAttribute('role', 'img');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('絵を描けません');
  const state: RoomState = {
    season: 'spring',
    actors: [],
    bankbook: 0,
    focus: null,
  };
  const rooms = new Map<Season, HTMLCanvasElement>();
  const sprites = new Map<string, HTMLCanvasElement>();
  const image = new Image();
  image.src = livingRoom;

  const roomOf = (season: Season) => {
    const found = rooms.get(season) ?? paintSeason(image, season);
    rooms.set(season, found);
    return found;
  };

  const spriteOf = ({ avatar, age, pose }: Actor, shade: boolean) => {
    const key = `${avatar.name}${age}${pose}${shade}`;
    const found = sprites.get(key);
    if (found) return found;
    const grid = pixels(avatar, age, pose);
    const height = grid.findLastIndex((row) => row.some(Boolean)) + 1;
    const made = newCanvas(42, height);
    grid.slice(0, height).forEach((row, y) =>
      row.forEach((color, x) => {
        if (!color) return;
        made.context.fillStyle = color;
        made.context.fillRect(x, y, 1, 1);
      }),
    );
    if (shade) {
      made.context.globalCompositeOperation = 'source-atop';
      made.context.fillStyle = 'rgba(43, 39, 72, 0.38)';
      made.context.fillRect(0, 0, 42, height);
    }
    sprites.set(key, made.canvas);
    return made.canvas;
  };

  const stamp = (
    rows: readonly string[],
    left: number,
    top: number,
    ink: Readonly<Record<string, string>>,
  ) =>
    rows.forEach((row, y) =>
      [...row].forEach((code, x) => {
        const color = ink[code];
        if (!color) return;
        context.fillStyle = color;
        context.fillRect(left + x, top + y, 1, 1);
      }),
    );

  const draw = (now: number) => {
    const box = canvas.getBoundingClientRect();
    if (box.height === 0 || !image.complete) return;
    const width = Math.min(
      WIDTH,
      Math.round((HEIGHT * box.width) / box.height),
    );
    if (canvas.width !== width || canvas.height !== HEIGHT) {
      canvas.width = width;
      canvas.height = HEIGHT;
    }
    context.setTransform(1, 0, 0, 1, -Math.round((WIDTH - width) / 2), 0);
    context.drawImage(roomOf(state.season), 0, 0);

    const falling = FALLING[state.season];
    if (falling) {
      const t = calm ? 0 : now / 90;
      for (let i = 0; i < 26; i += 1) {
        const y = 12 + ((i * 17 + t * (0.5 + (i % 3) * 0.2)) % 26);
        const x = 64 + ((i * 23 + Math.sin(t / 9 + i) * 3 + 50) % 50);
        // 窓の枠の上には降らせない。
        if ([67, 68, 74, 75, 90, 91, 107, 108].includes(Math.floor(x)))
          continue;
        context.fillStyle = falling;
        context.fillRect(Math.floor(x), Math.floor(y), 1, 1);
      }
    }

    for (const actor of state.actors) {
      const since = now - actor.hop;
      const up =
        !calm && since < 360
          ? Math.round(Math.sin((since / 360) * Math.PI) * 4)
          : 0;
      const shade = Boolean(
        state.focus && state.focus !== actor && !actor.bubble,
      );
      const sprite = spriteOf(actor, shade);
      const left = Math.round(actor.x - 19);
      const top = actor.floor - sprite.height - up;
      context.drawImage(sprite, left, top);
      if (actor.bubble) {
        const x = left + 27;
        context.fillStyle = '#46304a';
        context.fillRect(x, top - 1, 11, 9);
        context.fillStyle = '#fffaf0';
        context.fillRect(x + 1, top, 9, 7);
        stamp(BUBBLES[actor.bubble] ?? [], x + 3, top + 1, { '#': '#c4502f' });
      }
    }

    if (state.bankbook) {
      const since = now - state.bankbook;
      const drop = calm ? 0 : Math.max(0, 12 - Math.floor(since / 20));
      stamp(BANKBOOK, 106, 50 - drop, INK);
    }
  };

  let frame = 0;
  const loop = (now: number) => {
    draw(now);
    frame = requestAnimationFrame(loop);
  };
  frame = requestAnimationFrame(loop);
  return { canvas, state, stop: () => cancelAnimationFrame(frame) };
}
