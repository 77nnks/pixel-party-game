import type { Milestone } from '../../shared/types.ts';
import type { Scene } from '../types.ts';
import { crisis, good, option, path, soso } from '../writing.ts';

const sequel = (
  id: string,
  milestone: Milestone,
  followsMemory: string,
  title: string,
  text: string,
  choices: Scene['choices'],
): Scene => ({ id, milestone, followsMemory, title, text, choices });

/** 5歳の思い出が、大人になる途中で返ってくる場面。 */
export const memoryScenes: readonly Scene[] = [
  sequel(
    'cake-gave-15',
    15,
    'cake-gave',
    'あの日のケーキ',
    '机の中に、小さなケーキの箱。「5歳のときのお返し」と、へたな字で書いてある。',
    [
      option(
        'share',
        path(
          '半分に切って、一緒に食べる',
          ['きょうだい仲が深まりそう'],
          { grows: 'social' },
          good('昔の話が、朝まで止まらなかった。', { siblings: 2 }),
          soso('いちごの取り合いになった。', { siblings: 1, freeTime: 1 }),
        ),
      ),
      option(
        'bake',
        path(
          '自分でも焼いてみる',
          ['ものづくりが得意になりそう'],
          { grows: 'craft' },
          good('文化祭で、いちばんに売り切れた。', { work: 2 }),
          soso('ふくらまなかったが、味はよかった。', { work: 1, freeTime: 1 }),
        ),
      ),
    ],
  ),
  sequel(
    'cake-gave-22',
    22,
    'cake-gave',
    'ゆずる人',
    '面接で「あなたの長所は？」と聞かれ、5歳のケーキを思い出した。',
    [
      option(
        'tell',
        path(
          'その話を、そのまま話す',
          ['人に好かれそう'],
          { grows: 'social' },
          good('「うちに来てほしい」と、その場で言われた。', {
            work: 2,
            money: 1,
          }),
          soso('面接官も、三人きょうだいだった。', { work: 1, love: 1 }),
        ),
      ),
      option(
        'own',
        path(
          '今度は、自分のために選ぶ',
          ['自分の時間を大事にできそう'],
          { grows: 'expression' },
          good('はじめて、自分だけの夢を口にした。', { freeTime: 2, work: 1 }),
          soso('わがままの言い方を、少し覚えた。', { freeTime: 2 }),
        ),
      ),
    ],
  ),
  sequel(
    'cake-gave-45',
    45,
    'cake-gave',
    'いちごの苗',
    '家の前に、いちごの苗が置いてあった。カードには「あのときの分、一生ぶん」。',
    [
      option(
        'grow',
        path(
          '庭で育てて、みんなに配る',
          ['家族の時間が増えそう'],
          { grows: 'body' },
          good('毎年5月は、いちごの日になった。', { siblings: 2, love: 1 }),
          soso('半分は、鳥が食べた。', { siblings: 1, freeTime: 1 }),
        ),
      ),
      option(
        'sell',
        path(
          'いちごの菓子を、売り出す',
          ['お金になりそう', '忙しくなりそう'],
          { grows: 'craft' },
          good('「きょうだい苺」が、名物になった。', { money: 2, work: 1 }),
          soso('ご近所だけの、秘密の味になった。', { money: 1, love: 1 }),
        ),
      ),
    ],
  ),
  sequel(
    'cake-ate-15',
    15,
    'cake-ate',
    'ケーキの借り',
    'きょうだいが言った。「5歳のとき、ケーキを食べたよね？」。目が笑っていない。',
    [
      option(
        'repay',
        path(
          'おこづかいをはたいて、ごちそうする',
          ['きょうだい仲が深まりそう', 'お金が減りそう'],
          { grows: 'social' },
          good('「利子がついてる」と、大笑いされた。', {
            siblings: 3,
            money: -1,
          }),
          soso('いちばん高いのを頼まれた。', { siblings: 2, money: -1 }),
        ),
      ),
      option(
        'race',
        path(
          '「かけっこで勝ったらね」と言う',
          ['体が丈夫になりそう'],
          { grows: 'body' },
          good('走るうちに、陸上部から声がかかった。', {
            work: 1,
            freeTime: 1,
          }),
          soso('負けた。でも、いい汗をかいた。', { siblings: 1, freeTime: 1 }),
        ),
      ),
    ],
  ),
  sequel(
    'cake-ate-22',
    22,
    'cake-ate',
    '世界一の味',
    'あの日のケーキの味が忘れられない。食べ歩きの記録が、ノート3冊になった。',
    [
      option(
        'write',
        path(
          '記録を、記事にして発表する',
          ['好きなことが仕事になるかも'],
          { grows: 'expression' },
          good('連載の依頼が、本当に来た。', { work: 2, freeTime: 1 }),
          soso('読者は少ないが、熱心だ。', { freeTime: 2 }),
        ),
      ),
      option(
        'learn',
        path(
          '味のひみつを、本気で調べる',
          ['学びが深まりそう'],
          { grows: 'study' },
          good('食品会社の研究室に、招かれた。', { work: 2, money: 1 }),
          soso('台所が、実験室になった。', { work: 1, freeTime: 1 }),
        ),
      ),
    ],
  ),
  sequel(
    'cake-ate-45',
    45,
    'cake-ate',
    '健康診断の紙',
    '甘い物を食べ続けて40年。健康診断の紙に、赤い字が並んでいた。',
    [
      option(
        'walk',
        path(
          '毎朝、歩くことにする',
          ['元気になりそう'],
          { grows: 'body' },
          good('歩く仲間ができ、体も軽くなった。', { freeTime: 2, love: 1 }),
          soso('ケーキ屋の前だけ、早足になる。', { freeTime: 2 }),
        ),
      ),
      option(
        'ignore',
        path(
          '見なかったことにして、働く',
          ['お金は増えそう', '体が心配'],
          { grows: 'study', helpful: 'body' },
          good('運よく、何も起きなかった。', { money: 2, work: 1 }),
          crisis(
            '仕事中に、倒れてしまった。',
            'freeTime',
            '入院が必要になった',
          ),
        ),
      ),
    ],
  ),
  sequel(
    'cake-drew-15',
    15,
    'cake-drew',
    '台所の絵',
    '台所にはられたままのケーキの絵を見て、美術の先生が立ち止まった。',
    [
      option(
        'contest',
        path(
          'コンクールに出してみる',
          ['好きなことで認められるかも'],
          { grows: 'expression' },
          good('入選した。会場に、家族全員で来てくれた。', {
            work: 1,
            love: 1,
            freeTime: 1,
          }),
          soso('落ちた。でも、描くのは楽しい。', { freeTime: 2 }),
        ),
      ),
      option(
        'sign',
        path(
          '家の看板を、かきなおす',
          ['家族が喜びそう'],
          { grows: 'craft' },
          good('看板を見て、お客さんが増えた。', { money: 2, love: 1 }),
          soso('字が少し、右にかたむいている。', { love: 2 }),
        ),
      ),
    ],
  ),
  sequel(
    'cake-drew-22',
    22,
    'cake-drew',
    'かいていた理由',
    '引っ越しの荷物から、クレヨンの箱が出てきた。あのころは、理由なんてなかった。',
    [
      option(
        'draw',
        path(
          '働きながら、夜に描く',
          ['自分の時間が充実しそう'],
          { grows: 'expression' },
          good('小さな個展に、知らない人が泣いていた。', {
            freeTime: 2,
            work: 1,
          }),
          soso('机のまわりだけ、色であふれている。', { freeTime: 2 }),
        ),
      ),
      option(
        'design',
        path(
          '絵を生かせる会社に入る',
          ['お金をかせげそう'],
          { grows: 'study', helpful: 'expression' },
          good('自分の絵が、駅の広告になった。', { work: 2, money: 1 }),
          soso('直しの依頼が、17回来た。', { work: 1, money: 1 }),
        ),
      ),
    ],
  ),
  sequel(
    'cake-drew-45',
    45,
    'cake-drew',
    '子どもの絵の教室',
    '近所の子が「絵を教えて」とやって来た。手に、短いクレヨンをにぎっている。',
    [
      option(
        'teach',
        path(
          '土曜だけの教室を開く',
          ['人とのつながりが増えそう'],
          { grows: 'social', helpful: 'expression' },
          good('壁じゅうが、ケーキの絵でうまった。', { love: 2, work: 1 }),
          soso('月謝は、ほとんどお菓子だった。', { love: 2 }),
        ),
      ),
      option(
        'together',
        path(
          'きょうだいも呼んで、一緒に描く',
          ['きょうだい仲が深まりそう'],
          { grows: 'expression' },
          good('全員、5歳のときから変わっていなかった。', {
            siblings: 2,
            freeTime: 1,
          }),
          soso('だれの絵がいちばんかで、もめた。', { siblings: 2 }),
        ),
      ),
    ],
  ),
];
