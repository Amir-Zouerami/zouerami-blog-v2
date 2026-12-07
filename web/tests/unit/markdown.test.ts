import { describe, expect, it } from 'vitest';
import { readingMinutes, renderMarkdown } from '../../src/lib/markdown';

const opts = { resolveImage: (n: string) => `/pb/api/files/posts/ID/${n}` };

describe('renderMarkdown', { timeout: 30000 }, () => {
  it('numbers h2 headings /01 /02 and returns them for the TOC with stable ids', async () => {
    const { html, headings } = await renderMarkdown('## One\n\ntext\n\n## Two\n', opts);
    expect(headings).toEqual([
      { id: 'one', text: 'One' },
      { id: 'two', text: 'Two' },
    ]);
    expect(html).toContain('<h2 id="one"><span>/01</span>One<a class="anchor"');
    expect(html).toContain('<span>/02</span>Two');
  });

  it('gives Persian headings usable ids', async () => {
    const { headings } = await renderMarkdown('## مشکلِ زیادی‌کاری\n', opts);
    expect(headings[0]?.id).toBeTruthy();
    expect(headings[0]?.text).toBe('مشکلِ زیادی‌کاری');
  });

  it('resolves img: references to PocketBase file URLs and wraps them in a figure', async () => {
    const { html } = await renderMarkdown('![Fig. 1 caption](img:pic_abc.png)', opts);
    expect(html).toContain('src="/pb/api/files/posts/ID/pic_abc.png"');
    expect(html).toContain('<figure>');
    expect(html).toContain('<figcaption>Fig. 1 caption</figcaption>');
    expect(html).toContain('loading="lazy"');
  });

  it('highlights fenced code with shiki and wraps it in the terminal block with a copy button', async () => {
    const { html } = await renderMarkdown('```ts\nconst a: number = 1;\n```', opts);
    expect(html).toContain('class="term"');
    expect(html).toContain('<span>ts</span>');
    expect(html).toContain('class="copy"');
    expect(html).toContain('shiki');
  });

  it('does not crash on an unknown code language', async () => {
    const { html } = await renderMarkdown('```nonsenselang\nx\n```', opts);
    expect(html).toContain('class="term"');
  });

  it('never emits raw HTML or script from the markdown source', async () => {
    const { html } = await renderMarkdown(
      'hi <script>alert(1)</script> <img src=x onerror=alert(1)>\n\n[x](javascript:alert(1))',
      opts,
    );
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toMatch(/onerror/i);
    expect(html).not.toMatch(/href="javascript:/i);
  });

  it('opens external links safely and keeps internal links in the tab', async () => {
    const { html } = await renderMarkdown('[a](https://example.com) [b](/blog)', opts);
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('<a href="/blog">b</a>');
  });

  it('renders GFM footnotes, lists and blockquotes', async () => {
    const { html } = await renderMarkdown(
      '> quote\n\n- a\n- b\n\nnote[^1]\n\n[^1]: the note',
      opts,
    );
    expect(html).toContain('<blockquote>');
    expect(html).toContain('<li>a</li>');
    expect(html).toContain('the note');
  });

  it('handles empty input', async () => {
    expect(await renderMarkdown('', opts)).toEqual({ html: '', headings: [], references: [] });
  });
});

describe('diagrams, heading levels and themes', () => {
  it('turns mermaid fences into a diagram block (source kept as text, not highlighted)', async () => {
    const { html } = await renderMarkdown('```mermaid\nflowchart LR\n  A --> B\n```', opts);
    expect(html).toContain('class="mermaid-block"');
    expect(html).toContain('<pre class="mermaid-src">flowchart LR');
    expect(html).toContain('A --');
    expect(html).not.toContain('class="term"');
    expect(html).not.toContain('shiki');
  });
  it('keeps ordinary fences as code blocks next to a diagram', async () => {
    const { html } = await renderMarkdown(
      '```mermaid\nA-->B\n```\n\n```ts\nconst a = 1\n```',
      opts,
    );
    expect(html.match(/mermaid-block/g)).toHaveLength(1);
    expect(html).toContain('class="term"');
  });
  it('gives h3–h6 ids but numbers and lists only h2 in the TOC', async () => {
    const { html, headings } = await renderMarkdown(
      '## A\n\n### B\n\n#### C\n\n##### D\n\n###### E',
      opts,
    );
    for (const t of ['h3', 'h4', 'h5', 'h6']) expect(html).toMatch(new RegExp(`<${t} id="[a-z]"`));
    expect(headings).toEqual([{ id: 'a', text: 'A' }]);
    expect(html).not.toContain('<h3 id="b"><span>');
  });
  it('uses Persian numerals for Persian posts', async () => {
    const fa = await renderMarkdown('## الف\n\n## ب', { ...opts, numerals: 'fa' });
    expect(fa.html).toContain('<span>/۰۱</span>');
    expect(fa.html).toContain('<span>/۰۲</span>');
  });
  it('highlights code with the GitHub Dark palette', async () => {
    const { html } = await renderMarkdown('```ts\nconst a = 1\n```', opts);
    expect(html).toContain('--shiki-dark-bg:#0d1117');
  });
});

describe('readingMinutes', () => {
  it('is at least 1 and scales with length', () => {
    expect(readingMinutes('')).toBe(1);
    expect(readingMinutes('word '.repeat(400))).toBe(2);
    expect(readingMinutes('word '.repeat(2000))).toBe(10);
  });
});

describe('highlighter start-up', { timeout: 30000 }, () => {
  const o = { resolveImage: (n: string) => n, lang: 'en' as const };
  it('the first document renders quickly (no multi-second cold start)', async () => {
    const t = performance.now();
    await renderMarkdown('hello', o);
    expect(performance.now() - t).toBeLessThan(4000);
  });
  it('highlights languages that are not preloaded, and falls back to plain text for unknown ones', async () => {
    const rust = await renderMarkdown('```rust\nfn main() {}\n```', o);
    expect(rust.html).toContain('style=');
    const odd = await renderMarkdown('```notalanguage\nx\n```', o);
    expect(odd.html).toContain('<pre');
  });

  it('a one-line formula inside a list item stays in the item and swallows nothing after it', async () => {
    const { html, headings } = await renderMarkdown(
      '3. **Addressing**: a pointer:\n   $$x = (a, b)$$\n   Then more of the item.\n\n## After the list',
      opts,
    );
    expect(headings.map((h) => h.text)).toEqual(['After the list']);
    expect(html).toContain('katex-display');
    expect(html).not.toContain('katex-error');
    expect(html.indexOf('Then more of the item.')).toBeLessThan(html.indexOf('</li>'));
  });

  it('typesets LaTeX formulas on the server: $$ on one line is a display formula, $ is inline', async () => {
    const { html } = await renderMarkdown(
      '$$\\text{CTID} = (\\text{Block Number: 4 bytes}, \\text{Offset Number: 2 bytes})$$\n\nIs $x^2$ inline.',
      opts,
    );
    expect(html).toContain('katex-display');
    expect(html).toContain('class="katex"');
    expect(html).toContain('Block Number: 4 bytes');
    expect(html).not.toContain('$$');
  });

  it('leaves dollars in code alone and shows broken formulas as text instead of failing', async () => {
    const code = await renderMarkdown('```\n$$a$$\n```\n\n`$x$`', opts);
    expect(code.html).not.toContain('katex');
    const bad = await renderMarkdown('$$\\frac{1}{$$', opts);
    expect(bad.html).toContain('<');
  });
});

describe('lists numbered with Persian digits', () => {
  const render = (md: string) => renderMarkdown(md, { lang: 'fa', resolveImage: (n) => n });

  it('become real lists, also right under a line of text', async () => {
    const { html } = await render('دو مشکل پیش میاد:\n۱. **اول** متن\n۲. دوم متن');
    expect(html).toMatch(/<p>دو مشکل پیش میاد:<\/p>\s*<ol>/);
    expect(html.match(/<li>/g)).toHaveLength(2);
    expect(html).not.toContain('۱.');
  });

  it('keep their starting number, nesting, quotes and Arabic digits', async () => {
    expect((await render('۳. سه\n۴. چهار')).html).toContain('<ol start="3">');
    expect((await render('- مورد\n  ۱. زیرمورد')).html).toMatch(/<ul>[\s\S]*<ol>/);
    expect((await render('> ۱. در نقل قول')).html).toMatch(/<blockquote>\s*<ol>/);
    expect((await render('١. عربی')).html).toContain('<ol>');
    expect((await render('۱) پرانتز')).html).toContain('<ol>');
  });

  it('leaves code and numbers inside a sentence alone', async () => {
    expect((await render('```text\n۱. در کد\n```')).html).toContain('۱. در کد');
    const { html } = await render('سال ۱۴۰۳. بعدش\nنسخه ۱.۲ اومد');
    expect(html).not.toContain('<ol');
    expect((await render('۱.۵ برابر شد')).html).toContain('۱.۵');
  });
});

describe('a new line in the source is a new line on the page', () => {
  const render = (md: string) => renderMarkdown(md, { resolveImage: (n) => n });

  it('in paragraphs, list items and quotes', async () => {
    expect((await render('first line\nsecond **bold**\nthird')).html).toMatch(
      /first line<br>\s*second <strong>bold<\/strong><br>\s*third/,
    );
    expect((await render('- item\n  its second line')).html).toMatch(/item<br>\s*its second line/);
    expect((await render('> one\n> two')).html).toMatch(/one<br>\s*two/);
  });

  it('but not in code, tables or between blocks', async () => {
    expect((await render('```text\na\nb\n```')).html).not.toContain('<br');
    expect((await render('| a |\n| - |\n| b |')).html).not.toContain('<br');
    expect((await render('one\n\ntwo')).html).not.toContain('<br');
  });

  it('keeps the words around a citation apart', async () => {
    const { references } = await render('first\nsecond[@a]\n\n[@a]: https://example.com "A"');
    expect(references[0]?.cites[0]?.text).toBe('first second');
  });
});
