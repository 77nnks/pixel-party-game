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
  {
    id: 'bathhouse',
    name: '煙突のある銭湯',
    introduction:
      '夕方になると、町じゅうの人がやってくる。父は火の番、母は番台。湯気のむこうの笑い声が、子守歌だった。',
    startingSkills: { body: 1 },
    support: { 5: 1, 10: 1, 18: 1, 30: 1 },
  },
  {
    id: 'photo-studio',
    name: '坂の途中の写真館',
    introduction:
      '七五三も結婚式も、この町の人はここで撮る。父は笑わせるのが下手で、母はとても上手。壁いっぱいに、知らない家族が並ぶ。',
    startingSkills: { expression: 1 },
    support: { 5: 1, 10: 1, 18: 1, 30: 1 },
  },
  {
    id: 'bookstore',
    name: '猫のいる古本屋',
    introduction:
      '本の山のすきまで、3匹の猫と大きくなる。父は本を売りたがらず、母はため息をつく。雨の日が、いちばんにぎやか。',
    startingSkills: { study: 1 },
    support: { 5: 1, 10: 1, 18: 1, 30: 1 },
  },
  {
    id: 'farm',
    name: '山のふもとの果物農家',
    introduction:
      '春は花、秋は実。朝から晩まで、みんな外にいる。台風の夜は眠れないが、いちばん甘いのは、いつも家族のものだった。',
    startingSkills: { craft: 1 },
    support: { 5: 1, 10: 1, 18: 1, 30: 1 },
  },
];
