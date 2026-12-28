import {
  createQuestion,
  createSearch,
  findScore,
  memoryScore,
  stopScore,
} from '../../domain/minigame/scores.ts';
import type { Topic } from '../../domain/minigame/topics.ts';
import type { Random } from '../../domain/shared/types.ts';

// 仮。再戦を含めて最長37秒。描画の回数に依存せず端末の単調時計で測る。
const intro = 3000,
  study = 4000,
  limit = 15000;
export const columns = 4,
  cells = columns * 3;
export type Action = 'start' | 'stop' | number;

export const kinds = { stop: '止める', memory: '覚える', find: '見つける' };
const instructions: Record<string, string> = {
  おつかい: '品物を左から順に覚えて、同じ順番で選ぼう。',
  運動会: '走者が白いゴール線に着いたら、写真を撮ろう。',
  定期テスト: '時計を見ずに、10秒ぴったりで鉛筆を置こう。',
  受験: '記号を左から順に覚えて、同じ順番で選ぼう。',
  初仕事: '取引先の顔と名前を覚えて、顔に合う名前を選ぼう。',
  結婚式: '3人そろって笑った瞬間に、写真を撮ろう。',
  健康診断: '数字が 75 になったら止めよう。',
  同窓会: '昔の写真と名前を覚えて、一人ずつ名前を当てよう。',
  かくれんぼ: '葉っぱに隠れた赤い帽子のきょうだいを探そう。',
  虫とり: '草むらから赤いテントウムシを探そう。',
  一夜漬け: 'ノートの科目を左から順に覚えて、同じ順番で選ぼう。',
  文化祭: '焼きそばの焼き加減が白い線に届いたら、火を止めよう。',
  満員電車: '赤い帽子がドアの中央の白い線に来たら降りよう。',
  引っ越し: '星の印がついた箱を探そう。',
  大掃除: '散らかった部屋で金色の鍵を探そう。',
  孫と花火: '花火が白い目印まで開いた瞬間に押そう。',
};
/** 始める前に読んでおく、遊び方。 */
export const instructionOf = ({ name, kind, description }: Topic): string =>
  (instructions[name] ?? description) +
  (kind === 'find' ? '　押し間違いは記録に＋1秒。' : '');
const stopLabels: Record<string, string> = {
  定期テスト: '鉛筆を置く',
  健康診断: '止める',
  文化祭: '火を止める',
  満員電車: '降りる',
  孫と花火: '今だ！',
};

export function round(topic: Topic, random: Random, now: number) {
  const search =
    topic.kind === 'find' ? createSearch(cells, random) : undefined;
  const { name } = topic;
  const target =
    name === '定期テスト' ? 10000 : name === '健康診断' ? 7500 : 5000;
  const choices =
    name === 'おつかい'
      ? ['りんご', 'パン', '牛乳']
      : name === '一夜漬け'
        ? ['理', '国', '数']
        : name === '受験'
          ? ['○', '△', '□']
          : ['あおい', 'ひなた', 'まこと'];
  const faces = name === '初仕事' || name === '同窓会';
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
      name === '結婚式' && phase === 'stop'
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
    instruction: instructions[name] ?? topic.description,
    stopLabel: stopLabels[name] ?? '写真を撮る',
    faces,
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
