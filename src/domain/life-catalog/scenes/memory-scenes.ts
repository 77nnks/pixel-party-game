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

/** 5歳の思い出が返ってくる場面。大人（22歳から）には、同じ思い出の人が4人いても届く数を置く。 */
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
          soso('切り方で、もめた。でも、笑っていた。', { siblings: 2 }),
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
          soso('台所が、雪の日みたいになった。', { freeTime: 2 }),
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
          soso('面接が、ケーキの話だけで終わった。', { work: 1, freeTime: 1 }),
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
          soso('選んだあと、しばらくどきどきしていた。', {
            work: 1,
            freeTime: 1,
          }),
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
          soso('つるが伸びて、となりの庭でも実った。', { love: 2 }),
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
          soso('味見係のきょうだいが、半分食べた。', { money: 1, siblings: 1 }),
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
          soso('ごちそうの最中に、また取り合いになった。', {
            siblings: 1,
            freeTime: 1,
          }),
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
          soso('ふたりとも、同じ石でころんだ。', { siblings: 1, love: 1 }),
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
          soso('食べ歩きのくつが、2足だめになった。', { freeTime: 1, work: 1 }),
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
          soso('ひみつは、「おなかがすいていること」だった。', { freeTime: 2 }),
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
          soso('万歩計のために、家の中でも足ぶみしている。', {
            freeTime: 1,
            work: 1,
          }),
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
          soso('検査の紙を、引き出しの奥にしまった。', { money: 1 }),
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
          soso('題名を書き忘れて、「無題」になった。', {
            freeTime: 1,
            love: 1,
          }),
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
          soso('看板の中のケーキを、買いに来る人がいる。', {
            money: 1,
            love: 1,
          }),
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
          soso('絵の具代で、夕飯が一品へった。', { freeTime: 2 }),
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
          soso('社長の似顔絵を、たのまれるようになった。', { work: 2 }),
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
          soso('先生のほうが、いちばん服をよごす。', { love: 1, freeTime: 1 }),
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
          soso('できあがりは、だれにも見せられない。', {
            siblings: 1,
            freeTime: 1,
          }),
        ),
      ),
    ],
  ),
  sequel(
    'cake-gave-letter-22',
    22,
    'cake-gave',
    '缶の中の手紙',
    'お菓子の缶から、5歳のころの手紙が出てきた。「ケーキをくれたひとへ。おとなになったら、たすけます」。',
    [
      option(
        'frame',
        path(
          '額に入れて、部屋にかざる',
          ['家族を近くに感じられそう'],
          { grows: 'craft' },
          good('遊びに来た人が、みんな笑顔になった。', {
            love: 2,
            siblings: 1,
          }),
          soso('額のほうが、手紙より高くついた。', { love: 2 }),
          soso('かざる向きを、しばらくまちがえていた。', {
            love: 1,
            freeTime: 1,
          }),
        ),
      ),
      option(
        'call',
        path(
          '「今、助けて」と電話する',
          ['きょうだい仲が深まりそう'],
          { grows: 'social' },
          good('引っ越しの手伝いに、朝いちばんで来てくれた。', {
            siblings: 2,
            freeTime: 1,
          }),
          soso('「時効だよ」と笑われた。', { siblings: 1, freeTime: 1 }),
          soso('電話が長くて、用件を忘れた。', { siblings: 2 }),
        ),
      ),
    ],
  ),
  sequel(
    'cake-gave-order-45',
    45,
    'cake-gave',
    '予約の名前',
    'ケーキ屋で名前を言うと、店の人が箱を出した。だれかが毎年、自分の名前で1つ予約していたらしい。',
    [
      option(
        'find',
        path(
          '予約した人を、こっそり探す',
          ['人とのつながりが増えそう'],
          { grows: 'study' },
          good('犯人は、きょうだいだった。40年分のお礼を言えた。', {
            siblings: 2,
            love: 1,
          }),
          soso('見つからないが、ケーキはおいしい。', { freeTime: 2 }),
          soso('店主は、知っているのに教えてくれない。', {
            love: 1,
            freeTime: 1,
          }),
        ),
      ),
      option(
        'pass',
        path(
          '次の子のために、1つ予約して帰る',
          ['だれかが喜びそう', '少しお金を使う'],
          { grows: 'social' },
          good('町じゅうに、予約の輪が広がった。', { love: 3, money: -1 }),
          soso('翌年、お礼の絵がとどいた。', { love: 2 }),
          soso('名前を書くところに、少し迷った。', { love: 2 }),
        ),
      ),
    ],
  ),
  sequel(
    'cake-drew-wall-22',
    22,
    'cake-drew',
    '白い壁',
    '新しい部屋の壁が、真っ白だった。5歳のころなら、もうケーキをかいている。',
    [
      option(
        'paint',
        path(
          '大家さんに頼んで、壁に描く',
          ['好きなことに夢中になれそう'],
          { grows: 'expression' },
          good('大家さんが、全部の部屋に頼みに来た。', {
            money: 2,
            freeTime: 1,
          }),
          soso('ケーキのつもりが、帽子に見える。', { freeTime: 2 }),
          soso('となりの部屋まで、はみ出した。', { freeTime: 1, love: 1 }),
        ),
      ),
      option(
        'friends',
        path(
          '友達を呼んで、寄せ書きにする',
          ['人とのつながりが増えそう'],
          { grows: 'social' },
          good('その中のひとりと、恋が始まった。', { love: 3 }),
          soso('知らない人の名前も、まじっていた。', { love: 1, freeTime: 1 }),
          soso('いちばん大きく書いたのは、大家さんだった。', { love: 2 }),
        ),
      ),
    ],
  ),
  sequel(
    'cake-drew-box-45',
    45,
    'cake-drew',
    '菓子箱の絵',
    '近所の菓子店が、箱の絵を頼みたいと言う。見本に渡されたのは、5歳の自分がかいたケーキの絵だった。',
    [
      option(
        'remake',
        path(
          '今の腕で、かきなおす',
          ['仕事が広がりそう'],
          { grows: 'craft', helpful: 'expression' },
          good('箱ほしさに、お客さんが並んだ。', { work: 2, money: 1 }),
          soso('店主は、昔の絵のほうを気に入っていた。', { work: 1, money: 1 }),
          soso('老眼で、いちごの数がふえた。', { work: 1, freeTime: 1 }),
        ),
      ),
      option(
        'keep',
        path(
          '5歳の絵のまま、使ってもらう',
          ['家族が喜びそう'],
          { grows: 'expression' },
          good('箱を見たきょうだいが、同じ日に集まった。', {
            siblings: 2,
            love: 1,
          }),
          soso('母が、箱を30個も買いしめた。', { love: 2 }),
          soso('5歳の自分に、著作権料を払いたい。', { love: 1, money: 1 }),
        ),
      ),
    ],
  ),
  sequel(
    'love-letter-45',
    45,
    'かなわなかった恋',
    '返事の続き',
    '昔、告白を断った人から、手紙が届いた。「あのときの言葉に、ずっと助けられていました」。',
    [
      option(
        'reply',
        path(
          '今度は、友達として返事を書く',
          ['人とのつながりが増えそう'],
          { grows: 'expression' },
          good('手紙のやりとりは、それから20年続いた。', {
            love: 2,
            freeTime: 1,
          }),
          soso('書き直しすぎて、切手を3枚もはりかえた。', { love: 1 }),
          soso('返事より、近況の写真のほうが長かった。', { love: 2 }),
        ),
      ),
      option(
        'song',
        path(
          'あのころの気持ちを、歌にする',
          ['好きなことに夢中になれそう', '仕事になるかも'],
          { grows: 'expression' },
          good('ラジオで流れて、知らない人が泣いた。', {
            work: 1,
            freeTime: 2,
          }),
          soso('きょうだいの前で歌ったら、全員が下を向いて笑っていた。', {
            siblings: 1,
            freeTime: 1,
          }),
          soso('さびだけは、とてもよくできた。', { freeTime: 2 }),
        ),
      ),
    ],
  ),
];
