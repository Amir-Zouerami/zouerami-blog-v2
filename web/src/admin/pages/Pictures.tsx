import { Button } from '../../ui/Button';
import { GalleryGrid, pictureUrl } from '../Gallery';
import { useToast } from '../ui';

/** All uploaded pictures in one place. */
export default function Pictures() {
  const toast = useToast();
  const copy = (text: string) => {
    void navigator.clipboard.writeText(text);
    toast('Copied');
  };
  return (
    <div className="gal-page">
      <h1>Pictures</h1>
      <p className="muted">
        To use one in another article, open that article and press “Gallery” in the editor: it gets
        its own copy.
      </p>
      <GalleryGrid
        actions={(p) => (
          <>
            <Button onClick={() => copy(p.file)}>Copy name</Button>
            <Button onClick={() => copy(location.origin + pictureUrl(p))}>Copy link</Button>
          </>
        )}
      />
    </div>
  );
}
