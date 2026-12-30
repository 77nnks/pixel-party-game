import { lifeCatalog } from '../domain/life-catalog/catalog.ts';
import type { Dream } from '../domain/life-catalog/types.ts';
import type { Place } from '../domain/life-catalog/script.ts';
import { distancesTo, entranceOf } from '../domain/match/board.ts';
import {
  challengeOf,
  dreamOf,
  type LifePath,
  STAGES,
} from '../domain/match/life-path.ts';
import { kindOf } from '../domain/minigame/trial.ts';

/** 進路を選ぶときの、1つの札。 */
export interface PathCard {
  readonly id: string;
  readonly name: string;
  readonly note: string;
}

const payOf = ({ payNote }: Dream) => `お給料: ${payNote}`;

export const pathCard = (id: string): PathCard => {
  const dream = lifeCatalog.dreams.find((each) => each.id === id);
  if (dream) {
    const { name, description } = dream;
    return { id, name, note: `${description}。${payOf(dream)}` };
  }
  const direction = lifeCatalog.directions.find(({ skill }) => skill === id);
  if (!direction) throw new RangeError(`進路がありません: ${id}`);
  return { id, name: `${direction.name}の道`, note: direction.description };
};

/** 「表現の道」「歌手になる」のような、進路の名前。 */
export const pathName = ({ skill, dream }: LifePath): string =>
  pathCard(dream ?? skill).name;

/** 狭い所に出す、短い名前。 */
export const shortPathName = (path: LifePath): string =>
  dreamOf(path, lifeCatalog)?.job ??
  lifeCatalog.directions.find(({ skill }) => skill === path.skill)?.name ??
  '';

export const stageMarks = ({ stage }: Pick<LifePath, 'stage'>): string =>
  '★'.repeat(stage) + '☆'.repeat(STAGES - stage);

export interface Destination {
  readonly place: Place;
  readonly square: number;
  /** 残りのマス数。 */
  readonly left: number;
  readonly trial: string;
}

/** 今いるマスから、進路の目的地まで。仕様035。 */
export const destinationFrom = (
  path: LifePath | null,
  at: number,
): Destination | null => {
  if (!path) return null;
  const { place, trial } = challengeOf(path, lifeCatalog);
  const square = entranceOf(place);
  return { place, square, trial, left: distancesTo(square)[at] ?? 0 };
};

/** 試練に成功するために必要な記録を、遊ぶ人にわかる言葉にする。 */
export const markText = (topic: string, mark: number): string => {
  switch (kindOf(topic)) {
    case 'memory':
      return `3問のうち${mark}問以上、正しく答える`;
    case 'find':
      return `${-mark / 1000}秒以内に見つける`;
    case 'stop':
      return `目標とのずれを、${-mark / 1000}秒以内にする`;
  }
};

/** どのくらい易しいか。得意が育つと変わることを伝える。 */
export const easeText = (ease: number): string =>
  ease === 0 ? 'むずかしい' : ease < 3 ? 'ふつう' : 'やさしい';
