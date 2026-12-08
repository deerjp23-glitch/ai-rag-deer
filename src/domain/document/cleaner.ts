/**
 * 统一换行、移除软连字符和断行连字符，并压缩空白与重复页眉页脚。
 * 保留段落换行，不解析 Markdown 标记。
 */
export function cleanText(raw: string): string {
  let text = raw.replace(/\r\n?/g, '\n').replace(/\u00ad/g, '');

  text = text
    .replace(/([^\s])-[ \t]*\n[ \t]*([^\s])/g, '$1$2')
    .replace(/([^\s])-\n([^\s])/g, '$1$2');

  text = text
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter((line, index, lines) => {
      if (!line) return false;
      if (/^(?:第\s*\d+\s*[页頁]|page\s*\d+(?:\s*\/\s*\d+)?|\d+\s*\/\s*\d+)$/i.test(line)) {
        return false;
      }
      if (index > 0 && lines[index - 1] === line) return false;
      return true;
    })
    .join('\n');

  return text.replace(/\n{3,}/g, '\n\n').trim();
}
