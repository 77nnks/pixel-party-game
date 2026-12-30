import { SQUARE_LABELS, type TownSquare } from '../../application/town.ts';
import { ROADS } from '../../domain/match/board.ts';
import type { SiblingId } from '../../domain/shared/types.ts';
import townMap from '../assets/town-map.png';
import { el } from '../dom.ts';

/** 縦の列と横の道の、真ん中。左上からの割合（%）。 */
const X = [5, 15, 25, 34.5, 44.5, 54.5, 64.5, 75, 85, 95] as const;
const Y = { top: 52, middle: 73, bottom: 94 } as const;
/** マスの真ん中。番号の順に、場所ごとに4つずつ並ぶ。仕様033。 */
const SQUARES: readonly (readonly [x: number, y: number])[] = [
  // わが家
  [X[1], Y.bottom],
  [X[2], Y.bottom],
  [X[0], Y.bottom],
  [X[0], Y.middle],
  // 学校
  [X[0], Y.top],
  [X[1], Y.top],
  [X[2], Y.top],
  [X[3], Y.top],
  // 商店街
  [X[4], Y.top],
  [X[5], Y.top],
  [X[6], Y.top],
  [X[6], Y.middle],
  // 会社
  [X[7], Y.top],
  [X[8], Y.top],
  [X[9], Y.top],
  [X[9], Y.middle],
  // アパート
  [X[9], Y.bottom],
  [X[8], Y.bottom],
  [X[7], Y.bottom],
  [X[6], Y.bottom],
  // お店
  [X[5], Y.bottom],
  [X[4], Y.bottom],
  [X[3], Y.bottom],
  [X[3], Y.middle],
];

/** 並んだ顔の、1人分の幅（%）。 */
const FACE = 7.8;

/** 進む向き。画面に並べる順。 */
export const ARROWS = ['↑', '←', '↓', '→'] as const;
export type Arrow = (typeof ARROWS)[number];
export const ARROW_KEYS: Readonly<Record<string, Arrow>> = {
  ArrowUp: '↑',
  ArrowLeft: '←',
  ArrowDown: '↓',
  ArrowRight: '→',
};

/** 隣のマスが、どちらにあるか。 */
export const arrowTo = (from: number, to: number): Arrow => {
  const [x = 0, y = 0] = SQUARES[from] ?? [];
  const [toX = 0, toY = 0] = SQUARES[to] ?? [];
  if (toX !== x) return toX > x ? '→' : '←';
  return toY > y ? '↓' : '↑';
};

const SVG = 'http://www.w3.org/2000/svg';
/** マスをつなぐ道。 */
const roads = (): SVGElement => {
  const map = document.createElementNS(SVG, 'svg');
  map.setAttribute('viewBox', '0 0 100 100');
  map.setAttribute('preserveAspectRatio', 'none');
  map.classList.add('roads');
  for (const className of ['edge', 'road']) {
    for (const road of ROADS) {
      const line = document.createElementNS(SVG, 'polyline');
      line.setAttribute(
        'points',
        road.map((square) => SQUARES[square]?.join() ?? '').join(' '),
      );
      line.classList.add(className);
      map.append(line);
    }
  }
  return map;
};

export interface Walker {
  readonly id: SiblingId;
  readonly square: number;
  readonly own: string;
  readonly face: () => HTMLElement;
}

export interface TownView {
  readonly squares: readonly TownSquare[];
  /** 押すと進めるマス。光らせる。 */
  readonly lit: readonly number[];
  /** 隣の、次に進めるマス。 */
  readonly next: readonly number[];
  /** 選んだ道。 */
  readonly trail: readonly number[];
  readonly pick: (square: number) => void;
  /** 選んでいるか、止まったマス。 */
  readonly active: number | null;
  readonly walkers: readonly Walker[];
  /** 出た目。2つ振ったときは、2つ。 */
  readonly dice: readonly number[];
}

/** サイコロの目の、点の位置。3×3のますで数える。 */
const PIPS: readonly (readonly number[])[] = [
  [5],
  [1, 9],
  [1, 5, 9],
  [1, 3, 7, 9],
  [1, 3, 5, 7, 9],
  [1, 3, 4, 6, 7, 9],
];

export const dieFace = (roll: number): HTMLElement => {
  const die = el(
    'span',
    { className: 'die', role: 'img' },
    ...(PIPS[roll - 1] ?? []).map((at) => {
      const pip = el('i', {});
      pip.style.gridArea = `${Math.ceil(at / 3)} / ${((at - 1) % 3) + 1}`;
      return pip;
    }),
  );
  die.ariaLabel = `サイコロの目 ${roll}`;
  return die;
};

/** 町のすごろく。人の印は作り直さず、選んだマスへ歩かせる。仕様028、031。 */
export const createTown = () => {
  const tiles = el('div', { className: 'tiles' });
  const people = el('div', { className: 'people' });
  const dice = el('div', { className: 'dice', hidden: true });
  const board = el(
    'div',
    { className: 'board' },
    el('img', { className: 'pixels', src: townMap, alt: '町の地図' }),
    roads(),
    tiles,
    people,
    dice,
  );
  const element = el('div', { className: 'town', hidden: true }, board);
  const tokens = new Map<SiblingId, HTMLElement>();
  let shownDice = '';

  const tile = (
    { square, kind, follows }: TownSquare,
    { lit, next, trail, active, pick }: TownView,
  ) => {
    const isNext = next.includes(square);
    const className = [
      'tile',
      `on-${kind}`,
      lit.includes(square) && 'landing',
      isNext && 'next',
      trail.includes(square) && 'walked',
      square === active && 'active',
    ]
      .filter(Boolean)
      .join(' ');
    const label = `${follows ? '★' : ''}${SQUARE_LABELS[kind]}`;
    const item =
      isNext || lit.includes(square)
        ? el(
            'button',
            {
              type: 'button',
              className,
              onclick: () => {
                pick(square);
              },
            },
            label,
          )
        : el('span', { className }, label);
    const [x, y] = SQUARES[square] ?? [50, 50];
    item.style.setProperty('--x', `${x}%`);
    item.style.setProperty('--y', `${y}%`);
    return item;
  };

  return {
    element,
    hide: () => {
      element.hidden = true;
    },
    show: (view: TownView) => {
      tiles.replaceChildren(
        ...view.squares.map((square) => tile(square, view)),
      );
      if (view.dice.join() !== shownDice) {
        shownDice = view.dice.join();
        // 作り直すたびに、転がる動きが始まる。
        dice.replaceChildren(...view.dice.map(dieFace));
      }
      dice.hidden = view.dice.length === 0;
      for (const { id, square, own, face } of view.walkers) {
        const token =
          tokens.get(id) ?? el('div', { className: 'walker' }, face());
        if (!tokens.has(id)) {
          tokens.set(id, token);
          people.append(token);
        }
        const here = view.walkers.filter((each) => each.square === square);
        const shift = here.findIndex((each) => each.id === id);
        const [x, y] = SQUARES[square] ?? [50, 50];
        const middle = (here.length - 1) / 2;
        // 端のマスに集まっても、顔が地図からはみ出さないようにする。
        const center = Math.min(
          100 - FACE * (middle + 0.5),
          Math.max(FACE * (middle + 0.5), x),
        );
        token.style.setProperty('--own', own);
        token.style.setProperty('--x', `${center + FACE * (shift - middle)}%`);
        token.style.setProperty('--y', `${y - 3}%`);
      }
      element.hidden = false;
    },
  };
};
