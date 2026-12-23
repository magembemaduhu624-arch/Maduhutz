import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import type { BookCoverTheme } from '../types.ts';

interface BookCoverProps {
  title: string;
  author: string;
  category?: string;
  coverImage?: string;
  coverTheme?: BookCoverTheme;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const THEME_CLASSES: Record<BookCoverTheme, { bg: string; accent: string; spine: string }> = {
  navy: {
    bg: 'bg-gradient-to-br from-[#0e2a54] via-[#0b2241] to-[#061529]',
    accent: 'text-sky-300',
    spine: 'bg-sky-400/25',
  },
  teal: {
    bg: 'bg-gradient-to-br from-[#0f3f4c] via-[#0c2e38] to-[#071c22]',
    accent: 'text-cyan-300',
    spine: 'bg-cyan-400/25',
  },
  slate: {
    bg: 'bg-gradient-to-br from-[#233349] via-[#172334] to-[#0d1622]',
    accent: 'text-slate-300',
    spine: 'bg-slate-400/25',
  },
  emerald: {
    bg: 'bg-gradient-to-br from-[#134237] via-[#0c2d25] to-[#071b16]',
    accent: 'text-emerald-300',
    spine: 'bg-emerald-400/25',
  },
  burgundy: {
    bg: 'bg-gradient-to-br from-[#4d1e2b] via-[#34121c] to-[#1e0a10]',
    accent: 'text-rose-200',
    spine: 'bg-rose-300/25',
  },
  amber: {
    bg: 'bg-gradient-to-br from-[#593a14] via-[#3b250b] to-[#211406]',
    accent: 'text-amber-300',
    spine: 'bg-amber-400/25',
  },
  indigo: {
    bg: 'bg-gradient-to-br from-[#1d3a73] via-[#142954] to-[#0b1833]',
    accent: 'text-blue-200',
    spine: 'bg-blue-300/25',
  },
  forest: {
    bg: 'bg-gradient-to-br from-[#1d3c2d] via-[#12281d] to-[#091710]',
    accent: 'text-teal-200',
    spine: 'bg-teal-300/25',
  },
};

export function BookCover({
  title,
  author,
  category,
  coverImage,
  coverTheme = 'navy',
  size = 'md',
  className = '',
}: BookCoverProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const theme = THEME_CLASSES[coverTheme] || THEME_CLASSES.navy;

  const sizeClass =
    size === 'sm'
      ? 'w-10 h-14 rounded-sm'
      : size === 'lg'
        ? 'w-full aspect-[3/4] max-w-[240px] rounded-md'
        : 'w-full aspect-[3/4] max-w-[168px] rounded-md';

  const hasValidImage = Boolean(coverImage) && !imageFailed;

  if (hasValidImage) {
    return (
      <div
        className={`relative overflow-hidden shadow-md bg-[#0b2241] shrink-0 select-none ${sizeClass} ${className}`}
      >
        <img
          src={coverImage}
          alt={title}
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
          className="w-full h-full object-cover"
        />
        {size !== 'sm' && (
          <>
            <div className="absolute inset-x-0 top-0 h-2/5 bg-gradient-to-b from-black/75 via-black/35 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-black/75 to-transparent" />
            <div className="absolute inset-x-3 top-3 text-center">
              <p className="font-display font-bold text-white leading-tight drop-shadow text-sm sm:text-base line-clamp-2">
                {title}
              </p>
            </div>
            <div className="absolute inset-x-2 bottom-2 text-center">
              <p className="text-[10px] font-medium text-white/90 truncate">{author}</p>
            </div>
          </>
        )}
      </div>
    );
  }

  if (size === 'sm') {
    return (
      <div
        className={`relative overflow-hidden shadow-sm shrink-0 flex items-center justify-center ${theme.bg} ${sizeClass} ${className}`}
        aria-hidden="true"
      >
        <div className={`absolute left-0 inset-y-0 w-1 ${theme.spine}`} />
        <BookOpen className={`w-4 h-4 ${theme.accent}`} />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden shadow-md shrink-0 flex flex-col justify-between p-4 ${theme.bg} ${sizeClass} ${className}`}
    >
      <div className={`absolute left-0 inset-y-0 w-2 ${theme.spine}`} />
      <div className="pl-2">
        <div className="w-7 h-0.5 bg-white/40 mb-3" />
        <p className="font-display font-bold text-white leading-snug text-sm sm:text-base line-clamp-3">
          {title}
        </p>
      </div>
      <div className="pl-2 space-y-1">
        {category && (
          <p className={`text-[10px] font-medium tracking-wide ${theme.accent}`}>{category}</p>
        )}
        <p className="text-[11px] text-white/80 line-clamp-1">{author}</p>
      </div>
    </div>
  );
}
