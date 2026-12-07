import { describe, expect, it } from 'vitest';
import { renderMarkdown } from '../../src/lib/markdown';
import { findPicture, pictureRefs, shortName, slotFileName } from '../../src/lib/pictures';

const FILES = [
  'musk_tweet_aaaaaaaaaa.webp',
  'chart_comparison_bbbbbbbbbb.webp',
  'musk_tweet_cccccccccc.webp',
  '2026_11_28_franz_dddddddddd.webp',
];

describe('findPicture', () => {
  it('takes a stored file name as it is', () => {
    expect(findPicture('musk_tweet_aaaaaaaaaa.webp', FILES)).toBe('musk_tweet_aaaaaaaaaa.webp');
  });
  it('matches a short name to the newest upload of that name', () => {
    for (const ref of ['musk-tweet', 'musk_tweet', 'Musk-Tweet', 'musk-tweet.png'])
      expect(findPicture(ref, FILES)).toBe('musk_tweet_cccccccccc.webp');
    expect(findPicture('2026-11-28-franz', FILES)).toBe('2026_11_28_franz_dddddddddd.webp');
  });
  it('does not mistake a ten letter word for the random suffix', () => {
    expect(findPicture('chart-comparison', FILES)).toBe('chart_comparison_bbbbbbbbbb.webp');
    expect(findPicture('chart', FILES)).toBeNull();
  });
  it('finds nothing for an unknown or unusable name', () => {
    expect(findPicture('nope', FILES)).toBeNull();
    expect(findPicture('عکس', ['___aaaaaaaaaa.webp'])).toBeNull();
  });
});

describe('names', () => {
  it('drops the extension and the random suffix of a stored file', () => {
    expect(shortName('musk_tweet_aaaaaaaaaa.webp')).toBe('musk_tweet');
  });
  it('names an upload after the slot it fills', () => {
    expect(slotFileName('musk-tweet', 'Screenshot From 1.PNG')).toBe('musk-tweet.png');
    expect(slotFileName('old_aaaaaaaaaa.webp', 'x.jpg')).toBe('old_aaaaaaaaaa.jpg');
  });
});

describe('pictureRefs', () => {
  it('lists each picture once, ignoring code', () => {
    const md = [
      '![a](img:one) text ![b [c]](img:two "t")',
      '![again](img:one)',
      '`![x](img:inline)`',
      '```md',
      '![x](img:fenced)',
      '```',
      '![web](https://example.com/a.png)',
    ].join('\n');
    expect(pictureRefs(md)).toEqual(['one', 'two']);
  });
});

describe('a picture that does not exist yet', () => {
  const resolveImage = (name: string) => (name === 'there' ? '/f/there.webp' : null);
  const md = '![Here](img:there)\n\n![Later](img:not-yet)';
  it('is left out of the page', async () => {
    const { html } = await renderMarkdown(md, { resolveImage });
    expect(html).toContain('/f/there.webp');
    expect(html).not.toContain('not-yet');
    expect(html).not.toContain('Later');
  });
  it('is shown as missing in the editor preview', async () => {
    const { html } = await renderMarkdown(md, { resolveImage, showMissing: true });
    expect(html).toContain('img-missing');
    expect(html).toContain('not-yet');
  });
});
