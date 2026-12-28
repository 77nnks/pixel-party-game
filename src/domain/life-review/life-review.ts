import type { LifeRecord } from '../match/match-state.ts';
import type { SiblingId } from '../shared/types.ts';
import { countAxes, type Axes } from './axes.ts';

export interface LifeReview {
  readonly sibling: SiblingId;
  readonly highlights: readonly LifeRecord[];
  readonly type: {
    readonly id: string;
    readonly name: string;
    readonly description: string;
  };
  readonly nickname: string;
}

type TypeId = `${Axes[0]}・${Axes[1]}・${Axes[2]}`;
const types: Record<TypeId, readonly [string, string]> = {
  '飛び込む・自分の夢・気持ち': [
    '風のり飛行士',
    '胸が弾むほうへ、夢をのせて飛び立ちました。',
  ],
  '飛び込む・自分の夢・理屈': [
    '明日の発明家',
    '夢を形にする方法を考えて、さっそく試してきました。',
  ],
  '飛び込む・まわりの人・気持ち': [
    'お祭りの火付け役',
    'みんなの笑顔が見たくて、真っ先に声を上げました。',
  ],
  '飛び込む・まわりの人・理屈': [
    '橋をかける人',
    'みんなが渡れる道を考えて、最初の一歩を踏み出しました。',
  ],
  '見きわめる・自分の夢・気持ち': [
    '星待ちの詩人',
    '心に浮かんだ夢を、じっくりと温めてきました。',
  ],
  '見きわめる・自分の夢・理屈': [
    '夢の地図職人',
    '行きたい場所までの道を、一つずつ確かめてきました。',
  ],
  '見きわめる・まわりの人・気持ち': [
    'ひだまりの聞き手',
    'そばにいる人の気持ちに、ゆっくり耳を傾けました。',
  ],
  '見きわめる・まわりの人・理屈': [
    'みんなの庭師',
    '一人ひとりに合う育て方を考え、みんなの庭を整えました。',
  ],
};

export function lifeType([path, value, decision]: Axes): LifeReview['type'] {
  const id: TypeId = `${path}・${value}・${decision}`;
  const [name, description] = types[id];
  return {
    id,
    name,
    description: description + ' 今回の選択から生まれた、遊びの診断です。',
  };
}

// 仮。最初と最後に加え、間にある最初のきょうだいとの選択、なければ中ほどを残す。
function highlights(records: readonly LifeRecord[]) {
  if (records.length <= 3) return records;
  let social = records.findIndex(
    (r) => r.type === 'yielded' || r.type === 'helped' || r.type === 'refused',
  );
  // 家の力を使った人がいないと、最初からゆずった選択には yielded が付かない。
  if (social < 0) {
    social = records.findIndex(
      (r) => r.type === 'chose' && r.choiceId === 'give',
    );
  }
  const middle =
    social > 0 && social < records.length - 1
      ? social
      : Math.floor(records.length / 2);
  return records.filter(
    (_, i) => i === 0 || i === middle || i === records.length - 1,
  );
}

type Choice = Extract<LifeRecord, { type: 'chose' }>;

// 全員に届く5歳の選択と65歳の「その後」を組み合わせる（仮）。
const childhood: Readonly<Record<string, string>> = {
  draw: 'ケーキ絵師',
  give: 'ケーキの天使',
  want: 'ケーキ志願者',
};
/** 15〜45歳の出来事がうまくいったときの、もう1つの顔（仮）。6文字以内。 */
const episodes: Readonly<Record<string, string>> = {
  'club-15': '放課後の星',
  'council-15': '生徒会の風',
  'workshop-15': '物置の発明家',
  'cake-gave-15': '半分この達人',
  'cake-ate-15': '借りを返す人',
  'cake-drew-15': '台所の画家',
  'first-job-22': '徹夜の勇者',
  'one-room-22': '六畳の主',
  'travel-22': '片道の旅人',
  'cake-gave-22': 'ゆずり名人',
  'cake-ate-22': '味の探検家',
  'cake-drew-22': '真夜中の画家',
  'cake-gave-letter-22': '缶の手紙番',
  'cake-drew-wall-22': '白壁の画家',
  'gamble-45': '大勝負の主',
  'body-45': '健康の番人',
  'town-45': '商店街の灯',
  'attic-45': '宝箱の番人',
  'cake-gave-45': 'いちご農家',
  'love-letter-45': '手紙の名人',
  'cake-ate-45': '朝の散歩王',
  'cake-drew-45': '絵の先生',
  'cake-gave-order-45': '予約の魔法',
  'cake-drew-box-45': '菓子箱の画家',
};
const reunion: Readonly<
  Record<string, Readonly<Partial<Record<Choice['tone'], string>>>>
> = {
  cook: { good: 'おかわり亭', soso: '味つけ合戦' },
  teach: { good: 'のれん伝説', soso: '長話劇場' },
  trip: { good: '旅はがき', soso: '寄り道絶景' },
  album: { good: '爆笑写真集', soso: '豆粒文字集' },
};

function nickname(choices: readonly Choice[], used: Set<string>) {
  const cake = choices.find((c) => c.sceneId === 'cake-5');
  const end = choices.find((c) => c.sceneId === 'reunion-65');
  // どの話が名前になるかは、一生の選び方で決まる。同じ選び方なら同じ名前になる。
  const starts = [
    cake && childhood[cake.choiceId],
    ...choices.flatMap(({ tone, sceneId }) =>
      tone === 'good' ? [episodes[sceneId]] : [],
    ),
  ].filter((each) => each !== undefined);
  const mix = [...choices.map(({ choiceId }) => choiceId).join('-')].reduce(
    (sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 1009,
    0,
  );
  const start = starts[mix % starts.length];
  const finish = end && reunion[end.choiceId]?.[end.tone];
  const base =
    start && finish ? start + 'の' + finish : start || finish || '物語の主役';
  let name = base;
  for (let n = 2; used.has(name); n++) name = base + n + '号';
  used.add(name);
  return name;
}

export function reviewLives(
  records: readonly LifeRecord[],
  siblings: readonly SiblingId[],
  /** おまかせで選んだ場面。タイプの判定には、できるだけ使わない。 */
  entrusted: readonly {
    readonly sibling: SiblingId;
    readonly sceneId: string;
  }[] = [],
): readonly LifeReview[] {
  const used = new Set<string>();
  return siblings.map((sibling) => {
    const own = records.filter(
      (r) =>
        r.sibling === sibling &&
        r.type !== 'gambled' &&
        r.type !== 'recovered' &&
        r.type !== 'contested' &&
        r.type !== 'loved',
    );
    const choices = own.filter((r) => r.type === 'chose');
    return {
      sibling,
      highlights: highlights(own),
      type: lifeType(
        countAxes(
          choices.map((choice) => ({
            ...choice,
            manual: !entrusted.some(
              (each) =>
                each.sibling === sibling && each.sceneId === choice.sceneId,
            ),
          })),
        ),
      ),
      nickname: nickname(choices, used),
    };
  });
}
