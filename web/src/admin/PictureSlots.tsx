import { useState } from 'react';
import { findPicture, pictureRefs, slotFileName, usableName } from '../lib/pictures';
import { Button } from '../ui/Button';
import { errText, fileUrl } from './api';
import { GalleryDialog, type Picture, pictureFile } from './Gallery';
import { useToast } from './ui';
import type { Collection } from './upload';

interface Props {
  collection: Collection;
  recordId: string | undefined;
  /** the record's stored pictures */
  files: string[];
  bodies: { en: string; fa: string };
  upload?: (files: File[]) => Promise<string[]>;
}

/** Names used in either language that no picture answers to yet. */
export function missingPictures(bodies: { en: string; fa: string }, files: string[]): string[] {
  const refs = [...new Set([...pictureRefs(bodies.en), ...pictureRefs(bodies.fa)])];
  return refs.filter((r) => !findPicture(r, files));
}

/**
 * Every picture the two languages ask for, side by side: which language uses it and whether it has been uploaded.
 * Filling a name once fills it in both.
 */
export default function PictureSlots({ collection, recordId, files, bodies, upload }: Props) {
  const toast = useToast();
  const [choosing, setChoosing] = useState('');
  const en = pictureRefs(bodies.en);
  const fa = pictureRefs(bodies.fa);
  const refs = [...new Set([...en, ...fa])];
  if (!refs.length) return null;
  const both = !!bodies.en.trim() && !!bodies.fa.trim();

  const fill = (ref: string, file: File) => {
    void upload?.([new File([file], slotFileName(ref, file.name), { type: file.type })]);
  };
  const fromGallery = async (picture: Picture) => {
    const ref = choosing;
    setChoosing('');
    try {
      fill(ref, await pictureFile(picture));
    } catch (e) {
      toast(errText(e), 'err');
    }
  };
  const pickFile = (ref: string) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) fill(ref, file);
    };
    input.click();
  };

  return (
    <section className="adm-slots" aria-label="Pictures in the text">
      <h3 className="mono muted">Pictures in the text ({refs.length})</h3>
      <ul>
        {refs.map((ref) => {
          const file = findPicture(ref, files);
          const oneSided = both && en.includes(ref) !== fa.includes(ref);
          return (
            <li key={ref} data-slot={ref} className={file ? '' : 'missing'}>
              <span className="adm-slot-thumb">
                {file && recordId ? (
                  <img src={fileUrl(collection, recordId, file)} alt="" loading="lazy" />
                ) : (
                  '?'
                )}
              </span>
              <span className="adm-slot-name mono">{ref}</span>
              <span className="adm-slot-langs mono">
                <span className={en.includes(ref) ? 'on' : ''}>EN</span>
                <span className={fa.includes(ref) ? 'on' : ''}>FA</span>
              </span>
              <span className="adm-slot-state muted">
                {!file && 'No picture yet. '}
                {oneSided && `Not in the ${en.includes(ref) ? 'Persian' : 'English'} text.`}
              </span>
              {!file && usableName(ref) && (
                <span className="row-inline">
                  <Button disabled={!upload} onClick={() => pickFile(ref)}>
                    Upload
                  </Button>
                  <Button disabled={!upload} onClick={() => setChoosing(ref)}>
                    Gallery
                  </Button>
                </span>
              )}
              {!file && !usableName(ref) && (
                <span className="muted">Use at least three latin letters or digits.</span>
              )}
            </li>
          );
        })}
      </ul>
      {choosing && (
        <GalleryDialog
          title={`Picture for “${choosing}”`}
          onPick={(p) => void fromGallery(p)}
          onClose={() => setChoosing('')}
        />
      )}
    </section>
  );
}
