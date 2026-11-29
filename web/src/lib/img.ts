/**
 * Thumbnail addresses. WebP files are already as light as they need to be and are used as they are: PocketBase cannot
 * write WebP, so its thumbnails of one would be much heavier PNGs. Older JPEG / PNG / GIF uploads keep their thumbnails.
 */
const isWebp = (url: string) => /\.webp$/i.test(url);

export const thumb = (url: string, width: number): string =>
  isWebp(url) ? url : `${url}?thumb=${width}x0`;

export const thumbSet = (url: string, widths: number[]): string | undefined =>
  isWebp(url) ? undefined : widths.map((w) => `${thumb(url, w)} ${w}w`).join(', ');
