import type { LifePillar } from '../life-catalog/types.ts';
import type { LoveChoice } from '../romance/bond.ts';
import type { SiblingId } from '../shared/types.ts';
import type { Play, WalkPlay } from './cards.ts';
import type { Effort } from './effort.ts';
import {
  answerRequest,
  askForHelp,
  choose,
  chooseFocus,
  cheerLove,
  chooseGoal,
  go,
  love,
  milestoneOf,
  read,
  reconsider,
  roll,
  standAlone,
  submitScore,
  takeSide,
} from './match.ts';
import type {
  Answer,
  MatchContext,
  MatchState,
  Reconsideration,
  Side,
} from './match-state.ts';
import { keepStanding } from './standing.ts';

/** 1人の遊ぶ人ができること。人もコンピューターも、同じ形で伝える。 */
export type Action =
  | { readonly kind: 'chooseGoal'; readonly goalId: string }
  /** 今年がんばること。 */
  | { readonly kind: 'chooseFocus'; readonly pillar: LifePillar }
  /** サイコロを振ることと、止まるマスを選ぶこと。 */
  | { readonly kind: 'roll'; readonly use?: WalkPlay }
  | { readonly kind: 'go'; readonly square: number }
  | {
      readonly kind: 'choose';
      readonly choiceId: string;
      readonly effort?: Effort;
      readonly play?: Play;
    }
  /** 番の人が何を選ぶかを読む。nullは、読まないこと。 */
  | {
      readonly kind: 'read';
      readonly choiceId: string | null;
      readonly play?: Play;
    }
  | { readonly kind: 'reconsider'; readonly answer: Reconsideration }
  /** 大事件での選び方。 */
  | { readonly kind: 'side'; readonly side: Side }
  | { readonly kind: 'love'; readonly choice: LoveChoice }
  | { readonly kind: 'cheerLove'; readonly for: SiblingId | null }
  /** ミニゲームの記録。大きいほど上位。 */
  | { readonly kind: 'play'; readonly score: number }
  | { readonly kind: 'askForHelp'; readonly to: SiblingId | null }
  /** だれにも頼らず、自分で立て直す。 */
  | { readonly kind: 'standAlone' }
  | {
      readonly kind: 'answer';
      readonly from: SiblingId;
      readonly answer: Answer;
    };

/** 1つの操作で対戦を進め、点が変わっていれば残す。 */
export const act = (
  state: MatchState,
  id: SiblingId,
  action: Action,
  context: MatchContext,
): MatchState =>
  keepStanding(perform(state, id, action, context), milestoneOf(state));

function perform(
  state: MatchState,
  id: SiblingId,
  action: Action,
  context: MatchContext,
): MatchState {
  switch (action.kind) {
    case 'chooseGoal':
      return chooseGoal(state, id, action.goalId, context);
    case 'chooseFocus':
      return chooseFocus(state, id, action.pillar, context);
    case 'roll':
      return roll(state, id, context, action.use);
    case 'go':
      return go(state, id, action.square, context);
    case 'choose':
      return choose(state, id, action.choiceId, context, action);
    case 'read':
      return read(state, id, action.choiceId, context, action.play);
    case 'reconsider':
      return reconsider(state, id, action.answer, context);
    case 'side':
      return takeSide(state, id, action.side, context);
    case 'love':
      return love(state, id, action.choice, context);
    case 'cheerLove':
      return cheerLove(state, id, action.for, context);
    case 'play':
      return submitScore(state, id, action.score, context);
    case 'askForHelp':
      return askForHelp(state, id, action.to, context);
    case 'standAlone':
      return standAlone(state, id, context);
    case 'answer':
      return answerRequest(state, id, action.from, action.answer, context);
  }
}
