import type { AnswerMode, Egress, EgressContext } from '../types';

/**
 * 出网内容项（01 §8.3 表格）：
 * - `byok`：问题 + 检索片段（约 3000 token）直连 Provider；
 * - `server`：内容相同，只是经 BFF 转发 —— 差别在路径，不在出网内容；
 * - 多轮时还会带上 `conversation_history`（G8）。
 */
const REMOTE_ITEMS = ['question', 'retrieved_context'] as const;

/**
 * 声明「这种模式下什么会离开本机」。
 *
 * `context` 是请求级信息（G8）：是否带 history、接收方、服务端是否留存。
 * 设置页在任何“从不出网 → 出网”或接收方变化的切换前，都必须展示结果再让用户确认。
 */
export function describeEgress(mode: AnswerMode, context: EgressContext = {}): Egress {
  if (mode.kind === 'replay') {
    return { leaves: false, items: [], retention: 'none' };
  }

  const items: string[] = [...REMOTE_ITEMS];
  if (context.includesHistory) items.push('conversation_history');

  return {
    leaves: true,
    items,
    recipient: context.recipient,
    retention: context.retention ?? 'unknown',
  };
}

/**
 * 判断一次模式切换是否需要 egress 确认（G8）。
 *
 * 覆盖三类：`replay → byok/server`、`byok ↔ server`、接收方或出网项变化。
 * 从出网切回 `replay` 不需要确认。
 */
export function egressTransitionNeedsConfirmation(
  prev: AnswerMode,
  next: AnswerMode,
  context: EgressContext = {},
): boolean {
  const before = describeEgress(prev);
  const after = describeEgress(next, context);

  if (!after.leaves) return false;
  if (!before.leaves) return true;
  if (prev.kind !== next.kind) return true;
  if (before.recipient !== after.recipient) return true;
  return before.items.join('\u0000') !== after.items.join('\u0000');
}
