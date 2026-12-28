import type { Milestone } from '../../domain/shared/types.ts';
import type { Frame, Round } from './round.ts';

export function draw(
  canvas: HTMLCanvasElement,
  age: Milestone,
  frame: Frame,
  game: Round,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const ink = '#46304a',
    red = '#c4502f',
    gold = '#ffcd69',
    white = '#fffaf0',
    green = '#368577',
    blue = '#5980aa';
  function box(x: number, y: number, w: number, h: number, color: string) {
    if (!ctx) return;
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function face(x: number, id: number, smile: boolean) {
    const hair = [ink, '#934c37', '#704865'][id] ?? ink;
    box(x - 10, 14, 20, 17, hair);
    box(x - 7, 11, 14, 5, hair);
    box(x - 8, 18, 16, 14, '#ffc290');
    box(x - 6, 32, 12, 2, '#ffc290');
    box(x - 8, 17, 5 + id * 3, 3, hair);
    if (id === 1) box(x + 4, 8, 7, 6, hair);
    for (const side of [-1, 1]) {
      box(x + side * 4 - 1, 22, 2, 3, ink);
      box(x + side * 6 - 1, 26, 3, 2, '#f28470');
      if (id === 2) {
        box(x + side * 4 - 3, 21, 7, 1, ink);
        box(x + side * 4 - 3, 25, 7, 1, ink);
        box(x + side * 7, 22, 1, 3, ink);
      }
    }
    box(x - 2, 29, 4, 1, ink);
    if (smile) {
      box(x - 3, 27, 6, 2, red);
      box(x - 2, 27, 4, 1, white);
    }
    box(x - 9, 34, 18, 9, [green, red, blue][id] ?? green);
    box(x - 3, 34, 6, 3, white);
  }
  const active = frame.phase === 'stop';
  const progress = active ? frame.elapsed / game.target : 0;
  const xs = [27, 80, 133];
  box(
    0,
    0,
    160,
    48,
    age === 65 ? '#e9c18e' : age === 30 ? '#ffd6c5' : '#b4e2dc',
  );
  box(0, 37, 160, 11, '#dba16f');
  for (let x = 4; x < 160; x += 19) {
    box(x, 5, 3, 1, white);
    box(x + 1, 4, 1, 3, white);
  }
  if (age === 10) {
    box(0, 23, 160, 25, '#d77051');
    for (const y of [25, 43]) box(0, y, 160, 1, white);
    box(130, 8, 3, 40, white);
    for (let i = 0; i < 6; i++)
      box(
        133 + (i % 3) * 4,
        8 + Math.floor(i / 3) * 4,
        4,
        4,
        i % 2 ? white : ink,
      );
    const x = Math.min(151, 12 + Math.round(progress * 119));
    box(x - 5, 12, 10, 9, '#ffc290');
    box(x - 6, 10, 12, 4, ink);
    box(x - 8, 14, 14, 2, red);
    box(x + 3, 17, 2, 2, ink);
    box(x - 5, 21, 10, 9, white);
    box(x - 5, 30, 10, 4, blue);
    const stride = Math.floor(progress * 32) % 2 ? 6 : 2;
    for (const side of [-1, 1]) {
      box(x + side * stride - 2, 34, 4, 5, ink);
      box(x + side * stride - 2, 39, 6, 2, gold);
      box(x + side * 6 - 2, 23 + side * 2, 4, 4, '#ffc290');
    }
  } else if (age === 15) {
    box(39, 5, 65, 38, white);
    for (let y = 12; y < 41; y += 6) box(45, y, 50, 1, '#b9c5d1');
    for (let i = 0; i < 24; i++) box(91 + i, 32 - i, 7, 7, i > 19 ? red : gold);
    box(89, 37, 4, 4, ink);
  } else if (age === 45) {
    box(46, 5, 68, 38, ink);
    box(49, 8, 62, 32, white);
    box(53, 12, 54, 17, '#c5dfbb');
    box(56, 20, 48, 1, green);
    for (let i = 0; i < 10; i++)
      box(74 + i, 20 - Math.min(i, 10 - i) * 2, 2, 3, green);
    box(95, 32, 9, 4, red);
  } else if (age === 30) {
    xs.forEach((x, i) => face(x, i, frame.smiles[i] ?? false));
  } else if (age === 22 || age === 65) {
    if (frame.phase === 'answer') face(80, frame.index, false);
    else
      xs.forEach((x, i) => {
        if (age === 65) box(x - 18, 7, 36, 39, white);
        face(x, game.displayOrder[i] ?? i, false);
      });
  } else {
    xs.forEach((x, i) => {
      box(x - 18, 10, 36, 32, white);
      if (frame.phase === 'answer') {
        box(x - 10, 23, 20, 4, i === frame.index ? red : '#dcbd94');
        return;
      }
      const item = frame.phase === 'study' ? game.question[i] : game.choices[i];
      if (item === 'りんご') {
        box(x - 9, 21, 18, 12, red);
        box(x - 7, 19, 14, 16, red);
        box(x - 1, 14, 2, 6, ink);
        box(x + 1, 15, 6, 3, green);
        box(x - 5, 22, 3, 3, white);
      } else if (item === 'パン') {
        box(x - 10, 19, 20, 16, '#ad6439');
        box(x - 12, 17, 24, 9, '#ad6439');
        box(x - 8, 19, 16, 14, gold);
      } else if (item === '牛乳') {
        box(x - 6, 15, 12, 21, blue);
        box(x - 6, 22, 12, 9, '#d3ebff');
        box(x - 6, 14, 12, 2, ink);
      } else if (ctx) {
        ctx.fillStyle = ink;
        ctx.font = 'bold 21px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(item ?? '', x, 33);
      }
    });
  }
}
