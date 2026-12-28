import { describe, expect, it } from 'vitest';
import {
  begin,
  catalogOf,
  choice,
  claimChoice,
  chooseGoals,
  contextOf,
  familyScene,
  fullScenes,
  troubleChoice,
} from '../../../tests/match-fixture.ts';
import type { Task } from '../match/view.ts';
import { viewFor } from '../match/view.ts';
import { NO_RECORD } from '../minigame/contest.ts';
import { entrust } from './autopilot.ts';

const catalog = catalogOf([
  familyScene(5, [
    choice('得意', { helpfulSkill: 'craft' }),
    choice('ふつう'),
    troubleChoice(),
    claimChoice,
  ]),
  ...fullScenes,
]);
const view = viewFor(chooseGoals(begin(3, contextOf(catalog))), 'あき');
const decide = (task: Task) => entrust({ ...view, task }, catalog, () => 0.99);
const skilled = (level: number) => ({
  ...view,
  support: 1,
  me: { ...view.me, skills: { ...view.me.skills, craft: level } },
});

describe('おまかせの選び方', () => {
  it('得意に合うものを選ぶ', () => {
    expect(entrust(skilled(1), catalog, () => 0.99)).toEqual({
      kind: 'choose',
      choiceId: '得意',
    });
  });

  it('同じくらいなら偶然で決めるが、失敗しそうな道と家の力は選ばない', () => {
    const picks = [0, 0.5, 0.99].map((value) =>
      entrust(skilled(0), catalog, () => value),
    );
    expect(picks).toEqual([
      { kind: 'choose', choiceId: '得意' },
      { kind: 'choose', choiceId: 'ふつう' },
      { kind: 'choose', choiceId: 'ふつう' },
    ]);
  });

  it('ゆずり、賭けず、応援せず、だれにも頼まない', () => {
    expect(decide({ kind: 'reconsider' })).toEqual({
      kind: 'reconsider',
      answer: 'yield',
    });
    expect(decide({ kind: 'gamble', outlook: 'bright' })).toEqual({
      kind: 'gamble',
      gambles: false,
    });
    expect(decide({ kind: 'cheer', gambler: 'はる' })).toEqual({
      kind: 'cheer',
      cheers: false,
    });
    expect(decide({ kind: 'cheerLove', confessors: ['はる'] })).toEqual({
      kind: 'cheerLove',
      for: null,
    });
    expect(
      decide({ kind: 'askForHelp', trouble: '困った', candidates: [] }),
    ).toEqual({ kind: 'askForHelp', to: null });
    expect(decide({ kind: 'playMinigame', replay: false })).toEqual({
      kind: 'play',
      score: NO_RECORD,
    });
    expect(decide({ kind: 'wait' })).toBeNull();
    expect(decide({ kind: 'finished' })).toBeNull();
  });

  it('恋は、告白も結婚も代わりに決めない', () => {
    const love = (options: Extract<Task, { kind: 'love' }>['options']) =>
      decide({ kind: 'love', options, rivals: [] });
    expect(love(['deepen', 'confess', 'friends'])).toMatchObject({
      choice: 'deepen',
    });
    expect(love(['marry', 'together', 'own'])).toMatchObject({
      choice: 'together',
    });
    expect(love(['marry', 'own'])).toMatchObject({ choice: 'own' });
  });

  it('恩のある人から先に助け、余裕がなければ断る', () => {
    const request = (from: string, iOwe: boolean, canHelp: boolean) => ({
      from,
      iOwe,
      canHelp,
      trouble: '',
    });
    expect(
      decide({
        kind: 'answerRequests',
        requests: [request('はる', false, true), request('なつ', true, true)],
      }),
    ).toEqual({ kind: 'answer', from: 'なつ', answer: 'help' });
    expect(
      decide({
        kind: 'answerRequests',
        requests: [request('はる', false, false)],
      }),
    ).toEqual({ kind: 'answer', from: 'はる', answer: 'refuse' });
    expect(decide({ kind: 'answerRequests', requests: [] })).toBeNull();
  });
});
