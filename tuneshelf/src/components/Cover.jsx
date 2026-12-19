import { useEffect, useState } from 'react';
import { Music2 } from 'lucide-react';
import { cn } from '../lib/utils.js';

/**
 * Square cover art. Uses the custom upload if there is one, otherwise the video thumbnail,
 * center-cropped to a square with object-cover.
 */
export default function Cover({ song, className }) {
  const src = song?.cover || song?.thumbnail;
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);

  if (!src || failed) {
    return (
      <div className={cn('surface flex aspect-square items-center justify-center', className)} aria-hidden="true">
        <Music2 className="h-1/3 w-1/3 muted" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      draggable="false"
      onError={() => setFailed(true)}
      className={cn('aspect-square object-cover', className)}
    />
  );
}
