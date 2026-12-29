import {
  CEREMONY,
  ceremonyAt,
  type CeremonyStep,
} from '../../application/ceremony.ts';
import { PILLAR_NAMES } from '../../application/life-change.ts';
import type { LifeResult } from '../../application/results.ts';
import type { Avatar } from '../../domain/avatar/index.ts';
import { lifeCatalog } from '../../domain/life-catalog/catalog.ts';
import { ownColors } from '../avatar/sprites.ts';
import { display } from '../display.ts';
import { el } from '../dom.ts';
import { button, face } from '../parts.ts';
import { sound } from '../sound/index.ts';
import { createStage } from './stage.ts';
import './ceremony.css';

/** 1段を見せる時間（仮）。 */
const STEP_TIME = 2600;
const titleOf = (step: CeremonyStep): string =>
  step === 'goal'
    ? '秘密の目標'
    : step === 'rank'
      ? 'いちばん幸せな人生は……'
      : PILLAR_NAMES[step];

export interface CeremonyLife extends LifeResult {
  readonly avatar: Avatar;
  readonly isMe: boolean;
}

/** 点を1つずつ積み上げて、最後に順位を見せる。仕様021。 */
export function mountCeremony(
  root: HTMLElement,
  lives: readonly CeremonyLife[],
  onEnd: () => void,
): () => void {
  const stage = createStage(display.isCalm);
  const most = Math.max(1, ...lives.map(({ total }) => total));
  const heading = el('h1', { role: 'status' });
  const rows = lives.map((life) => {
    const bar = el('div', { className: 'bar' });
    const total = el('b', { className: 'points' }, '0');
    const note = el('small');
    const place = el('strong', { className: 'place-tag' });
    const row = el(
      'li',
      {},
      face(life.avatar, 65),
      el('span', { className: 'who' }, life.avatar.name, note),
      bar,
      total,
      place,
    );
    if (life.isMe) note.textContent = 'あなた';
    row.style.setProperty('--own', ownColors[life.avatar.own]);
    return { life, row, bar, total, note, place };
  });
  let at = -1;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const isOver = () => at >= CEREMONY.length - 1;

  const show = (winners: readonly string[]) => {
    stage.show(
      {
        place: 'living-room',
        season: 'spring',
        night: false,
        prop: null,
        actors: lives.map(({ id, avatar }, i) => {
          const isWinner = winners.includes(id);
          return {
            key: id,
            avatar,
            age: 65,
            pose: isWinner ? '喜ぶ' : '座る',
            x: 96 + (i - (lives.length - 1) / 2) * (lives.length > 3 ? 28 : 34),
            bubble: isWinner ? '♪' : '',
            dim: winners.length > 0 && !isWinner,
          };
        }),
      },
      '居間に集まった、65歳のきょうだい',
    );
    stage.hop(...(winners.length > 0 ? winners : lives.map(({ id }) => id)));
  };

  const paint = () => {
    const step = CEREMONY[at];
    if (!step) return;
    const now = ceremonyAt(lives, at);
    heading.textContent = titleOf(step);
    rows.forEach(({ life, row, bar, total, note, place }, i) => {
      const { parts = [], total: sum = 0, rank = null } = now[i] ?? {};
      for (const { step: name, points } of parts.slice(bar.childElementCount)) {
        const part = el(
          'i',
          { className: name },
          points > 0 ? `${points}` : '',
        );
        part.title = titleOf(name);
        bar.append(part);
        // 幅0から伸ばすために、置いてから幅を決める。
        void part.offsetWidth;
        part.style.width = `${(points / most) * 100}%`;
      }
      total.textContent = String(sum);
      if (step === 'goal' || step === 'rank') {
        const goal = lifeCatalog.goals.find(({ id }) => id === life.goalId);
        note.textContent = goal?.name ?? '';
      }
      if (rank !== null) {
        place.textContent = `${rank}位`;
        row.classList.toggle('winner', rank === 1);
      }
    });
    if (step === 'rank') {
      const winners = lives.filter(({ rank }) => rank === 1);
      heading.textContent = `${winners.map(({ avatar }) => avatar.name).join('と')}が、いちばん幸せ！`;
      show(winners.map(({ id }) => id));
      sound.play('win');
    } else {
      sound.play('item');
    }
    skip.hidden = isOver();
    next.textContent = isOver() ? 'それぞれの人生を見る' : '次へ';
  };
  const stop = () => {
    clearTimeout(timer);
    stage.stop();
  };
  const forward = (to = at + 1) => {
    clearTimeout(timer);
    if (isOver()) {
      stop();
      onEnd();
      return;
    }
    at = to;
    paint();
    if (!isOver()) timer = setTimeout(forward, STEP_TIME);
  };
  const skip = button('まとめて見る', () => forward(CEREMONY.length - 1));
  const next = button('次へ', () => forward(), 'primary');
  root.replaceChildren(
    el(
      'main',
      { className: 'ceremony' },
      stage.canvas,
      el(
        'section',
        {},
        heading,
        el('ol', {}, ...rows.map(({ row }) => row)),
        el('div', { className: 'row' }, skip, next),
      ),
    ),
  );
  heading.textContent = 'それぞれの人生を、振り返ろう';
  show([]);
  next.focus();
  timer = setTimeout(forward, STEP_TIME);
  return stop;
}
