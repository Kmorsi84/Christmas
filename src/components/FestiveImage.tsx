import React, { useState } from 'react';
import { IMAGE_MAP } from '../data/festiveData';
import { ImageKey } from '../types';

interface FestiveImageProps {
  imageKey: ImageKey;
  alt?: string;
  className?: string;
  aspectClass?: string;
}

export const FestiveImage: React.FC<FestiveImageProps> = ({
  imageKey,
  alt,
  className = '',
  aspectClass = 'aspect-[4/3]',
}) => {
  const [failed, setFailed] = useState(false);
  const meta = IMAGE_MAP[imageKey] || IMAGE_MAP.hero;

  if (failed) {
    return (
      <div
        className={`${aspectClass} w-full bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-900 flex flex-col items-center justify-center p-6 text-center text-slate-100 ${className}`}
      >
        <svg
          className="w-8 h-8 text-amber-300/80 mb-2"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 3L6 13h4l-3 7h10l-3-7h4L12 3z" />
        </svg>
        <span className="text-xs font-medium text-slate-200 max-w-[20ch] leading-snug">
          {alt || meta.alt}
        </span>
      </div>
    );
  }

  return (
    <div className={`${aspectClass} w-full overflow-hidden bg-slate-200 dark:bg-slate-800 ${className}`}>
      <img
        src={meta.src}
        alt={alt || meta.alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
};
