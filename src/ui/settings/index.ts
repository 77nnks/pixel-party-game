import {
  FIRST_DISPLAY,
  MOTIONS,
  type Motion,
  TEXT_SPEEDS,
  type TextSpeed,
} from '../../application/display-settings.ts';
import {
  FIRST_SOUND,
  LEVEL_NAMES,
  LEVELS,
  type SoundSettings,
} from '../../application/sound-settings.ts';
import { openDialog } from '../dialog.ts';
import { display } from '../display.ts';
import { el } from '../dom.ts';
import { button } from '../parts.ts';
import { sound } from '../sound/index.ts';
import './settings.css';

export interface SettingsOptions {
  /** 残り時間が止まらないことなど、その場で伝えること。 */
  readonly note?: string;
  /** 消せる記録があるときだけ渡す。 */
  readonly eraseRecords?: () => void;
}

const SAMPLE = 'この速さで、会話が進みます。';

/** 設定の画面。選んだらすぐに効く。仕様019。 */
export function openSettings(
  from: HTMLElement,
  { note, eraseRecords }: SettingsOptions = {},
): void {
  let typing: ReturnType<typeof setTimeout> | undefined;
  const dialog = openDialog(from, 'settings', '設定', () =>
    clearTimeout(typing),
  );
  const paints: (() => void)[] = [];
  const paint = () => paints.forEach((each) => each());

  const options = <T>(
    name: string,
    values: readonly (readonly [T, string])[],
    now: () => T,
    choose: (value: T) => void,
  ) => {
    const buttons = values.map(([value, label]) =>
      button(label, () => {
        choose(value);
        paint();
      }),
    );
    paints.push(() =>
      buttons.forEach((each, i) => {
        const isNow = values[i]?.[0] === now();
        each.classList.toggle('active', isNow);
        each.setAttribute('aria-pressed', String(isNow));
      }),
    );
    return el(
      'fieldset',
      {},
      el('legend', {}, name),
      el('div', { className: 'options' }, ...buttons),
    );
  };
  const level = (name: string, kind: keyof SoundSettings) =>
    options(
      name,
      LEVELS.map((value) => [value, LEVEL_NAMES[value]] as const),
      () => sound.settings()[kind],
      (value) => {
        sound.change({ [kind]: value });
        if (kind === 'effects') sound.play('joy');
      },
    );

  const sample = el('p', { className: 'sample', ariaHidden: 'true' });
  const playSample = () => {
    clearTimeout(typing);
    let count = display.letterTime() === 0 ? SAMPLE.length : 0;
    const type = () => {
      sample.textContent = SAMPLE.slice(0, count);
      count += 1;
      if (count <= SAMPLE.length) {
        typing = setTimeout(type, display.letterTime());
      }
    };
    type();
  };

  const full = button('', () => {
    const change = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
    // 端末に断られても、今の大きさのまま遊べる。
    change.catch(() => undefined).finally(paint);
  });
  paints.push(() => {
    full.textContent = document.fullscreenElement
      ? '全画面をやめる'
      : '全画面にする';
  });

  const reset = button('最初の設定に戻す', () => {
    sound.change(FIRST_SOUND);
    display.change(FIRST_DISPLAY);
    paint();
    playSample();
  });

  let isSure = false;
  const erase =
    eraseRecords &&
    button('前回までの記録を消す', () => {
      if (!isSure) {
        isSure = true;
        erase?.classList.add('danger');
        erase?.replaceChildren('もう一度押すと、消えて戻せません');
        return;
      }
      eraseRecords();
      erase?.classList.remove('danger');
      erase?.replaceChildren('記録を消しました');
      if (erase) erase.disabled = true;
      close.focus();
    });

  const close = button('閉じる', () => dialog.close(), 'primary');
  dialog.append(
    el('h2', {}, '設定'),
    note ? el('p', { className: 'note' }, note) : '',
    level('効果音', 'effects'),
    level('曲', 'music'),
    options(
      '文字の速さ',
      Object.entries(TEXT_SPEEDS) as [TextSpeed, string][],
      () => display.settings().text,
      (text) => {
        display.change({ text });
        playSample();
      },
    ),
    sample,
    options(
      '画面の動き',
      Object.entries(MOTIONS) as [Motion, string][],
      () => display.settings().motion,
      (motion) => display.change({ motion }),
    ),
    el(
      'div',
      { className: 'row' },
      erase ?? null,
      reset,
      document.fullscreenEnabled && full,
      close,
    ),
  );
  paint();
  playSample();
  close.focus();
}

export const settingsButton = (
  className = '',
  options: SettingsOptions = {},
): HTMLButtonElement => {
  const open: HTMLButtonElement = button(
    '設定',
    () => openSettings(open, options),
    className,
  );
  return open;
};
