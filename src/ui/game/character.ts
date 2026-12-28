import type { Avatar } from '../../domain/avatar/index.ts';
import type { Milestone } from '../../domain/shared/types.ts';
import { pixels } from '../avatar/render.ts';

type Grid = ReturnType<typeof pixels>;

/** 居間の絵の、ちゃぶ台の上の面。座った人物の手を、ここに置く。 */
const TABLE = { left: 52, right: 141, top: 49 } as const;
/** 座った人物が並ぶ間隔。 */
const SEAT = 34;
/** 人物の絵の中で、頭の中心がある所。 */
const CENTER = 19;

export const FACE = { width: 42, height: 32 } as const;

const paint = (
  context: CanvasRenderingContext2D,
  grid: Grid,
  left: number,
  top: number,
) =>
  grid.forEach((row, y) =>
    row.forEach((color, x) => {
      if (!color) return;
      context.fillStyle = color;
      context.fillRect(left + x, top + y, 1, 1);
    }),
  );

export function drawFace(
  context: CanvasRenderingContext2D,
  avatar: Avatar,
  age: Milestone,
): void {
  const grid = pixels(avatar, age, '立つ');
  // 背が伸びても、顔がいつも同じ高さに見えるようにする。
  const top = grid.findIndex((row) => row.some(Boolean));
  paint(context, grid, 0, -Math.max(0, top - 2));
}

/** 人物をちゃぶ台の向こうに座らせる。 */
export function drawSeated(
  context: CanvasRenderingContext2D,
  avatars: readonly Avatar[],
  age: Milestone,
): void {
  avatars.forEach((avatar, i) => {
    const grid = pixels(avatar, age, '座る');
    const height = grid.findLastIndex((row) => row.some(Boolean)) + 1;
    const middle = (TABLE.left + TABLE.right) / 2;
    const center = middle + (i - (avatars.length - 1) / 2) * SEAT;
    paint(context, grid, Math.round(center - CENTER), TABLE.top + 2 - height);
  });
}
