import { expect, test } from '@playwright/test';
import PocketBase from 'pocketbase';
import sharp from 'sharp';

const stamp = Date.now();
const SLUG = `e2e-webp-${stamp}`;
let su: PocketBase;

/** A noisy photograph, so that WebP has something real to compress. */
function photo(width = 2400, height = 1400) {
  const data = Buffer.alloc(width * height * 3);
  for (let i = 0; i < data.length; i++) data[i] = ((i / 7200) % 200) + ((i * 7919) % 23);
  return sharp(data, { raw: { width, height, channels: 3 } })
    .jpeg({ quality: 100 })
    .toBuffer();
}

test.beforeAll(async () => {
  su = new PocketBase(process.env.PB_TEST_URL ?? 'http://127.0.0.1:8090');
  su.autoCancellation(false);
  await su
    .collection('_superusers')
    .authWithPassword(
      process.env.PB_SUPERUSER_EMAIL ?? '',
      process.env.PB_SUPERUSER_PASSWORD ?? '',
    );
});
test.afterAll(async () => {
  for (const p of await su.collection('posts').getFullList({ filter: `slug = "${SLUG}"` }))
    await su.collection('posts').delete(p.id);
});

test('a cover uploaded in the back office is stored as WebP and used as it is', async ({
  page,
}) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('dev-admin@example.com');
  await page.getByLabel('Password', { exact: true }).fill('dev-admin-password-1');
  await page.getByRole('button', { name: /sign in|log in/i }).click();
  await page.waitForURL((u) => !u.pathname.includes('login'));

  // the same request the editor makes: multipart through the admin proxy
  const cover = (await photo()).toString('base64');
  const status = await page.evaluate(
    async ({ cover, slug }) => {
      const bytes = Uint8Array.from(atob(cover), (c) => c.charCodeAt(0));
      const form = new FormData();
      form.append('slug', slug);
      form.append('date', '2026-01-01 00:00:00');
      form.append('status', 'draft');
      form.append('tags', '[]');
      form.append('preview_token', 'e2e-webp-token-000000');
      form.append('cover', new File([bytes], 'photo.jpg', { type: 'image/jpeg' }));
      const res = await fetch('/api/admin/pb/api/collections/posts/records', {
        method: 'POST',
        body: form,
      });
      return res.status;
    },
    { cover, slug: SLUG },
  );
  expect(status).toBe(200);

  const rec = await su.collection('posts').getFirstListItem(`slug = "${SLUG}"`);
  expect(rec.cover).toMatch(/^photo_\w+\.webp$/);
  expect(rec.og_image).toMatch(/\.jpg$/);
  const stored = await page.request.get(`/pb/api/files/posts/${rec.id}/${rec.cover}`);
  expect(stored.headers()['content-type']).toBe('image/webp');
  expect(await sharp(await stored.body()).metadata()).toMatchObject({ width: 2400, height: 1400 });

  // smaller copies for cards, never enlarged
  expect(rec.cover_sizes).toHaveLength(3);
  const widths = await Promise.all(
    (rec.cover_sizes as string[]).map(async (name) => {
      const res = await page.request.get(`/pb/api/files/posts/${rec.id}/${name}`);
      return (await sharp(await res.body()).metadata()).width;
    }),
  );
  expect(widths.sort((a, b) => Number(a) - Number(b))).toEqual([640, 1200, 1600]);

  await su
    .collection('post_translations')
    .create({ post: rec.id, lang: 'en', title: 'WebP', summary: '', body_md: 'x' });
  await page.goto(`/blog/${SLUG}?token=e2e-webp-token-000000`);
  // the post itself shows the full file
  const img = page.locator('.post-cover img');
  await expect(img).toHaveAttribute('src', new RegExp(`/${rec.cover}$`));
  await expect(img).not.toHaveAttribute('srcset', /./);
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(2400);

  // published, its card offers the copies and not the full file
  await su.collection('posts').update(rec.id, { status: 'published' });
  await page.goto('/blog');
  const card = page.locator(`a[href="/blog/${SLUG}"] img`).first();
  await expect(card).toHaveAttribute('srcset', /_w640_\w+\.webp 640w, .*_w1600_\w+\.webp 1600w$/);
  expect(await card.getAttribute('srcset')).not.toContain(rec.cover);
  expect(await card.getAttribute('src')).toMatch(/_w1200_\w+\.webp$/);

  // replacing the cover replaces the copies
  const small = (await photo(800, 500)).toString('base64');
  await page.evaluate(
    async ({ small, id }) => {
      const form = new FormData();
      const bytes = Uint8Array.from(atob(small), (c) => c.charCodeAt(0));
      form.append('cover', new File([bytes], 'small.jpg', { type: 'image/jpeg' }));
      await fetch(`/api/admin/pb/api/collections/posts/records/${id}`, {
        method: 'PATCH',
        body: form,
      });
    },
    { small, id: rec.id },
  );
  const next = await su.collection('posts').getOne(rec.id);
  expect(next.cover_sizes).toHaveLength(2);
  expect((next.cover_sizes as string[]).every((n) => n.startsWith('small_'))).toBe(true);
});
