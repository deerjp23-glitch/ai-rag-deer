import { Marked } from 'marked';

const SAFE_LINK = /^(https?:|mailto:|#|\/|\.{1,2}\/)/i;

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * 安全的 Markdown 渲染（T17 / SECURITY）：
 * - 原始 HTML 一律转义，不执行；
 * - 只允许 http(s)/mailto/锚点/相对路径链接，`javascript:` 等降级为 `#`；
 * - 图片只输出 alt 文本，避免远程图片泄露 referrer。
 *
 * 这是渲染策略的兜底，不替代部署层 CSP。
 */
const markdown = new Marked({
  renderer: {
    html({ text }) {
      return escapeHtml(text);
    },
    link({ href, title, tokens }) {
      const text = this.parser.parseInline(tokens);
      const safeHref = SAFE_LINK.test(href) ? href : '#';
      const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
      return `<a href="${escapeHtml(safeHref)}"${titleAttr} rel="noopener noreferrer">${text}</a>`;
    },
    image({ text }) {
      return escapeHtml(text);
    },
  },
});

export function renderSafeMarkdown(source: string): string {
  return markdown.parse(source) as string;
}
