import type { Avatar } from '../../domain/avatar/index.ts';
import type {
  Guest,
  Script,
  Speaker,
} from '../../domain/life-catalog/script.ts';
import type { Milestone, SiblingId } from '../../domain/shared/types.ts';
import { guestLook } from './guests.ts';
import type { Actor, Bubble, Prop, Setting } from './stage.ts';

export interface Cast {
  /** 並び順。どの端末でも同じにする。 */
  readonly siblings: readonly {
    readonly id: SiblingId;
    readonly avatar: Avatar;
  }[];
  readonly age: Milestone;
  /** 番の人。家族の場面ではnull。 */
  readonly owner: SiblingId | null;
}

const PROPS: Readonly<Record<string, Prop>> = {
  'cake-5': 'cake',
  'cake-gave-15': 'box',
  'savings-18': 'book',
  'cake-gave-letter-22': 'box',
  'cake-ate-22': 'book',
  'cake-drew-22': 'crayon',
  'attic-45': 'box',
  'cake-gave-45': 'berry',
  'cake-gave-order-45': 'cake',
  'cake-drew-45': 'crayon',
  'reunion-65': 'book',
};
const BUBBLES = { surprise: '!', worry: '…', joy: '♪' } as const;

/** 画面の左右が切れる端末でも見えるように、人は中央の150ドットに収める。 */
const placesOf = (siblings: number, guests: number) => {
  if (guests === 0) return { center: 96, gap: siblings > 3 ? 28 : 33, from: 0 };
  if (guests === 1) {
    return { center: 76, gap: siblings > 3 ? 23 : 30, from: 144 };
  }
  return {
    center: siblings > 2 ? 66 : 58,
    gap: siblings > 3 ? 20 : 25,
    from: 122,
  };
};
const GUEST_GAP = 30;

/** 番の人と、話に出てくるきょうだい。家族の場面では全員。 */
const siblingFor = ({ siblings, owner }: Cast, who: Speaker) => {
  const at = siblings.findIndex(({ id }) => id === owner);
  if (who === 'me') return siblings[at];
  return who === 'sibling' ? siblings[(at + 1) % siblings.length] : undefined;
};

export const speakerOf = (
  who: Speaker,
  cast: Cast,
): { readonly key: string; readonly avatar: Avatar } => {
  const sibling = siblingFor(cast, who);
  if (sibling) return { key: sibling.id, avatar: sibling.avatar };
  const looks = cast.siblings.map(({ avatar }) => avatar);
  return { key: who, avatar: guestLook(who as Guest, looks).avatar };
};

/** きょうだいを、左から同じ間隔で並べる。 */
export const lineUp = (
  { siblings, age }: Cast,
  only: readonly SiblingId[],
  guests = 0,
): Actor[] => {
  const shown = siblings.filter(({ id }) => only.includes(id));
  const { center, gap } = placesOf(shown.length, guests);
  return shown.map(({ id, avatar }, i) => ({
    key: id,
    avatar,
    age,
    pose: '座る',
    x: center + (i - (shown.length - 1) / 2) * gap,
    bubble: '',
    dim: false,
  }));
};

/** 台本のat番目のせりふのときの舞台。それまでに出てきた人と物は、残っている。 */
export function settingAt(
  sceneId: string,
  script: Script,
  at: number,
  cast: Cast,
): Setting {
  const past = script.lines.slice(0, at + 1);
  const line = script.lines[at];
  const talked = [...new Set(past.flatMap(({ who }) => (who ? [who] : [])))];
  const guests = talked.filter((who) => who !== 'me' && who !== 'sibling');
  const present = cast.owner
    ? [
        cast.owner,
        ...(talked.includes('sibling')
          ? [siblingFor(cast, 'sibling')?.id ?? '']
          : []),
      ]
    : cast.siblings.map(({ id }) => id);
  const speaker = line?.who ? speakerOf(line.who, cast).key : null;
  const cue = line?.cue;
  const feeling: Bubble =
    cue === 'surprise' || cue === 'worry' || cue === 'joy' ? BUBBLES[cue] : '';
  const isFeeling = (key: string) =>
    speaker === null ? present.includes(key) : key === speaker;
  const looks = cast.siblings.map(({ avatar }) => avatar);

  const base: Actor[] = [
    ...lineUp(cast, present, guests.length),
    ...guests.map((guest, i): Actor => ({
      key: guest,
      ...guestLook(guest, looks),
      pose: '立つ',
      x: placesOf(present.length, guests.length).from + i * GUEST_GAP,
      bubble: '',
      dim: false,
    })),
  ];
  const actors = base.map((actor): Actor => {
    const bubble = isFeeling(actor.key) ? feeling : '';
    return {
      ...actor,
      pose:
        script.place === 'shopping-street' && actor.pose === '座る'
          ? '立つ'
          : actor.pose,
      bubble,
      dim: speaker !== null && actor.key !== speaker && !bubble,
    };
  });
  return {
    place: script.place,
    season: script.season,
    night: script.night ?? false,
    actors,
    prop: past.some((each) => each.cue === 'item')
      ? (PROPS[sceneId] ?? 'paper')
      : null,
  };
}
