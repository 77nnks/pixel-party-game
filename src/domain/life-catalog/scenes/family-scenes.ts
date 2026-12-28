import type { Scene } from '../types.ts';
import { bad, crisis, good, option, path, soso } from '../writing.ts';

/** 全員に同時に届く場面。家の力を分け合う。 */
export const familyScenes: readonly Scene[] = [
  {
    id: 'cake-5',
    milestone: 5,
    family: true,
    title: 'ケーキがひとつ',
    text: 'お客さんが、いちごのケーキをひとつだけくれた。きょうだいの目が、いっせいに輝いた。',
    choices: [
      option(
        'want',
        path(
          '「ぼくの、わたしの！」と手をのばす',
          ['ケーキを食べられるかも', 'けんかになるかも'],
          {
            keepsake: { name: 'ケーキのろうそく', picture: 'cake' },
            grows: 'body',
            memory: 'cake-ate',
          },
          good('いちばん大きないちごを食べた。世界一おいしかった。', {
            freeTime: 2,
          }),
          soso('半分は床に落とした。でも、おいしかった。', { freeTime: 1 }),
          soso('口のまわりが真っ白になって、みんなに笑われた。', {
            freeTime: 1,
            siblings: 1,
          }),
        ),
        {
          claim: {
            otherwise: path(
              'くやしくて、絵にかく',
              [],
              { grows: 'expression', memory: 'cake-drew' },
              good('かいたケーキがほめられて、台所にはられた。', {
                freeTime: 1,
                love: 1,
              }),
              soso('ケーキの絵を、枕の下に入れて寝た。', { freeTime: 1 }),
              soso('絵のケーキに、名前まで付けた。', { freeTime: 1 }),
            ),
          },
        },
      ),
      option(
        'give',
        path(
          '泣きそうなきょうだいに、ゆずる',
          ['きょうだいが喜びそう', '自分は食べられない'],
          {
            keepsake: { name: 'いちごの皿', picture: 'cake' },
            grows: 'social',
            memory: 'cake-gave',
          },
          good('「ありがとう」と、いちごを一切れくれた。', {
            siblings: 2,
            love: 1,
          }),
          soso('がまんした。夜、母がこっそり頭をなでてくれた。', {
            siblings: 1,
            love: 1,
          }),
          soso('ゆずったあとの皿は、ぴかぴかだった。ふしぎだ。', {
            siblings: 2,
          }),
        ),
        { yields: true },
      ),
      option(
        'draw',
        path(
          'ケーキより、絵をかくほうが楽しい',
          ['好きなことに夢中になれそう'],
          {
            keepsake: { name: 'ケーキの絵', picture: 'drawing' },
            grows: 'expression',
            memory: 'cake-drew',
          },
          good('かいたケーキが本物みたいで、みんなが集まってきた。', {
            freeTime: 1,
            siblings: 1,
          }),
          soso('クレヨンが1本、短くなった。', { freeTime: 1 }),
          soso('くやしがる声を、絵の中にかきこんだ。', { freeTime: 1 }),
        ),
      ),
    ],
  },
  {
    id: 'lesson-10',
    milestone: 10,
    family: true,
    title: '習い事を、始めるなら',
    text: '「習い事を始めてもいいよ」と母が言った。ただ、月謝を払える人数には限りがある。',
    choices: [
      option(
        'swim',
        path(
          'スイミングに通いたい',
          ['体が丈夫になりそう', '家のお金を使う'],
          {
            keepsake: { name: 'スイミングの帽子', picture: 'hat' },
            grows: 'body',
          },
          good('はじめて25メートルを泳ぎきった。', { freeTime: 2, work: 1 }),
          soso('水が鼻に入って泣いたけれど、やめなかった。', { freeTime: 1 }),
          soso('帰り道のアイスが、いちばんの楽しみになった。', {
            freeTime: 1,
            love: 1,
          }),
        ),
        {
          claim: {
            otherwise: path(
              '近所の川で、毎日泳ぐ',
              [],
              { grows: 'body' },
              good('川の先生と呼ばれるほど、うまくなった。', { freeTime: 1 }),
              soso('サンダルを片方、流された。', { freeTime: 1 }),
              soso('川の魚に、足をつつかれて笑った。', { freeTime: 1 }),
            ),
          },
        },
      ),
      option(
        'cram',
        path(
          '英語の教室に通いたい',
          ['勉強が得意になりそう', '家のお金を使う'],
          { keepsake: { name: '英語の絵本', picture: 'book' }, grows: 'study' },
          good('外国のお客さんと話せて、店じゅうが驚いた。', {
            work: 2,
            love: 1,
          }),
          soso('歌だけは完ぺきに覚えた。', { work: 1 }),
          soso('先生の飼い猫と、仲よくなった。', { work: 1, freeTime: 1 }),
        ),
        {
          claim: {
            otherwise: path(
              '図書館で、ひとりで覚える',
              [],
              { grows: 'study' },
              good('司書さんが、特別に本を取り寄せてくれた。', { work: 1 }),
              soso('むずかしい本を枕にして、昼寝をした。', { freeTime: 1 }),
              soso('「しずかに」と、3回言われた。', { work: 1 }),
            ),
          },
        },
      ),
      option(
        'give',
        path(
          '「行きたい人が行って」とゆずる',
          ['きょうだいが喜びそう', '自分の番はなくなる'],
          { grows: 'social' },
          good('習い事の話を、毎晩いちばんに聞かせてくれた。', {
            siblings: 2,
            love: 1,
          }),
          soso('少しだけ、うらやましかった。', { siblings: 1, freeTime: 1 }),
          soso('おさがりの水着だけ、もらった。', { siblings: 1, love: 1 }),
        ),
        { yields: true },
      ),
      option(
        'help-shop',
        path(
          '家の仕事を手伝う',
          ['ものづくりが得意になりそう', 'おこづかいがもらえそう'],
          {
            keepsake: { name: '小さな前かけ', picture: 'bag' },
            grows: 'craft',
          },
          good('「筋がいい」と、父がはじめてほめてくれた。', {
            work: 1,
            money: 1,
          }),
          soso('粉まみれ、水まみれ。でも楽しかった。', { money: 1 }),
          soso('つまみ食いを、父に見られていた。', { love: 1, money: 1 }),
        ),
      ),
    ],
  },
  {
    id: 'savings-18',
    milestone: 18,
    family: true,
    title: '家の貯金の使い道',
    text: '夕食のあと、父が通帳を置いた。「遠くの学校に行かせてやれる人数には、限りがある」。',
    choices: [
      option(
        'university',
        path(
          '遠くの大学に行きたい',
          ['仕事の道が広がりそう', '家の貯金を使う'],
          {
            keepsake: { name: '大学の古い教科書', picture: 'book' },
            grows: 'study',
            memory: 'went-far',
          },
          good('夢中で学び、先生に「残らないか」と誘われた。', {
            work: 3,
            love: 1,
          }),
          soso('仕送りの箱に、いつも家の味が入っていた。', {
            work: 2,
            love: 1,
          }),
          crisis(
            '学校が合わず、部屋から出られなくなった。',
            'freeTime',
            '学校に行けなくなった',
          ),
        ),
        {
          claim: {
            otherwise: path(
              '働きながら、夜の学校に通う',
              [],
              { grows: 'study', memory: 'worked-young' },
              good('昼の職場で、一生の師匠に出会った。', { work: 2, money: 1 }),
              soso('眠い目をこすって、卒業までたどり着いた。', {
                work: 1,
                money: 1,
              }),
              soso('夜の教室の友達と、始発まで語り合った。', {
                work: 1,
                love: 1,
              }),
            ),
          },
        },
      ),
      option(
        'art-school',
        path(
          '専門学校で、好きなことを学びたい',
          ['好きなことを仕事にできそう', '家の貯金を使う'],
          {
            keepsake: { name: '卒業制作の下絵', picture: 'drawing' },
            grows: 'expression',
            memory: 'went-far',
          },
          good('卒業制作が、街の広場にかざられた。', { work: 2, freeTime: 2 }),
          soso('変わった友達が、たくさんできた。', { work: 1, freeTime: 2 }),
          bad('まわりの才能に、打ちのめされた。', { work: 1, freeTime: 1 }),
        ),
        {
          claim: {
            otherwise: path(
              '小さな工房に弟子入りする',
              [],
              { grows: 'craft', memory: 'worked-young' },
              good('親方が、大事な道具をゆずってくれた。', {
                work: 2,
                money: 1,
              }),
              soso('毎日そうじばかり。でも、手は覚えた。', {
                work: 1,
                money: 1,
              }),
              soso('はじめて作った物は、親方の漬物石になった。', { work: 2 }),
            ),
          },
        },
      ),
      option(
        'give',
        path(
          '「行ってこいよ」と、ゆずる',
          ['きょうだいの夢がかなうかも', '地元に残る'],
          { grows: 'social', memory: 'worked-young' },
          good('駅のホームで、固い約束をした。', { siblings: 2, work: 2 }),
          soso('見送ったあと、少しだけ泣いた。', { siblings: 2, money: 1 }),
          soso('空いた部屋が、少しだけ広く見えた。', {
            siblings: 2,
            freeTime: 1,
          }),
        ),
        { yields: true },
      ),
      option(
        'work',
        path(
          '地元で働き始める',
          ['すぐにお金をかせげそう'],
          {
            keepsake: { name: '初任給の封筒', picture: 'letter' },
            grows: 'body',
            memory: 'worked-young',
          },
          good('はじめての給料で、家族にすしをおごった。', {
            money: 2,
            love: 1,
          }),
          soso('朝が早くて、毎日バスで寝過ごした。', { money: 2 }),
          crisis('腰を痛めて、動けなくなった。', 'money', 'けがで働けない'),
        ),
      ),
    ],
  },
  {
    id: 'family-shop-30',
    milestone: 30,
    family: true,
    title: '家の仕事を、だれが継ぐ？',
    text: '正月の集まりで、父がぽつりと言った。「そろそろ、だれかに任せたい」。改装のお金は、少しだけある。',
    choices: [
      option(
        'inherit',
        path(
          '継いで、新しくする',
          ['仕事が充実しそう', '家のお金を使う'],
          {
            keepsake: { name: '新しい店ののれん', picture: 'bag' },
            grows: 'craft',
            memory: 'inherited',
          },
          good('新しい看板メニューに、行列ができた。', { work: 3, money: 1 }),
          soso('常連さんが、変わらず来てくれる。', { work: 2, love: 1 }),
          crisis(
            '改装のあと、客足がぱったり止まった。',
            'money',
            '店の支払いができない',
          ),
        ),
        {
          claim: {
            otherwise: path(
              '家を出て、自分の場所をつくる',
              [],
              { grows: 'craft' },
              good('古い倉庫を直した店が、評判になった。', { work: 2 }),
              soso('お客さんは少ないが、気ままで楽しい。', {
                work: 1,
                freeTime: 1,
              }),
              soso('結局、家の味に似てきた。', { work: 1, love: 1 }),
            ),
          },
        },
      ),
      option(
        'give',
        path(
          '「任せるよ、手伝うから」とゆずる',
          ['きょうだいが喜びそう', '自分の時間は減りそう'],
          { grows: 'body' },
          good('休みの日の手伝いが、いつのまにか楽しみになった。', {
            siblings: 2,
            love: 1,
          }),
          soso('手伝いのお礼は、いつも売れ残りだった。', {
            siblings: 2,
            freeTime: 1,
          }),
          soso('手伝いのほうが、本業より忙しい日もある。', {
            siblings: 2,
            money: 1,
          }),
        ),
        { yields: true },
      ),
      option(
        'career',
        path(
          '自分の仕事に打ち込む',
          ['収入が増えそう', '忙しくなりそう'],
          { grows: 'study' },
          good('大きな仕事を任され、名前が知られた。', { work: 2, money: 2 }),
          soso('終電の窓に、つかれた顔が映っていた。', {
            money: 2,
            freeTime: -1,
          }),
          crisis('会社が急になくなった。', 'work', '仕事を失った'),
        ),
      ),
      option(
        'home',
        path(
          '大切な人と、静かに暮らす',
          ['家庭が温かくなりそう', '自分の時間がとれそう'],
          { keepsake: { name: '庭の花', picture: 'plant' }, grows: 'social' },
          good('小さな庭に、毎年ちがう花が咲いた。', { love: 2, freeTime: 1 }),
          soso('けんかもしたが、夕飯はいつも一緒だった。', { love: 2 }),
          crisis('住む家が、大雨で傷んだ。', 'money', '家の修理代が足りない'),
        ),
      ),
    ],
  },
  {
    id: 'reunion-65',
    milestone: 65,
    family: true,
    followsScene: 'cake-5',
    title: '久しぶりの、全員集合',
    text: '実家の居間に、全員がそろった。昔のアルバムを開くと、知らない写真が1枚はさまっていた。',
    choices: [
      option(
        'cook',
        path(
          'みんなの好物を作る',
          ['きょうだい仲が深まりそう'],
          { keepsake: { name: 'みんなの鍋', picture: 'mug' }, grows: 'craft' },
          good('全員が、だまっておかわりをした。', { siblings: 4, love: 3 }),
          soso('味つけで、昔と同じけんかをした。', { siblings: 1 }),
          soso('母の味に、あと一歩だった。', { love: 2 }),
        ),
      ),
      option(
        'teach',
        path(
          '若い人に、仕事を伝える',
          ['仕事の実りがありそう'],
          {
            keepsake: { name: '教え子の寄せ書き', picture: 'letter' },
            grows: 'social',
            helpful: 'craft',
          },
          good('教え子が、自分の名前を店につけた。', { work: 3, money: 3 }),
          soso('「話が長い」と笑われた。', { work: 1 }),
          soso('教えるつもりが、教わって帰ってきた。', { work: 1, love: 1 }),
        ),
      ),
      option(
        'trip',
        path(
          '行けなかった旅に出る',
          ['自分の時間を楽しめそう', 'お金を使いそう'],
          {
            keepsake: { name: '旅先の貝がら', picture: 'shell' },
            grows: 'expression',
            helpful: 'body',
          },
          good('旅先からの絵はがきが、孫の宝物になった。', {
            freeTime: 4,
            love: 4,
          }),
          soso('道に迷って、いちばんの景色に出会った。', {
            freeTime: 1,
            money: -1,
          }),
          soso('行き先で、同い年の仲間ができた。', { freeTime: 2 }),
        ),
      ),
      option(
        'album',
        path(
          'アルバムを、一冊の本にまとめる',
          ['家族のつながりが残りそう'],
          {
            keepsake: { name: '家族のアルバム', picture: 'photo' },
            grows: 'expression',
            helpful: 'study',
          },
          good('本を開くたび、だれかが思い出し笑いをした。', {
            love: 4,
            siblings: 3,
          }),
          soso('字が小さすぎて、だれも読めなかった。', { love: 1 }),
          soso('写真の並べ方で、日が暮れた。', { siblings: 1, love: 1 }),
        ),
      ),
    ],
  },
];
