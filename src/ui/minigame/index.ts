import type { Topic } from '../../domain/minigame/topics.ts';
import type { Random } from '../../domain/shared/types.ts';
import { el } from '../dom.ts';
import { round, type Action, type Frame } from './round.ts';
import { draw } from './picture.ts';
import './minigame.css';

export interface MinigameOptions {
  readonly topic: Topic;
  readonly replay: boolean;
  readonly random: Random;
  readonly onFinish: (score: number) => void;
}

export function mountMinigame(
  root: HTMLElement,
  { topic, replay, random, onFinish }: MinigameOptions,
): () => void {
  const age = topic.milestone;
  const faces = age === 22 || age === 65;
  const game = round(topic, random, performance.now());
  const instruction = {
    5: '品物を左から順に覚えて、同じ順番で選ぼう。',
    10: '走者が白いゴール線に着いたら、写真を撮ろう。',
    15: '時計を見ずに、10秒ぴったりで鉛筆を置こう。',
    18: '記号を左から順に覚えて、同じ順番で選ぼう。',
    22: '取引先の顔と名前を覚えて、顔に合う名前を選ぼう。',
    30: '3人そろって笑った瞬間に、写真を撮ろう。',
    45: '数字が 75 になったら止めよう。',
    65: '昔の写真と名前を覚えて、一人ずつ名前を当てよう。',
  }[age];
  const clock = el('span');
  const picture = el('canvas', { width: 160, height: 48, ariaHidden: 'true' });
  const prompt = el('p', { ariaLive: 'polite' });
  const labels = el('div', { className: 'minigame-labels' });
  const controls = el('div', { className: 'minigame-controls' });
  const panel = el(
    'section',
    { className: 'minigame-panel' },
    el(
      'header',
      {},
      el(
        'span',
        {},
        replay ? '再戦' : topic.kind === 'stop' ? '止める' : '覚える',
      ),
      clock,
    ),
    el('h2', {}, age + '歳　' + topic.name),
    picture,
    labels,
    prompt,
    controls,
  );
  root.replaceChildren(panel);
  let disposed = false,
    request = 0;
  let last = '';
  function button(label: string, action: Action) {
    return el(
      'button',
      {
        type: 'button',
        onclick: () => render(action),
        onkeydown: (event: KeyboardEvent) => {
          if (event.repeat) event.preventDefault();
        },
      },
      label,
    );
  }
  function show({ phase, index, score }: Frame) {
    controls.replaceChildren();
    labels.replaceChildren();
    if (phase === 'intro') {
      prompt.textContent = instruction;
      controls.append(button('はじめる', 'start'));
    } else if (phase === 'stop') {
      prompt.textContent = instruction;
      controls.append(
        button(
          age === 15 ? '鉛筆を置く' : age === 45 ? '止める' : '写真を撮る',
          'stop',
        ),
      );
    } else if (phase === 'study') {
      prompt.textContent = faces ? '顔と名前を覚えよう' : '左から順に覚えよう';
      labels.append(
        ...game.displayOrder.map((i) => el('span', {}, game.question[i] ?? '')),
      );
    } else if (phase === 'answer') {
      prompt.textContent =
        index +
        1 +
        ' / 3　' +
        (faces ? 'この人の名前は？' : index + 1 + '番目はどれ？');
      controls.append(...game.choices.map((item, i) => button(item, i)));
    } else {
      prompt.textContent =
        score === -Infinity
          ? '時間切れ'
          : topic.kind === 'memory'
            ? score + ' / 3 問正解'
            : '目標との差　' + Math.abs(score ?? 0) + ' ミリ秒';
    }
    controls.querySelector('button')?.focus({ preventScroll: true });
  }
  function render(action?: Action) {
    if (disposed) return;
    cancelAnimationFrame(request);
    const frame = game.update(performance.now(), action);
    const { phase, index, remaining, reading, score } = frame;
    const key = phase + index;
    if (last !== key) show(frame);
    const seconds = Math.ceil(remaining / 1000);
    clock.textContent =
      phase === 'intro'
        ? seconds + '秒後に自動開始'
        : phase === 'done'
          ? '記録'
          : phase === 'stop' && age === 15
            ? '計測中'
            : '残り ' + seconds + ' 秒';
    if (key !== last || (phase === 'stop' && age !== 15)) {
      draw(picture, age, frame, game);
      last = key;
    }
    if (age === 45 && phase === 'stop') labels.textContent = String(reading);
    if (score !== undefined) {
      disposed = true;
      onFinish(score);
    } else request = requestAnimationFrame(() => render());
  }
  render();
  return () => {
    disposed = true;
    cancelAnimationFrame(request);
    panel.remove();
  };
}
