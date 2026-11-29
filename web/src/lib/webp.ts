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
