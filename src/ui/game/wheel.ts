import { el } from '../dom.ts';
import { picture } from '../parts.ts';

export interface WheelPart {
  readonly name: string;
  readonly share: number;
  readonly look: 'best' | 'fine' | 'worst';
}

const COLORS = { best: '#f2b134', fine: '#6fa3a0', worst: '#6b5a8a' } as const;
const INK = '#46304a';
const SIZE = 80;
const MIDDLE = SIZE / 2 - 0.5;
const RADIUS = 37;
const TURNS = 3;
/** 針が止まるまでと、止まった所を見せる時間（仮）。 */
const SPIN = 2000;
const REST = 600;
const FRAME = 50;

/** 起きやすさに分けた円。針は、もう決まっている結果の所で止まる。仕様023。 */
export function createWheel(
  parts: readonly WheelPart[],
  landed: string,
  later: (work: () => void, milliseconds: number) => void,
  done: () => void,
): {
  readonly element: HTMLElement;
  readonly spin: () => void;
  readonly finish: () => void;
} {
  const { canvas, context } = picture(SIZE, SIZE, '起きやすさに分けた円');
  const items = parts.map(({ name, look }) => {
    const item = el('li', {}, name);
    item.style.setProperty('--slice', COLORS[look]);
    return item;
  });
  const element = el(
    'div',
    { className: 'wheel' },
    canvas,
    el('ul', {}, ...items),
  );

  const starts = parts.map((_, i) =>
    parts.slice(0, i).reduce((sum, { share }) => sum + share, 0),
  );
  const at = parts.findIndex(({ name }) => name === landed);
  const target =
    (starts[at] ?? 0) + (parts[at]?.share ?? 0) * (0.25 + Math.random() * 0.5);

  /** turnは、真上から右回りに何周したか。 */
  const paint = (turn: number) => {
    context.clearRect(0, 0, SIZE, SIZE);
    for (let y = 0; y < SIZE; y += 1) {
      for (let x = 0; x < SIZE; x += 1) {
        const far = Math.hypot(x - MIDDLE, y - MIDDLE);
        if (far > RADIUS + 2) continue;
        const round = Math.atan2(x - MIDDLE, MIDDLE - y) / (2 * Math.PI);
        const place = (round + 1) % 1;
        const part = starts.findLastIndex((start) => place >= start);
        const isEdge = far > RADIUS || far < 4;
        context.fillStyle = isEdge ? INK : COLORS[parts[part]?.look ?? 'fine'];
        context.fillRect(x, y, 1, 1);
      }
    }
    const angle = turn * 2 * Math.PI;
    for (let far = 0; far < RADIUS - 3; far += 0.5) {
      const width = far > RADIUS - 12 ? Math.ceil((RADIUS - far) / 3) : 2;
      context.fillStyle = far > RADIUS - 12 ? '#fff' : INK;
      context.fillRect(
        Math.round(MIDDLE + Math.sin(angle) * far - width / 2),
        Math.round(MIDDLE - Math.cos(angle) * far - width / 2),
        width,
        width,
      );
    }
  };

  let isDone = false;
  const land = () => {
    paint(target);
    items[at]?.classList.add('landed');
  };
  const finish = () => {
    if (isDone) return;
    isDone = true;
    land();
    done();
  };
  const spin = () => {
    const begun = performance.now();
    const step = () => {
      if (isDone) return;
      const time = Math.min(1, (performance.now() - begun) / SPIN);
      if (time === 1) {
        land();
        later(finish, REST);
        return;
      }
      paint((TURNS + target) * (1 - (1 - time) ** 3));
      later(step, FRAME);
    };
    step();
  };
  return { element, spin, finish };
}
