import type { AnswerMode, LLMKind, LLMProfile } from '../types';

/**
 * G5：`AnswerMode.kind` → `LLMProfile.kind` 的唯一映射。
 *
 * - replay  → replay
 * - byok    → openai-compat（浏览器直连）
 * - server  → proxy（经 BFF）
 *
 * 只允许这一处做映射；页面/use-case 不得各自判断。
 */
const MODE_TO_PROFILE_KIND: Record<AnswerMode['kind'], LLMKind> = {
  replay: 'replay',
  byok: 'openai-compat',
  server: 'proxy',
};

export function profileKindForMode(mode: AnswerMode): LLMKind {
  return MODE_TO_PROFILE_KIND[mode.kind];
}

/** 模式与 profile 是否匹配；设置页选中 profile 前必须用它校验。 */
export function isProfileCompatibleWithMode(mode: AnswerMode, profile: LLMProfile): boolean {
  return profile.kind === profileKindForMode(mode);
}
