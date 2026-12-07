/**
 * The date and language badges of a post tile sit on its cover, which may be light or dark there. This reads the
 * pixels behind them and marks the line `data-ink="dark"` or `"light"`. Where the line is not over the cover (the
 * phone layout, a tile without a picture) it keeps the theme's own color.
 */
function paint(tile: Element): void {
  const img = tile.querySelector<HTMLImageElement>('.ptile-bg img');
  const meta = tile.querySelector<HTMLElement>('.ptile-meta');
  if (!img || !meta || !img.complete || !img.naturalWidth) return;
  const box = img.getBoundingClientRect();
  const line = meta.getBoundingClientRect();
  delete meta.dataset.ink;
  if (!line.width || line.top >= box.bottom || line.bottom <= box.top) return;

  const canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 8;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  // the picture as `object-fit: cover` lays it out, shifted and scaled so that the line fills the canvas
  const cover = Math.max(box.width / img.naturalWidth, box.height / img.naturalHeight);
  const width = img.naturalWidth * cover;
  const height = img.naturalHeight * cover;
  const x = box.left + (box.width - width) / 2 - line.left;
  const y = box.top + (box.height - height) / 2 - line.top;
  const sx = canvas.width / line.width;
  const sy = canvas.height / line.height;
  ctx.drawImage(img, x * sx, y * sy, width * sx, height * sy);

  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let sum = 0;
  for (let i = 0; i < data.length; i += 4)
    sum += 0.2126 * (data[i] ?? 0) + 0.7152 * (data[i + 1] ?? 0) + 0.0722 * (data[i + 2] ?? 0);
  meta.dataset.ink = sum / (data.length / 4) > 140 ? 'dark' : 'light';
}

function paintAll(): void {
  for (const tile of document.querySelectorAll('.ptile')) {
    const img = tile.querySelector<HTMLImageElement>('.ptile-bg img');
    if (!img) continue;
    if (img.complete) paint(tile);
    else img.addEventListener('load', () => paint(tile), { once: true });
  }
}

let watching = false;

/** Colors the tiles of this page and of every page navigated to afterwards, and again after a resize. */
export function watchTileInk(): void {
  if (watching) return;
  watching = true;
  document.addEventListener('astro:page-load', paintAll);
  let timer = 0;
  window.addEventListener('resize', () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(paintAll, 150);
  });
  paintAll();
}
