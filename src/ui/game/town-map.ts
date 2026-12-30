import {
  SQUARE_LABELS,
  type Stop,
  type TownSquare,
} from '../../application/town.ts';
import type { SiblingId } from '../../domain/shared/types.ts';
import townMap from '../assets/town-map.png';
import { el } from '../dom.ts';

/** マスの真ん中。わが家から右回りに並ぶ。左上からの割合（%）。 */
const SQUARES: readonly (readonly [x: number, y: number])[] = [
  [25, 91],
  [12, 91],
  [12, 53],
  [25, 53],
  [44, 53],
  [57, 53],
  [76, 53],
  [89, 53],
  [89, 91],
  [76, 91],
  [57, 91],
  [44, 91],
];

export interface Walker {
  readonly id: SiblingId;
  readonly square: number;
  readonly own: string;
  readonly face: () => HTMLElement;
}

export interface TownView {
  readonly squares: readonly TownSquare[];
  /** 出た目で止まれる所。札と同じ順に並ぶ。 */
  readonly stops: readonly Stop[];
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
    tiles,
    people,
    dice,
  );
  const element = el('div', { className: 'town', hidden: true }, board);
  const tokens = new Map<SiblingId, HTMLElement>();
  let shownDice = '';

  const tile = (
    { square, kind, follows }: TownSquare,
    { stops, active }: TownView,
  ) => {
    const at = stops.findIndex((stop) => stop.square === square);
    const item = el(
      'span',
      {
        className: [
          'tile',
          `on-${kind}`,
          at >= 0 && 'landing',
          square === active && 'active',
        ]
          .filter(Boolean)
          .join(' '),
      },
      at >= 0 && el('b', {}, String(at + 1)),
      `${follows ? '★' : ''}${SQUARE_LABELS[kind]}`,
    );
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
        token.style.setProperty('--own', own);
        token.style.setProperty('--x', `${x}%`);
        token.style.setProperty('--y', `${y - 3}%`);
        token.style.setProperty(
          '--shift',
          String(shift - (here.length - 1) / 2),
        );
      }
      element.hidden = false;
    },
  };
};
