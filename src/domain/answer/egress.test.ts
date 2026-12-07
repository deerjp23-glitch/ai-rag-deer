import { describe, expect, it } from 'vitest';

import type { AnswerMode } from '../types';
import { describeEgress } from './egress';

describe('describeEgress', () => {
  it('replay 模式全离线，不出网任何内容', () => {
    expect(describeEgress({ kind: 'replay' })).toEqual({ leaves: false, items: [] });
  });

  it('byok 模式声明「问题 + 检索片段」会离开本机', () => {
    const egress = describeEgress({ kind: 'byok', profileId: 'deepseek-chat' });

    expect(egress.leaves).toBe(true);
    expect(egress.items).toEqual(['问题文本', '检索片段（约 3000 token）']);
  });

  it('server 模式出网内容与 byok 一致（差别在转发路径，不在内容）', () => {
    const byok = describeEgress({ kind: 'byok', profileId: 'bff-prod' });
    const server = describeEgress({
      kind: 'server',
      profileId: 'bff-prod',
      endpoint: 'https://example.workers.dev/chat',
    });

    expect(server).toEqual(byok);
  });

  it('每次调用返回独立数组，调用方修改不会污染下一次结果', () => {
    const first = describeEgress({ kind: 'byok', profileId: 'a' });
    first.items.push('篡改');

    expect(describeEgress({ kind: 'byok', profileId: 'a' }).items).toHaveLength(2);
  });

  it('出网项均为可直接渲染的非空字符串', () => {
    const modes: AnswerMode[] = [
      { kind: 'byok', profileId: 'a' },
      { kind: 'server', profileId: 'b', endpoint: 'https://e' },
    ];

    for (const mode of modes) {
      const { items } = describeEgress(mode);
      expect(items.length).toBeGreaterThan(0);
      for (const item of items) {
        expect(item.trim()).not.toBe('');
      }
    }
  });
});
