import type { Family } from './types.ts';

export const families: readonly Family[] = [
  {
    id: 'bakery',
    name: '商店街のパン屋',
    introduction:
      '朝4時に明かりがつく、小さなパン屋。父は無口で、母はよく笑う。お金に余裕はないが、焼きたてのパンだけはいつもある。',
    startingSkills: { craft: 1 },
    support: { 5: 1, 10: 1, 18: 1, 30: 1 },
  },
  {
    id: 'inn',
    name: '海辺の民宿',
    introduction:
      '夏になると、知らない人でいっぱいになる民宿。祖母が仕切り、父が魚をさばく。にぎやかな夕食が、毎日の楽しみ。',
    startingSkills: { social: 1 },
    support: { 5: 1, 10: 1, 18: 1, 30: 1 },
  },
];
