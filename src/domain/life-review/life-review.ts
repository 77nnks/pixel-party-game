import { CHILDHOODS, ENDINGS, FEATS } from './nicknames.ts';
import type { LifeRecord } from '../match/match-state.ts';
import type { SiblingId } from '../shared/types.ts';
import type { Axes } from '../life-catalog/choice-marks.ts';
import { countAxes } from './axes.ts';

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

// 仮。最初と最後に加え、間にある恩返しか最初のきょうだいとの選択、なければ中ほどを残す。
function highlights(records: readonly LifeRecord[]) {
  if (records.length <= 3) return records;
  // 昔の恩を返したことは、ほかのやりとりより先に選ぶ。
  let social = records.findIndex((r) => r.type === 'helped' && r.owed);
  if (social < 0)
    social = records.findIndex(
      (r) =>
        r.type === 'yielded' || r.type === 'helped' || r.type === 'refused',
    );
  // 家の力を使った人がいないと、最初からゆずった選択には yielded が付かない。
  if (social < 0) {
    social = records.findIndex(
      (r) => r.type === 'chose' && r.choiceId === 'give',
    );
  }
  // きょうだいとのやりとりがなければ、いちばん進んだ試練を残す。
  if (social < 0) social = records.findLastIndex((r) => r.type === 'tried');
  const middle =
    social > 0 && social < records.length - 1
      ? social
      : Math.floor(records.length / 2);
  return records.filter(
    (_, i) => i === 0 || i === middle || i === records.length - 1,
  );
}

type Choice = Extract<LifeRecord, { type: 'chose' }>;

function nickname(choices: readonly Choice[], used: Set<string>) {
  // どの話が名前になるかは、一生の選び方で決まる。同じ選び方なら同じ名前になる。
  const starts = choices
    .flatMap(({ tone, sceneId, choiceId }) => [
      CHILDHOODS[sceneId]?.[choiceId],
      tone === 'good' ? FEATS[sceneId] : undefined,
    ])
    .filter((each) => each !== undefined);
  const mix = [...choices.map(({ choiceId }) => choiceId).join('-')].reduce(
    (sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 1009,
    0,
  );
  const start = starts[mix % starts.length];
  const finish = choices
    .map(({ sceneId, choiceId, tone }) => ENDINGS[sceneId]?.[choiceId]?.[tone])
    .findLast((each) => each !== undefined);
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
        r.type !== 'recovered' &&
        r.type !== 'contested' &&
        r.type !== 'upheaval' &&
        r.type !== 'loved' &&
        r.type !== 'landed' &&
        r.type !== 'headed' &&
        (r.type !== 'tried' || (r.succeeded && !r.encore)),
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
