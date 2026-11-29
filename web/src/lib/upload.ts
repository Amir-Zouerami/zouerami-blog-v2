import { toCard, toWebp } from './webp';

/** The file fields of posts and projects, with PocketBase's append / remove forms (`images+`). */
const PICTURES = /^\+?(cover|images)\+?$/;

const asFile = (data: Buffer, name: string, type: string) =>
  new File([new Uint8Array(data)], name, { type });

/**
 * Converts the pictures in a back-office upload once, before PocketBase stores them. One at a time: the web server is
 * small. A post's cover also gets its social preview card (`og_image`).
 */
export async function convertUploads(
  form: FormData,
  collection: 'posts' | 'projects',
): Promise<FormData> {
  const out = new FormData();
  for (const [key, value] of form.entries()) {
    if (typeof value === 'string' || !PICTURES.test(key)) {
      out.append(key, value);
      continue;
    }
    const input = Buffer.from(await value.arrayBuffer());
    const stem = value.name.replace(/\.[^.]*$/, '') || 'picture';
    const webp = await toWebp(input);
    out.append(
      key,
      webp ? asFile(webp, `${stem}.webp`, 'image/webp') : value,
      webp ? `${stem}.webp` : value.name,
    );
    if (collection === 'posts' && key === 'cover') {
      const card = await toCard(input);
      if (card) out.append('og_image', asFile(card, `${stem}-card.jpg`, 'image/jpeg'));
    }
  }
  return out;
}
