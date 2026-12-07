/**
 * Names of uploaded pictures. `![caption](img:NAME)` takes a stored file name, or a short name such as `musk-tweet`:
 * the picture uploaded under that name, whatever the extension and the random suffix PocketBase added. Both languages
 * of a post share its files, so one upload fills the same short name in English and Persian.
 */
const EXT = /\.(webp|png|jpe?g|gif|svg|avif)$/i;
const SUFFIX = /_[a-z0-9]{10}$/i;

/** The name a stored file was uploaded under. */
export const shortName = (file: string): string => file.replace(EXT, '').replace(SUFFIX, '');

/** Case, dashes and underscores do not matter (PocketBase rewrites them). */
const key = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]/g, '');

/** The stored file `ref` means; of several uploads under one name, the newest (the last). */
export function findPicture(ref: string, files: readonly string[]): string | null {
  if (files.includes(ref)) return ref;
  const wanted = key(ref.replace(EXT, ''));
  if (!wanted) return null;
  return files.findLast((f) => key(shortName(f)) === wanted) ?? null;
}

/** The `img:` names a text uses, in order, each once. Code is not text. */
export function pictureRefs(md: string): string[] {
  const prose = md
    .replace(/^ {0,3}(`{3,}|~{3,})[\s\S]*?(^ {0,3}\1[`~]*\s*$|(?![\s\S]))/gm, '')
    .replace(/(`+)[^`\n]*?\1/g, '');
  const found = prose.matchAll(/!\[(?:[^[\]\n]|\[[^\]\n]*\])*\]\(\s*img:([^)\s]+)/g);
  return [...new Set([...found].map((m) => m[1] as string))];
}

/** The file name to upload so that the stored file answers to `ref`. */
export function slotFileName(ref: string, original: string): string {
  const ext = /\.[a-z0-9]+$/i.exec(original)?.[0].toLowerCase() ?? '';
  return `${ref.replace(EXT, '')}${ext}`;
}

/** A name that can be matched again: latin letters or digits, at least three (shorter ones get PocketBase noise). */
export const usableName = (ref: string): boolean => key(ref.replace(EXT, '')).length >= 3;
