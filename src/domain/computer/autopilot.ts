import type { Choice, LifeCatalog } from '../life-catalog/types.ts';
import type { Action } from '../match/action.ts';
import { findScene, isAvailable, pick } from '../match/scenes.ts';
import type { MatchView } from '../match/view.ts';
import { NO_RECORD } from '../minigame/contest.ts';
import { trialScore } from '../minigame/trial.ts';
import type { LoveChoice } from '../romance/bond.ts';
import type { Random } from '../shared/types.ts';

/** 失敗を避ける気持ちの大きさ（仮）。得意1段階より重くする。 */
const CAUTION = 3;
/** 恋は、本人がいない間に大きく動かさない（仮）。先にあるものから選ぶ。 */
const QUIET_LOVE: readonly LoveChoice[] = ['together', 'deepen'];

/** 得意に合い、大きな失敗が少ない道ほど大きい。 */
const comfort = (
  { helpfulSkill, aftermaths, claim }: Choice,
  { me }: MatchView,
): number => {
  const bad = aftermaths.filter(({ tone }) => tone === 'bad').length;
  const skill = helpfulSkill ? me.skills[helpfulSkill] : 0;
  // 家の力は、いる人に残す。
  return skill - (CAUTION * bad) / aftermaths.length - (claim ? CAUTION : 0);
};

/**
 * いない人の代わりに、無難に選ぶ。待つときは null。
 * 選び方は仕様010の「おまかせの選び方」。
 */
export function entrust(
  view: MatchView,
  catalog: LifeCatalog,
  random: Random,
): Action | null {
  const { task, me } = view;
  switch (task.kind) {
    case 'choosePath':
      // 決めた進路は、変えずに進む。
      return {
        kind: 'choosePath',
        goal: task.current ?? pick(task.options, random),
      };
    case 'chooseSpot': {
      if (task.reachable.length === 0) return { kind: 'roll' };
      const spot =
        task.reachable.find(({ goal }) => goal) ??
        task.reachable.find(({ follows }) => follows) ??
        pick(task.reachable, random);
      return { kind: 'go', square: spot.square };
    }
    case 'chooseScene': {
      const choices = findScene(catalog, task.sceneId).choices.filter(
        (choice) => isAvailable(choice, me, view.support),
      );
      const scores = choices.map((choice) => comfort(choice, view));
      const best = Math.max(...scores);
      const comfortable = choices.filter((_, i) => scores[i] === best);
      return { kind: 'choose', choiceId: pick(comfortable, random).id };
    }
    // いない人は、読まず、アイテムも使わない。
    case 'read':
      return { kind: 'read', choiceId: null };
    case 'reconsider':
      return { kind: 'reconsider', answer: 'yield' };
    case 'upheaval':
      return { kind: 'side', side: 'join' };
    case 'love': {
      const quiet = QUIET_LOVE.find((choice) => task.options.includes(choice));
      return { kind: 'love', choice: quiet ?? 'own' };
    }
    case 'cheerLove':
      return { kind: 'cheerLove', for: null };
    case 'playMinigame':
      // 順位を決める勝負では、勝ちを取らない。試練は、得意に応じて成功する。
      return {
        kind: 'play',
        score: task.trial
          ? trialScore(task.trial.mark, task.trial.ease, random)
          : NO_RECORD,
      };
    case 'askForHelp':
      return { kind: 'askForHelp', to: null };
    case 'answerRequests': {
      const request =
        task.requests.find(({ iOwe }) => iOwe) ?? task.requests[0];
      return (
        (request && {
          kind: 'answer',
          from: request.from,
          answer: request.canHelp ? 'help' : 'refuse',
        }) ??
        null
      );
    }
    case 'wait':
    case 'finished':
      return null;
  }
}
