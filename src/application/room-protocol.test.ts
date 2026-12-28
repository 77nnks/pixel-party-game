import { describe, expect, it } from 'vitest';
import { initialAvatar } from '../domain/avatar/index.ts';
import { readClientMessage, readCode } from './room-protocol.ts';

const read = (value: unknown) => readClientMessage(JSON.stringify(value));

describe('端末から届いた言葉', () => {
  it.each([
    { type: 'enter', token: null },
    { type: 'avatar', avatar: initialAvatar },
    { type: 'length', lifeLength: 'normal' },
    { type: 'act', mark: 'm', action: { kind: 'choose', choiceId: 'a' } },
    { type: 'act', mark: 'm', action: { kind: 'cheerLove', for: null } },
    { type: 'vote', absentee: 'p1', vote: 'wait' },
    { type: 'pace', pace: { talk: 't', line: 2 } },
    { type: 'react', reaction: '拍手' },
  ])('決まった形 $type は、そのまま読む', (message) => {
    expect(read(message)).toEqual(message);
  });

  it.each([
    null,
    [],
    { type: 'なぞ' },
    { type: 'enter', token: 3 },
    { type: 'avatar', avatar: { ...initialAvatar, hair: '炎' } },
    { type: 'avatar', avatar: { ...initialAvatar, name: 'あ'.repeat(3000) } },
    { type: 'length', lifeLength: 'forever' },
    { type: 'act', mark: 'm', action: { kind: 'play', score: '1' } },
    { type: 'act', mark: 'm', action: null },
    { type: 'act', mark: 'm', action: { kind: 'なぞ' } },
    { type: 'pace', pace: { talk: 't', line: 0.5 } },
    { type: 'react', reaction: '怒る' },
  ])('形の違う %j は、受け付けない', (message) => {
    expect(read(message)).toBeNull();
  });

  it('JSONでない文字は、受け付けない', () => {
    expect(readClientMessage('{')).toBeNull();
  });
});

it('合言葉は、全角や空白があっても読める', () => {
  expect(readCode(' １２３ 456')).toBe('123456');
  expect(readCode('12345')).toBeNull();
  expect(readCode('12345a')).toBeNull();
});
