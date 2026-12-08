import { describe, expect, it } from 'vitest';

import type { AnswerMode, LLMKind, LLMProfile } from '../types';
import { isProfileCompatibleWithMode, profileKindForMode } from './mode';

function profile(kind: LLMKind): LLMProfile {
  return {
    id: `p-${kind}`,
    label: kind,
    kind,
    auth: kind === 'replay' ? 'none' : 'byok',
    limits: { maxContext: 4096, stream: true },
  };
}

describe('profileKindForMode', () => {
  it.each<[AnswerMode, LLMKind]>([
    [{ kind: 'replay' }, 'replay'],
    [{ kind: 'byok', profileId: 'p' }, 'openai-compat'],
    [{ kind: 'server', profileId: 'p', endpoint: 'https://e' }, 'proxy'],
  ])('maps %j to %s', (mode, kind) => {
    expect(profileKindForMode(mode)).toBe(kind);
  });
});

describe('isProfileCompatibleWithMode', () => {
  it('接受匹配的 profile', () => {
    expect(isProfileCompatibleWithMode({ kind: 'replay' }, profile('replay'))).toBe(true);
    expect(
      isProfileCompatibleWithMode({ kind: 'byok', profileId: 'p' }, profile('openai-compat')),
    ).toBe(true);
    expect(
      isProfileCompatibleWithMode(
        { kind: 'server', profileId: 'p', endpoint: 'https://e' },
        profile('proxy'),
      ),
    ).toBe(true);
  });

  it('拒绝不匹配的 profile', () => {
    expect(isProfileCompatibleWithMode({ kind: 'byok', profileId: 'p' }, profile('proxy'))).toBe(
      false,
    );
    expect(isProfileCompatibleWithMode({ kind: 'replay' }, profile('openai-compat'))).toBe(false);
  });
});
