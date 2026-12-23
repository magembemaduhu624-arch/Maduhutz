import { X, BookMarked, Calendar, Hash, Layers, MapPin, Building2 } from 'lucide-react';
import type { Book, UserRole } from '../types.ts';
import { BookCover } from './BookCover.tsx';

interface BookDetailModalProps {
  book: Book | null;
  role?: UserRole | null;
  onClose: () => void;
  onBorrow?: (book: Book) => void;
  onReserve?: (book: Book) => void;
  onLoginPrompt?: () => void;
  busy?: boolean;
}

export function BookDetailModal({
  book,
  role,
  onClose,
  onBorrow,
  onReserve,
  onLoginPrompt,
  busy = false,
}: BookDetailModalProps) {
  if (!book) return null;

  const isAvailable = book.availableCopies > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-detail-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 bg-[#0b2241] text-white">
          <div className="flex items-center gap-2 min-w-0">
            <BookMarked className="w-5 h-5 text-sky-300 shrink-0" />
            <h2 id="book-detail-title" className="font-display font-semibold text-base truncate">
              Book Details
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          <div className="flex flex-col sm:flex-row gap-6">
            <div className="flex justify-center sm:justify-start shrink-0">
              <BookCover
                title={book.title}
                author={book.author}
                category={book.categoryName}
                coverImage={book.coverImage}
                coverTheme={book.coverTheme}
                size="lg"
                className="w-40 sm:w-44"
              />
            </div>

            <div className="flex-1 min-w-0 space-y-4">
              <div>
                <p className="text-xs font-medium text-[#1565d8] mb-1">
                  {book.categoryName} · {book.bookCode}
                </p>
                <h3 className="font-display text-2xl font-bold text-[#0f1f38] leading-tight">
                  {book.title}
                </h3>
                <p className="text-sm text-slate-600 mt-1">by {book.author}</p>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">
                {book.description || 'Academic library volume available for enrolled students and faculty members.'}
              </p>

              <div className="grid grid-cols-2 gap-x-4 gap-y-3 pt-3 border-t border-slate-200 text-sm">
                <div className="flex items-start gap-2">
                  <Hash className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-500">ISBN</p>
                    <p className="font-mono text-xs text-slate-900 tabular-nums">{book.isbn}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Building2 className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-500">Publisher</p>
                    <p className="text-slate-900">{book.publisher}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Calendar className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-500">Publication Year</p>
                    <p className="text-slate-900 tabular-nums">{book.publicationYear}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-500">Shelf Location</p>
                    <p className="font-mono text-xs text-slate-900">{book.shelfLocation}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2 col-span-2">
                  <Layers className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-500">Availability</p>
                    <p
                      className={`font-semibold tabular-nums ${
                        isAvailable ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {isAvailable
                        ? `${book.availableCopies} of ${book.quantity} copies available`
                        : `Currently unavailable (0 of ${book.quantity} copies)`}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Close
          </button>

          {!role && onLoginPrompt && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onLoginPrompt();
              }}
              className="px-5 py-2 text-sm font-medium text-white bg-[#1565d8] rounded-md hover:bg-[#0f52b3] transition-colors cursor-pointer"
            >
              Sign in to Borrow
            </button>
          )}

          {role === 'student' && isAvailable && onBorrow && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onBorrow(book)}
              className="px-5 py-2 text-sm font-medium text-white bg-[#1565d8] rounded-md hover:bg-[#0f52b3] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {busy ? 'Submitting...' : 'Request to Borrow'}
            </button>
          )}

          {role === 'student' && !isAvailable && onReserve && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onReserve(book)}
              className="px-5 py-2 text-sm font-medium text-white bg-amber-600 rounded-md hover:bg-amber-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {busy ? 'Reserving...' : 'Reserve Copy'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
