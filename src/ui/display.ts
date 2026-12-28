import {
  type DisplaySettings,
  isCalm,
  LETTER_TIMES,
  readDisplay,
} from '../application/display-settings.ts';
import { storage } from './storage.ts';

const KEY = 'display';
const device = matchMedia('(prefers-reduced-motion: reduce)');
let settings = readDisplay(storage.get(KEY));

/** 画面のどこからでも使う、文字と動きの設定。 */
export const display = {
  settings: () => settings,
  isCalm: () => isCalm(settings, device.matches),
  letterTime: () => LETTER_TIMES[settings.text],
  change(next: Partial<DisplaySettings>) {
    settings = { ...settings, ...next };
    storage.set(KEY, JSON.stringify(settings));
    mark();
  },
};

/** CSSにも、動きを減らすかを伝える。 */
const mark = () => {
  document.documentElement.classList.toggle('calm', display.isCalm());
};
mark();
device.addEventListener('change', mark);
