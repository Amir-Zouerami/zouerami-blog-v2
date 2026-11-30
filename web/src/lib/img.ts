/**
 * Thumbnail addresses. WebP files are already as light as they need to be and are used as they are: PocketBase cannot
 * write WebP, so its thumbnails of one would be much heavier PNGs. Older JPEG / PNG / GIF uploads keep their thumbnails.
 */
const isWebp = (url: string) => /\.webp$/i.test(url);

export const thumb = (url: string, width: number): string =>
  isWebp(url) ? url : `${url}?thumb=${width}x0`;

export const thumbSet = (url: string, widths: number[]): string | undefined =>
  isWebp(url) ? undefined : widths.map((w) => `${thumb(url, w)} ${w}w`).join(', ');

/** A smaller copy of a cover, made when it was uploaded. */
export interface Sized {
  width: number;
  url: string;
}

/** The copies among a record's `cover_sizes` files (`name_w640_<random>.webp`), narrowest first. */
export const coverSizes = (files: string[], url: (file: string) => string): Sized[] =>
  files
    .flatMap((file) => {
      const width = /_w(\d+)_[a-z0-9]+\.webp$/i.exec(file)?.[1];
      return width ? [{ width: Number(width), url: url(file) }] : [];
    })
    .sort((a, b) => a.width - b.width);

/** What a card shows: the copies, never the full file. Covers saved without copies fall back to the old ways. */
export function cardImage(cover: string, sizes: Sized[] | undefined) {
  if (!sizes?.length) {
    return { src: thumb(cover, 960), srcset: thumbSet(cover, [480, 960, 1600]) };
  }
  const usual = sizes.find((s) => s.width >= 960) ?? (sizes.at(-1) as Sized);
  return { src: usual.url, srcset: sizes.map((s) => `${s.url} ${s.width}w`).join(', ') };
}
