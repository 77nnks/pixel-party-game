import { scripts } from '../domain/life-catalog/scripts.ts';
import type { LifeRecord } from '../domain/match/match-state.ts';
import type { SiblingId } from '../domain/shared/types.ts';

/** 記録を、年表に並べる1行の言葉にする。 */
export function describeRecord(
  record: LifeRecord,
  nameOf: (id: SiblingId) => string,
): string {
  switch (record.type) {
    case 'chose': {
      const missed = record.support === 'missed' ? '望みはかなわず、' : '';
      return `${missed}『${record.path}』。${record.text}`;
    }
    case 'yielded':
      if (record.to.length === 0) return 'みんなで、ゆずり合った。';
      return `${record.to.map((id) => nameOf(id)).join('と')}に、道をゆずった。`;
    case 'helped':
      return `${nameOf(record.to)}を助けた。${record.owed ? '昔の恩を返した。' : ''}`;
    case 'refused':
      return `${nameOf(record.to)}の頼みを断った。${record.forced ? '助ける余裕がなかった。' : ''}`;
    case 'gambled': {
      const script = scripts[record.sceneId];
      return record.turned === 'better'
        ? `賭けて、好転した。${script?.better ?? ''}${record.settled ? '困りごとも、なくなった。' : ''}`
        : `賭けて、悪化した。${script?.worse ?? ''}`;
    }
    case 'loved': {
      const cheers = record.cheeredBy.map(nameOf).join('と');
      return `${record.text}${cheers && `${cheers}が、応援してくれた。`}`;
    }
    case 'contested':
      return record.occasion === 'showdown'
        ? `「${record.topic}」の勝負に勝った。`
        : `家族の行事「${record.topic}」で、1番になった。`;
    case 'recovered':
      return record.by === 'outsider'
        ? 'まわりの人に助けられ、少し立ち直った。'
        : `${nameOf(record.by)}のおかげで、立ち直った。`;
  }
}
