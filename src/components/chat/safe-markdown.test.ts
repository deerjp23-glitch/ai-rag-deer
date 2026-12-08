import { describe, expect, it } from 'vitest';

import { renderSafeMarkdown } from './safe-markdown';

describe('renderSafeMarkdown', () => {
  it('保留正常 Markdown', () => {
    expect(renderSafeMarkdown('**bold**')).toContain('<strong>bold</strong>');
  });

  it('转义原始 HTML，不执行 script', () => {
    const html = renderSafeMarkdown('<script>alert(1)</script>');

    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<script>');
  });

  it('把 javascript: 链接降级为 #', () => {
    const html = renderSafeMarkdown('[x](javascript:alert(1))');

    expect(html).toContain('href="#"');
    expect(html).not.toContain('javascript:');
  });

  it('保留 https 链接并加 rel', () => {
    const html = renderSafeMarkdown('[x](https://example.com)');

    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it('图片只输出 alt 文本，不请求远程资源', () => {
    const html = renderSafeMarkdown('![alt](https://example.com/a.png)');

    expect(html).toContain('alt');
    expect(html).not.toContain('<img');
  });
});
