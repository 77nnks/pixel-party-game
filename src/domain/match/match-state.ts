import type {
  Aftermath,
  LifeCatalog,
  LifeLength,
  LifePillar,
  LifePillars,
  Skill,
  Skills,
  SquareKind,
} from '../life-catalog/types.ts';
import type { Contest } from '../minigame/contest.ts';
import type { Bond, LoveChoice } from '../romance/bond.ts';
import type { Milestone, Random, SiblingId } from '../shared/types.ts';
import type { Card, Play, WalkPlay } from './cards.ts';
import type { Effort, Wheel } from './effort.ts';
import type { Spot } from './spots.ts';

export interface MatchContext {
  readonly catalog: LifeCatalog;
  readonly random: Random;
}

export interface Sibling {
  readonly id: SiblingId;
  readonly name: string;
  readonly goalCandidates: readonly string[];
  readonly goalId: string | null;
  readonly skills: Skills;
  readonly pillars: LifePillars;
  /** 今の節目でがんばっている柱。まだ決めたことがなければnull。仕様027。 */
  readonly focus: LifePillar | null;
  readonly memories: readonly string[];
  /** 持っているアイテム。本人だけに見せる。 */
  readonly hand: readonly Card[];
  /** 今の縁。ひとりなら、出会う前だけnull。 */
  readonly bond: Bond | null;
  /** 友達に戻ったか、告白がうまくいかなかった人。 */
  readonly pastLoves: readonly string[];
}

export interface Gratitude {
  /** ゆずった人。 */
  readonly giver: SiblingId;
  /** 恩を受けた人。 */
  readonly receiver: SiblingId;
  readonly milestone: Milestone;
  readonly status: 'open' | 'repaid' | 'refused';
}

/** 悪い結果か、全力の失敗。きょうだいに助けを頼める。仕様026。 */
export interface Trouble {
  readonly sceneId: string;
  readonly text: string;
  readonly pillar: LifePillar;
}

/** 起きた順に積み重ねる記録。後から書き換えない。 */
export type LifeRecord = {
  readonly milestone: Milestone;
  readonly sibling: SiblingId;
} & (
  | {
      readonly type: 'chose';
      readonly sceneId: string;
      readonly choiceId: string;
      /** 実際に進んだ道。家の力を使えなかったときは、別の道になる。 */
      readonly path: string;
      readonly tone: Aftermath['tone'];
      readonly text: string;
      readonly support: 'used' | 'missed' | 'none';
      /** なければ、堅実に進んだ。 */
      readonly effort?: Effort;
      /** 全力で挑んで、うまくいかなかった。 */
      readonly failed?: true;
      /** 結果の決まり方。どう転んでも同じなら入らない。 */
      readonly wheel?: Wheel;
      /** 今年がんばることに決めた柱が、伸びた。 */
      readonly focused?: true;
      /** この結果に使われた、アイテム。使った順に並ぶ。 */
      readonly plays?: readonly Played[];
      /** 1人の番で、ほかの人が読んだこと。 */
      readonly read?: {
        readonly hits: readonly SiblingId[];
        readonly misses: readonly SiblingId[];
      };
      /** 上限や下限を反映した、実際の変化。本人だけに見せる。 */
      readonly changes?: {
        readonly pillars: Partial<Readonly<Record<LifePillar, number>>>;
        readonly skills: readonly Skill[];
        /** 最後の節目で、いちばん苦しいところから立ち上がった。 */
        readonly sprang?: true;
      };
    }
  /** 全員がゆずり合って、だれも使わなかったときは、相手がいない。 */
  | { readonly type: 'yielded'; readonly to: readonly SiblingId[] }
  | {
      readonly type: 'helped' | 'refused';
      readonly to: SiblingId;
      readonly owed: boolean;
      /** お金も自分の時間もなく、断るしかなかった。本人だけに見せる。 */
      readonly forced?: true;
    }
  | {
      readonly type: 'recovered';
      /** selfは、自分で立て直したこと。 */
      readonly by: SiblingId | 'outsider' | 'self';
      readonly sceneId: string;
      /** 実際に動いた柱。本人だけに見せる。 */
      readonly changes?: Partial<Readonly<Record<LifePillar, number>>>;
    }
  /** すごろくで進んで、止まったこと。仕様032。 */
  | {
      readonly type: 'landed';
      readonly square: number;
      readonly kind: SquareKind;
      readonly roll: number;
      /** 進む前の、アイテム。 */
      readonly used?: WalkPlay;
      /** 同じマスで会った、きょうだい。 */
      readonly met: readonly SiblingId[];
      /** ハプニングで起きたこと。 */
      readonly text?: string;
      readonly lucky?: boolean;
      /** もらったアイテム。本人だけに見せる。 */
      readonly card?: Card;
      /** 上限や下限を反映した、実際の変化。本人だけに見せる。 */
      readonly changes?: {
        readonly pillars: Partial<Readonly<Record<LifePillar, number>>>;
        readonly skills: readonly Skill[];
      };
    }
  /** 恋の場面で起きたこと。 */
  | {
      readonly type: 'loved';
      readonly character: string;
      readonly choice: LoveChoice;
      /** 告白がうまくいかなかった。 */
      readonly refused?: true;
      readonly cheeredBy: readonly SiblingId[];
      readonly text: string;
    }
  /** ミニゲームの順位。siblingは1位の人。 */
  | {
      readonly type: 'contested';
      readonly occasion: Occasion;
      readonly topic: string;
      readonly ranking: readonly {
        readonly id: SiblingId;
        readonly score: number;
        readonly replayScore?: number;
      }[];
    }
  /** 全員を巻き込んだ大事件。siblingは、並び順の最初の人。 */
  | {
      readonly type: 'upheaval';
      readonly upheavalId: string;
      readonly sides: Readonly<Record<SiblingId, Side>>;
      readonly succeeded: boolean;
      /** 上限や下限を反映した、実際の変化。本人の分だけを見せる。 */
      readonly changes: Readonly<
        Record<SiblingId, Partial<Readonly<Record<LifePillar, number>>>>
      >;
    }
);

/** 大事件での選び方。力を合わせるか、抜け駆けするか。仕様030。 */
export type Side = 'join' | 'slip';

/** いつ、どの大事件が起きるか。起きるまで、だれにも見せない。 */
export interface PlannedUpheaval {
  readonly age: Milestone;
  readonly id: string;
}

export interface Played {
  readonly by: SiblingId;
  readonly card: Card;
  /** 効いたか。便乗は、一緒に下がったときもfalse。 */
  readonly worked: boolean;
  /** 動いた柱と、使った人にとっての量。関わった2人だけに見せる。 */
  readonly pillar?: LifePillar;
  readonly amount?: number;
}

/** ミニゲームをする理由。望みが重なった勝負か、家族の行事か。 */
export type Occasion = 'showdown' | 'family';

export type Reconsideration = 'compete' | 'yield';
export type Answer = 'help' | 'refuse';

export interface HelpRequest {
  readonly from: SiblingId;
  readonly to: SiblingId;
  readonly answer?: Answer;
  /** 答えたときに、助ける余裕が残っていなかった。 */
  readonly forced?: true;
}

type BySibling<T> = Readonly<Record<SiblingId, T>>;

export interface Turn {
  readonly sibling: SiblingId;
  readonly sceneId: string;
}

interface SceneRound {
  /** この回に選ぶ人と場面。1人の番のときは、1人分だけ。 */
  readonly scenes: BySibling<string>;
  readonly choices: BySibling<string>;
  readonly efforts: BySibling<Effort>;
  readonly plays: BySibling<Play>;
  /** 番の人が何を選ぶかの読み。読まなければnull。家族の場面では使わない。 */
  readonly reads: BySibling<string | null>;
}

/** 対戦の途中の、全員の幸せ点。目標の点は入っていない。仕様029。 */
export interface Standing {
  readonly age: Milestone;
  /** ここまでの記録の数。画面が、見終わった分だけを出すために使う。 */
  readonly records: number;
  readonly points: BySibling<number>;
}

/** 直前の対戦のうち、次の対戦で重ならないようにするもの。 */
export interface LastMatch {
  readonly familyId: string;
  readonly scenes: readonly string[];
}

export type Phase =
  | { readonly kind: 'choosingGoals' }
  /** 節目の始めに、今年がんばることを全員が選ぶ。 */
  | {
      readonly kind: 'choosingFocus';
      readonly focuses: BySibling<LifePillar>;
    }
  /** 番の人が、地図から行き先を選ぶ。 */
  | {
      readonly kind: 'choosingSpot';
      readonly sibling: SiblingId;
      /** マスごとに起きること。 */
      readonly spots: readonly Spot[];
      /** 出た目。振る前はnull。仕様031。 */
      readonly roll: number | null;
      /** 2つ振ったときの、それぞれの目。 */
      readonly dice?: readonly number[];
      /** 振るときに使ったアイテム。 */
      readonly used?: WalkPlay;
    }
  | ({ readonly kind: 'choosing' } & SceneRound)
  | ({
      readonly kind: 'reconsidering';
      readonly claimants: readonly SiblingId[];
      readonly answers: BySibling<Reconsideration>;
    } & SceneRound)
  | ({
      readonly kind: 'showdown';
      readonly claimants: readonly SiblingId[];
      readonly contenders: readonly SiblingId[];
      readonly contest: Contest;
    } & SceneRound)
  /** 大事件。全員が同時に、こっそり選ぶ。 */
  | {
      readonly kind: 'upheaval';
      readonly upheavalId: string;
      readonly sides: BySibling<Side>;
    }
  /** 恋の場面。全員が同時に選ぶ。 */
  | { readonly kind: 'romance'; readonly choices: BySibling<LoveChoice> }
  /** 告白する人を、1人だけ応援できる。 */
  | {
      readonly kind: 'cheeringLove';
      readonly choices: BySibling<LoveChoice>;
      readonly cheers: BySibling<SiblingId | null>;
    }
  /** 家族の行事。全員で参加する。 */
  | { readonly kind: 'familyEvent'; readonly contest: Contest }
  | {
      readonly kind: 'askingHelp';
      readonly troubles: BySibling<Trouble>;
      /** nullは、だれにも頼らないこと。 */
      readonly asked: BySibling<SiblingId | null>;
      /** だれにも頼らない人のうち、自分で立て直す人。 */
      readonly alone: readonly SiblingId[];
    }
  | {
      readonly kind: 'answeringHelp';
      readonly troubles: BySibling<Trouble>;
      readonly requests: readonly HelpRequest[];
    }
  | { readonly kind: 'finished' };

export type PhaseOf<K extends Phase['kind']> = Extract<Phase, { kind: K }>;

/** 対戦（集約ルート）。保存や送信ができるよう、ただのデータだけで表す。 */
export interface MatchState {
  readonly lifeLength: LifeLength;
  readonly familyId: string;
  readonly siblings: readonly Sibling[];
  readonly milestoneIndex: number;
  /** 今の節目で何番目の場面か。0から数える。 */
  readonly round: number;
  /** 1人ずつの場面で、まだ来ていない番。 */
  readonly upcoming: readonly SiblingId[];
  /** 今の町の、マスの種類。だれにでも見せる。仕様032。 */
  readonly town?: readonly SquareKind[];
  /** 全員がいるマス。なければ、わが家にいる。仕様031。 */
  readonly squares?: BySibling<number>;
  /** 1人ずつの場面を終えた回数。始める人をずらすために数える。 */
  readonly turnRounds: number;
  /** 家の力の残り。何人分かで表す。 */
  readonly support: number;
  readonly gratitudes: readonly Gratitude[];
  /** 今の節目で伸びやすい柱。まだ吹いていなければnull。仕様025。 */
  readonly trend: LifePillar | null;
  /** この対戦で届いた場面。 */
  readonly dealtScenes: readonly string[];
  /** 直前の対戦で届いた場面。ほかにあれば、後回しにする。 */
  readonly seenBefore: readonly string[];
  readonly records: readonly LifeRecord[];
  /** 点が変わるたびに残す。前の版で始めた対戦には、ないことがある。 */
  readonly standings?: readonly Standing[];
  /** 前の版で始めた対戦には、ないことがある。 */
  readonly upheavals?: readonly PlannedUpheaval[];
  readonly phase: Phase;
}

export class RuleViolation extends Error {
  override readonly name = 'RuleViolation';
}
