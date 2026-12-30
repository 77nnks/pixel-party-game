import { openDialog } from '../dialog.ts';
import { display } from '../display.ts';
import { el } from '../dom.ts';
import { createStage, type Setting } from '../game/stage.ts';
import { button } from '../parts.ts';
import type { Trio } from './opening.ts';
import { castOf, type Cut, CUTS } from './opening-cuts.ts';

interface Guide {
  readonly title: string;
  readonly lines: readonly string[];
  readonly age: Cut['age'];
}

const GUIDES: readonly Guide[] = [
  {
    title: 'いちばん幸せな人生をめざす',
    lines: [
      '同じ日に生まれたきょうだいのひとりになって、5歳から65歳までを生きます。',
      '進む道はちがっても、家族はずっといっしょです。',
    ],
    age: 5,
  },
  {
    title: '進路と、行き先を決める',
    lines: [
      '節目の始めに、進路を決めます。子どものころは伸ばしたい得意を、18歳からは夢を選びます。仕事によって、お給料も変わります。',
      '自分の番が来たら、サイコロを振り、出た目の数だけ、地図の道を1マスずつ選んで進みます。矢印キーでも、地図を押しても動けます。止まったマスで、出来事やアイテム、お金などが待っています。',
      '「あの日の続き」は、前に選んだことの続きで、通るときにも止まれます。きょうだいと同じマスに止まると、仲が深まります。',
    ],
    age: 10,
  },
  {
    title: '起きたことに、どうするかを選ぶ',
    lines: [
      '選んだことで得意が育ちます。▲は伸びそうなこと、▼は代わりに下がりそうなことです。',
      '「堅実に」なら失敗しません。「全力で」なら、成功すれば大きく上がり、失敗すると下がります。',
      '家のお金や応援には限りがあります。望みが重なったら、ゆずるか、ミニゲームで決めます。',
    ],
    age: 18,
  },
  {
    title: '幸せ点と、夢で競う',
    lines: [
      '仕事、お金、恋愛と家族、きょうだい仲、自分の時間が、幸せ点になります。',
      '今の点と順位は、いつも右に出ます。節目の終わりには、順位の発表があります。',
      '進路を選ぶと、地図に目的地が立ちます。着いたら試練のミニゲーム。成功するたびに夢が進み、点が増えます。',
    ],
    age: 65,
  },
  {
    title: 'ピンチには、きょうだいを頼る',
    lines: [
      '悪い結果や全力の失敗のときは、きょうだいに頼るか、自分で立て直すか、受け入れるかを選びます。',
      '助けてもらうと恩が残り、次は相手から頼られるかもしれません。断られることもあります。',
    ],
    age: 30,
  },
  {
    title: '大事件では、力を合わせるか、抜け駆けか',
    lines: [
      '前ぶれなく、全員を巻き込む大事件が起きます。力を合わせるか、抜け駆けするかを、こっそり選びます。',
      '半分以上が力を合わせればうまくいき、抜け駆けした人はもっと得をします。足りないと、全員が損をします。',
    ],
    age: 15,
  },
  {
    title: 'きょうだいの番にも、手を出す',
    lines: [
      'きょうだいが何を選ぶかを読んで、当たれば仲が深まります。',
      'アイテムは、節目ごとと、アイテムマスでもらえます。サイコロを2つ振ったり、きょうだいと場所を入れ替えたり、結果に便乗したりできます。3つまで持てます。',
    ],
    age: 15,
  },
  {
    title: '友達と、2〜4人で遊ぶ',
    lines: [
      'ひとりが「友達と遊ぶ」で部屋を作り、合言葉か招待のリンクを送ります。全員が準備できたら始めます。',
      'それぞれのPCかタブレットを、横向きにして使います。友達がいないときは「ひとりで遊ぶ」で、コンピューターのきょうだいと遊べます。',
    ],
    age: 10,
  },
];

/** 遊び方を、1枚ずつ見せる。 */
export function openGuide(from: HTMLElement, avatars: Trio): void {
  const stage = createStage(display.isCalm);
  const dialog = openDialog(from, 'guide', '遊び方', stage.stop);
  const page = el('div', { className: 'page', role: 'status' });
  const count = el('span', { className: 'count' });
  let at = 0;
  const go = (step: number) => {
    at += step;
    if (at >= GUIDES.length) dialog.close();
    else paint();
  };
  const back = button('前へ', () => go(-1));
  const next = button('次へ', () => go(1), 'primary');
  const leave = button('閉じる', () => dialog.close());
  const paint = () => {
    const guide = GUIDES[at];
    const cut = CUTS.find(({ age }) => age === guide?.age);
    if (!guide || !cut) return;
    const { place, season, night, prop } = cut;
    const setting: Setting = {
      place,
      season,
      night,
      prop,
      // 歩いて画面の外へ出る人も、絵の中に並べる。
      actors: castOf(cut, avatars).map((actor) => ({
        ...actor,
        x: Math.min(146, Math.max(46, actor.x)),
      })),
    };
    stage.show(setting, guide.title);
    page.replaceChildren(
      el('h2', {}, guide.title),
      ...guide.lines.map((line) => el('p', {}, line)),
    );
    count.textContent = `${at + 1} / ${GUIDES.length}`;
    back.disabled = at === 0;
    leave.hidden = at === GUIDES.length - 1;
    next.textContent = at === GUIDES.length - 1 ? '閉じる' : '次へ';
  };
  dialog.append(
    stage.canvas,
    page,
    el('div', { className: 'row' }, count, leave, back, next),
  );
  paint();
  next.focus();
}
