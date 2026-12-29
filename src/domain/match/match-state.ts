import type {
  Aftermath,
  LifeCatalog,
  LifeLength,
  LifePillar,
  LifePillars,
  Skill,
  Skills,
} from '../life-catalog/types.ts';
import type { Contest } from '../minigame/contest.ts';
import type { Bond, LoveChoice } from '../romance/bond.ts';
import type { Milestone, Random, SiblingId } from '../shared/types.ts';
import type { Turned } from './gamble.ts';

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
  readonly memories: readonly string[];
  /** 賭けられる残りの回数。 */
  readonly gamblesLeft: number;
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

/** きょうだいに助けを頼めるほど困ったこと。 */
export interface Trouble {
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
      /** 上限や下限を反映した、実際の変化。本人だけに見せる。 */
      readonly changes?: {
        readonly pillars: Partial<Readonly<Record<LifePillar, number>>>;
        readonly skills: readonly Skill[];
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
      readonly by: SiblingId | 'outsider';
    }
  | {
      readonly type: 'gambled';
      readonly sceneId: string;
      readonly pillar: LifePillar;
      readonly turned: Turned;
      readonly cheeredBy: readonly SiblingId[];
      /** 好転して、困りごとがなくなった。 */
      readonly settled?: true;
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
      }[];
    }
);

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

/** 結果が出て、賭けるかどうかを決める人。 */
export interface GambleChance {
  readonly sibling: SiblingId;
  readonly sceneId: string;
  readonly pillar: LifePillar;
  /** 選んだときの、役立つ得意の段階。 */
  readonly skill: number;
}

export interface Turn {
  readonly sibling: SiblingId;
  readonly sceneId: string;
}

interface SceneRound {
  /** この回に選ぶ人と場面。1人の番のときは、1人分だけ。 */
  readonly scenes: BySibling<string>;
  readonly choices: BySibling<string>;
}

/** 直前の対戦のうち、次の対戦で重ならないようにするもの。 */
export interface LastMatch {
  readonly familyId: string;
  readonly scenes: readonly string[];
}

export type Phase =
  | { readonly kind: 'choosingGoals' }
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
      readonly kind: 'gambling';
      /** 先頭の人が、今決めている。空にはならない。 */
      readonly chances: readonly [GambleChance, ...GambleChance[]];
      /** 先頭の人が賭けると、ほかの人の応援を待つ。まだならnull。 */
      readonly cheers: BySibling<boolean> | null;
      readonly troubles: BySibling<Trouble>;
    }
  | {
      readonly kind: 'askingHelp';
      readonly troubles: BySibling<Trouble>;
      /** nullは、だれにも頼らないこと。 */
      readonly asked: BySibling<SiblingId | null>;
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
  readonly upcoming: readonly Turn[];
  /** 1人ずつの場面を終えた回数。始める人をずらすために数える。 */
  readonly turnRounds: number;
  /** 家の力の残り。何人分かで表す。 */
  readonly support: number;
  readonly gratitudes: readonly Gratitude[];
  /** この対戦で届いた場面。 */
  readonly dealtScenes: readonly string[];
  /** 直前の対戦で届いた場面。ほかにあれば、後回しにする。 */
  readonly seenBefore: readonly string[];
  readonly records: readonly LifeRecord[];
  readonly phase: Phase;
}

export class RuleViolation extends Error {
  override readonly name = 'RuleViolation';
}
