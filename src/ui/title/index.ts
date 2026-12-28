import type { Season } from '../../domain/life-catalog/script.ts';
import logo from '../assets/logo.png';
import { display } from '../display.ts';
import { el } from '../dom.ts';
import { createStage } from '../game/stage.ts';
import { button } from '../parts.ts';
import { settingsButton, type SettingsOptions } from '../settings/index.ts';
import { sound } from '../sound/index.ts';
import { openGuide } from './how-to-play.ts';
import type { Trio } from './opening.ts';
import './title.css';

export interface TitleOptions {
  readonly avatars: Trio;
  readonly now: Date;
  /** 続きや記録があるときだけ、選べるものが増える。 */
  readonly resumeSolo: (() => void) | null;
  readonly resumeRoom: (() => void) | null;
  readonly openRecords: (() => void) | null;
  readonly settings: SettingsOptions;
  readonly playWithFriends: () => void;
  readonly playSolo: () => void;
  readonly replayOpening: () => void;
}

const seasonOf = (month: number): Season =>
  month < 2 || month === 11
    ? 'winter'
    : month < 5
      ? 'spring'
      : month < 8
        ? 'summer'
        : 'autumn';
const isNight = (hour: number) => hour < 5 || hour >= 18;

/** タイトルを出す。返した関数で片付ける。仕様020。 */
export function mountTitle(
  root: HTMLElement,
  { avatars, now, ...options }: TitleOptions,
): () => void {
  const stage = createStage(display.isCalm);
  stage.show(
    {
      place: 'living-room',
      season: seasonOf(now.getMonth()),
      night: isNight(now.getHours()),
      prop: null,
      actors: ([1, 0, 2] as const).map((who, i) => ({
        key: String(who),
        avatar: avatars[who],
        age: 5,
        pose: '座る',
        x: 64 + i * 32,
        bubble: '',
        dim: false,
      })),
    },
    '居間にいる、3人のきょうだい',
  );
  // ときどき、だれかが跳ねる。
  let turn = 0;
  const hopping = setInterval(() => {
    stage.hop(String(turn % 3));
    turn += 1;
  }, 2600);
  sound.music('theme');

  const { resumeSolo, resumeRoom, openRecords } = options;
  const friends = button('友達と遊ぶ', options.playWithFriends, 'primary');
  const guide: HTMLButtonElement = button('遊び方', () =>
    openGuide(guide, avatars),
  );
  root.replaceChildren(
    el(
      'main',
      { className: 'entrance' },
      stage.canvas,
      el(
        'h1',
        {},
        el('img', { src: logo, alt: '同じ日に生まれた、ちがう人生' }),
      ),
      el(
        'nav',
        { ariaLabel: 'メニュー' },
        el(
          'div',
          { className: 'row plays' },
          friends,
          button('ひとりで遊ぶ', options.playSolo),
          resumeRoom && button('さっきの部屋に戻る', resumeRoom),
          resumeSolo && button('ひとりの続きから', resumeSolo),
        ),
        el(
          'div',
          { className: 'row' },
          openRecords && button('前回までの記録', openRecords),
          guide,
          button('オープニング', options.replayOpening),
          settingsButton('', options.settings),
        ),
      ),
    ),
  );
  friends.focus();
  return () => {
    clearInterval(hopping);
    stage.stop();
  };
}
