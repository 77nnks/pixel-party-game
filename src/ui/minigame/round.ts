import {
  createQuestion,
  createSearch,
  findScore,
  memoryScore,
  stopScore,
} from '../../domain/minigame/scores.ts';
import type { Topic } from '../../domain/minigame/topics.ts';
import type { Random } from '../../domain/shared/types.ts';

// 仮。再戦を含めて最長38秒。描画の回数に依存せず端末の単調時計で測る。
const intro = 4000,
  study = 4000,
  limit = 15000;
export const columns = 4,
  cells = columns * 3;
export type Action = 'start' | 'stop' | number;

export function round(topic: Topic, random: Random, now: number) {
  const search =
    topic.kind === 'find' ? createSearch(cells, random) : undefined;
  const age = topic.milestone;
  const target = age === 15 ? 10000 : age === 45 ? 7500 : 5000;
  const choices =
    age === 5
      ? ['りんご', 'パン', '牛乳']
      : age === 18
        ? ['○', '△', '□']
        : ['あおい', 'ひなた', 'まこと'];
  const faces = age === 22 || age === 65;
  const question: string[] = [];
  if (topic.kind === 'memory') {
    const pool = choices.slice();
    for (let i = 0; i < 3; i++) {
      const [item] = createQuestion([pool], random);
      if (item === undefined) throw Error('問題がありません');
      question.push(item);
      if (faces) pool.splice(pool.indexOf(item), 1);
    }
  }
  let start = now + intro;
  const answers: string[] = [];
  let score: number | undefined;
  function update(time: number, action?: Action) {
    if (action === 'start' && time < start) start = time;
    const elapsed = time - start;
    const expired = elapsed >= limit;
    if (score === undefined) {
      if (search) {
        if (expired) score = findScore(null, search.mistakes);
        else if (elapsed >= 0 && typeof action === 'number')
          score = search.select(action, elapsed);
      } else if (topic.kind === 'stop') {
        if (expired || (elapsed >= 0 && action === 'stop'))
          score = stopScore(target, expired ? null : Math.round(elapsed));
      } else {
        if (!expired && elapsed >= study && typeof action === 'number') {
          const answer = choices[action];
          if (answer !== undefined) answers.push(answer);
        }
        if (expired || answers.length === question.length)
          score = memoryScore(question, answers);
      }
    }
    const phase =
      score !== undefined
        ? 'done'
        : elapsed < 0
          ? 'intro'
          : topic.kind !== 'memory'
            ? topic.kind
            : elapsed < study
              ? 'study'
              : 'answer';
    const remaining =
      (phase === 'intro' ? 0 : phase === 'study' ? study : limit) - elapsed;
    const smiles =
      age === 30 && phase === 'stop'
        ? [2300, 120, 1400].map((width) => Math.abs(elapsed - target) < width)
        : [];
    const reading = Math.round(elapsed / 100);
    return {
      phase,
      elapsed,
      remaining,
      mistakes: search?.mistakes ?? 0,
      index: answers.length,
      score,
      smiles,
      reading,
    } as const;
  }
  // 顔は提示順と出題順を変え、絵と名前には同じ並びを使う。
  const displayOrder =
    faces && random() < 0.5 ? [1, 2, 0] : faces ? [2, 0, 1] : [0, 1, 2];
  return {
    answer: search?.answer,
    choices,
    question,
    target,
    displayOrder,
    update,
  };
}
export type Round = ReturnType<typeof round>;
export type Frame = ReturnType<Round['update']>;
