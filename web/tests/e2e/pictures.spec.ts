import { expect, type Page, test } from '@playwright/test';
import PocketBase from 'pocketbase';
import sharp from 'sharp';

const stamp = Date.now();
const A = `e2e-pictures-a-${stamp}`;
const B = `e2e-pictures-b-${stamp}`;
const NAME = `gallery-shot-${stamp}`;
const TOKEN = 'e2e-pictures-token-000000';
let su: PocketBase;
let a = '';
let b = '';

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  su = new PocketBase(process.env.PB_TEST_URL ?? 'http://127.0.0.1:8090');
  su.autoCancellation(false);
  await su
    .collection('_superusers')
    .authWithPassword(
      process.env.PB_SUPERUSER_EMAIL ?? '',
      process.env.PB_SUPERUSER_PASSWORD ?? '',
    );
  const make = async (slug: string, en: string, fa: string) => {
    const post = await su.collection('posts').create({
      slug,
      date: '2026-01-01 00:00:00',
      status: 'draft',
      tags: [],
      preview_token: TOKEN,
    });
    for (const [lang, body_md] of [
      ['en', en],
      ['fa', fa],
    ])
      await su
        .collection('post_translations')
        .create({ post: post.id, lang, title: slug, summary: '', body_md });
    return post.id;
  };
  a = await make(A, 'Start.\n\n', 'شروع.\n');
  b = await make(B, '![Shared](img:shared-shot)\n', '![مشترک](img:shared-shot)\n');
});
test.afterAll(async () => {
  for (const id of [a, b]) if (id) await su.collection('posts').delete(id);
});

async function signIn(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill('dev-admin@example.com');
  await page.getByLabel('Password', { exact: true }).fill('dev-admin-password-1');
  await page.getByRole('button', { name: /sign in|log in/i }).click();
  await page.waitForURL((u) => !u.pathname.includes('login'));
}

const png = () =>
  sharp({ create: { width: 600, height: 400, channels: 3, background: '#2a7' } })
    .png()
    .toBuffer();

test('dropping a picture shows its progress and writes it where it was dropped', async ({
  page,
}) => {
  await signIn(page);
  await page.goto(`/admin#/posts/${a}`);
  const editor = page.locator('.cm-content');
  await expect(editor).toContainText('Start.');
  // hold the upload back, so the progress can be seen
  let release = () => {};
  const held = new Promise<void>((r) => {
    release = r;
  });
  await page.route(`**/api/admin/pb/api/collections/posts/records/${a}`, async (route) => {
    if (route.request().method() === 'PATCH') await held;
    await route.continue();
  });
  const data = await page.evaluateHandle(
    ({ base64, name }) => {
      const dt = new DataTransfer();
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      dt.items.add(new File([bytes], `${name}.png`, { type: 'image/png' }));
      return dt;
    },
    { base64: (await png()).toString('base64'), name: NAME },
  );
  const box = await page.locator('.cm-line').first().boundingBox();
  if (!box) throw new Error('no line');
  const at = { clientX: box.x + 2, clientY: box.y + box.height / 2 };
  await editor.dispatchEvent('drop', { dataTransfer: data, ...at });
  const bar = page.locator('.adm-upload');
  await expect(bar).toContainText(/Uploading|Converting/);
  await expect(bar).toContainText(`${NAME}.png`);
  await expect(bar.getByRole('progressbar')).toBeVisible();
  release();
  await expect(bar).toBeHidden();
  await expect(editor).toContainText(/!\[\]\(img:gallery_shot_\d+_\w+\.webp\)Start\./);
});

test('the gallery finds a picture by name and gives another post its own copy', async ({
  page,
}) => {
  await signIn(page);
  await page.goto('/admin#/pictures');
  await page.getByLabel('Search pictures').fill(`gallery shot ${stamp}`);
  await expect(page.locator('.gal-grid figure')).toHaveCount(1);
  await expect(page.locator('.gal-grid figure')).toContainText(A);

  await page.goto(`/admin#/posts/${b}`);
  await expect(page.locator('.cm-content')).toContainText('shared-shot');
  const slot = page.locator('[data-slot="shared-shot"]');
  await expect(slot).toContainText('No picture yet');
  await expect(page.locator('.adm-pane.preview .img-missing')).toContainText('shared-shot');

  // one choice fills the name for both languages
  await slot.getByRole('button', { name: 'Gallery' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Search pictures').fill(NAME);
  await dialog.getByRole('button', { name: 'Use this' }).click();
  await expect(slot).not.toContainText('No picture yet');
  await expect(page.locator('.adm-pane.preview img')).toHaveAttribute(
    'src',
    new RegExp(`/${b}/shared_shot_\\w+\\.webp$`),
  );
  expect((await su.collection('posts').getOne(b)).images).toHaveLength(1);
  expect((await su.collection('posts').getOne(a)).images).toHaveLength(1);

  for (const prefix of ['', '/fa']) {
    await page.goto(`${prefix}/blog/${B}?token=${TOKEN}`);
    const img = page.locator('.prose figure img');
    await expect(img).toHaveAttribute('src', /shared_shot_\w+\.webp$/);
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(600);
  }

  // the toolbar's gallery writes the picture into the text
  await page.goto(`/admin#/posts/${a}`);
  await page.getByRole('button', { name: 'Gallery', exact: true }).first().click();
  await page.getByRole('dialog').getByLabel('Search pictures').fill(NAME);
  const before = (await su.collection('posts').getOne(a)).images.length;
  await page.getByRole('dialog').locator('figure', { hasText: A }).getByRole('button').click();
  await expect(page.locator('.cm-content')).toContainText('img:gallery_shot');
  // its own picture is linked, not copied again
  expect((await su.collection('posts').getOne(a)).images).toHaveLength(before);
});

test('the manual shows every syntax rendered by the real renderer', async ({ page }) => {
  await signIn(page);
  await page.goto('/admin#/manual');
  await expect(page.getByRole('heading', { name: 'Manual' })).toBeVisible();
  await expect(page.locator('#man-callouts .callout-tip')).toBeVisible();
  await expect(page.locator('#man-citations a.ref-cite')).toHaveCount(3);
  await expect(page.locator('#man-math .katex').first()).toBeVisible();
  await expect(page.locator('#man-diagrams .mermaid-block svg').first()).toBeVisible();
  await expect(page.locator('#man-citations pre')).toContainText('[@pg-bench]:');
});

test('task lists are small boxes and numbered lists keep their numbers', async ({ page }) => {
  await signIn(page);
  await page.goto('/admin#/manual');
  const entry = page.locator('#man-lists');
  const marker = (selector: string) =>
    entry
      .locator(selector)
      .first()
      .evaluate((el) => getComputedStyle(el, '::before').content);
  await expect(entry.locator('input[type=checkbox]')).toHaveCount(2);
  const box = await entry.locator('input[type=checkbox]').first().boundingBox();
  expect(box?.width).toBeLessThan(24);
  expect(box?.height).toBeLessThan(24);
  expect(await marker('li.task-list-item')).toBe('none');
  expect(await marker('ol > li')).toContain('counter(list-item)');
  // footnotes keep a single number
  const note = page.locator('#man-footnotes .footnotes li').first();
  expect(await note.evaluate((el) => getComputedStyle(el, '::before').content)).toBe('none');
});

test('a Persian caption uses the Persian font', async ({ page }) => {
  await page.goto(`/fa/blog/${B}?token=${TOKEN}`);
  const style = await page.locator('.prose figcaption').evaluate((el) => {
    const css = getComputedStyle(el);
    return [css.fontFamily, css.textTransform, css.letterSpacing];
  });
  expect(style[0]).toMatch(/^"Vazirmatn Variable"/);
  expect(style.slice(1)).toEqual(['none', 'normal']);
});

test('the footer line has room under the divider', async ({ page }) => {
  await page.goto('/blog');
  const gap = await page.locator('.foot-pitch').evaluate((el) => {
    const footer = el.closest('footer') as HTMLElement;
    return el.getBoundingClientRect().top - footer.getBoundingClientRect().top;
  });
  expect(gap).toBeGreaterThan(30);
});

test.describe('projects get the same treatment as posts', () => {
  const slug = `e2e-pictures-project-${stamp}`;
  let id = '';
  const body = (lead: string) =>
    [
      `${lead}:`,
      '۱. یک',
      '۲. دو',
      '',
      'line one',
      'line two',
      '',
      '- [x] done',
      '',
      '![عنوان](img:project-shot)',
      '',
      '![hidden](img:not-uploaded)',
    ].join('\n');

  test.beforeAll(async () => {
    const form = new FormData();
    for (const [k, v] of Object.entries({
      slug,
      name: 'A project with a rather long name that has to wrap onto a second line',
      year: '2026',
      category: 'Tool',
      stack: '[]',
      sort: '9999',
      status: 'draft',
      preview_token: TOKEN,
    }))
      form.append(k, v);
    form.append(
      'images',
      new File([new Uint8Array(await png())], 'project-shot.png', { type: 'image/png' }),
    );
    id = (await su.collection('projects').create(form)).id;
    for (const lang of ['en', 'fa'])
      await su.collection('project_translations').create({
        project: id,
        lang,
        blurb: 'blurb',
        metric_label: '',
        body_md: body(lang === 'fa' ? 'دو مورد' : 'Two things'),
      });
  });
  test.afterAll(async () => {
    if (id) await su.collection('projects').delete(id);
  });

  test('the page: lists, line breaks, tasks, shared picture names, Persian caption', async ({
    page,
  }) => {
    await page.goto(`/fa/work/${slug}?token=${TOKEN}`);
    const prose = page.locator('.prose');
    await expect(prose.locator('ol > li')).toHaveCount(2);
    await expect(prose.locator('br')).toHaveCount(1);
    await expect(prose.locator('li.task-list-item input')).toHaveCount(1);
    await expect(prose.locator('figure img')).toHaveAttribute('src', /project_shot_\w+\.png$/);
    await expect(prose).not.toContainText('hidden');
    await expect(prose.locator('figcaption')).toHaveCSS('font-family', /^"Vazirmatn Variable"/);
  });

  test('the editor: gallery, manual and the list of pictures', async ({ page }) => {
    await signIn(page);
    await page.goto(`/admin#/projects/${id}`);
    await expect(
      page.getByRole('toolbar').getByRole('button', { name: 'Gallery', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Manual' }).last()).toBeVisible();
    await expect(page.locator('[data-slot="not-uploaded"]')).toContainText('No picture yet');
    await expect(page.locator('[data-slot="project-shot"] img')).toBeVisible();
  });

  test('titles take about half the page, in both languages', async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    for (const path of [
      `/work/${slug}?token=${TOKEN}`,
      `/blog/hello-bilingual`,
      `/fa/blog/hello-bilingual`,
    ]) {
      await page.goto(path);
      const box = await page.locator('.post-head h1').boundingBox();
      expect(box?.width, path).toBeLessThanOrEqual(1400 * 0.56);
      expect(box?.width, path).toBeGreaterThan(1400 * 0.4);
    }
  });
});
