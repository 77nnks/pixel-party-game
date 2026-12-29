import type { Place } from '../../domain/life-catalog/script.ts';
import type { SiblingId } from '../../domain/shared/types.ts';
import { PLACE_NAMES, type Stop } from '../../application/town.ts';
import { PILLAR_NAMES } from '../../application/life-change.ts';
import type { LifePillar } from '../../domain/life-catalog/types.ts';
import townMap from '../assets/town-map.png';
import { el } from '../dom.ts';

/** 絵の中の、建物の真ん中と、足もと。左上からの割合（%）。 */
const SPOTS: Readonly<Record<Place, readonly [x: number, y: number]>> = {
  classroom: [18.5, 47],
  'shopping-street': [50.5, 47],
  office: [82.5, 47],
  'living-room': [18.5, 97],
  shop: [49.5, 97],
  'one-room': [82.5, 97],
};

export interface Walker {
  readonly id: SiblingId;
  readonly place: Place;
  readonly own: string;
  readonly face: () => HTMLElement;
}

export interface TownView {
  readonly stops: readonly Stop[];
  readonly selected: string | null;
  readonly focus: LifePillar | null;
  readonly walkers: readonly Walker[];
  readonly nameOf: (id: SiblingId) => string;
  readonly onPick: (sceneId: string) => void;
}

/** 町の地図。人の印は作り直さず、選んだ場所へ歩かせる。仕様028。 */
export const createTown = () => {
  const signs = el('div', { className: 'signs' });
  const people = el('div', { className: 'people' });
  const board = el(
    'div',
    { className: 'board' },
    el('img', { className: 'pixels', src: townMap, alt: '町の地図' }),
    signs,
    people,
  );
  const element = el('div', { className: 'town', hidden: true }, board);
  const tokens = new Map<SiblingId, HTMLElement>();

  const sign = (
    stop: Stop,
    isSecond: boolean,
    { selected, focus, nameOf, onPick }: TownView,
  ): HTMLElement => {
    const isPicked = selected === stop.sceneId;
    const item = el(
      'button',
      {
        type: 'button',
        className: ['choice spot', isPicked && 'active', isSecond && 'second']
          .filter(Boolean)
          .join(' '),
        onclick: () => onPick(stop.sceneId),
      },
      el(
        'span',
        { className: 'marks' },
        el('b', {}, PLACE_NAMES[stop.place]),
        stop.follows && el('i', { className: 'follows' }, 'あの日の続き'),
        stop.meets.length > 0 &&
          el(
            'i',
            { className: 'meets' },
            `${stop.meets.map(nameOf).join('と')}がいる`,
          ),
      ),
      el('strong', {}, stop.title),
      el(
        'small',
        {},
        ...stop.rises.map((pillar) =>
          el(
            'span',
            { className: pillar === focus ? 'sway up hit' : 'sway up' },
            `${pillar === focus ? '★' : '▲'}${PILLAR_NAMES[pillar]}`,
          ),
        ),
      ),
    );
    item.setAttribute('aria-pressed', String(isPicked));
    const [x, y] = SPOTS[stop.place];
    item.style.setProperty('--x', `${x}%`);
    item.style.setProperty('--y', `${y}%`);
    return item;
  };

  return {
    element,
    hide: () => {
      element.hidden = true;
      signs.replaceChildren();
    },
    show: (view: TownView) => {
      signs.replaceChildren(
        ...view.stops.map((stop, i) =>
          sign(
            stop,
            view.stops.slice(0, i).some(({ place }) => place === stop.place),
            view,
          ),
        ),
      );
      for (const { id, place, own, face } of view.walkers) {
        const token =
          tokens.get(id) ?? el('div', { className: 'walker' }, face());
        if (!tokens.has(id)) {
          tokens.set(id, token);
          people.append(token);
        }
        const here = view.walkers.filter((each) => each.place === place);
        const shift = here.findIndex((each) => each.id === id);
        const [x, y] = SPOTS[place];
        token.style.setProperty('--own', own);
        token.style.setProperty('--x', `${x}%`);
        const signsHere = view.stops.filter((stop) => stop.place === place);
        // 札が2つある上の段では、顔が絵の外へ出ないように、道に立たせる。
        const lift = signsHere.length < 2 ? 22 : y < 50 ? -11 : 41;
        token.style.setProperty('--y', `${y - lift}%`);
        token.style.setProperty(
          '--shift',
          String(shift - (here.length - 1) / 2),
        );
      }
      element.hidden = false;
    },
  };
};
