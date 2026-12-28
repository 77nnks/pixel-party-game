import type {
  Aftermath,
  LifeCatalog,
  LifeLength,
  LifePillar,
  LifePillars,
  Milestone,
  Skills,
} from '../life-catalog/types.ts';

export type SiblingId = string;

/** 0以上1未満の数を返す。偶然は必ず外から渡す。 */
export type Random = () => number;

export interface MatchContext {
  readonly catalog: LifeCatalog;
  readonly random: Random;
}

export interface Sibling {
  readonly id: SiblingId;
  readonly name: string;
  readonly kind: 'brother' | 'sister';
  readonly goalCandidates: readonly string[];
  readonly goalId: string | null;
  readonly skills: Skills;
  readonly pillars: LifePillars;
  readonly memories: readonly string[];
  readonly seenScenes: readonly string[];
}

export interface Gratitude {
  /** ゆずった、または助けた人。 */
  readonly giver: SiblingId;
  /** 恩を受けた人。 */
  readonly receiver: SiblingId;
  readonly milestone: Milestone;
  readonly status: 'open' | 'repaid' | 'refused';
}

export interface Trouble {
  readonly sibling: SiblingId;
  readonly text: string;
  readonly pillar: LifePillar;
  /** 頼む相手。nullはだれにも頼らない。未定なら、まだ選んでいない。 */
  readonly asked?: SiblingId | null;
  readonly answer?: 'help' | 'refuse';
}

/** 起きた順に積み重ねる記録。後から書き換えない。 */
export type LifeRecord = {
  readonly turn: number;
  readonly milestone: Milestone;
  readonly sibling: SiblingId;
} & (
  | {
      readonly type: 'chose';
      readonly sceneId: string;
      readonly choiceId: string;
      readonly label: string;
      readonly tone: Aftermath['tone'];
      readonly text: string;
      readonly support: 'used' | 'lost' | 'yielded' | 'none';
    }
  | { readonly type: 'yielded'; readonly to: readonly SiblingId[] }
  | {
      readonly type: 'helped' | 'refused';
      readonly to: SiblingId;
      readonly owedGratitude: boolean;
      readonly paidWith?: LifePillar;
    }
  | {
      readonly type: 'recovered';
      readonly by: 'sibling' | 'outsider' | 'alone';
      readonly trouble: string;
    }
);

export type Reconsideration = 'compete' | 'yield';

interface SceneRound {
  readonly scenes: Readonly<Record<SiblingId, string>>;
  readonly choices: Readonly<Record<SiblingId, string>>;
}

export type Phase =
  | { readonly kind: 'choosingGoals' }
  | ({ readonly kind: 'choosing' } & SceneRound)
  | ({
      readonly kind: 'reconsidering';
      readonly claimants: readonly SiblingId[];
      readonly answers: Readonly<Record<SiblingId, Reconsideration>>;
    } & SceneRound)
  | ({
      readonly kind: 'showdown';
      readonly claimants: readonly SiblingId[];
      readonly contenders: readonly SiblingId[];
    } & SceneRound)
  | { readonly kind: 'askingHelp'; readonly troubles: readonly Trouble[] }
  | { readonly kind: 'answeringHelp'; readonly troubles: readonly Trouble[] }
  | { readonly kind: 'finished' };

/** 対戦（集約ルート）。保存や送信ができるよう、ただのデータだけで表す。 */
export interface MatchState {
  readonly lifeLength: LifeLength;
  readonly familyId: string;
  readonly siblings: readonly Sibling[];
  readonly milestoneIndex: number;
  /** 今の節目で何番目の場面か。0から数える。 */
  readonly round: number;
  /** 対戦全体で何番目の場面か。0から数える。 */
  readonly turn: number;
  readonly support: number;
  readonly gratitudes: readonly Gratitude[];
  readonly dealtScenes: readonly string[];
  readonly records: readonly LifeRecord[];
  readonly phase: Phase;
}

export class RuleViolation extends Error {
  override readonly name = 'RuleViolation';
}
