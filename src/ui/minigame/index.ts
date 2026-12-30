import { display } from '../display.ts';
import type { Topic } from '../../domain/minigame/topics.ts';
import type { Random } from '../../domain/shared/types.ts';
import { el } from '../dom.ts';
import {
  round,
  cells,
  columns,
  kinds,
  instructionOf,
  type Action,
  type Frame,
} from './round.ts';
import { draw, paintItem } from './picture.ts';
import './minigame.css';

export interface MinigameOptions {
  readonly topic: Topic;
  readonly replay: boolean;
  /** 試練に成功する条件。 */
  readonly hurdle?: string | undefined;
  readonly random: Random;
  readonly onFinish: (score: number) => void;
}

export function mountMinigame(
  root: HTMLElement,
  { topic, replay, hurdle, random, onFinish }: MinigameOptions,
): () => void {
  const { name } = topic;
  const game = round(topic, random, performance.now());
  const { instruction, faces } = game;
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
      el('span', {}, replay ? '再戦' : kinds[topic.kind]),
      clock,
    ),
    el('h2', {}, topic.milestone + '歳　' + name),
    picture,
    labels,
    prompt,
    ...(hurdle ? [el('p', { className: 'hurdle' }, `成功: ${hurdle}`)] : []),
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
          if (topic.kind !== 'find' || typeof action !== 'number') return;
          const steps: Record<string, number> = {
            ArrowLeft: -1,
            ArrowRight: 1,
            ArrowUp: -columns,
            ArrowDown: columns,
          };
          const step = steps[event.key];
          if (step !== undefined) {
            event.preventDefault();
            const next = (action + step + cells) % cells;
            const tiles = controls.querySelectorAll('button');
            tiles[next]?.focus({ preventScroll: true });
          }
        },
      },
      label,
    );
  }
  function show({ phase, index, score }: Frame) {
    controls.classList.toggle('minigame-search', phase === 'find');
    controls.replaceChildren();
    labels.replaceChildren();
    if (phase === 'intro') {
      prompt.textContent = instructionOf(topic);
      controls.append(el('strong', { className: 'countdown' }));
    } else if (phase === 'stop') {
      prompt.textContent = instruction;
      controls.append(button(game.stopLabel, 'stop'));
    } else if (phase === 'find') {
      prompt.textContent = instruction;
      for (let i = 0; i < cells; i++) {
        const tile = button('', i);
        tile.ariaLabel =
          String(Math.floor(i / columns) + 1) +
          '行' +
          ((i % columns) + 1) +
          '列';
        const icon = el('canvas', {
          width: 32,
          height: 20,
          ariaHidden: 'true',
        });
        const ctx = icon.getContext('2d');
        if (ctx) paintItem(ctx, name, i === game.answer);
        tile.append(icon);
        controls.append(tile);
      }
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
          : topic.kind === 'find'
            ? '記録　' + Math.abs(score ?? 0) / 1000 + ' 秒'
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
        ? 'まもなく開始'
        : phase === 'done'
          ? '記録'
          : phase === 'stop' && name === '定期テスト'
            ? '計測中'
            : '残り ' + seconds + ' 秒';
    if (key !== last || (phase === 'stop' && name !== '定期テスト')) {
      draw(picture, name, frame, game, display.isCalm());
      last = key;
    }
    const count = controls.querySelector('.countdown');
    if (count) count.textContent = String(seconds);
    if (name === '健康診断' && phase === 'stop')
      labels.textContent = String(reading);
    if (
      phase === 'find' &&
      (labels.textContent === '' || typeof action === 'number')
    ) {
      labels.textContent = '押し間違い　＋' + frame.mistakes + ' 秒';
    }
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
