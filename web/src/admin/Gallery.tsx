import { useEffect, useRef, useState } from 'react';
import { shortName } from '../lib/pictures';
import { errText, fileUrl, pb } from './api';
import type { Collection } from './upload';

export interface Picture {
  collection: Collection;
  recordId: string;
  file: string;
  /** slug of the post or project that holds it */
  from: string;
  cover: boolean;
}

export const pictureUrl = (p: Picture) => fileUrl(p.collection, p.recordId, p.file);

/** Every picture of every post and project, newest article first. */
async function allPictures(): Promise<Picture[]> {
  const out: Picture[] = [];
  for (const collection of ['posts', 'projects'] as const) {
    const records = await pb
      .collection(collection)
      .getFullList({ sort: '-created', fields: 'id,slug,cover,images' });
    for (const r of records) {
      const add = (file: string, cover: boolean) =>
        out.push({ collection, recordId: r.id, file, from: r.slug, cover });
      if (r.cover) add(r.cover, true);
      for (const file of [...((r.images as string[]) ?? [])].reverse()) add(file, false);
    }
  }
  return out;
}

/** A copy of a stored picture as a file, so another post can hold its own. */
export async function pictureFile(p: Picture, name?: string): Promise<File> {
  const res = await fetch(pictureUrl(p));
  if (!res.ok) throw new Error(`Could not read ${p.file} (${res.status})`);
  const blob = await res.blob();
  const ext = /\.[a-z0-9]+$/i.exec(p.file)?.[0] ?? '';
  return new File([blob], name ?? `${shortName(p.file)}${ext}`, { type: blob.type });
}

const PAGE = 48;

/** Searchable grid of all pictures. `actions` draws the buttons under each one. */
export function GalleryGrid({ actions }: { actions: (picture: Picture) => React.ReactNode }) {
  const [all, setAll] = useState<Picture[] | null>(null);
  const [failed, setFailed] = useState('');
  const [q, setQ] = useState('');
  const [shown, setShown] = useState(PAGE);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    allPictures()
      .then(setAll)
      .catch((e) => setFailed(errText(e)));
    input.current?.focus();
  }, []);

  const words = q
    .toLowerCase()
    .split(/[\s_-]+/)
    .filter(Boolean);
  const found = (all ?? []).filter((p) => {
    const hay = `${p.file} ${p.from}`.toLowerCase().replace(/[_-]/g, ' ');
    return words.every((w) => hay.includes(w));
  });

  return (
    <>
      <input
        ref={input}
        className="gal-search"
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setShown(PAGE);
        }}
        placeholder="Search by picture name or article…"
        aria-label="Search pictures"
      />
      <p className="mono muted gal-count">
        {failed || (all ? `${found.length} of ${all.length} pictures` : 'Loading…')}
      </p>
      <div className="gal-grid">
        {found.slice(0, shown).map((p) => (
          <figure key={`${p.recordId}/${p.file}`} data-picture={p.file}>
            <a
              href={pictureUrl(p)}
              target="_blank"
              rel="noopener noreferrer"
              title="Open full size"
            >
              <img src={pictureUrl(p)} alt={shortName(p.file)} loading="lazy" />
            </a>
            <figcaption>
              <strong>{shortName(p.file)}</strong>
              <span className="mono muted">
                {p.collection === 'posts' ? 'post' : 'project'}: {p.from}
                {p.cover ? ' (cover)' : ''}
              </span>
            </figcaption>
            <div className="row-inline">{actions(p)}</div>
          </figure>
        ))}
      </div>
      {found.length > shown && (
        <button type="button" className="pp-more" onClick={() => setShown(shown + PAGE)}>
          Show more
        </button>
      )}
    </>
  );
}

/** The gallery as a dialog over the editor. */
export function GalleryDialog({
  title,
  onPick,
  onClose,
}: {
  title: string;
  onPick: (picture: Picture) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation(); // not the editor's full screen mode too
      onClose();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  return (
    <div className="pp-wrap">
      <button
        type="button"
        className="pp-back"
        tabIndex={-1}
        aria-label="Close"
        onClick={onClose}
      />
      <div className="pp gal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="pp-head">
          <h3>{title}</h3>
          <button type="button" className="pp-close" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="gal-body">
          <GalleryGrid
            actions={(p) => (
              <button type="button" className="pp-more" onClick={() => onPick(p)}>
                Use this
              </button>
            )}
          />
        </div>
      </div>
    </div>
  );
}
