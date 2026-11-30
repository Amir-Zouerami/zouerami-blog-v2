import sharp, { type WebpOptions } from 'sharp';

sharp.cache(false); // each upload is converted once; the web server is small

/** High on purpose: these are photographs and screenshots, and sharp detail matters more than the last kilobyte. */
const QUALITY = 90;

/** An animated PNG: only its first frame survives conversion, so it must be left alone. */
const isAnimatedPng = (input: Buffer) => {
  const idat = input.indexOf('IDAT');
  return idat > 0 && input.subarray(0, idat).includes('acTL');
};

/**
 * A JPEG, PNG or GIF as WebP at its own size, animation included. `null` means "store the upload as it is": other
 * formats, files that cannot be read, and pictures WebP would not make any smaller.
 */
export async function toWebp(input: Buffer): Promise<Buffer | null> {
  try {
    const meta = await sharp(input).metadata();
    if (!['jpeg', 'png', 'gif'].includes(meta.format) || isAnimatedPng(input)) return null;
    const encode = (options: WebpOptions) =>
      sharp(input, { animated: meta.format === 'gif' })
        .autoOrient()
        .keepIccProfile()
        .webp(options)
        .toBuffer();
    let data = await encode({ quality: QUALITY, smartSubsample: true });
    // flat screenshots and drawings often come out smaller, and pixel-exact, without loss
    if (meta.format === 'png') {
      const exact = await encode({ lossless: true });
      if (exact.length < data.length) data = exact;
    }
    return data.length < input.length ? data : null;
  } catch {
    return null; // PocketBase validates the upload and reports what is wrong with it
  }
}

/** The widths a cover is also saved at, for cards. */
const COVER_WIDTHS = [640, 1200, 1600];

/**
 * The smaller copies of a cover, narrowest first. Nothing is enlarged: a cover narrower than a step ends the list at
 * its own width. Animations stay animated. Empty when copies cannot be made without losing something.
 */
export async function toSizes(input: Buffer): Promise<{ width: number; data: Buffer }[]> {
  try {
    const meta = await sharp(input).metadata();
    if (!['jpeg', 'png', 'gif', 'webp'].includes(meta.format) || isAnimatedPng(input)) return [];
    const full = meta.autoOrient?.width ?? meta.width;
    const widths = [...new Set(COVER_WIDTHS.map((w) => Math.min(w, full)))];
    const copies: { width: number; data: Buffer }[] = [];
    for (const width of widths) {
      const data = await sharp(input, { animated: (meta.pages ?? 1) > 1 })
        .autoOrient()
        .keepIccProfile()
        .resize({ width })
        .webp({ quality: QUALITY, smartSubsample: true })
        .toBuffer();
      copies.push({ width, data });
    }
    return copies;
  } catch {
    return [];
  }
}

/** The social preview of a cover: 1200x630 JPEG, which every service can show. `null` when it cannot be made. */
export async function toCard(input: Buffer): Promise<Buffer | null> {
  try {
    return await sharp(input)
      .autoOrient()
      .resize(1200, 630, { fit: 'cover' })
      .flatten({ background: '#fff' })
      .jpeg({ quality: 85, mozjpeg: true })
      .toBuffer();
  } catch {
    return null;
  }
}
