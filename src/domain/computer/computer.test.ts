import { describe, expect, it } from 'vitest';
import {
  advanceTo,
  begin,
  chooseAll,
  contextOf,
  setOut,
  withPillars,
} from '../../../tests/match-fixture.ts';
import { lifeCatalog } from '../life-catalog/catalog.ts';
import { act } from '../match/action.ts';
import { askForHelp, startMatch } from '../match/match.ts';
import type { MatchState } from '../match/match-state.ts';
import { viewFor } from '../match/view.ts';
import { seededRandom } from '../shared/seeded-random.ts';
import { decide } from './computer.ts';
import { PERSONALITIES, type PersonalityId } from './personality.ts';

const personality = (id: PersonalityId) => {
  const found = PERSONALITIES.find((candidate) => candidate.id === id);
  if (!found) throw new Error(id);
  return found;
};

const real = {
  catalog: {
    ...lifeCatalog,
    scenes: lifeCatalog.scenes.filter(
      ({ id, milestone }) => milestone !== 5 || id === 'cake-5',
    ),
  },
  random: seededRandom(1),
};
/** 商店街のケーキの場面（5歳）まで進める。 */
const atCake = (): MatchState => {
  let state = startMatch(
    {
      lifeLength: 'short',
      siblings: ['あき', 'はる', 'なつ'].map((name) => ({ id: name, name })),
    },
    real,
  );
  for (const { id, goalCandidates } of state.siblings) {
    const goalId = goalCandidates[0] ?? '';
    state = act(state, id, { kind: 'chooseGoal', goalId }, real);
  }
  return setOut(state, real);
};

const count = (state: MatchState, id: PersonalityId) => {
  const random = seededRandom(7);
  const counts: Record<string, number> = {};
  for (let i = 0; i < 1000; i += 1) {
    const view = viewFor(state, 'はる');
    const action = decide(view, lifeCatalog, personality(id), random);
    if (action?.kind !== 'choose') throw new Error('場面を選ぶはずです');
    counts[action.choiceId] = (counts[action.choiceId] ?? 0) + 1;
  }
  return counts;
};

describe('コンピューターのきょうだい', () => {
  it('家族思いはゆずる道、負けず嫌いは望む道を、いちばん多く選ぶ', () => {
    const state = atCake();
    const caring = count(state, 'caring');
    const competitive = count(state, 'competitive');

    expect(Math.max(...Object.values(caring))).toBe(caring.give);
    expect(Math.max(...Object.values(competitive))).toBe(competitive.want);
    expect(Object.keys(caring)).toHaveLength(3);
    expect(Object.keys(competitive)).toHaveLength(3);
  });

  it('ほかの人の目標が違っても、同じ偶然なら同じ選択をする', () => {
    const state = atCake();
    const changed: MatchState = {
      ...state,
      siblings: state.siblings.map((sibling) =>
        sibling.id === 'あき' ? { ...sibling, goalId: 'big-house' } : sibling,
      ),
    };
    for (let seed = 0; seed < 50; seed += 1) {
      const pickWith = (target: MatchState) =>
        decide(
          viewFor(target, 'はる'),
          lifeCatalog,
          personality('dreamer'),
          seededRandom(seed),
        );
      expect(pickWith(changed)).toEqual(pickWith(state));
    }
  });

  it('することがなければ、何もしない', () => {
    const state = chooseAll(advanceTo(begin(), 18), {
      あき: '進学',
      はる: '進学',
    });
    const view = viewFor(state, 'なつ');
    expect(
      decide(view, lifeCatalog, personality('caring'), () => 0),
    ).toBeNull();
  });

  it('余裕がなければ、助けたくても断る', () => {
    const poor = withPillars(advanceTo(begin(), 45), 'はる', {
      money: 0,
      freeTime: 0,
    });
    const asked = askForHelp(
      chooseAll(poor, { なつ: '困る' }),
      'なつ',
      'はる',
      contextOf(),
    );
    expect(
      decide(
        viewFor(asked, 'はる'),
        lifeCatalog,
        personality('caring'),
        () => 0,
      ),
    ).toEqual({ kind: 'answer', from: 'なつ', answer: 'refuse' });
  });

  it('困ったら、恩がある人に先に頼む', () => {
    let state = chooseAll(advanceTo(begin(), 18), {
      はる: '進学',
      なつ: 'ゆずる',
    });
    state = chooseAll(advanceTo(state, 45), { なつ: '困る' });
    const view = viewFor(state, 'なつ');

    expect(decide(view, lifeCatalog, personality('caring'), () => 0)).toEqual({
      kind: 'askForHelp',
      to: 'はる',
    });
    expect(
      decide(view, lifeCatalog, personality('easygoing'), () => 0.99),
    ).toEqual({ kind: 'askForHelp', to: null });
  });
});
