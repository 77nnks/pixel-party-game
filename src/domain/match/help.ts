import {
  LIFE_PILLARS,
  type LifePillar,
  type LifePillars,
} from '../life-catalog/types.ts';
import type { Milestone, SiblingId } from '../shared/types.ts';
import { changePillar } from './happiness.ts';
import type {
  Gratitude,
  HelpRequest,
  LifeRecord,
  Sibling,
  Trouble,
} from './match-state.ts';

/** 柱が動く量（仮）。仕様005。 */
const AMOUNT = {
  cost: 1,
  closer: 1,
  apart: 1,
  apartWhenOwed: 2,
  recoveredBySibling: 2,
  recoveredByOutsider: 1,
  recoveredAlone: 2,
  aloneCost: 1,
} as const;

/** 助けるために使う柱。多く残っているほうを使い、どちらもなければ助けられない。 */
export const payingPillar = (
  pillars: LifePillars,
): 'money' | 'freeTime' | null => {
  if (pillars.money === 0 && pillars.freeTime === 0) return null;
  return pillars.money >= pillars.freeTime ? 'money' : 'freeTime';
};

/** 自分で立て直すときに使う柱。困っていない柱のうち、いちばん余裕のあるもの。 */
export const sparePillar = (
  pillars: LifePillars,
  troubled: LifePillar,
): LifePillar | null => {
  const [most] = LIFE_PILLARS.filter((pillar) => pillar !== troubled).sort(
    (a, b) => pillars[b] - pillars[a],
  );
  return most && pillars[most] > 0 ? most : null;
};

/** 動いた柱と、その量。 */
export const movedPillars = (
  before: LifePillars,
  after: LifePillars,
): Partial<Record<LifePillar, number>> =>
  Object.fromEntries(
    LIFE_PILLARS.filter((pillar) => after[pillar] !== before[pillar]).map(
      (pillar) => [pillar, after[pillar] - before[pillar]],
    ),
  );

export const owes = (
  gratitudes: readonly Gratitude[],
  receiver: SiblingId,
  giver: SiblingId,
): boolean =>
  gratitudes.some(
    (gratitude) =>
      gratitude.status === 'open' &&
      gratitude.receiver === receiver &&
      gratitude.giver === giver,
  );

/** 困っている人どうしと、恩があるのに断った相手には頼めない。 */
export const askableSiblings = (
  asker: SiblingId,
  siblings: readonly Sibling[],
  troubled: readonly SiblingId[],
  gratitudes: readonly Gratitude[],
): SiblingId[] =>
  siblings
    .map(({ id }) => id)
    .filter(
      (id) =>
        id !== asker &&
        !troubled.includes(id) &&
        !gratitudes.some(
          ({ status, receiver, giver }) =>
            status === 'refused' && receiver === asker && giver === id,
        ),
    );

interface HelpOutcome {
  readonly siblings: readonly Sibling[];
  readonly gratitudes: readonly Gratitude[];
  readonly records: readonly LifeRecord[];
}

const change = (
  siblings: readonly Sibling[],
  id: SiblingId,
  pillar: LifePillar,
  amount: number,
): Sibling[] =>
  siblings.map((sibling) =>
    sibling.id === id
      ? { ...sibling, pillars: changePillar(sibling.pillars, pillar, amount) }
      : sibling,
  );

const recovered = (
  before: readonly Sibling[],
  after: readonly Sibling[],
  milestone: Milestone,
  id: SiblingId,
  by: SiblingId | 'outsider' | 'self',
  { sceneId }: Trouble,
): LifeRecord => {
  const [from, to] = [before, after].map(
    (siblings) => siblings.find((sibling) => sibling.id === id)?.pillars,
  );
  return {
    milestone,
    sibling: id,
    type: 'recovered',
    by,
    sceneId,
    changes: from && to ? movedPillars(from, to) : {},
  };
};

/** ほかの柱を少し使って、自分で立て直す。 */
export function recoverAlone(
  outcome: HelpOutcome,
  milestone: Milestone,
  id: SiblingId,
  trouble: Trouble,
): HelpOutcome {
  const own = outcome.siblings.find((sibling) => sibling.id === id);
  const spare = own && sparePillar(own.pillars, trouble.pillar);
  if (!spare) return recoverByOutsider(outcome, milestone, id, trouble);
  const siblings = change(
    change(outcome.siblings, id, spare, -AMOUNT.aloneCost),
    id,
    trouble.pillar,
    AMOUNT.recoveredAlone,
  );
  return {
    ...outcome,
    siblings,
    records: [
      ...outcome.records,
      recovered(outcome.siblings, siblings, milestone, id, 'self', trouble),
    ],
  };
}

/** きょうだい以外からの助けで立ち直る。 */
export function recoverByOutsider(
  outcome: HelpOutcome,
  milestone: Milestone,
  id: SiblingId,
  trouble: Trouble,
): HelpOutcome {
  const siblings = change(
    outcome.siblings,
    id,
    trouble.pillar,
    AMOUNT.recoveredByOutsider,
  );
  return {
    ...outcome,
    siblings,
    records: [
      ...outcome.records,
      recovered(outcome.siblings, siblings, milestone, id, 'outsider', trouble),
    ],
  };
}

/**
 * 頼みへの答え1つを、2人の人生に反映する。恩は、答えたときに1つ終わる。
 * 恩返しではなく助けたときは、新しい恩ができる。
 */
export function settleRequest(
  outcome: HelpOutcome,
  milestone: Milestone,
  { from, to, answer, forced }: HelpRequest,
  trouble: Trouble,
): HelpOutcome {
  const owed = owes(outcome.gratitudes, to, from);
  const settled = outcome.gratitudes.findIndex(
    ({ status, receiver, giver }) =>
      status === 'open' && receiver === to && giver === from,
  );
  const gratitudes = outcome.gratitudes.map((gratitude, index) =>
    index === settled
      ? {
          ...gratitude,
          status:
            answer === 'help' ? ('repaid' as const) : ('refused' as const),
        }
      : gratitude,
  );
  const helper = outcome.siblings.find(({ id }) => id === to);
  const paying = helper ? payingPillar(helper.pillars) : null;

  if (answer === 'help' && paying) {
    let siblings = change(outcome.siblings, to, paying, -AMOUNT.cost);
    siblings = change(siblings, to, 'siblings', AMOUNT.closer);
    siblings = change(siblings, from, 'siblings', AMOUNT.closer);
    siblings = change(
      siblings,
      from,
      trouble.pillar,
      AMOUNT.recoveredBySibling,
    );
    return {
      siblings,
      gratitudes: owed
        ? gratitudes
        : [
            ...gratitudes,
            { giver: to, receiver: from, milestone, status: 'open' as const },
          ],
      records: [
        ...outcome.records,
        { milestone, sibling: to, type: 'helped', to: from, owed },
        recovered(outcome.siblings, siblings, milestone, from, to, trouble),
      ],
    };
  }

  const apart = owed ? AMOUNT.apartWhenOwed : AMOUNT.apart;
  let siblings = change(outcome.siblings, to, 'siblings', -apart);
  siblings = change(siblings, from, 'siblings', -apart);
  return recoverByOutsider(
    {
      siblings,
      gratitudes,
      records: [
        ...outcome.records,
        {
          milestone,
          sibling: to,
          type: 'refused',
          to: from,
          owed,
          ...(forced ? { forced } : {}),
        },
      ],
    },
    milestone,
    from,
    trouble,
  );
}
