import { globSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const idsIn = (pattern: string, id: RegExp) =>
  globSync(pattern)
    .flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(id)].map((match) => match[1]),
    )
    .sort();

it('仕様の受け入れ基準とシナリオのタグが過不足なく対応している', () => {
  const criteria = idsIn('specs/*/spec.md', /^- \*\*(AC-\d{3}-\d+)\*\*/gm);
  const tags = idsIn('features/**/*.feature', /@(AC-\d{3}-\d+)\b/g);

  expect(criteria.length).toBeGreaterThan(0);
  expect(new Set(criteria).size).toBe(criteria.length);
  expect([...new Set(tags)]).toEqual(criteria);
});
