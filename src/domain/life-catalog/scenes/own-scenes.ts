import type { Milestone } from '../../shared/types.ts';
import type { Scene } from '../types.ts';
import { bad, crisis, good, option, path, soso } from '../writing.ts';

const own = (
  id: string,
  milestone: Milestone,
  title: string,
  text: string,
  choices: Scene['choices'],
): Scene => ({ id, milestone, title, text, choices });

/** 1人ずつ違うものが届く場面。 */
export const ownScenes: readonly Scene[] = [
  own(
    'club-15',
    15,
    '部活の見学',
    '放課後の校庭と、音楽室と、理科室。どこからも、楽しそうな声が聞こえる。',
    [
      option(
        'sports',
        path(
          '運動部に入る',
          ['体が丈夫になりそう', '仲間ができそう'],
          {
            keepsake: { name: '運動部のボール', picture: 'ball' },
            grows: 'body',
          },
          good('最後の大会で、決勝の点を決めた。', { freeTime: 2, love: 1 }),
          soso('3年間、応援の声がいちばん大きかった。', { freeTime: 2 }),
          soso('補欠だったが、用具には一番くわしくなった。', {
            freeTime: 1,
            work: 1,
          }),
        ),
      ),
      option(
        'band',
        path(
          '軽音部で、バンドを組む',
          ['自分の時間を楽しめそう'],
          {
            keepsake: { name: '弦の切れたギター', picture: 'guitar' },
            grows: 'expression',
          },
          good('文化祭で、アンコールが3回かかった。', { freeTime: 3 }),
          soso('ギターの弦を、本番で切った。', { freeTime: 2 }),
          bad('解散した理由は、おやつのことだった。', { freeTime: 1 }),
        ),
      ),
      option(
        'science',
        path(
          '理科部で、星を観察する',
          ['学びが深まりそう'],
          {
            keepsake: { name: '理科部の望遠鏡', picture: 'telescope' },
            grows: 'study',
          },
          good('小さな発見が、新聞にのった。', { work: 3 }),
          soso('冬の屋上で、カップめんを食べた。', { work: 1, freeTime: 1 }),
          soso('実験のにおいが、制服から取れない。', { work: 2 }),
        ),
      ),
    ],
  ),
  own(
    'council-15',
    15,
    '生徒会長は、だれだ',
    '立候補の紙が、朝から机に置いてある。置いたのは、クラス全員らしい。',
    [
      option(
        'run',
        path(
          '立候補する',
          ['人をまとめる力がつきそう', '忙しくなりそう'],
          {
            keepsake: { name: '立候補のたすき', picture: 'trophy' },
            grows: 'social',
          },
          good('公約の「昼休み5分延長」を、本当に実現した。', {
            work: 2,
            love: 1,
          }),
          soso('3票差で負けたが、友達が増えた。', { love: 2 }),
          soso('当選したが、書類の山にうもれた。', { work: 2 }),
        ),
      ),
      option(
        'support',
        path(
          '応援ポスターを作る',
          ['表現が得意になりそう'],
          {
            keepsake: { name: '応援ポスター', picture: 'drawing' },
            grows: 'expression',
          },
          good('ポスターのほうが、有名になった。', { work: 1, freeTime: 1 }),
          soso('似顔絵を怒られ、かきなおした。', { freeTime: 1, love: 1 }),
          soso('のりの付けすぎで、ポスターがはがれなくなった。', {
            freeTime: 2,
          }),
        ),
      ),
      option(
        'pass',
        path(
          'アルバイトを優先する',
          ['お金がたまりそう'],
          { grows: 'body' },
          good('店長に、店の鍵を任された。', { money: 2, work: 1 }),
          soso('まかないで、背が3センチのびた。', { money: 2 }),
          soso('レジの打ち方だけは、だれよりも早い。', { money: 1, work: 1 }),
        ),
      ),
    ],
  ),
  own(
    'workshop-15',
    15,
    '物置の古い機械',
    '物置の奥で、祖父の古い機械を見つけた。さびているが、まだ動きそうだ。',
    [
      option(
        'fix',
        path(
          '自分の手で直す',
          ['ものづくりが得意になりそう'],
          {
            keepsake: { name: '祖父の機械の部品', picture: 'tool' },
            grows: 'craft',
          },
          good('動いた瞬間、祖母が泣いた。', { work: 1, love: 2 }),
          soso('部品が3つ、余った。でも動く。', { work: 1, freeTime: 1 }),
          soso('音は鳴った。何の機械かは、わからない。', { work: 2 }),
        ),
      ),
      option(
        'sell',
        path(
          'きれいにして、売りに行く',
          ['お金になりそう'],
          { grows: 'social', helpful: 'study' },
          good('探していた人が、高く買ってくれた。', { money: 3 }),
          soso('昼ごはん代になった。', { money: 1, freeTime: 1 }),
          soso('売るのがおしくなって、持って帰ってきた。', {
            money: 1,
            love: 1,
          }),
        ),
      ),
      option(
        'ask',
        path(
          'きょうだいを呼んで、一緒にいじる',
          ['きょうだい仲が深まりそう'],
          { grows: 'craft', helpful: 'social' },
          good('物置が、みんなの秘密基地になった。', {
            siblings: 2,
            freeTime: 1,
          }),
          soso('全員、油で真っ黒になって怒られた。', { siblings: 2 }),
          soso('直すより、しゃべる時間のほうが長かった。', {
            siblings: 1,
            freeTime: 1,
          }),
        ),
      ),
    ],
  ),
  own(
    'first-job-22',
    22,
    'はじめての大仕事',
    '入って半年。急に休んだ先輩の代わりに、大事な仕事を任された。',
    [
      option(
        'alone',
        path(
          '徹夜で、ひとりでやりとげる',
          ['認められそう', 'つかれそう'],
          {
            keepsake: { name: 'はじめての名刺', picture: 'letter' },
            grows: 'study',
          },
          good('「次も頼む」と、肩をたたかれた。', { work: 3, freeTime: -1 }),
          soso('朝焼けが、きれいだった。', { work: 2, freeTime: -1 }),
          crisis(
            '大事なところを、大きくまちがえた。',
            'work',
            '大きな失敗で、責任を問われた',
          ),
        ),
      ),
      option(
        'together',
        path(
          'まわりに頭を下げて、手伝ってもらう',
          ['仲間ができそう'],
          { grows: 'social' },
          good('打ち上げで、全員が肩を組んだ。', { work: 1, love: 2 }),
          soso('お礼のお菓子代が、高くついた。', {
            work: 2,
            love: 1,
            money: -1,
          }),
          soso('頭を下げすぎて、床の模様を覚えた。', { work: 1, love: 1 }),
        ),
      ),
      option(
        'invent',
        path(
          '楽にできる道具を作る',
          ['ものづくりが役立ちそう'],
          {
            keepsake: { name: '手作りの道具', picture: 'tool' },
            grows: 'craft',
          },
          good('その道具が、会社じゅうに広まった。', { work: 2, money: 1 }),
          soso('作るのに、仕事より時間がかかった。', { work: 1, freeTime: 1 }),
          soso('道具の名前が、自分のあだ名になった。', { work: 2 }),
        ),
        { requires: { skill: 'craft', level: 2 } },
      ),
    ],
  ),
  own(
    'one-room-22',
    22,
    '六畳ひとま',
    'はじめての一人暮らし。段ボールの机で、これからのことを考えた。',
    [
      option(
        'save',
        path(
          'とにかく、お金をためる',
          ['お金がたまりそう', 'がまんが続きそう'],
          {
            keepsake: { name: '重たい貯金箱', picture: 'box' },
            grows: 'study',
          },
          good('はじめた投資が、うまくいった。', { money: 3 }),
          soso('もやし料理が、30種類になった。', { money: 2 }),
          soso('貯金の目標額を、壁に書きすぎて眠れない。', { money: 2 }),
        ),
      ),
      option(
        'friends',
        path(
          '毎週、だれかを呼んでごはんにする',
          ['人とのつながりが増えそう'],
          { grows: 'social' },
          good('六畳に12人。床が、少したわんだ。', { love: 3 }),
          soso('カレーばかりだと、文句を言われた。', { love: 2 }),
          soso('皿洗いは、いつも自分の番だった。', { love: 2 }),
        ),
      ),
      option(
        'stage',
        path(
          '夜の小さな舞台に立つ',
          ['自分の時間が充実しそう'],
          {
            keepsake: { name: '舞台の帽子', picture: 'hat' },
            grows: 'expression',
          },
          good('客席は10人。全員が立ち上がった。', { freeTime: 3 }),
          soso('客席に、きょうだいしかいなかった。', {
            freeTime: 1,
            siblings: 1,
          }),
          soso('せりふより先に、大家さんが来た。', { freeTime: 2 }),
        ),
      ),
    ],
  ),
  own(
    'travel-22',
    22,
    '片道のきっぷ',
    '掲示板に「住み込み募集、島の牧場」の紙。電話番号のところだけ、やぶられずに残っている。',
    [
      option(
        'go',
        path(
          '荷物ひとつで、行ってみる',
          ['体が丈夫になりそう', '何が起きるかわからない'],
          { keepsake: { name: '旅のかばん', picture: 'bag' }, grows: 'body' },
          good('島の人に、家族のように迎えられた。', { love: 2, freeTime: 1 }),
          soso('牛に、3回けられた。', { freeTime: 2 }),
          crisis('船が欠航し、帰りのお金がつきた。', 'money', '島から帰れない'),
        ),
      ),
      option(
        'photo',
        path(
          '旅をしながら、写真をとる',
          ['表現が得意になりそう', 'お金が減りそう'],
          {
            keepsake: { name: '旅の写真', picture: 'photo' },
            grows: 'expression',
          },
          good('1枚の写真が、雑誌の表紙になった。', {
            work: 2,
            freeTime: 2,
            money: -1,
          }),
          soso('ピンぼけの写真ほど、なつかしい。', { freeTime: 2 }),
          soso('写真の半分は、道ばたの猫だった。', { freeTime: 2 }),
        ),
      ),
      option(
        'stay',
        path(
          '今の仕事を、もう少し続ける',
          ['仕事が安定しそう'],
          { grows: 'craft' },
          good('腕を見こまれ、給料が上がった。', { work: 1, money: 2 }),
          soso('帰り道、いつも海の方角を見る。', { work: 1, money: 1 }),
          soso('仕事の引き出しに、地図を入れている。', { money: 2 }),
        ),
      ),
    ],
  ),
  own(
    'gamble-45',
    45,
    '人生、もう一勝負',
    '「一緒に会社を始めないか」。昔の仲間が、20年ぶりに訪ねてきた。',
    [
      option(
        'invest',
        path(
          '貯金をはたいて、参加する',
          ['大きく成功するかも', 'お金を失うかも'],
          {
            keepsake: { name: '夢の一覧の手帳', picture: 'book' },
            grows: 'social',
            helpful: 'study',
          },
          good('3年目に、大きな会社と並んだ。', { work: 3, money: 2 }),
          soso('もうけは少ないが、毎日が文化祭だ。', { work: 2, freeTime: 1 }),
          crisis(
            '仲間が、借金を残して消えた。',
            'money',
            '借金を背負ってしまった',
          ),
        ),
      ),
      option(
        'advise',
        path(
          '週に一度、相談にのる',
          ['人とのつながりが増えそう'],
          { grows: 'social' },
          good('相談料のかわりに、毎週うまい酒が届く。', {
            love: 2,
            money: 1,
          }),
          soso('相談の半分は、腰痛の話だった。', { love: 2 }),
          soso('相談のたびに、昔話で終電になる。', { love: 1, freeTime: 1 }),
        ),
      ),
      option(
        'decline',
        path(
          '断って、家族と過ごす',
          ['家庭が温かくなりそう'],
          { grows: 'body' },
          good('日曜のキャッチボールが、習慣になった。', {
            love: 2,
            freeTime: 1,
          }),
          soso('ときどき、もしもを考える。', { love: 1 }),
          crisis(
            '家族の看病で、休む間もなくなった。',
            'freeTime',
            '看病でたおれそうだ',
          ),
        ),
      ),
    ],
  ),
  own(
    'body-45',
    45,
    '体からの手紙',
    '朝、起き上がれなかった。医者は「少し休みなさい」とだけ言った。',
    [
      option(
        'rest',
        path(
          '思いきって、半年休む',
          ['自分の時間がとれそう', '収入が減りそう'],
          {
            keepsake: { name: '休みの日の植木', picture: 'plant' },
            grows: 'expression',
            helpful: 'body',
          },
          good('休みの間に書いた物語が、本になった。', {
            freeTime: 3,
            money: -1,
          }),
          soso('昼の公園に、友達ができた。', {
            freeTime: 2,
            love: 1,
            money: -1,
          }),
          soso('休み方がわからず、家じゅうをみがいた。', { freeTime: 2 }),
        ),
      ),
      option(
        'push',
        path(
          '休まずに、働き続ける',
          ['お金はかせげそう', '体が心配'],
          { grows: 'study', helpful: 'body' },
          good('なんとか乗りきり、昇進した。', { work: 2, money: 2 }),
          crisis('ついに、長い入院になった。', 'work', '長く働けなくなった'),
          soso('薬の名前に、やけにくわしくなった。', { work: 1, money: 1 }),
        ),
      ),
      option(
        'family',
        path(
          'きょうだいの家に、しばらく泊まる',
          ['きょうだい仲が深まりそう'],
          { grows: 'social' },
          good('布団を並べて、5歳のころの話をした。', {
            siblings: 2,
            freeTime: 1,
          }),
          soso('いびきがうるさくて、3日で帰った。', { siblings: 1 }),
          soso('朝ごはんの味つけで、5歳のころのけんかをした。', {
            siblings: 1,
            love: 1,
          }),
        ),
      ),
    ],
  ),
  own(
    'town-45',
    45,
    '商店街の灯',
    '通りの店が、また一つ閉まった。「なんとかならないか」と、町の人が集まった。',
    [
      option(
        'lead',
        path(
          '先頭に立って、祭りを復活させる',
          ['仕事が広がりそう', '忙しくなりそう'],
          { grows: 'social' },
          good('20年ぶりのみこしに、町じゅうが集まった。', {
            work: 2,
            love: 1,
          }),
          soso('雨だったが、だれも帰らなかった。', { love: 2 }),
          crisis(
            '祭りの赤字を、ひとりでかぶった。',
            'money',
            '祭りの赤字がある',
          ),
        ),
      ),
      option(
        'make',
        path(
          '空き店舗を、工房に変える',
          ['ものづくりが役立ちそう'],
          { keepsake: { name: '工房の看板', picture: 'tool' }, grows: 'craft' },
          good('若い職人が、3人も引っ越してきた。', { work: 3 }),
          soso('看板のねこが、いちばんの人気だ。', { work: 1, freeTime: 1 }),
          soso('最初の作品は、店のドアの取っ手だった。', { work: 2 }),
        ),
      ),
      option(
        'record',
        path(
          '町の昔の写真を、集めて残す',
          ['自分の時間が充実しそう'],
          {
            keepsake: { name: '町の昔の写真', picture: 'photo' },
            grows: 'expression',
          },
          good('写真展が、遠くの街でも開かれた。', { freeTime: 2, work: 1 }),
          soso('若いころの父が、写っていた。', { freeTime: 1, love: 1 }),
          soso('写真の持ち主さがしで、町を3周した。', { love: 2 }),
        ),
      ),
    ],
  ),
  own(
    'attic-45',
    45,
    '捨てられない箱',
    '押し入れの奥から、若いころの夢がつまった箱が出てきた。ほこりは、20年分ある。',
    [
      option(
        'again',
        path(
          'もう一度、始めてみる',
          ['自分の時間が充実しそう', 'お金を使いそう'],
          {
            keepsake: { name: 'よみがえったギター', picture: 'guitar' },
            grows: 'expression',
            helpful: 'expression',
          },
          good('若い仲間に、師匠と呼ばれ始めた。', { freeTime: 3 }),
          soso('道具をそろえただけで、満足した。', { freeTime: 2, money: -1 }),
          soso('体が覚えていた。息は、続かなかった。', { freeTime: 2 }),
        ),
      ),
      option(
        'sell',
        path(
          '値打ちのある物を、売ってみる',
          ['お金になりそう'],
          { grows: 'study', helpful: 'study' },
          good('古い1冊に、驚く値がついた。', { money: 3 }),
          soso('夕飯が、一品ふえた。', { money: 1, love: 1 }),
          soso('売れたのは、本より本棚のほうだった。', { money: 2 }),
        ),
      ),
      option(
        'hand',
        path(
          '家族に、昔の話を聞かせる',
          ['家庭が温かくなりそう'],
          { grows: 'social' },
          good('その晩から、夢の続きを一緒に考えている。', {
            love: 2,
            freeTime: 1,
          }),
          soso('3回目の話だと、言われた。', { love: 1, siblings: 1 }),
          crisis('箱を運んで、腰を痛めた。', 'freeTime', '腰が痛くて動けない'),
        ),
      ),
    ],
  ),
];
