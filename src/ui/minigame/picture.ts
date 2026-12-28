import type { Frame, Round } from './round.ts';

export function draw(
  canvas: HTMLCanvasElement,
  name: string,
  frame: Frame,
  game: Round,
  reduced = false,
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
  const progress = active
    ? reduced
      ? Number(frame.elapsed >= game.target)
      : frame.elapsed / game.target
    : 0;
  const xs = [27, 80, 133];
  box(
    0,
    0,
    160,
    48,
    name === '同窓会' ? '#e9c18e' : name === '結婚式' ? '#ffd6c5' : '#b4e2dc',
  );
  box(0, 37, 160, 11, '#dba16f');
  for (let x = 4; x < 160; x += 19) {
    box(x, 5, 3, 1, white);
    box(x + 1, 4, 1, 3, white);
  }
  if (game.answer !== undefined) {
    paintItem(ctx, name, true, 64, 14);
  } else if (name === '文化祭') {
    box(21, 5, 118, 30, ink);
    box(24, 8, 112, 24, '#676070');
    for (let i = 0; i < 9; i++) {
      const x = 32 + i * 11;
      box(x, 11, 8, 17, progress > 1.2 ? '#653729' : '#a75425');
      for (let j = 0; j < 4; j++) box(x + (j % 2) * 3, 12 + j * 4, 6, 2, gold);
      box(x + 1, 12 + ((i * 7) % 14), 4, 3, i % 2 ? green : red);
    }
    box(20, 38, 120, 6, ink);
    box(20, 38, Math.min(120, Math.round(96 * progress)), 6, red);
    box(115, 35, 3, 12, white);
  } else if (name === '満員電車') {
    box(0, 0, 160, 38, '#61758c');
    box(0, 5, 160, 4, green);
    for (const x of [4, 35, 66, 102, 120, 140])
      box(x, 11, x < 100 ? 26 : 16, x < 100 ? 15 : 25, '#c9f2ef');
    box(118, 8, 2, 39, white);
    for (const x of [8, 32, 56, 80, 149]) {
      box(x - 6, 17, 12, 11, ink);
      box(x - 5, 21, 10, 8, '#edaf83');
      box(x - 7, 29, 14, 14, blue);
    }
    const x = Math.min(151, 12 + 107 * progress);
    box(x - 6, 22, 12, 10, '#ffc290');
    box(x + 3, 24, 2, 2, ink);
    box(x - 7, 16, 14, 7, red);
    box(x - 7, 21, 17, 2, red);
    box(x - 7, 32, 14, 13, gold);
  } else if (name === '孫と花火') {
    box(0, 0, 160, 48, '#202653');
    for (let i = 0; i < 22; i++)
      box((i * 31) % 160, (i * 17) % 46, 1, 1, white);
    for (const x of [27, 133]) {
      box(x - 6, 33, 12, 12, ink);
      box(x - 4, 30, 8, 4, ink);
      box(x - 8, 42, 16, 6, x === 27 ? red : blue);
    }
    for (const side of [-1, 1]) box(79 + side * 20, 21, 3, 5, white);
    const radius =
      20 * (active ? Math.max(0, 1 - Math.abs(1 - progress)) : 0.8);
    for (let i = 0; i < 16; i++) {
      const angle = (i * Math.PI) / 8;
      for (const scale of [0.55, 1])
        box(
          79 + Math.cos(angle) * radius * scale,
          22 + Math.sin(angle) * radius * scale,
          3,
          3,
          scale === 1 ? gold : '#ff887b',
        );
    }
  } else if (name === '運動会') {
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
  } else if (name === '定期テスト') {
    box(39, 5, 65, 38, white);
    for (let y = 12; y < 41; y += 6) box(45, y, 50, 1, '#b9c5d1');
    for (let i = 0; i < 24; i++) box(91 + i, 32 - i, 7, 7, i > 19 ? red : gold);
    box(89, 37, 4, 4, ink);
  } else if (name === '健康診断') {
    box(46, 5, 68, 38, ink);
    box(49, 8, 62, 32, white);
    box(53, 12, 54, 17, '#c5dfbb');
    box(56, 20, 48, 1, green);
    for (let i = 0; i < 10; i++)
      box(74 + i, 20 - Math.min(i, 10 - i) * 2, 2, 3, green);
    box(95, 32, 9, 4, red);
  } else if (name === '結婚式') {
    xs.forEach((x, i) => face(x, i, frame.smiles[i] ?? false));
  } else if (name === '初仕事' || name === '同窓会') {
    if (frame.phase === 'answer') face(80, frame.index, false);
    else
      xs.forEach((x, i) => {
        if (name === '同窓会') box(x - 18, 7, 36, 39, white);
        face(x, game.displayOrder[i] ?? i, false);
      });
  } else {
    xs.forEach((x, i) => {
      box(x - 18, 10, 36, 32, white);
      if (name === '一夜漬け') {
        box(x - 18, 10, 3, 32, blue);
        for (let y = 14; y < 41; y += 6) box(x - 20, y, 6, 2, ink);
        box(x - 12, 36, 26, 1, blue);
      }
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

// 見本と選択肢は同じ絵を使う。正解の違いはキャンバス内だけに描く。
export function paintItem(
  ctx: CanvasRenderingContext2D,
  name: string,
  match: boolean,
  left = 0,
  top = 0,
) {
  function rect(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(left + x, top + y, w, h);
  }
  const ink = '#46304a',
    gold = '#ffcd69',
    red = '#ce4130',
    green = '#497750';
  if (name === 'かくれんぼ') {
    rect(0, 6, 32, 14, green);
    rect(9, 6, 14, 10, '#ffc290');
    rect(10, 1, 12, 5, match ? red : '#4882ae');
    rect(7, 5, 17, 2, match ? red : '#4882ae');
    for (const x of [12, 18]) rect(x, 9, 2, 3, ink);
    for (let i = 0; i < 5; i++)
      rect(2 + i * 6, 13 + (i % 2) * 2, 5, 5, '#80b654');
  } else if (name === '虫とり') {
    rect(0, 0, 32, 20, '#84b552');
    for (let x = 1; x < 32; x += 5)
      rect(x, 12 + (x % 4), 2, 8 - (x % 4), green);
    rect(12, 2, 8, 5, ink);
    rect(9, 6, 14, 10, match ? red : gold);
    rect(15, 6, 2, 10, ink);
    for (const x of [11, 19]) for (const y of [8, 12]) rect(x, y, 2, 2, ink);
  } else if (name === '引っ越し') {
    rect(5, 3, 22, 16, '#b87542');
    rect(4, 1, 24, 5, '#eaaa61');
    rect(14, 1, 4, 6, '#ffe4ac');
    const icon = match
      ? [
          '...#...',
          '..###..',
          '#######',
          '.#####.',
          '..###..',
          '.##.##.',
          '.#...#.',
        ]
      : [
          '..###..',
          '.#####.',
          '#######',
          '#######',
          '#######',
          '.#####.',
          '..###..',
        ];
    icon.forEach((row, y) =>
      [...row].forEach((c, x) => {
        if (c === '#') rect(9 + 2 * x, 9 + y, 2, 1, ink);
      }),
    );
  } else {
    rect(0, 2, 32, 18, '#9477ac');
    rect(2, 5, 8, 11, ink);
    rect(22, 3, 9, 13, '#eac3bf');
    const color = match ? gold : '#c7e1ea';
    rect(6, 5, 10, 10, color);
    rect(9, 8, 4, 4, ink);
    rect(15, 9, 12, 3, color);
    rect(24, 12, 3, 4, color);
    rect(19, 12, 3, 3, color);
  }
}
