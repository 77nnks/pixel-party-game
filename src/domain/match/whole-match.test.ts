import { describe, expect, it } from 'vitest';
import { decide } from '../computer/computer.ts';
import { PERSONALITIES } from '../computer/personality.ts';
import { lifeCatalog } from '../life-catalog/catalog.ts';
import { seededRandom } from '../shared/seeded-random.ts';
import { act } from './action.ts';
import { settleShowdown, startMatch } from './match.ts';
import type { MatchState } from './match-state.ts';
import { viewFor } from './view.ts';

/** コンピューターだけで最後まで進め、途中の状態をすべて返す。 */
const playAll = (seed: number): MatchState[] => {
  const random = seededRandom(seed);
  const context = { catalog: lifeCatalog, random };
  const players = PERSONALITIES.slice(seed % 2, (seed % 2) + 3);
  let state = startMatch(
    {
      lifeLength: 'short',
      siblings: players.map(({ id, name }) => ({ id, name })),
    },
    context,
  );
  const states = [state];
  const push = (next: MatchState) => {
    state = next;
    states.push(state);
  };
  while (state.phase.kind !== 'finished') {
    if (state.phase.kind === 'showdown') {
      push(settleShowdown(state, state.phase.contenders, context));
    }
    for (const player of players) {
      const view = viewFor(state, player.id);
      const action = decide(view, lifeCatalog, player, random);
      if (action) push(act(state, player.id, action, context));
    }
  }
  return states;
};

describe('対戦を最後まで進めても守られること', () => {
  const matches = Array.from({ length: 100 }, (_, seed) => playAll(seed));

  it('家の力は0より少なくならない', () => {
    for (const { support } of matches.flat()) {
      expect(support).toBeGreaterThanOrEqual(0);
    }
  });

  it('記録は後から書き換わらない', () => {
    for (const states of matches) {
      const last = states.at(-1)?.records ?? [];
      for (const { records } of states) {
        expect(last.slice(0, records.length)).toEqual(records);
      }
    }
  });

  it('全員が、すべての節目で1つずつ選んでいる', () => {
    for (const states of matches) {
      const last = states.at(-1);
      const chose = last?.records.filter(({ type }) => type === 'chose');
      expect(chose).toHaveLength(24);
    }
  });

  it('5歳の思い出が、大人になる途中で必ず返ってくる', () => {
    for (const states of matches) {
      const last = states.at(-1);
      for (const { id } of last?.siblings ?? []) {
        const sequels = (last?.records ?? []).filter(
          (record) =>
            record.type === 'chose' &&
            record.sibling === id &&
            lifeCatalog.scenes.find((s) => s.id === record.sceneId)
              ?.followsMemory,
        );
        expect(sequels).toHaveLength(1);
      }
    }
  });
});
