import type {
  Aftermath,
  LifeCatalog,
  LifeLength,
  LifePillar,
  LifePillars,
  Skills,
} from '../life-catalog/types.ts';
import type { Milestone, Random, SiblingId } from '../shared/types.ts';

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
);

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

interface SceneRound {
  readonly scenes: BySibling<string>;
  readonly choices: BySibling<string>;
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
    } & SceneRound)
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
  /** 家の力の残り。何人分かで表す。 */
  readonly support: number;
  readonly gratitudes: readonly Gratitude[];
  /** この対戦で届いた場面。 */
  readonly dealtScenes: readonly string[];
  readonly records: readonly LifeRecord[];
  readonly phase: Phase;
}

export class RuleViolation extends Error {
  override readonly name = 'RuleViolation';
}
