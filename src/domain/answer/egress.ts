import type { AnswerMode, Egress } from '../types';

/**
 * 出网内容项（01 §8.3 表格）：
 * - `byok`：问题 + 检索片段（约 3000 token）直连 Provider；
 * - `server`：内容相同，只是经 BFF 转发 —— 差别在路径，不在出网内容。
 */
const QUESTION = '问题文本';
const RETRIEVED_CONTEXT = '检索片段（约 3000 token）';

/**
 * 声明「这种模式下什么会离开本机」。
 * 设置页在 `byok ↔ server` 互切前必须展示本函数结果再让用户确认（01 §8.3 硬规则 2）。
 * 默认 `replay`：全离线，无任何内容出网。
 */
export function describeEgress(mode: AnswerMode): Egress {
  switch (mode.kind) {
    case 'replay':
      return { leaves: false, items: [] };
    case 'byok':
    case 'server':
      return { leaves: true, items: [QUESTION, RETRIEVED_CONTEXT] };
  }
}
