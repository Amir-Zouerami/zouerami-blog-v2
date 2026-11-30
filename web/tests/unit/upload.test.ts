import sharp from 'sharp';
import { describe, expect, test } from 'vitest';
import { cardImage, coverSizes, thumb, thumbSet } from '../../src/lib/img';
import { convertUploads } from '../../src/lib/upload';

/** Smooth gradient with some grain, like a photograph. */
function picture(width = 1400, height = 900) {
  const data = Buffer.alloc(width * height * 3);
  for (let i = 0; i < data.length; i++) data[i] = ((i / 3 / width) % 200) + ((i * 7919) % 23);
  return sharp(data, { raw: { width, height, channels: 3 } });
}
const frame = (r: number) =>
  sharp({ create: { width: 320, height: 200, channels: 3, background: { r, g: 90, b: 200 } } })
    .png()
    .toBuffer();
const file = (data: Buffer | string, name: string, type: string) =>
  new File([data as BlobPart], name, { type });
const read = async (value: unknown) => Buffer.from(await (value as File).arrayBuffer());

describe('pictures uploaded in the back office', () => {
  test('JPEG and PNG become WebP at full resolution; other fields are untouched', async () => {
    const form = new FormData();
    form.append('slug', 'a-post');
    form.append(
      'images+',
      file(await picture().jpeg({ quality: 100 }).toBuffer(), 'a.jpg', 'image/jpeg'),
    );
    form.append('images+', file(await picture().png().toBuffer(), 'b.PNG', 'image/png'));
    const out = await convertUploads(form, 'projects');
    expect(out.get('slug')).toBe('a-post');
    const images = out.getAll('images+') as File[];
    expect(images.map((f) => [f.name, f.type])).toEqual([
      ['a.webp', 'image/webp'],
      ['b.webp', 'image/webp'],
    ]);
    expect(await sharp(await read(images[0])).metadata()).toMatchObject({
      format: 'webp',
      width: 1400,
      height: 900,
    });
    expect(out.has('og_image')).toBe(false);
  }, 30_000);

  test('a post cover also gets a small JPEG for social previews', async () => {
    const form = new FormData();
    form.append(
      'cover',
      file(await picture().jpeg({ quality: 100 }).toBuffer(), 'c.jpg', 'image/jpeg'),
    );
    const out = await convertUploads(form, 'posts');
    expect((out.get('cover') as File).name).toBe('c.webp');
    const og = out.get('og_image') as File;
    expect(og.name).toBe('c-card.jpg');
    expect(await sharp(await read(og)).metadata()).toMatchObject({
      format: 'jpeg',
      width: 1200,
      height: 630,
    });
  }, 30_000);

  test('a GIF stays animated, and SVG, WebP and broken files are passed on as they are', async () => {
    const gif = await sharp(await Promise.all([0, 120, 240].map(frame)), {
      join: { animated: true },
    })
      .gif({ delay: [100, 200, 300] })
      .toBuffer();
    const webp = await picture(100, 80).webp().toBuffer();
    const form = new FormData();
    form.append('images+', file(gif, 'm.gif', 'image/gif'));
    form.append(
      'images+',
      file('<svg xmlns="http://www.w3.org/2000/svg"/>', 's.svg', 'image/svg+xml'),
    );
    form.append('images+', file(webp, 'w.webp', 'image/webp'));
    form.append('images+', file('not a picture', 'x.png', 'image/png'));
    const [m, s, w, x] = (await convertUploads(form, 'projects')).getAll('images+') as File[];
    const meta = await sharp(await read(m), { animated: true }).metadata();
    expect([meta.pages, meta.delay]).toEqual([3, [100, 200, 300]]);
    expect(s?.name).toBe('s.svg');
    expect((await read(w)).equals(webp)).toBe(true);
    expect(x?.name).toBe('x.png');
  }, 30_000);
});

describe('smaller copies of a cover, for cards', () => {
  const sizesOf = async (width: number, collection: 'posts' | 'projects' = 'projects') => {
    const form = new FormData();
    form.append(
      'cover',
      file(await picture(width, 600).jpeg({ quality: 100 }).toBuffer(), 'c.jpg', 'image/jpeg'),
    );
    const out = await convertUploads(form, collection);
    return Promise.all(
      out
        .getAll('cover_sizes')
        .map(async (f) =>
          typeof f === 'string' ? f : [f.name, (await sharp(await read(f)).metadata()).width],
        ),
    );
  };
  test('a cover is saved at 640, 1200 and 1600 pixels wide', async () => {
    expect(await sizesOf(2400, 'posts')).toEqual([
      ['c-w640.webp', 640],
      ['c-w1200.webp', 1200],
      ['c-w1600.webp', 1600],
    ]);
  }, 60_000);
  test('nothing is enlarged: a small cover stops at its own width', async () => {
    expect(await sizesOf(1000)).toEqual([
      ['c-w640.webp', 640],
      ['c-w1000.webp', 1000],
    ]);
  }, 60_000);
  test('when no copies can be made, the old ones are cleared', async () => {
    const form = new FormData();
    form.append('cover', file('not a picture', 'x.png', 'image/png'));
    expect((await convertUploads(form, 'posts')).getAll('cover_sizes')).toEqual(['']);
  });
  test('cards are offered the copies and never the full file', () => {
    const sizes = coverSizes(
      ['a_w1600_abcdefghij.webp', 'a_w640_abcdefghij.webp', 'junk.webp'],
      (n) => `/f/${n}`,
    );
    expect(sizes.map((s) => s.width)).toEqual([640, 1600]);
    expect(cardImage('/f/full.webp', sizes)).toEqual({
      src: '/f/a_w1600_abcdefghij.webp',
      srcset: '/f/a_w640_abcdefghij.webp 640w, /f/a_w1600_abcdefghij.webp 1600w',
    });
    expect(cardImage('/f/full.webp', [])).toEqual({ src: '/f/full.webp', srcset: undefined });
    expect(cardImage('/f/old.jpg', undefined).src).toBe('/f/old.jpg?thumb=960x0');
  });
});

describe('thumbnail addresses', () => {
  test('WebP files are used directly, since PocketBase would make PNG thumbnails of them', () => {
    expect(thumb('/f/a.webp', 960)).toBe('/f/a.webp');
    expect(thumbSet('/f/a.webp', [480, 960])).toBeUndefined();
    expect(thumb('/f/a.jpg', 960)).toBe('/f/a.jpg?thumb=960x0');
    expect(thumbSet('/f/a.jpg', [480, 960])).toBe(
      '/f/a.jpg?thumb=480x0 480w, /f/a.jpg?thumb=960x0 960w',
    );
  });
});
