import type { Happening } from './types.ts';

const child = { from: 5, to: 18 } as const;
const adult = { from: 22, to: 65 } as const;

/** ハプニングマスで起きること（仮）。仕様032。 */
export const happenings: readonly Happening[] = [
  {
    ...child,
    text: '自動販売機の下で、百円玉を見つけた！',
    pillar: 'money',
    lucky: true,
  },
  {
    ...child,
    text: 'くじ引きで、欲しかったゲームが当たった！',
    pillar: 'freeTime',
    lucky: true,
  },
  { ...child, text: '作文が、町の広報にのった！', pillar: 'work', lucky: true },
  {
    ...child,
    text: 'げた箱に、差出人のない手紙が入っていた！',
    pillar: 'love',
    lucky: true,
  },
  {
    ...child,
    text: '迷子のねこを、きょうだいと家まで届けた！',
    pillar: 'siblings',
    lucky: true,
  },
  {
    ...child,
    text: 'アイスを買った直後に、落とした。',
    pillar: 'money',
    lucky: false,
  },
  {
    ...child,
    text: '宿題を、池に落としてやり直しになった。',
    pillar: 'freeTime',
    lucky: false,
  },
  {
    ...child,
    text: 'プリンを勝手に食べて、大げんかになった。',
    pillar: 'siblings',
    lucky: false,
  },
  {
    ...adult,
    text: '古いコートのポケットから、お札が出てきた！',
    pillar: 'money',
    lucky: true,
  },
  {
    ...adult,
    text: '急に予定がなくなって、まる一日の休みになった！',
    pillar: 'freeTime',
    lucky: true,
  },
  {
    ...adult,
    text: '何気なく出した案が、大きな仕事になった！',
    pillar: 'work',
    lucky: true,
  },
  {
    ...adult,
    text: '夕焼けの帰り道で、うれしい電話がかかってきた！',
    pillar: 'love',
    lucky: true,
  },
  {
    ...adult,
    text: 'きょうだいから、昔の写真が届いた！',
    pillar: 'siblings',
    lucky: true,
  },
  {
    ...adult,
    text: '洗濯機が、とつぜん動かなくなった。',
    pillar: 'money',
    lucky: false,
  },
  {
    ...adult,
    text: '電車を乗りすごして、終点まで行った。',
    pillar: 'freeTime',
    lucky: false,
  },
  {
    ...adult,
    text: '大事なメールを、別の人に送ってしまった。',
    pillar: 'work',
    lucky: false,
  },
];
