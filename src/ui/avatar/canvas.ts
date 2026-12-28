import type { Milestone } from '../../domain/shared/types';
import type { Avatar } from '../../domain/avatar';
import { pixels, type Pose } from './render';
import room from '../assets/living-room.png';

export function thumbnail(
  canvas: HTMLCanvasElement,
  avatar: Avatar,
  face: boolean,
) {
  canvas.width = face ? 22 : 41;
  canvas.height = face ? 14 : 33;
  const context = canvas.getContext('2d');
  if (!context) return;
  const grid = pixels(avatar, 18, '立つ');
  draw(context, grid, face ? -7 : -1, face ? -16 : 0);
}
function draw(
  context: CanvasRenderingContext2D,
  grid: string[][],
  left: number,
  top: number,
) {
  grid.forEach((row, y) =>
    row.forEach((color, x) => {
      if (color) {
        context.fillStyle = color;
        context.fillRect(x + left, y + top, 1, 1);
      }
    }),
  );
}
export function scene(canvas: HTMLCanvasElement, refresh: () => void) {
  const background = new Image();
  background.onload = refresh;
  background.src = room;
  const resize = new ResizeObserver(refresh);
  resize.observe(canvas);
  return {
    dispose() {
      resize.disconnect();
      background.onload = null;
    },
    show(avatar: Avatar, age: Milestone, pose: Pose) {
      const context = canvas.getContext('2d');
      if (!context || !canvas.clientHeight || !canvas.clientWidth) return;
      const ratio = canvas.clientWidth / canvas.clientHeight;
      const width = (canvas.width = Math.max(
        42,
        Math.min(74, Math.round(66 * ratio)),
      ));
      const height = (canvas.height = Math.max(50, Math.round(width / ratio)));
      context.imageSmoothingEnabled = false;
      context.fillStyle = '#e9b26c';
      context.fillRect(0, 0, width, height);
      if (background.naturalWidth) {
        const h = Math.min(72, height);
        context.drawImage(
          background,
          146 - Math.floor(width / 2),
          72 - h,
          width,
          h,
          0,
          height - h,
          width,
          h,
        );
      }
      const grid = pixels(avatar, age, pose);
      const bottom = grid.findLastIndex((row) => row.some(Boolean));
      const left = Math.round(width / 2 - 19),
        feet = height - 4;
      context.fillStyle = 'rgba(90,40,40,.38)';
      context.fillRect(left + 6, feet - 1, 24, 3);
      context.fillRect(left + 8, feet + 2, 20, 1);
      draw(context, grid, left, feet - bottom);
      canvas.setAttribute(
        'aria-label',
        age + '歳の分身、' + pose + '、' + avatar.hair + '、' + avatar.item,
      );
    },
  };
}
