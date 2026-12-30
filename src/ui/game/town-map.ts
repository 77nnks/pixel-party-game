import {
  PLACE_NAMES,
  SQUARE_LABELS,
  type TownSquare,
} from '../../application/town.ts';
import type { Place } from '../../domain/life-catalog/script.ts';
import { ENTRANCES, POSITIONS, TOWN_SIZE } from '../../domain/match/board.ts';
import type { SiblingId } from '../../domain/shared/types.ts';
import townMap from '../assets/town-map.png';
import { el } from '../dom.ts';

/** 地図の絵の、まわりの余白。マスの数で数える。絵の大きさと合わせる。 */
const MARGIN = { left: 1, top: 1.75, right: 2.75, bottom: 0.75 } as const;
const SIZE = {
  x: TOWN_SIZE.columns - 1 + MARGIN.left + MARGIN.right,
  y: TOWN_SIZE.rows - 1 + MARGIN.top + MARGIN.bottom,
} as const;
/** 地図の中での、マスの真ん中。0から1。仕様035。 */
const spotOf = (square: number) => {
  const { x, y } = POSITIONS[square] ?? { x: 0, y: 0 };
  return { x: (x + MARGIN.left) / SIZE.x, y: (y + MARGIN.top) / SIZE.y };
};
/** 画面に入れる、1マスの大きさ。画面の幅と高さに対する割合。 */
const CELL = { width: 0.125, height: 1 / SIZE.y } as const;
/** 目的地が、画面の端からこれだけ内側になければ、案内を端に出す。 */
const EDGE = 0.05;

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
  const { x = 0, y = 0 } = POSITIONS[from] ?? {};
  const { x: toX = 0, y: toY = 0 } = POSITIONS[to] ?? {};
  if (toX !== x) return toX > x ? '→' : '←';
  return toY > y ? '↓' : '↑';
};

export interface Walker {
  readonly id: SiblingId;
  readonly square: number;
  readonly own: string;
  /** 進路の目的地。 */
  readonly flag: number | null;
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
  /** 画面の真ん中に置くマス。 */
  readonly camera: number;
  /** 番の人の、目的地。 */
  readonly goal: {
    readonly square: number;
    readonly place: Place;
    readonly left: number;
    /** 歩いて着いたところ。前からいるなら、出直す。 */
    readonly isArrived: boolean;
    readonly own: string;
  } | null;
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

const put = (item: HTMLElement, square: number) => {
  const { x, y } = spotOf(square);
  item.style.setProperty('--x', `${x * 100}%`);
  item.style.setProperty('--y', `${y * 100}%`);
};

/** 8つの向き。右から、時計回り。 */
const COMPASS = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'] as const;

/** 町のすごろく。人の印は作り直さず、選んだマスへ歩かせる。仕様028、031、035。 */
export const createTown = () => {
  const tiles = el('div', { className: 'tiles' });
  const flags = el('div', { className: 'flags' });
  const people = el('div', { className: 'people' });
  const dice = el('div', { className: 'dice', hidden: true });
  const guide = el('p', { className: 'compass', hidden: true });
  const names = [...ENTRANCES].map(([place, square]) => {
    const name = el('span', { className: 'place-name' }, PLACE_NAMES[place]);
    put(name, square);
    return name;
  });
  const board = el(
    'div',
    { className: 'board' },
    el('img', { className: 'pixels', src: townMap, alt: '町の地図' }),
    ...names,
    tiles,
    flags,
    people,
  );
  const toggle = el('button', {
    type: 'button',
    className: 'whole',
    onclick: () => {
      isWhole = !isWhole;
      aim();
    },
  });
  const element = el(
    'div',
    { className: 'town', hidden: true },
    board,
    guide,
    dice,
    toggle,
  );
  const tokens = new Map<SiblingId, HTMLElement>();
  let shownDice = '';
  let isWhole = false;
  let shown: TownView | null = null;

  /** 今の画面に、地図のどこを、どの大きさで見せるか。 */
  const aim = () => {
    toggle.textContent = isWhole ? '近くを見る' : '全体の地図';
    element.classList.toggle('whole-town', isWhole);
    if (!shown || element.hidden) return;
    const { clientWidth: width, clientHeight: height } = element;
    if (width === 0) return;
    const cell = isWhole
      ? Math.min(width / SIZE.x, height / SIZE.y)
      : Math.max(width * CELL.width, height * CELL.height);
    const across = cell * SIZE.x;
    const down = cell * SIZE.y;
    const { x, y } = spotOf(shown.camera);
    /** 地図の外を見せない。画面より小さければ、真ん中に置く。 */
    const shift = (view: number, whole: number, at: number) =>
      whole <= view
        ? (view - whole) / 2
        : Math.min(0, Math.max(view - whole, view / 2 - at * whole));
    const left = shift(width, across, x);
    const top = shift(height, down, y);
    board.style.setProperty('--cell', `${cell}px`);
    board.style.width = `${across}px`;
    board.style.height = `${down}px`;
    board.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
    point(width, height, (square) => {
      const spot = spotOf(square);
      return { x: left + spot.x * across, y: top + spot.y * down };
    });
  };

  /** 目的地の方向と、残りのマス数。画面の外にあれば、端に出す。AC-035-13。 */
  const point = (
    width: number,
    height: number,
    onScreen: (square: number) => { readonly x: number; readonly y: number },
  ) => {
    const goal = shown?.goal ?? null;
    guide.hidden = goal === null;
    if (!goal) return;
    const at = onScreen(goal.square);
    const isIn =
      at.x > width * EDGE &&
      at.x < width * (1 - EDGE) &&
      at.y > height * EDGE &&
      at.y < height;
    guide.classList.toggle('outside', !isIn);
    guide.style.setProperty('--own', goal.own);
    const angle = Math.atan2(at.y - height / 2, at.x - width / 2);
    const way = COMPASS[(Math.round(angle / (Math.PI / 4)) + 8) % 8] ?? '→';
    const left =
      goal.left > 0
        ? `あと${goal.left}マス`
        : goal.isArrived
          ? '到着！'
          : '（離れて、また来よう）';
    guide.textContent = `${isIn ? '⚑' : way} ${PLACE_NAMES[goal.place]} ${left}`;
    const { offsetWidth, offsetHeight } = guide;
    const keep = (value: number, size: number, whole: number) =>
      Math.min(whole - size / 2 - 8, Math.max(size / 2 + 8, value));
    // 画面の中では、マスと顔に重ならないように、目的地のすぐ下に出す。
    const below = isIn ? offsetHeight / 2 + 18 : 0;
    guide.style.left = `${keep(at.x, offsetWidth, width)}px`;
    guide.style.top = `${keep(at.y + below, offsetHeight, height)}px`;
  };
  new ResizeObserver(aim).observe(element);

  const tile = (
    { square, kind, follows }: TownSquare,
    { lit, next, trail, active, pick, goal }: TownView,
  ) => {
    const isNext = next.includes(square);
    const isGoal = goal?.square === square;
    const className = [
      'tile',
      isGoal ? 'on-goal' : `on-${kind}`,
      lit.includes(square) && 'landing',
      isNext && 'next',
      trail.includes(square) && 'walked',
      square === active && 'active',
    ]
      .filter(Boolean)
      .join(' ');
    const label = isGoal
      ? '目的地'
      : `${follows ? '★' : ''}${SQUARE_LABELS[kind]}`;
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
    put(item, square);
    return item;
  };

  return {
    element,
    hide: () => {
      element.hidden = true;
      isWhole = false;
    },
    show: (view: TownView) => {
      const isMoving = shown !== null && !element.hidden;
      shown = view;
      tiles.replaceChildren(
        ...view.squares.map((square) => tile(square, view)),
      );
      flags.replaceChildren(
        ...view.walkers.flatMap(({ flag, own }, i) => {
          if (flag === null) return [];
          const item = el('i', { className: 'flag' }, '⚑');
          put(item, flag);
          item.style.setProperty('--own', own);
          item.style.setProperty('--shift', String(i));
          return [item];
        }),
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
        put(token, square);
        token.style.setProperty('--own', own);
        token.style.setProperty('--shift', `${shift - (here.length - 1) / 2}`);
      }
      element.hidden = false;
      // 開いたときは、動かさずに、番の人のいる所から見せる。
      board.classList.toggle('moving', isMoving);
      aim();
    },
  };
};
