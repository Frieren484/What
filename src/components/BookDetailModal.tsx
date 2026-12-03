/**
 * Модальное окно библиографической карточки книги (детальный просмотр).
 * Оформлено по стандарту каталожного описания: ББК, ISBN, издательство, полка,
 * аннотация и быстрое копирование библиографической ссылки по ГОСТ Р 7.0.100-2018.
 */

import { useState } from 'react';
import { Bookmark, Check, CheckCircle2, Clock, Copy, X } from 'lucide-react';
import { Book } from '../types/library';
import { formatGostBookCitation } from '../utils/libraryLogic';
import { BookCover } from './BookCover';

interface BookDetailModalProps {
  book: Book;
  isOnBookshelf: boolean;
  onToggleBookshelf: (bookId: string) => void;
  onClose: () => void;
  onBookNow: (book: Book) => void;
}

export function BookDetailModal({
  book,
  isOnBookshelf,
  onToggleBookshelf,
  onClose,
  onBookNow,
}: BookDetailModalProps) {
  const isAvailable = book.status === 'available' && book.copiesAvailable > 0;
  const [copiedGost, setCopiedGost] = useState(false);

  const gostCitation = formatGostBookCitation(book);

  const handleCopyGost = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(gostCitation);
      }
      setCopiedGost(true);
      window.setTimeout(() => setCopiedGost(false), 2500);
    } catch {
      setCopiedGost(true);
      window.setTimeout(() => setCopiedGost(false), 2500);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111D29]/60 p-4 backdrop-blur-[1px]"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <dialog
        open
        aria-modal="true"
        aria-labelledby="book-detail-title"
        className="a11y-surface relative m-0 max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-[#DCE3DE] bg-white p-5 text-[#111D29] shadow-xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#DCE3DE] pb-3">
          <p className="text-xs font-medium text-[#4A5B69]">
            Библиографическая карточка · {book.category}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть карточку книги"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[#4A5B69] transition-colors hover:bg-[#F0F4F1] hover:text-[#111D29]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-5 sm:flex-row">
          <div className="flex justify-center sm:justify-start">
            <BookCover book={book} />
          </div>

          <div className="flex-1">
            <h2
              id="book-detail-title"
              className="font-display text-xl leading-snug font-semibold text-[#111D29] sm:text-2xl"
            >
              {book.title}
            </h2>
            <p className="mt-1 text-sm font-medium text-[#4A5B69]">{book.author}</p>

            {/* Явное текстовое обозначение статуса наличия */}
            <div className="mt-2.5 flex items-center gap-2 text-sm font-semibold">
              {isAvailable ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-[#14532D]" aria-hidden="true" />
                  <span className="text-[#14532D]">
                    В наличии ({book.copiesAvailable} из {book.copiesTotal} экз.)
                  </span>
                </>
              ) : (
                <>
                  <Clock className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                  <span className="text-[#B45309]">
                    На руках (все {book.copiesTotal} экз. выданы)
                  </span>
                </>
              )}
            </div>

            <p className="mt-3 text-sm leading-relaxed text-[#2C3B47]">{book.description}</p>
          </div>
        </div>

        {/* Полный библиографический паспорт издания */}
        <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-2.5 border-t border-[#DCE3DE] pt-4 text-sm sm:grid-cols-2">
          <div className="border-b border-[#EDF1EE] pb-2">
            <dt className="text-xs text-[#4A5B69]">Год издания</dt>
            <dd className="mt-0.5 font-medium text-[#111D29] tabular-nums">
              {book.year} г.{book.edition ? ` · ${book.edition}` : ''}
            </dd>
          </div>
          <div className="border-b border-[#EDF1EE] pb-2">
            <dt className="text-xs text-[#4A5B69]">Количество страниц</dt>
            <dd className="mt-0.5 font-medium text-[#111D29] tabular-nums">{book.pages} стр.</dd>
          </div>
          <div className="border-b border-[#EDF1EE] pb-2">
            <dt className="text-xs text-[#4A5B69]">Издательство</dt>
            <dd className="mt-0.5 font-medium text-[#111D29]">{book.publisher}</dd>
          </div>
          <div className="border-b border-[#EDF1EE] pb-2">
            <dt className="text-xs text-[#4A5B69]">Жанр / раздел каталога</dt>
            <dd className="mt-0.5 font-medium text-[#111D29]">{book.category}</dd>
          </div>
          <div className="border-b border-[#EDF1EE] pb-2">
            <dt className="text-xs text-[#4A5B69]">Язык и возрастное ограничение</dt>
            <dd className="mt-0.5 font-medium text-[#111D29]">
              {book.language ?? 'Русский'} · {book.ageRating ?? '12+'}
            </dd>
          </div>
          <div className="border-b border-[#EDF1EE] pb-2">
            <dt className="text-xs text-[#4A5B69]">Переплёт и формат</dt>
            <dd className="mt-0.5 font-medium text-[#111D29]">
              {book.binding ?? 'Твёрдый переплёт'}
              {book.format ? ` · ${book.format}` : ''}
            </dd>
          </div>
          <div className="border-b border-[#EDF1EE] pb-2">
            <dt className="text-xs text-[#4A5B69]">ISBN</dt>
            <dd className="font-mono-tabular mt-0.5 text-xs font-medium text-[#111D29]">
              {book.isbn}
            </dd>
          </div>
          <div className="border-b border-[#EDF1EE] pb-2">
            <dt className="text-xs text-[#4A5B69]">Шифр ББК</dt>
            <dd className="font-mono-tabular mt-0.5 text-xs font-medium text-[#111D29]">
              {book.bbk}
            </dd>
          </div>
          <div className="border-b border-[#EDF1EE] pb-2">
            <dt className="text-xs text-[#4A5B69]">Специальность / назначение</dt>
            <dd className="mt-0.5 font-medium text-[#111D29]">{book.specialty}</dd>
          </div>
          <div className="border-b border-[#EDF1EE] pb-2">
            <dt className="text-xs text-[#4A5B69]">Место хранения в фонде</dt>
            <dd className="mt-0.5 font-medium text-[#111D29]">{book.shelfLocation}</dd>
          </div>
        </dl>

        {/* Готовая библиографическая ссылка по ГОСТ Р 7.0.100-2018 */}
        <div className="a11y-surface mt-4 rounded-md border border-[#DCE3DE] bg-[#F8FAF9] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#111D29]">
              Библиографическая ссылка (ГОСТ Р 7.0.100-2018)
            </p>
            <button
              type="button"
              onClick={handleCopyGost}
              className="inline-flex min-h-8 items-center gap-1.5 rounded border border-[#C6D1CA] bg-white px-3 py-1 text-xs font-semibold text-[#14532D] transition-colors hover:bg-[#F0F7F2]"
            >
              {copiedGost ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Скопировано по ГОСТ</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Скопировать по ГОСТ</span>
                </>
              )}
            </button>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#2C3B47] select-all">{gostCitation}</p>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE3DE] pt-3.5">
          <button
            type="button"
            aria-pressed={isOnBookshelf}
            onClick={() => onToggleBookshelf(book.id)}
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-md border px-3.5 py-2 text-xs font-semibold transition-colors ${
              isOnBookshelf
                ? 'border-[#14532D] bg-[#F0F7F2] text-[#14532D]'
                : 'border-[#C6D1CA] bg-white text-[#2C3B47] hover:bg-[#F0F4F1]'
            }`}
          >
            <Bookmark
              className={`h-4 w-4 ${isOnBookshelf ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
            <span>{isOnBookshelf ? 'На книжной полке' : 'На книжную полку'}</span>
          </button>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 rounded-md border border-[#C6D1CA] bg-white px-4 py-2 text-sm font-medium text-[#111D29] transition-colors hover:bg-[#F0F4F1]"
            >
              Закрыть
            </button>
            {isAvailable ? (
              <button
                type="button"
                data-primary="true"
                onClick={() => {
                  onClose();
                  onBookNow(book);
                }}
                className="min-h-10 rounded-md bg-[#14532D] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0F3F22]"
              >
                Забронировать книгу
              </button>
            ) : (
              <button
                type="button"
                data-primary="true"
                onClick={() => {
                  onClose();
                  onBookNow(book);
                }}
                className="min-h-10 rounded-md bg-[#B45309] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#92400E]"
              >
                Встать в лист ожидания
              </button>
            )}
          </div>
        </div>
      </dialog>
    </div>
  );
}
