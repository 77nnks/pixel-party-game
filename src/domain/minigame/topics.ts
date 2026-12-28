import type { Milestone, Random } from '../shared/types.ts';

export interface Topic {
  readonly milestone: Milestone;
  readonly name: string;
  readonly description: string;
  readonly kind: 'stop' | 'memory' | 'find';
}

export const TOPICS: readonly Topic[] = [
  {
    milestone: 5,
    name: 'おつかい',
    description: '頼まれた品物を覚える',
    kind: 'memory',
  },
  {
    milestone: 5,
    name: 'かくれんぼ',
    description: '隠れているきょうだいを見つける',
    kind: 'find',
  },
  {
    milestone: 10,
    name: '運動会',
    description: 'ゴールの瞬間に写真を撮る',
    kind: 'stop',
  },
  {
    milestone: 10,
    name: '虫とり',
    description: '草むらから目当ての虫を見つける',
    kind: 'find',
  },
  {
    milestone: 15,
    name: '定期テスト',
    description: '時計を見ずに、10秒ぴったりで鉛筆を置く',
    kind: 'stop',
  },
  {
    milestone: 15,
    name: '一夜漬け',
    description: 'ノートを覚えて答える',
    kind: 'memory',
  },
  {
    milestone: 18,
    name: '受験',
    description: '並んだ記号を覚えて答える',
    kind: 'memory',
  },
  {
    milestone: 18,
    name: '文化祭',
    description: '焼きそばをちょうどよく焼く',
    kind: 'stop',
  },
  {
    milestone: 22,
    name: '初仕事',
    description: '取引先の顔と名前を覚える',
    kind: 'memory',
  },
  {
    milestone: 22,
    name: '満員電車',
    description: '降りる駅でぴったりドアの前に立つ',
    kind: 'stop',
  },
  {
    milestone: 30,
    name: '結婚式',
    description: '全員が笑った瞬間に写真を撮る',
    kind: 'stop',
  },
  {
    milestone: 30,
    name: '引っ越し',
    description: '箱の山から探し物を見つける',
    kind: 'find',
  },
  {
    milestone: 45,
    name: '健康診断',
    description: '目標の数字ちょうどで止める',
    kind: 'stop',
  },
  {
    milestone: 45,
    name: '大掃除',
    description: '散らかった部屋から大事な物を見つける',
    kind: 'find',
  },
  {
    milestone: 65,
    name: '同窓会',
    description: '昔の写真を見て、だれだったかを思い出す',
    kind: 'memory',
  },
  {
    milestone: 65,
    name: '孫と花火',
    description: '一番きれいに開く瞬間に押す',
    kind: 'stop',
  },
];

export function chooseTopic(
  milestone: Milestone,
  played: readonly string[],
  random: Random,
  topics = TOPICS,
): Topic {
  const eligible = topics.filter((t) => t.milestone === milestone);
  const unused = eligible.filter((t) => !played.includes(t.name));
  const pool = unused.length ? unused : eligible;
  const topic = pool[Math.floor(random() * pool.length)];
  if (!topic) throw new Error(`${milestone}歳の題材がありません`);
  return topic;
}
