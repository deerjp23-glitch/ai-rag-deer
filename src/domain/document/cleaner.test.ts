import { describe, expect, it } from 'vitest';

import { cleanText } from './cleaner';

describe('cleanText', () => {
  it('normalizes line breaks and joins hyphenated line breaks', () => {
    expect(cleanText('本-\r\n地知\r\n识')).toBe('本地知\n识');
    expect(cleanText('exam-\nple')).toBe('example');
  });

  it('compresses whitespace and removes common page labels', () => {
    expect(cleanText('  第一段   内容  \n第 3 页\n\n第二段 ')).toBe('第一段 内容\n第二段');
  });
});
