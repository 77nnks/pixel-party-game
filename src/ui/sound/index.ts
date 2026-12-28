import {
  LEVEL_NAMES,
  LEVELS,
  type SoundSettings,
} from '../../application/sound-settings.ts';
import { el } from '../dom.ts';
import { button } from '../parts.ts';
import { createSound } from './sound.ts';
import './sound.css';

/** 画面のどこからでも使う、1つだけの音。 */
export const sound = createSound(
  () => new AudioContext(),
  {
    get: (key) => {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    set: (key, value) => {
      try {
        localStorage.setItem(key, value);
      } catch {
        // 残せなくても、今の設定では鳴る。
      }
    },
  },
  () => document.hidden,
);

/** どのボタンを押しても、小さく音がする。最初に押したときから鳴らせる。 */
export function listenForTaps(): void {
  document.addEventListener(
    'click',
    ({ target }) => {
      sound.unlock();
      if (target instanceof Element && target.closest('button')) {
        sound.play('tap');
      }
    },
    { capture: true },
  );
}

const NAMES: Readonly<Record<keyof SoundSettings, string>> = {
  effects: '効果音',
  music: '曲',
};

/** 音の大きさを変える小さな画面。 */
function openSettings(from: HTMLElement): void {
  const dialog = el('dialog', { className: 'sound' });
  const levels = (kind: keyof SoundSettings) => {
    const row = el('fieldset', {}, el('legend', {}, NAMES[kind]));
    const paint = () => {
      for (const [i, each] of [...row.querySelectorAll('button')].entries()) {
        const isNow = LEVELS[i] === sound.settings()[kind];
        each.classList.toggle('active', isNow);
        each.setAttribute('aria-pressed', String(isNow));
      }
    };
    row.append(
      ...LEVELS.map((level) =>
        button(LEVEL_NAMES[level], () => {
          sound.change({ [kind]: level });
          if (kind === 'effects') sound.play('joy');
          paint();
        }),
      ),
    );
    paint();
    return row;
  };
  const close = button('閉じる', () => dialog.close(), 'primary');
  dialog.append(
    el('h2', {}, '音の大きさ'),
    levels('effects'),
    levels('music'),
    close,
  );
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (from.isConnected) from.focus();
  });
  document.body.append(dialog);
  dialog.showModal();
}

export const soundButton = (className = ''): HTMLButtonElement => {
  const open: HTMLButtonElement = button(
    '音',
    () => openSettings(open),
    className,
  );
  open.ariaLabel = '音の大きさを変える';
  return open;
};
