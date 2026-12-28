import type { Avatar } from '../../domain/avatar/index.ts';
import logo from '../assets/logo.png';
import { display } from '../display.ts';
import { el } from '../dom.ts';
import { createStage } from '../game/stage.ts';
import { button } from '../parts.ts';
import { sound } from '../sound/index.ts';
import { castOf, CUT_TIME, CUTS } from './opening-cuts.ts';
import './title.css';

export type Trio = readonly [Avatar, Avatar, Avatar];

/** 場面が替わるときに、暗くしておく時間。 */
const FADE_TIME = 320;
const LOGO_TIME = 2600;

/** 音は画面を押した後でないと鳴らせないので、先に1回押してもらう。 */
export function showGate(root: HTMLElement, onStart: () => void): void {
  const start = el(
    'button',
    { type: 'button', className: 'gate', onclick: onStart },
    el('span', {}, '画面を押して始める'),
    el('small', {}, '音が出ます'),
  );
  root.replaceChildren(start);
  start.focus();
}

/** オープニングを流す。終わるか、飛ばすと、onEndを1回だけ呼ぶ。 */
export function playOpening(
  root: HTMLElement,
  avatars: Trio,
  onEnd: () => void,
): void {
  const stage = createStage(display.isCalm);
  const line = el('p', { className: 'caption', role: 'status' });
  const veil = el('div', { className: 'veil' });
  const timers: ReturnType<typeof setTimeout>[] = [];
  const later = (work: () => void, time: number) =>
    timers.push(setTimeout(work, time));

  const end = () => {
    timers.forEach(clearTimeout);
    stage.stop();
    document.removeEventListener('keydown', onKey);
    onEnd();
  };
  const onKey = ({ key }: KeyboardEvent) => {
    if (key === 'Escape') end();
  };
  document.addEventListener('keydown', onKey);

  const skip = button('飛ばす', end, 'skip');
  const main = el(
    'main',
    { className: 'opening', ariaLabel: 'オープニング' },
    el('div', { className: 'film' }, stage.canvas, veil),
    line,
    skip,
  );
  root.replaceChildren(main);
  skip.focus();
  sound.music(null);
  sound.music('theme');

  CUTS.forEach((cut, i) => {
    const start = i * CUT_TIME;
    later(() => {
      const { place, season, night, prop, parts } = cut;
      const actors = castOf(cut, avatars);
      stage.show({ place, season, night, prop, actors }, cut.line);
      for (const { who, x, from = x } of parts) stage.enter(String(who), from);
      veil.classList.remove('dark');
      line.textContent = cut.line;
      main.dataset.age = String(cut.age);
      if (cut.age === 65) {
        later(() => stage.hop('0', '1', '2'), CUT_TIME / 2);
      }
    }, start);
    later(
      () => veil.classList.add('dark'),
      start + CUT_TIME - (display.isCalm() ? 0 : FADE_TIME),
    );
  });
  later(() => {
    delete main.dataset.age;
    main.classList.add('ending');
    line.replaceChildren(
      el('img', { src: logo, alt: '同じ日に生まれた、ちがう人生' }),
    );
    sound.play('years');
  }, CUTS.length * CUT_TIME);
  later(end, CUTS.length * CUT_TIME + LOGO_TIME);
}
