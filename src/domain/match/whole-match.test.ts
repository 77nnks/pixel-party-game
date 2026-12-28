import { describe, expect, it } from 'vitest';
import { decide } from '../computer/computer.ts';
import { PERSONALITIES } from '../computer/personality.ts';
import { lifeCatalog } from '../life-catalog/catalog.ts';
import { seededRandom } from '../shared/seeded-random.ts';
import { act } from './action.ts';
import { startMatch } from './match.ts';
import type { MatchState } from './match-state.ts';
import { viewFor } from './view.ts';

/** コンピューターだけで最後まで進め、途中の状態をすべて返す。 */
const playAll = (seed: number, count = 3): MatchState[] => {
  const random = seededRandom(seed);
  const context = { catalog: lifeCatalog, random };
  const from = seed % (PERSONALITIES.length - count + 1);
  const players = PERSONALITIES.slice(from, from + count);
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
    for (const player of players) {
      const view = viewFor(state, player.id);
      const action = decide(view, lifeCatalog, player, random);
      if (action) push(act(state, player.id, action, context));
    }
  }
  return states;
};

/** 5歳でできる思い出。 */
const childhood = lifeCatalog.scenes
  .filter(({ milestone }) => milestone === 5)
  .flatMap(({ choices }) => choices)
  .flatMap(({ memory, claim }) => [memory, claim?.otherwise.memory]);

describe.each([2, 3, 4])(
  '%i人の対戦を最後まで進めても守られること',
  (count) => {
    const matches = Array.from({ length: 100 }, (_, seed) =>
      playAll(seed, count),
    );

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
        expect(chose).toHaveLength(8 * count);
      }
    });

    it('5歳の思い出が、大人になってから必ず1回返ってくる', () => {
      for (const states of matches) {
        const last = states.at(-1);
        for (const { id } of last?.siblings ?? []) {
          const sequels = (last?.records ?? []).filter(
            (record) =>
              record.type === 'chose' &&
              record.sibling === id &&
              record.milestone >= 22 &&
              childhood.includes(
                lifeCatalog.scenes.find((s) => s.id === record.sceneId)
                  ?.followsMemory ?? 'なし',
              ),
          );
          expect(sequels).toHaveLength(1);
        }
      }
    });
  },
);
