import type { Avatar } from '../domain/avatar/index.ts';
import type { LifeLength } from '../domain/life-catalog/types.ts';
import type { Milestone } from '../domain/shared/types.ts';
import { el } from './dom.ts';
import { drawFace, FACE } from './game/character.ts';

/** 人生の長さの、名前と説明。 */
export const LENGTHS: Readonly<
  Record<LifeLength, readonly [name: string, note: string]>
> = {
  short: ['短め', '節目ごとに、出来事が1つか2つ'],
  normal: ['ふつう', '節目ごとに、出来事が2つ'],
  long: ['じっくり', '節目ごとに、出来事が4つ'],
};

/** どの画面でも使う、小さな部品。 */

export const button = (
  label: string,
  onclick: () => void,
  className = '',
): HTMLButtonElement =>
  el('button', { type: 'button', className, onclick }, label);

export const picture = (width: number, height: number, label: string) => {
  const canvas = el('canvas', { width, height, className: 'pixels' });
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', label);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('絵を描けません');
  context.imageSmoothingEnabled = false;
  return { canvas, context };
};

export const face = (avatar: Avatar, age: Milestone) => {
  const { canvas, context } = picture(
    FACE.width,
    FACE.height,
    `${avatar.name}の顔`,
  );
  drawFace(context, avatar, age);
  return canvas;
};
