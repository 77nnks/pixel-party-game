import type { Avatar } from '../../domain/avatar/index.ts';
import type { Place, Season } from '../../domain/life-catalog/script.ts';
import type { Milestone } from '../../domain/shared/types.ts';
import classroom from '../assets/classroom.png';
import livingRoom from '../assets/living-room.png';
import office from '../assets/office.png';
import oneRoom from '../assets/one-room.png';
import shop from '../assets/shop.png';
import shoppingStreet from '../assets/shopping-street.png';
import hall from '../assets/hall.png';
import hospital from '../assets/hospital.png';
import library from '../assets/library.png';
import mountain from '../assets/mountain.png';
import park from '../assets/park.png';
import stadium from '../assets/stadium.png';
import station from '../assets/station.png';
import university from '../assets/university.png';
import workshop from '../assets/workshop.png';
import { drawShelves, type Shelf } from './mementos.ts';
import { type Pose, pixels } from '../avatar/render.ts';

export type Bubble = '' | '!' | '…' | '♪';
export type Prop = 'cake' | 'book' | 'box' | 'paper' | 'crayon' | 'berry';

export interface Actor {
  readonly key: string;
  readonly avatar: Avatar;
  readonly age: Milestone;
  readonly pose: Pose;
  /** 頭の中心の横の位置。 */
  readonly x: number;
  readonly bubble: Bubble;
  /** 話している人のほかは、少し暗くする。 */
  readonly dim: boolean;
  /** 台の前に立つ。 */
  readonly front?: true;
}

export interface Setting {
  readonly place: Place;
  readonly season: Season;
  readonly night: boolean;
  readonly actors: readonly Actor[];
  /** 台か地面に置いた物。 */
  readonly prop: Prop | null;
}

const WIDTH = 192;
const HEIGHT = 72;

type Box = readonly [left: number, top: number, right: number, bottom: number];

/** 手か足が触れる高さと、外の景色が見える所。 */
const PLACES: Readonly<
  Record<
    Place,
    {
      readonly image: string;
      readonly seat: number | null;
      readonly stand: number;
      readonly outside: readonly Box[];
      /** 屋外。夜も、外の光で明るい。 */
      readonly open?: true;
    }
  >
> = {
  'living-room': {
    image: livingRoom,
    seat: 51,
    stand: 57,
    outside: [[63, 12, 115, 38]],
  },
  classroom: {
    image: classroom,
    seat: 44,
    stand: 66,
    outside: [
      [46, 6, 73, 31],
      [87, 6, 110, 31],
      [118, 6, 144, 31],
    ],
  },
  'one-room': {
    image: oneRoom,
    seat: 58,
    stand: 61,
    outside: [[51, 6, 102, 44]],
  },
  office: {
    image: office,
    seat: 53,
    stand: 60,
    outside: [
      [64, 6, 103, 31],
      [114, 6, 151, 31],
    ],
  },
  shop: {
    image: shop,
    seat: 48,
    stand: 52,
    outside: [[36, 14, 94, 40]],
  },
  'shopping-street': {
    image: shoppingStreet,
    seat: null,
    stand: 67,
    outside: [[0, 0, 191, 54]],
    open: true,
  },
  mountain: {
    image: mountain,
    seat: null,
    stand: 68,
    outside: [[0, 0, 191, 45]],
    open: true,
  },
  park: {
    image: park,
    seat: null,
    stand: 68,
    outside: [[0, 0, 191, 40]],
    open: true,
  },
  stadium: {
    image: stadium,
    seat: null,
    stand: 68,
    outside: [[0, 0, 191, 15]],
    open: true,
  },
  station: {
    image: station,
    seat: null,
    stand: 68,
    outside: [[0, 8, 191, 42]],
    open: true,
  },
  university: {
    image: university,
    seat: 46,
    stand: 68,
    outside: [
      [8, 8, 34, 34],
      [157, 8, 183, 34],
    ],
  },
  library: {
    image: library,
    seat: 46,
    stand: 68,
    outside: [[68, 8, 124, 36]],
  },
  hospital: {
    image: hospital,
    seat: null,
    stand: 68,
    outside: [[60, 8, 116, 34]],
  },
  workshop: {
    image: workshop,
    seat: 44,
    stand: 68,
    outside: [[74, 9, 118, 32]],
  },
  hall: { image: hall, seat: null, stand: 66, outside: [] },
};

/** 季節ごとに、外の景色へ重ねる色。 */
const TINT: Readonly<Record<Season, readonly [string, number]>> = {
  spring: ['#ffd3dc', 0.22],
  summer: ['#7cc7ec', 0.34],
  autumn: ['#f08a3c', 0.24],
  winter: ['#dfe9f6', 0.42],
};
const FALLING: Readonly<Partial<Record<Season, string>>> = {
  spring: '#ffc4d2',
  autumn: '#d8482c',
  winter: '#ffffff',
};

const INK: Readonly<Record<string, string>> = {
  o: '#46304a',
  b: '#4f9a94',
  w: '#fff0d8',
  r: '#d8482c',
  p: '#f7b6c4',
  y: '#ffd98a',
  k: '#c98a50',
  g: '#6f9a4a',
  '#': '#c4502f',
};
const BUBBLES: Readonly<Record<Exclude<Bubble, ''>, readonly string[]>> = {
  '!': ['..#..', '..#..', '..#..', '.....', '..#..'],
  '…': ['.....', '.....', '#.#.#', '.....', '.....'],
  '♪': ['..##.', '..#.#', '..#..', '###..', '##...'],
};
const PROPS: Readonly<Record<Prop, readonly string[]>> = {
  cake: [
    '.....rr.....',
    '....orro....',
    '..oowwwwoo..',
    '.owwwwwwwwo.',
    '.oppppppppo.',
    '.owwwwwwwwo.',
    'oooooooooooo',
  ],
  book: [
    'oooooooooooo',
    'obbbbbbbbbbo',
    'obwwwwwwbbbo',
    'obbbbbbbbbbo',
    'oooooooooooo',
  ],
  box: [
    '..oooooooo..',
    '.okkkyykkko.',
    'oooooooooooo',
    'okkkkyykkkko',
    'okkkkyykkkko',
    'okkkkkkkkkko',
    'oooooooooooo',
  ],
  paper: [
    '..ooooooooo.',
    '.owwwwwwwwo.',
    '.owoooowwwo.',
    'owwwwwwwwo..',
    'owooooowwo..',
    'oooooooooo..',
  ],
  crayon: [
    '............',
    '..orroobbo..',
    '..orroobbo..',
    '.oooooooooo.',
    '.oyyyyyyyyo.',
    '.oooooooooo.',
  ],
  berry: [
    '..gg...gg...',
    '.gggg.gwgg..',
    '..grg..gr...',
    '.ooooooooo..',
    '.okkkkkkko..',
    '..ooooooo...',
  ],
};

const newCanvas = (width: number, height: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('絵を描けません');
  return { canvas, context };
};

const rgb = (hex: string): readonly [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];
const mix = (
  data: Uint8ClampedArray,
  at: number,
  color: readonly number[],
  ratio: number,
) => {
  for (let k = 0; k < 3; k += 1) {
    data[at + k] = (data[at + k] ?? 0) * (1 - ratio) + (color[k] ?? 0) * ratio;
  }
};

interface Backdrop {
  readonly canvas: HTMLCanvasElement;
  /** 花びらや雪を描いてよい点。窓枠や柱には重ねない。 */
  readonly open: (x: number, y: number) => boolean;
}

/** 1枚の背景から、季節と夜の部屋を作る。 */
function paintBackdrop(
  image: HTMLImageElement,
  place: Place,
  season: Season,
  night: boolean,
): Backdrop {
  const { canvas, context } = newCanvas(WIDTH, HEIGHT);
  context.drawImage(image, 0, 0);
  const picture = context.getImageData(0, 0, WIDTH, HEIGHT);
  const { data } = picture;
  const open = new Set<number>();
  const { outside } = PLACES[place];
  const [tint, strength] = TINT[season];
  const isStreet = PLACES[place].open === true;
  for (let y = 0; y < HEIGHT; y += 1)
    for (let x = 0; x < WIDTH; x += 1) {
      const at = (y * WIDTH + x) * 4;
      const light =
        ((data[at] ?? 0) * 3 + (data[at + 1] ?? 0) * 6 + (data[at + 2] ?? 0)) /
        10;
      const isOutside = outside.some(
        ([left, top, right, bottom]) =>
          x >= left && x <= right && y >= top && y <= bottom,
      );
      if (isOutside && light > 95) {
        open.add(y * WIDTH + x);
        if (night) mix(data, at, rgb('#232a55'), 0.78);
        else mix(data, at, rgb(tint), isStreet ? strength * 0.6 : strength);
      } else if (night && !isStreet) {
        // 電灯の近くだけ、暖かい色を残す。
        const far = Math.hypot((x - 96) / 1.7, y - 44);
        const dark = far < 26 ? 0.05 : far < 38 ? 0.25 : 0.45;
        mix(data, at, rgb('#2b2748'), dark);
      } else if (season === 'winter') {
        mix(data, at, rgb('#c9d3e6'), 0.1);
      }
    }
  context.putImageData(picture, 0, 0);
  return { canvas, open: (x, y) => open.has(y * WIDTH + x) };
}

export function createStage(isCalm: () => boolean) {
  const canvas = document.createElement('canvas');
  canvas.className = 'pixels';
  canvas.setAttribute('role', 'img');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('絵を描けません');

  const images = new Map<Place, HTMLImageElement>();
  for (const [place, { image }] of Object.entries(PLACES)) {
    const loaded = new Image();
    loaded.src = image;
    images.set(place as Place, loaded);
  }
  const backdrops = new Map<string, Backdrop>();
  const sprites = new Map<string, HTMLCanvasElement>();
  /** 跳ねた時刻と、今いる位置。人が替わっても、同じ人なら続ける。 */
  const motions = new Map<string, { x: number; hop: number }>();
  let setting: Setting = {
    place: 'living-room',
    season: 'spring',
    night: false,
    actors: [],
    prop: null,
  };
  let propAt = 0;
  /** 番の人の上に出す印。 */
  let pointer: { readonly key: string; readonly color: string } | null = null;
  /** 実家の居間に置いた、思い出の品。 */
  let shelves: readonly Shelf[] = [];

  const backdropOf = ({ place, season, night }: Setting) => {
    const image = images.get(place);
    if (!image?.complete || image.naturalWidth === 0) return null;
    const key = `${place}${season}${night}`;
    const found =
      backdrops.get(key) ?? paintBackdrop(image, place, season, night);
    backdrops.set(key, found);
    return found;
  };

  const spriteOf = ({ avatar, age, pose, dim }: Actor) => {
    const key = `${JSON.stringify(avatar)}${age}${pose}${dim}`;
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
    if (dim) {
      made.context.globalCompositeOperation = 'source-atop';
      made.context.fillStyle = 'rgba(43, 39, 72, 0.3)';
      made.context.fillRect(0, 0, 42, height);
    }
    sprites.set(key, made.canvas);
    return made.canvas;
  };

  const stamp = (rows: readonly string[], left: number, top: number) =>
    rows.forEach((row, y) =>
      [...row].forEach((code, x) => {
        const color = INK[code];
        if (!color) return;
        context.fillStyle = color;
        context.fillRect(left + x, top + y, 1, 1);
      }),
    );

  const drawFalling = (season: Season, { open }: Backdrop, now: number) => {
    const color = FALLING[season];
    if (!color) return;
    context.fillStyle = color;
    const time = isCalm() ? 0 : now / 90;
    for (let i = 0; i < 70; i += 1) {
      const y = Math.floor((i * 17 + time * (0.5 + (i % 3) * 0.2)) % 56);
      const x = Math.floor(
        (i * 47 + Math.sin(time / 9 + i) * 3 + WIDTH) % WIDTH,
      );
      if (open(x, y)) context.fillRect(x, y, 1, 1);
    }
  };

  const drawActor = (actor: Actor, now: number) => {
    const { seat, stand } = PLACES[setting.place];
    const motion = motions.get(actor.key) ?? { x: actor.x, hop: 0 };
    motions.set(actor.key, motion);
    motion.x += isCalm()
      ? actor.x - motion.x
      : Math.sign(actor.x - motion.x) *
        Math.min(1.5, Math.abs(actor.x - motion.x));
    const since = now - motion.hop;
    const up =
      !isCalm() && since < 360
        ? Math.round(Math.sin((since / 360) * Math.PI) * 4)
        : 0;
    const sprite = spriteOf(actor);
    // 喜ぶ人は、台の前に出てくる。
    const floor =
      actor.pose === '喜ぶ' || actor.front
        ? HEIGHT - 4
        : actor.pose === '座る' && seat !== null
          ? seat
          : stand;
    const left = Math.round(motion.x - 19);
    const top = floor - sprite.height - up;
    context.drawImage(sprite, left, top);
    if (pointer?.key === actor.key) {
      const bob = isCalm() ? 0 : Math.floor(now / 400) % 2;
      const tip = Math.max(7, top + 1 - bob);
      for (const [grow, color] of [
        [1, '#46304a'],
        [0, pointer.color],
      ] as const) {
        context.fillStyle = color;
        for (let row = -grow; row < 5 + grow; row += 1) {
          const half = Math.min(4, 4 - row) + grow;
          if (half < 0) continue;
          context.fillRect(left + 19 - half, tip - 6 + row, half * 2 + 1, 1);
        }
      }
    }
    if (!actor.bubble) return;
    const y = Math.max(0, top - 1);
    context.fillStyle = '#46304a';
    context.fillRect(left + 27, y, 11, 9);
    context.fillStyle = '#fffaf0';
    context.fillRect(left + 28, y + 1, 9, 7);
    stamp(BUBBLES[actor.bubble], left + 30, y + 2);
  };

  const draw = (now: number) => {
    const box = canvas.getBoundingClientRect();
    const backdrop = backdropOf(setting);
    if (box.height === 0 || !backdrop) return;
    const width = Math.min(
      WIDTH,
      Math.round((HEIGHT * box.width) / box.height),
    );
    if (canvas.width !== width || canvas.height !== HEIGHT) {
      canvas.width = width;
      canvas.height = HEIGHT;
    }
    context.setTransform(1, 0, 0, 1, -Math.round((WIDTH - width) / 2), 0);
    context.drawImage(backdrop.canvas, 0, 0);
    if (setting.place === 'living-room') {
      context.globalAlpha = setting.night ? 0.75 : 1;
      drawShelves(context, shelves);
      context.globalAlpha = 1;
    }
    drawFalling(setting.season, backdrop, now);
    for (const actor of setting.actors) drawActor(actor, now);
    if (setting.prop) {
      const drop = isCalm()
        ? 0
        : Math.max(0, 12 - Math.floor((now - propAt) / 20));
      const rows = PROPS[setting.prop];
      const { seat } = PLACES[setting.place];
      stamp(rows, 104, (seat ?? 70) + 2 - rows.length - drop);
    }
  };

  let frame = 0;
  const loop = (now: number) => {
    draw(now);
    frame = requestAnimationFrame(loop);
  };
  frame = requestAnimationFrame(loop);

  return {
    canvas,
    show(next: Setting, label: string) {
      if (next.prop && next.prop !== setting.prop) propAt = performance.now();
      const staying = new Set(next.actors.map(({ key }) => key));
      for (const key of motions.keys()) {
        if (!staying.has(key)) motions.delete(key);
      }
      setting = next;
      canvas.setAttribute('aria-label', label);
    },
    furnish(next: readonly Shelf[]) {
      shelves = next;
    },
    /** 番の人の上に、下向きの印を出す。 */
    point(key: string | null, color: string) {
      pointer = key ? { key, color } : null;
    },
    place: () => setting.place,
    /** ほかの所から歩いてくる。決めなければ、画面の右の外から。 */
    enter(key: string, from = WIDTH + 24) {
      motions.set(key, { x: from, hop: 0 });
    },
    hop(...keys: readonly string[]) {
      for (const key of keys) {
        const motion = motions.get(key);
        if (motion) motion.hop = performance.now();
      }
    },
    stop: () => cancelAnimationFrame(frame),
  };
}

export type Stage = ReturnType<typeof createStage>;
