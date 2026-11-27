import {
  LINK_PROTOCOLS,
  MAX_IMAGE_DATA_URL_LENGTH,
  sanitizeColor,
  sanitizeImageDataUrl,
  sanitizeImageSrc,
  sanitizeNumber,
  sanitizeText,
  sanitizeUrl,
} from './sanitize';

describe('sanitizeUrl', () => {
  it('accepts http(s) urls and normalises them', () => {
    expect(sanitizeUrl('https://example.com')).toBe('https://example.com/');
    expect(sanitizeUrl('  http://example.com/a?b=1 ')).toBe('http://example.com/a?b=1');
  });

  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    ' javascript:alert(1)',
    'java\tscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'file:///etc/passwd',
    '/relative/path',
    '//evil.com',
    'https://user:pass@example.com',
    'not a url',
  ])('rejects %s', (input) => {
    expect(sanitizeUrl(input)).toBe('');
  });

  it('only allows mailto when asked', () => {
    expect(sanitizeUrl('mailto:hi@example.com')).toBe('');
    expect(sanitizeUrl('mailto:hi@example.com', LINK_PROTOCOLS)).toBe('mailto:hi@example.com');
  });

  it('rejects non-strings and very long values', () => {
    expect(sanitizeUrl(42)).toBe('');
    expect(sanitizeUrl({ toString: () => 'https://x.com' })).toBe('');
    expect(sanitizeUrl(`https://example.com/${'a'.repeat(3000)}`)).toBe('');
  });
});

describe('sanitizeColor', () => {
  it('accepts hex and transparent', () => {
    expect(sanitizeColor('#FFF', '#000')).toBe('#fff');
    expect(sanitizeColor('#12abEF', '#000')).toBe('#12abef');
    expect(sanitizeColor('transparent', '#000')).toBe('transparent');
  });

  it.each([
    'red; background: url(https://evil.com/x)',
    'url(javascript:alert(1))',
    'expression(alert(1))',
    'var(--x)',
    '#12345',
    'rgb(0,0,0)',
    '',
  ])('falls back for %s', (input) => {
    expect(sanitizeColor(input, '#000000')).toBe('#000000');
  });
});

describe('sanitizeText', () => {
  it('keeps normal text, newlines and markup-looking text as-is', () => {
    expect(sanitizeText('<b>hi</b>\nthere', 100)).toBe('<b>hi</b>\nthere');
  });

  it('strips control and bidi override characters', () => {
    expect(sanitizeText('a\u0000b‮c\u0007', 100)).toBe('abc');
  });

  it('truncates to the max length', () => {
    expect(sanitizeText('abcdef', 3)).toBe('abc');
  });
});

describe('sanitizeNumber', () => {
  it('clamps and rounds', () => {
    expect(sanitizeNumber(200, 0, 96, 16)).toBe(96);
    expect(sanitizeNumber(-5, 0, 96, 16)).toBe(0);
    expect(sanitizeNumber(12.6, 0, 96, 16)).toBe(13);
  });

  it('falls back on garbage', () => {
    expect(sanitizeNumber(NaN, 0, 96, 16)).toBe(16);
    expect(sanitizeNumber(Infinity, 0, 96, 16)).toBe(16);
    expect(sanitizeNumber('12px', 0, 96, 16)).toBe(16);
    expect(sanitizeNumber(null, 0, 96, 16)).toBe(16);
  });
});

describe('sanitizeImageDataUrl / sanitizeImageSrc', () => {
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

  it('accepts base64 PNG / JPEG / GIF / WebP data URLs unchanged', () => {
    expect(sanitizeImageDataUrl(png)).toBe(png);
    for (const type of ['jpeg', 'gif', 'webp']) {
      const url = `data:image/${type};base64,AAAA`;
      expect(sanitizeImageDataUrl(url)).toBe(url);
    }
  });

  it.each([
    ['SVG (can carry script)', 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='],
    ['not an image', 'data:text/html;base64,PHNjcmlwdD4='],
    ['not base64', 'data:image/png,<svg onload=alert(1)>'],
    ['extra parameters', 'data:image/png;charset=utf-8;base64,AAAA'],
    ['invalid base64 characters', 'data:image/png;base64,AA"A><script>'],
    ['bad base64 length', 'data:image/png;base64,AAAAA'],
    ['trailing content', `data:image/png;base64,AAAA\nhttps://evil.example`],
  ])('rejects %s', (_label, input) => {
    expect(sanitizeImageDataUrl(input)).toBe('');
  });

  it('rejects data URLs over the size limit', () => {
    const big = `data:image/png;base64,${'A'.repeat(MAX_IMAGE_DATA_URL_LENGTH)}`;
    expect(sanitizeImageDataUrl(big)).toBe('');
  });

  it('sanitizeImageSrc takes uploads or http(s) URLs only', () => {
    expect(sanitizeImageSrc(png)).toBe(png);
    expect(sanitizeImageSrc('https://example.com/a.png')).toBe('https://example.com/a.png');
    expect(sanitizeImageSrc('javascript:alert(1)')).toBe('');
    expect(sanitizeImageSrc('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=')).toBe('');
    expect(sanitizeImageSrc(42)).toBe('');
  });
});
