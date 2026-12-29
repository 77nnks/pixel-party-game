import { describe, expect, it } from 'vitest';
import { lastOf, playMatch, thinker } from '../../../tests/computer-match.ts';
import { PERSONALITIES } from '../computer/personality.ts';
import { lifeCatalog } from '../life-catalog/catalog.ts';
import type { LifeLength } from '../life-catalog/types.ts';
import { MILESTONES } from '../shared/types.ts';
import { reachableSpots } from './match.ts';
import type { MatchState } from './match-state.ts';

const playAll = (
  seed: number,
  count = 3,
  length: LifeLength = 'short',
): MatchState[] => {
  const from = seed % (PERSONALITIES.length - count + 1);
  const players = PERSONALITIES.slice(from, from + count);
  return playMatch(
    players.map((personality) => thinker(personality)),
    seed,
    length,
  );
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

    it('全員が、すべての節目で選び、10歳と30歳では2つずつ選んでいる', () => {
      for (const states of matches) {
        const last = states.at(-1);
        const chose = last?.records.filter(({ type }) => type === 'chose');
        expect(chose).toHaveLength(10 * count);
      }
    });

    it('5歳の思い出の続きに、大人になってから必ず会いに行ける', () => {
      for (const states of matches) {
        for (const { id } of states.at(-1)?.siblings ?? []) {
          const offered = states.flatMap((state) =>
            state.phase.kind === 'choosingSpot' &&
            state.phase.sibling === id &&
            (MILESTONES[state.milestoneIndex] ?? 0) >= 22
              ? reachableSpots(state, state.phase)
              : [],
          );
          const sequels = offered.filter(({ sceneId }) =>
            childhood.includes(
              lifeCatalog.scenes.find((scene) => scene.id === sceneId)
                ?.followsMemory ?? 'なし',
            ),
          );
          expect(sequels.length).toBeGreaterThan(0);
          expect(sequels.every(({ follows }) => follows)).toBe(true);
        }
      }
    });
  },
);

describe.each([
  ['normal', 2],
  ['long', 4],
] as const)('長さが%sのとき', (length, rounds) => {
  it.each([2, 3, 4])('%i人の全員に、同じ数の場面が最後まで届く', (count) => {
    for (let seed = 0; seed < 10; seed += 1) {
      const { siblings, records } = lastOf(playAll(seed, count, length));
      for (const { id } of siblings) {
        const chose = records.filter(
          ({ type, sibling }) => type === 'chose' && sibling === id,
        );
        expect(chose).toHaveLength(8 * rounds);
      }
    }
  });
});
