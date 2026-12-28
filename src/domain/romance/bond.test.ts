import { describe, expect, it } from 'vitest';
import { lifeCatalog } from '../life-catalog/catalog.ts';
import {
  type Bond,
  knownValue,
  loveOptions,
  loveOutlookOf,
  prospectOf,
} from './bond.ts';

const [character] = lifeCatalog.characters;
const bond = (more: Partial<Bond> = {}): Bond => ({
  character: character?.id ?? '',
  stage: 'met',
  closeness: 0,
  ...more,
});

describe('縁', () => {
  it('結婚は、大人になるまで選べない', () => {
    expect(loveOptions(bond({ stage: 'lover' }), 18)).not.toContain('marry');
    expect(loveOptions(bond({ stage: 'lover' }), 45)).toContain('marry');
    expect(loveOptions(bond({ stage: 'married' }), 45)).toContain('gather');
  });

  it('大事にしているものは、仲を深めるか、恋人になると見える', () => {
    expect(knownValue(null, lifeCatalog)).toBeNull();
    expect(knownValue(bond(), lifeCatalog)).toBeNull();
    expect(knownValue(bond({ closeness: 1 }), lifeCatalog)).toBe(
      character?.value,
    );
    expect(knownValue(bond({ stage: 'lover' }), lifeCatalog)).toBe(
      character?.value,
    );
  });

  it('見込みは、合うほど、深めるほど、応援されるほど明るい', () => {
    expect(loveOutlookOf(prospectOf(0, 0))).toBe('faint');
    expect(loveOutlookOf(prospectOf(1, 1))).toBe('fair');
    expect(loveOutlookOf(prospectOf(2, 2))).toBe('bright');
    expect(prospectOf(0, 0, 1)).toBeGreaterThan(prospectOf(0, 0));
  });
});
