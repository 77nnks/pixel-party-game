import { TOPICS, type Topic } from '../../domain/minigame/topics.ts';
import { el } from '../dom.ts';
import { mountMinigame } from './index.ts';
import { draw } from './picture.ts';
import { round } from './round.ts';

const root = document.querySelector('main');
if (!root) throw Error('見本の表示先がありません');
const stage = root;
function start(topic: Topic) {
  const dispose = mountMinigame(stage, {
    topic,
    replay: false,
    random: Math.random,
    onFinish() {
      const actions = el(
        'div',
        { className: 'minigame-actions' },
        el(
          'button',
          {
            onclick: () => {
              dispose();
              start(topic);
            },
          },
          'もう一度',
        ),
        el(
          'button',
          {
            onclick: () => {
              dispose();
              menu();
            },
          },
          '題材を選ぶ',
        ),
      );
      stage.append(actions);
      actions.querySelector('button')?.focus();
    },
  });
}
function menu() {
  const cards = TOPICS.map((topic) => {
    const canvas = el('canvas', { width: 160, height: 48, ariaHidden: 'true' });
    const preview = round(topic, () => 0, 0);
    draw(canvas, topic.milestone, preview.update(0), preview);
    return el(
      'button',
      { onclick: () => start(topic) },
      canvas,
      el(
        'span',
        {},
        el(
          'b',
          {},
          topic.milestone +
            '歳　' +
            (topic.kind === 'stop' ? '止める' : '覚える'),
        ),
        topic.name,
      ),
    );
  });
  stage.replaceChildren(
    el(
      'section',
      { className: 'minigame-menu' },
      el('small', {}, 'ひとりで遊ぶ'),
      el('h1', {}, 'ミニゲーム広場'),
      el('div', { className: 'minigame-grid' }, ...cards),
    ),
  );
}
menu();
