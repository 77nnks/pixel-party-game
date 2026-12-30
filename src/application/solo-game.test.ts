import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initialAvatar } from '../domain/avatar/index.ts';
import { lifeCatalog } from '../domain/life-catalog/catalog.ts';
import { findScene, isAvailable } from '../domain/match/scenes.ts';
import type { MatchView } from '../domain/match/view.ts';
import { seededRandom } from '../domain/shared/seeded-random.ts';
import {
  ME,
  resumeSoloGame,
  type SoloGame,
  startSoloGame,
} from './solo-game.ts';

const start = (seed = 1) =>
  startSoloGame({ avatar: initialAvatar, random: seededRandom(seed) });

/** 遊ぶ人の代わりに、選べる最初の道を選ぶ。 */
const playFirst = (game: SoloGame, { task, me, support }: MatchView) => {
  switch (task.kind) {
    case 'chooseGoal':
      game.act({ kind: 'chooseGoal', goalId: me.goalCandidates[0] ?? '' });
      break;
    case 'chooseFocus':
      game.act({ kind: 'chooseFocus', pillar: task.options[0] ?? 'work' });
      break;
    case 'chooseSpot':
      game.act(
        task.reachable[0]
          ? { kind: 'go', sceneId: task.reachable[0].sceneId }
          : { kind: 'roll' },
      );
      break;
    case 'chooseScene': {
      const choice = findScene(lifeCatalog, task.sceneId).choices.find((c) =>
        isAvailable(c, me, support),
      );
      game.act({ kind: 'choose', choiceId: choice?.id ?? '' });
      break;
    }
    case 'read':
      game.act({ kind: 'read', choiceId: null });
      break;
    case 'reconsider':
      game.act({ kind: 'reconsider', answer: 'compete' });
      break;
    case 'upheaval':
      game.act({ kind: 'side', side: 'join' });
      break;
    case 'love':
      game.act({ kind: 'love', choice: task.options[0] ?? 'friends' });
      break;
    case 'cheerLove':
      game.act({ kind: 'cheerLove', for: task.confessors[0] ?? null });
      break;
    case 'playMinigame':
      game.act({ kind: 'play', score: 1 });
      break;
    case 'askForHelp':
      game.act({ kind: 'askForHelp', to: task.candidates[0]?.id ?? null });
      break;
    case 'answerRequests': {
      const [request] = task.requests;
      if (request) {
        const answer = request.canHelp ? 'help' : 'refuse';
        game.act({ kind: 'answer', from: request.from, answer });
      }
    }
  }
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('ひとりの対戦', () => {
  it('性格の違うコンピューター2人と始まる', () => {
    const { computers } = start();
    expect(computers).toHaveLength(2);
    expect(new Set(computers.map((c) => c.personality.id)).size).toBe(2);
  });

  it('遊ぶ人と同じ名前のコンピューターはいない', () => {
    const game = startSoloGame({
      avatar: { ...initialAvatar, name: 'はる' },
      random: seededRandom(1),
    });
    expect(game.computers.map(({ name }) => name)).not.toContain('はる');
  });

  it.each([1, 2, 3, 4, 5])('3人の自分の色は重ならない（偶然 %i）', (seed) => {
    const { avatar, computers } = start(seed);
    const colors = [avatar, ...computers.map((c) => c.avatar)].map(
      (a) => a.own,
    );
    expect(new Set(colors).size).toBe(3);
  });

  it('コンピューターは2秒から5秒の間に選び終える', () => {
    const game = start();
    vi.advanceTimersByTime(1999);
    expect(game.view().others.map((o) => o.decided)).toEqual([false, false]);
    vi.advanceTimersByTime(3001);
    expect(game.view().others.map((o) => o.decided)).toEqual([true, true]);
  });

  it('遊ぶ人が選ぶまで、5分たっても進まない', () => {
    const game = start();
    vi.advanceTimersByTime(300_000);
    expect(game.view().task.kind).toBe('chooseGoal');
  });

  it.each([1, 2, 3, 4, 5])('最後まで遊べる（偶然 %i）', (seed) => {
    const game = start(seed);
    for (let i = 0; i < 600 && game.view().task.kind !== 'finished'; i += 1) {
      playFirst(game, game.view());
      vi.advanceTimersByTime(5000);
    }
    const results = game.results();
    expect(results).toHaveLength(3);
    expect(Math.min(...(results ?? []).map(({ rank }) => rank))).toBe(1);
  });

  it('終わるまで、点と順位は渡さない', () => {
    expect(start().results()).toBeNull();
  });

  it('保存したものから、同じ所に戻れる', () => {
    const game = start();
    playFirst(game, game.view());
    vi.advanceTimersByTime(5000);
    const saved: unknown = JSON.parse(JSON.stringify(game.save()));
    game.stop();
    const resumed = resumeSoloGame(saved, seededRandom(9));

    expect(resumed?.save()).toEqual(saved);
    expect(resumed?.view()).toEqual(game.view());
    expect(resumed?.computers).toEqual(game.computers);
    expect(resumed?.avatar).toEqual(game.avatar);
    expect(resumed?.view().me.id).toBe(ME);
  });

  it.each([null, {}, { version: 2 }, 'x'])(
    '壊れた保存 %j は使わない',
    (saved) => {
      expect(resumeSoloGame(saved, seededRandom(1))).toBeNull();
    },
  );

  it('止めた後は、コンピューターも選ばない', () => {
    const game = start();
    game.stop();
    vi.advanceTimersByTime(10_000);
    expect(game.view().others.map((o) => o.decided)).toEqual([false, false]);
  });
});
