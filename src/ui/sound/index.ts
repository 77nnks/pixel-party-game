import { storage } from '../storage.ts';
import { createSound } from './sound.ts';

/** 画面のどこからでも使う、1つだけの音。 */
export const sound = createSound(
  () => new AudioContext(),
  storage,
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
