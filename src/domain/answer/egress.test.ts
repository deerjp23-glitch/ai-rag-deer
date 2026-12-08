import { describe, expect, it } from 'vitest';

import type { AnswerMode } from '../types';
import { describeEgress, egressTransitionNeedsConfirmation } from './egress';

const byok: AnswerMode = { kind: 'byok', profileId: 'deepseek-chat' };
const server: AnswerMode = {
  kind: 'server',
  profileId: 'bff-prod',
  endpoint: 'https://example.workers.dev/chat',
};
const replay: AnswerMode = { kind: 'replay' };

describe('describeEgress', () => {
  it('replay 模式全离线，不出网任何内容', () => {
    expect(describeEgress(replay)).toEqual({ leaves: false, items: [], retention: 'none' });
  });

  it('byok 模式声明问题和检索片段会离开本机', () => {
    const egress = describeEgress(byok);

    expect(egress.leaves).toBe(true);
    expect(egress.items).toEqual(['question', 'retrieved_context']);
    expect(egress.retention).toBe('unknown');
  });

  it('server 模式出网内容与 byok 一致（差别在转发路径，不在内容）', () => {
    expect(describeEgress(server)).toEqual(describeEgress(byok));
  });

  it('多轮请求补上 conversation_history，并透传接收方/留存策略', () => {
    const egress = describeEgress(byok, {
      includesHistory: true,
      recipient: 'api.deepseek.com',
      retention: 'session',
    });

    expect(egress.items).toEqual(['question', 'retrieved_context', 'conversation_history']);
    expect(egress.recipient).toBe('api.deepseek.com');
    expect(egress.retention).toBe('session');
  });

  it('每次调用返回独立数组，调用方修改不会污染下一次结果', () => {
    const first = describeEgress(byok);
    first.items.push('篡改');

    expect(describeEgress(byok).items).toHaveLength(2);
  });

  it('出网项均为非空语义键', () => {
    for (const mode of [byok, server]) {
      const { items } = describeEgress(mode);
      expect(items.length).toBeGreaterThan(0);
      for (const item of items) {
        expect(item.trim()).not.toBe('');
      }
    }
  });
});

describe('egressTransitionNeedsConfirmation', () => {
  it('replay → byok/server 必须确认', () => {
    expect(egressTransitionNeedsConfirmation(replay, byok)).toBe(true);
    expect(egressTransitionNeedsConfirmation(replay, server)).toBe(true);
  });

  it('byok ↔ server 必须确认', () => {
    expect(egressTransitionNeedsConfirmation(byok, server)).toBe(true);
    expect(egressTransitionNeedsConfirmation(server, byok)).toBe(true);
  });

  it('切回 replay 或同模式同接收方不需要确认', () => {
    expect(egressTransitionNeedsConfirmation(byok, replay)).toBe(false);
    expect(egressTransitionNeedsConfirmation(byok, byok)).toBe(false);
  });

  it('接收方或出网项变化必须确认', () => {
    expect(egressTransitionNeedsConfirmation(byok, byok, { recipient: 'api.example.com' })).toBe(
      true,
    );
    expect(egressTransitionNeedsConfirmation(byok, byok, { includesHistory: true })).toBe(true);
  });
});
