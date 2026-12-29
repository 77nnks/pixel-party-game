import type { Task } from '../match/view.ts';

const SECOND = 1000;
const MINUTE = 60 * SECOND;

/** 通信が切れてから、部屋から外れるか、おまかせを選べるようになるまで。 */
export const PATIENCE = MINUTE;
/** だれもいなくなってから、続きを残しておく時間。 */
export const KEEP = 24 * 60 * MINUTE;
/** 残り時間は、終わり近くだけ見せる。 */
export const HURRY = 30 * SECOND;

/** 選ぶ時間（仮）。仕様002、017。することがないときはnull。 */
export const limitOf = ({ kind }: Task): number | null => {
  switch (kind) {
    case 'chooseGoal':
    case 'chooseScene':
    case 'love':
      return 2 * MINUTE;
    case 'chooseFocus':
    case 'chooseSpot':
    case 'read':
    case 'reconsider':
    case 'upheaval':
    case 'askForHelp':
    case 'answerRequests':
    case 'playMinigame':
      return MINUTE;
    case 'cheerLove':
      return 10 * SECOND;
    case 'wait':
    case 'finished':
      return null;
  }
};

/** 選択肢が出たという知らせが届かなくても、数え始めるまでの時間（仮）。 */
export const graceOf = ({ kind }: Task): number =>
  kind === 'cheerLove' ? 30 * SECOND : 5 * MINUTE;

/** 表示や切断の知らせが遅れても、猶予が終われば選ぶ時間を数える。 */
export const deadlineFor = (
  task: Task,
  given: number,
  from: number | null,
): number => {
  const latest = given + graceOf(task);
  return Math.min(from ?? latest, latest) + (limitOf(task) ?? 0);
};
