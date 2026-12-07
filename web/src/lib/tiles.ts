/** Most posts a tile layout is drawn for (the homepage and the blog page's featured collage). */
export const LAYOUT_MAX = 5;

export type TileVariant = 'hero' | 'big' | 'tall' | 'side' | 'half' | 'full' | 'third';

/**
 * Bento layout for `n` posts on a 6-column grid with two-row tiles: one large tile on the left, smaller ones stacked
 * beside it and a row underneath, arranged so every row is completely filled whatever the count.
 */
export function tileVariants(n: number): TileVariant[] {
  const plans: TileVariant[][] = [
    [],
    ['hero'],
    ['big', 'tall'],
    ['big', 'side', 'side'],
    ['big', 'side', 'side', 'full'],
    ['big', 'side', 'side', 'half', 'half'],
  ];
  const plan = plans[Math.min(n, 5)] ?? [];
  return [...plan, ...Array.from({ length: Math.max(0, n - 5) }, () => 'third' as const)];
}

/** How many characters of its title each tile shows before it is cut. */
export const TITLE_MAX: Record<TileVariant, number> = {
  hero: 80,
  big: 80,
  half: 80,
  full: 100,
  tall: 45,
  side: 45,
  third: 45,
};

/** The title as a tile shows it: whole if it fits in `max` characters, else cut at a word break and ended with "…". */
export function cutTitle(title: string, max: number): string {
  if (title.length <= max) return title;
  const head = title.slice(0, max + 1);
  const space = head.lastIndexOf(' ');
  return `${head.slice(0, space > 0 ? space : max).replace(/[\s:،؛,;.\-–—]+$/, '')}…`;
}
