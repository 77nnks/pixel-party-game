import { ESLint } from 'eslint';
import { expect, it } from 'vitest';

const eslint = new ESLint();

it.each([
  '../worker/index.ts',
  '../worker',
  '../application/playback.ts',
  '../ui/game/game-screen.ts',
])('ドメインから %s を読み込めない', async (path) => {
  const [result] = await eslint.lintText(`import '${path}';`, {
    filePath: 'src/domain/example.ts',
  });
  expect(result?.messages).toContainEqual(
    expect.objectContaining({ ruleId: 'no-restricted-imports' }),
  );
});

it('ドメイン内で共通の型を参照できる', async () => {
  const [result] = await eslint.lintText("import '../shared/types.ts';", {
    filePath: 'src/domain/match/example.ts',
  });
  expect(result?.messages).toEqual([]);
});

it.each(['romance', 'life-catalog'])(
  '%s は振り返りの型や処理に依存しない',
  async (area) => {
    const [result] = await eslint.lintText(
      "import type { Marks } from '../life-review/axes.ts';",
      { filePath: `src/domain/${area}/example.ts` },
    );
    expect(result?.messages).toContainEqual(
      expect.objectContaining({ ruleId: 'no-restricted-imports' }),
    );
  },
);
