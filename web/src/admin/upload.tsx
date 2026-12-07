import { useRef, useState } from 'react';
import { parseEnvelope } from '../lib/client-api';
import { errText, type Rec } from './api';
import { useToast } from './ui';

export type Collection = 'posts' | 'projects';

export interface Progress {
  name: string;
  /** 0–1 of the bytes sent; at 1 the server is still converting and saving. */
  sent: number;
  index: number;
  total: number;
}

/** One picture to the record, with the progress only XMLHttpRequest reports. Same proxy and envelope as the SDK. */
function send(
  collection: Collection,
  id: string,
  file: File,
  onSent: (fraction: number) => void,
): Promise<Rec> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PATCH', `/api/admin/pb/api/collections/${collection}/records/${id}`);
    xhr.responseType = 'json';
    xhr.timeout = 120_000;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onSent(e.loaded / e.total);
    };
    xhr.upload.onload = () => onSent(1);
    xhr.onload = () => {
      const env = parseEnvelope<Rec>(xhr.status, xhr.response, null);
      if (env.ok && env.data) return resolve(env.data);
      const why = [env.message || `Upload failed (${xhr.status})`, ...Object.values(env.fields)];
      reject(new Error(why.join(' — ') + (env.traceId ? ` [trace ${env.traceId}]` : '')));
    };
    xhr.onerror = () => reject(new Error('Upload failed: no connection'));
    xhr.ontimeout = () => reject(new Error('Upload timed out'));
    const form = new FormData();
    form.append('images+', file);
    xhr.send(form);
  });
}

/**
 * Picture uploads of one post or project: one file at a time, in the order asked, each with its progress.
 * `upload` resolves to the stored names of the files that made it. Undefined until the record exists.
 */
export function useUploads(
  collection: Collection,
  id: string | undefined,
  images: string[],
  setImages: (names: string[]) => void,
) {
  const toast = useToast();
  const [progress, setProgress] = useState<Progress | null>(null);
  const known = useRef(images);
  known.current = images;
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const run = async (record: string, files: File[]) => {
    const added: string[] = [];
    for (const [i, file] of files.entries()) {
      const at = { name: file.name, index: i + 1, total: files.length };
      setProgress({ ...at, sent: 0 });
      try {
        const before = new Set(known.current);
        const rec = await send(collection, record, file, (sent) => setProgress({ ...at, sent }));
        known.current = rec.images as string[];
        setImages(known.current);
        added.push(...known.current.filter((n) => !before.has(n)));
      } catch (e) {
        toast(`${file.name}: ${errText(e)}`, 'err');
      }
    }
    setProgress(null);
    if (added.length) toast(`Uploaded ${added.length} image${added.length > 1 ? 's' : ''}`);
    return added;
  };

  const upload = id
    ? (files: File[]): Promise<string[]> => {
        const next = queue.current.then(() => run(id, files));
        queue.current = next.catch(() => {});
        return next;
      }
    : undefined;

  return { upload, progress };
}

export function UploadProgress({ progress }: { progress: Progress | null }) {
  if (!progress) return null;
  const converting = progress.sent >= 1;
  const percent = Math.round(progress.sent * 100);
  return (
    <div className="adm-upload" role="status">
      <div className="adm-upload-text">
        <strong>
          {converting ? 'Converting and saving…' : `Uploading… ${percent}%`}
          {progress.total > 1 && ` (${progress.index} of ${progress.total})`}
        </strong>
        <span className="mono">{progress.name}</span>
      </div>
      <div
        className={`adm-upload-bar${converting ? ' busy' : ''}`}
        role="progressbar"
        aria-label="Upload"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={converting ? undefined : percent}
      >
        <i style={{ width: converting ? undefined : `${percent}%` }} />
      </div>
    </div>
  );
}
