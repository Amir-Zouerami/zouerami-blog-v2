import { describe, expect, it } from 'vitest';
import { cutTitle, TITLE_MAX, type TileVariant, tileVariants } from '../../src/lib/tiles';

/** Columns a tile occupies on the 6-column grid, and how many rows it spans (1 row = a bottom-row tile). */
const SPAN: Record<TileVariant, [number, number]> = {
  hero: [6, 2],
  big: [4, 2],
  tall: [2, 2],
  side: [2, 1],
  half: [3, 1],
  full: [6, 1],
  third: [2, 1],
};

describe('tileVariants', () => {
  it('returns one variant per post', () => {
    for (let n = 0; n <= 8; n++) expect(tileVariants(n)).toHaveLength(n);
  });
  it('always fills the grid completely (no holes), for 1 to 5 posts', () => {
    for (let n = 1; n <= 5; n++) {
      const area = tileVariants(n).reduce((sum, v) => sum + SPAN[v][0] * SPAN[v][1], 0);
      // the block is 6 columns x (2 rows + a third row when there are four or five posts)
      const rows = n >= 4 ? 3 : 2;
      expect(area).toBe(6 * rows);
    }
  });
  it('starts with the large tile', () => {
    expect(tileVariants(3)[0]).toBe('big');
    expect(tileVariants(1)[0]).toBe('hero');
  });
});

describe('cutTitle', () => {
  it('leaves a title that fits alone', () => {
    expect(cutTitle('Short title', 45)).toBe('Short title');
    expect(cutTitle('exactly', 7)).toBe('exactly');
  });
  it('cuts at a word break and ends with an ellipsis', () => {
    expect(cutTitle('PostgreSQL 19 Under the Hood: Native REPACK, Plan Advice', 45)).toBe(
      'PostgreSQL 19 Under the Hood: Native REPACK…',
    );
    expect(cutTitle('one two three', 7)).toBe('one two…');
  });
  it('drops punctuation left before the ellipsis, Persian too', () => {
    expect(cutTitle('The Hood: more words', 11)).toBe('The Hood…');
    expect(cutTitle('سلام دنیا، خداحافظ', 11)).toBe('سلام دنیا…');
  });
  it('cuts inside a single very long word', () => {
    expect(cutTitle('abcdefghij', 4)).toBe('abcd…');
  });
  it('allows small cards 45 characters, large ones 80, wide ones 100', () => {
    expect(TITLE_MAX).toEqual({
      side: 45,
      third: 45,
      tall: 45,
      half: 80,
      big: 80,
      hero: 80,
      full: 100,
    });
  });
});
