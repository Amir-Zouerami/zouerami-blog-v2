import { useEffect, useRef, useState } from 'react';
import { CALLOUTS } from '../../lib/markdown-callouts';
import { Button } from '../../ui/Button';
import { previewMarkdown } from '../api';
import { useToast } from '../ui';

interface Entry {
  id: string;
  title: string;
  text: string;
  /** Typed in the editor; the result beside it comes from the real renderer. */
  source: string;
}

const lines = (...l: string[]) => l.join('\n');

const ENTRIES: Entry[] = [
  {
    id: 'headings',
    title: 'Headings',
    text: 'The title field is the page title, so start sections with ##. Each ## is numbered and listed in the table of contents; every heading gets a “#” link for sharing.',
    source: lines('## A section', '', '### A smaller heading'),
  },
  {
    id: 'text',
    title: 'Text',
    text: 'Raw HTML is removed. Web links open in a new tab.',
    source: lines(
      '**bold**, *italic*, ~~struck through~~, `inline code`',
      '',
      'A [link](https://example.com) and a bare one: https://example.com',
    ),
  },
  {
    id: 'lists',
    title: 'Lists, tasks and quotes',
    text: 'Indent by the width of the marker to nest. Persian numbers (۱. ۲.) make a numbered list too. A new line is a new line on the page; a blank line starts a new paragraph.',
    source: lines(
      '- one',
      '- two',
      '  - nested',
      '',
      '1. first',
      '2. second',
      '',
      '- [x] done',
      '- [ ] to do',
      '',
      '> A quote.',
    ),
  },
  {
    id: 'tables',
    title: 'Tables',
    text: 'The colons choose the alignment of a column.',
    source: lines('| Name | Size | Time |', '| :--- | :--: | ---: |', '| uuid | 16 B | 3 ms |'),
  },
  {
    id: 'images',
    title: 'Pictures',
    text: 'Drop, paste or use “Image” / “Gallery” in the toolbar. A picture alone in its paragraph gets the text in [ ] as its caption. (Here it shows as missing: the manual has no uploads.)',
    source: '![The caption](img:the-file-name)',
  },
  {
    id: 'sync',
    title: 'The same pictures in English and Persian',
    text: 'Give a picture a short name and write that name in both languages, each with its own caption: img:musk-tweet. Then fill it once, under “Pictures in the text” below the editor (Upload or Gallery). The name is matched to the file name, ignoring case, - and _, and the extension. Uploading again under the same name replaces the picture in both. Use at least three latin letters or digits. A name with no picture is left out of the page, and publishing asks first. Avoid very general names: any upload called “image” answers to img:image.',
    source: '![Elon Musk’s reply](img:musk-tweet)',
  },
  {
    id: 'callouts',
    title: 'Callouts',
    text: `Kinds: ${CALLOUTS.join(', ')}. The title in [ ] is optional.`,
    source: lines(
      ':::tip',
      'A short tip.',
      ':::',
      '',
      ':::warning[Careful]',
      'This one has its own title.',
      ':::',
    ),
  },
  {
    id: 'code',
    title: 'Code blocks',
    text: 'Name the language after the opening fence. The block gets highlighting and a copy button.',
    source: lines('```ts', 'const answer: number = 42;', '```'),
  },
  {
    id: 'diagrams',
    title: 'Diagrams',
    text: 'A code block named mermaid is drawn as a diagram, with zoom and pan on the page.',
    source: lines(
      '```mermaid',
      'flowchart LR',
      '  A[Write] --> B{Review}',
      '  B --> C[Publish]',
      '```',
    ),
  },
  {
    id: 'math',
    title: 'Formulas',
    text: 'LaTeX: single dollars inside a sentence, double dollars for a formula of its own. A broken formula shows its source.',
    source: lines('The cost is $O(\\log n)$.', '', '$$\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}$$'),
  },
  {
    id: 'footnotes',
    title: 'Footnotes',
    text: 'The note text can sit anywhere in the post; it is printed at the end.',
    source: lines('A claim with a footnote.[^1]', '', '[^1]: The footnote itself.'),
  },
  {
    id: 'citations',
    title: 'Citations and the References box',
    text: 'Cite with [@key], or highlight a phrase with [the phrase][@key]. Define each key once, anywhere, as: [@key]: address "Title | by: Authors, year | fig: number = what it means | note: why it matters | type: kind". Only the address is required, fields are separated by " | ", and the box under the post lists cited sources in the order first cited. Keys use a–z, 0–9, . _ : -. Kinds: benchmark, paper, code, docs, video, article, link (usually guessed from the address).',
    source: lines(
      'Inserts get slower with random keys.[@pg-bench] See [the full study][@pg-bench] and [the docs][@pg-docs].',
      '',
      '[@pg-bench]: https://example.com/benchmarks "Random key inserts | by: A. Author, 2026 | fig: 1.8× = slower inserts | note: Measured on a large table | type: benchmark"',
      '[@pg-docs]: https://www.postgresql.org/docs/ "PostgreSQL documentation"',
    ),
  },
  {
    id: 'post-citations',
    title: 'Citing another post of this blog',
    text: 'Use its slug after post: — no definition needed; title, date and link come from the site. Works for published posts; otherwise it stays as typed.',
    source:
      'As I wrote before [@post:the-slug-of-the-post], or [in that article][@post:the-slug-of-the-post].',
  },
];

const SHORTCUTS: [string, string][] = [
  ['Ctrl+S', 'Save'],
  ['Ctrl+B / Ctrl+I / Ctrl+E', 'Bold / italic / inline code'],
  ['Ctrl+K', 'Link'],
  ['Ctrl+Shift+X', 'Struck through'],
  ['Ctrl+Alt+1 … 4', 'Heading level'],
  ['Ctrl+Alt+C', 'Code block'],
  ['Ctrl+Shift+8 / 7 / 9', 'Bulleted list / numbered list / quote'],
  ['Ctrl+Z / Ctrl+Shift+Z or Ctrl+Y', 'Undo / redo'],
  ['Ctrl+F', 'Find and replace'],
  ['Right-click or Shift+F10', 'Editor menu'],
  ['Shift+right-click', 'The browser’s own menu (spelling)'],
  ['Esc', 'Leave full screen writing'],
];

function Example({ entry }: { entry: Entry }) {
  const toast = useToast();
  const [html, setHtml] = useState('');
  const out = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const ctl = new AbortController();
    previewMarkdown(entry.source, undefined, ctl.signal, 'en')
      .then((r) => setHtml(r.html))
      .catch(() => {});
    return () => ctl.abort();
  }, [entry.source]);
  useEffect(() => {
    const root = out.current;
    if (html && root?.querySelector('.mermaid-block'))
      void import('../../scripts/mermaid').then((m) => m.renderMermaidIn(root));
  }, [html]);
  return (
    <section className="man-entry" id={`man-${entry.id}`}>
      <h2>{entry.title}</h2>
      <p className="muted">{entry.text}</p>
      <div className="man-pair">
        <div>
          <pre dir="auto">{entry.source}</pre>
          <Button
            onClick={() => {
              void navigator.clipboard.writeText(entry.source);
              toast('Copied');
            }}
          >
            Copy
          </Button>
        </div>
        {/* HTML comes from our own renderer, which drops raw HTML from the source */}
        <div className="prose" ref={out} dangerouslySetInnerHTML={{ __html: html }} />
      </div>
    </section>
  );
}

/** Everything the editor understands, for when the syntax has slipped your mind. */
export default function Manual() {
  const go = (id: string) =>
    document.getElementById(`man-${id}`)?.scrollIntoView({ behavior: 'smooth' });
  return (
    <div className="man">
      <h1>Manual</h1>
      <nav className="man-toc" aria-label="Manual sections">
        {[...ENTRIES, { id: 'shortcuts', title: 'Shortcuts' }].map((e) => (
          <button key={e.id} type="button" onClick={() => go(e.id)}>
            {e.title}
          </button>
        ))}
      </nav>
      {ENTRIES.map((e) => (
        <Example key={e.id} entry={e} />
      ))}
      <section className="man-entry" id="man-shortcuts">
        <h2>Shortcuts</h2>
        <p className="muted">
          On a Mac, use ⌘ instead of Ctrl. They work on a Persian keyboard too.
        </p>
        <table className="adm-table">
          <tbody>
            {SHORTCUTS.map(([keys, what]) => (
              <tr key={keys}>
                <td className="mono">{keys}</td>
                <td>{what}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
