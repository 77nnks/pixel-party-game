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

    it('全員が、すべての節目で2回ずつ進み、四択か試練に何度も出会う', () => {
      for (const states of matches) {
        const { siblings, records } = lastOf(states);
        for (const { id } of siblings) {
          const mine = records.filter(({ sibling }) => sibling === id);
          const landed = mine.filter(({ type }) => type === 'landed');
          for (const age of MILESTONES) {
            expect(
              landed.filter(({ milestone }) => milestone === age),
            ).toHaveLength(2);
          }
          const busy = mine.filter(
            ({ type }) => type === 'chose' || type === 'tried',
          );
          expect(busy.length).toBeGreaterThanOrEqual(4);
        }
      }
    });

    it('5歳の思い出の続きに、大人になってから必ず会いに行ける', () => {
      for (const states of matches) {
        for (const { id, memories } of states.at(-1)?.siblings ?? []) {
          // 5歳で四択に出会わなかった人には、続きがない。
          if (!memories.some((memory) => childhood.includes(memory))) continue;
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
  ['normal', 3],
  ['long', 5],
] as const)('長さが%sのとき', (length, turns) => {
  it.each([2, 3, 4])('%i人の全員に、同じ数の番が最後まで回る', (count) => {
    for (let seed = 0; seed < 10; seed += 1) {
      const { siblings, records } = lastOf(playAll(seed, count, length));
      for (const { id } of siblings) {
        const landed = records.filter(
          ({ type, sibling }) => type === 'landed' && sibling === id,
        );
        expect(landed).toHaveLength(8 * turns);
      }
    }
  });
});
