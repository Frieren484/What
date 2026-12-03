/**
 * Компонент обложки книги для электронного каталога библиотеки ГАПОУ СО «БТМСХ».
 * Отображает фотографическую обложку издания с имитацией книжного переплета и корешка,
 * а при отсутствии изображения или ошибке загрузки автоматически переходит на
 * строгий академический типографический переплет по дисциплине.
 */

import { useEffect, useState } from 'react';
import { Book, BookCategory } from '../types/library';

interface BookCoverProps {
  book: Pick<Book, 'title' | 'author' | 'category' | 'publisher' | 'year' | 'bbk' | 'coverUrl'>;
  compact?: boolean;
}

const COVER_THEMES: Record<
  BookCategory,
  { bg: string; spine: string; rule: string; label: string }
> = {
  'Механизация и ремонт': {
    bg: 'bg-[#163628]',
    spine: 'bg-[#0F261C]',
    rule: 'border-[#C59B5F]/50',
    label: 'Механизация АПК',
  },
  'ИТ и программирование': {
    bg: 'bg-[#15283C]',
    spine: 'bg-[#0E1C2B]',
    rule: 'border-[#93B5D4]/45',
    label: 'Информатика · ИСиП',
  },
  'Сельское хозяйство и агрономия': {
    bg: 'bg-[#2C4726]',
    spine: 'bg-[#1F341B]',
    rule: 'border-[#D4B475]/50',
    label: 'Агрономия',
  },
  'Художественная литература': {
    bg: 'bg-[#4C2A24]',
    spine: 'bg-[#361D19]',
    rule: 'border-[#DFBE8F]/50',
    label: 'Классика',
  },
  'Фантастика и приключения': {
    bg: 'bg-[#1D2D44]',
    spine: 'bg-[#131E2E]',
    rule: 'border-[#94B8E0]/50',
    label: 'Фантастика',
  },
  'История и мемуары': {
    bg: 'bg-[#4A3728]',
    spine: 'bg-[#33261B]',
    rule: 'border-[#D8B98B]/50',
    label: 'История',
  },
  'Научно-популярная литература': {
    bg: 'bg-[#1E3A3A]',
    spine: 'bg-[#132626]',
    rule: 'border-[#8FC8C4]/50',
    label: 'Научпоп',
  },
  'Детективы и классика': {
    bg: 'bg-[#32213A]',
    spine: 'bg-[#221528]',
    rule: 'border-[#CFA9E0]/50',
    label: 'Детектив',
  },
};

export function BookCover({ book, compact = false }: BookCoverProps) {
  const theme = COVER_THEMES[book.category] ?? COVER_THEMES['Механизация и ремонт'];
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [book.coverUrl]);

  const hasPhoto = Boolean(book.coverUrl && !imgFailed);

  return (
    <div
      className={`a11y-surface relative flex overflow-hidden rounded-sm border border-[#111D29]/20 bg-[#F4F6F5] text-white shadow-xs select-none ${
        !hasPhoto ? theme.bg : ''
      } ${compact ? 'h-38 w-26 shrink-0' : 'h-54 w-38 shrink-0'}`}
    >
      {hasPhoto ? (
        <>
          <img
            src={book.coverUrl}
            alt={`Обложка книги «${book.title}»`}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover object-top"
          />

          {/* Рельеф книжного корешка */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-2.5 bg-gradient-to-r from-black/35 via-white/15 to-transparent"
          />
        </>
      ) : (
        <>
          {/* Имитация книжного корешка (типографический резерв) */}
          <div className={`w-2.5 shrink-0 ${theme.spine} border-r border-white/10`} aria-hidden="true" />

          <div
            className={`flex min-w-0 flex-1 flex-col justify-between ${
              compact ? 'p-2.5' : 'p-3.5'
            }`}
            aria-hidden="true"
          >
            <div className={`border-b pb-1.5 ${theme.rule}`}>
              <p className="truncate text-[10px] tracking-wide text-white/75">{theme.label}</p>
            </div>

            <div className="my-auto min-w-0 py-1">
              <p
                className={`font-display leading-snug font-semibold text-white line-clamp-4 ${
                  compact ? 'text-[11px]' : 'text-xs'
                }`}
              >
                {book.title}
              </p>
              <p
                className={`mt-1.5 truncate text-white/75 ${
                  compact ? 'text-[9px]' : 'text-[10px]'
                }`}
              >
                {book.author}
              </p>
            </div>

            <div className={`flex items-center justify-between gap-1.5 border-t pt-1.5 ${theme.rule}`}>
              <span className="min-w-0 truncate text-[9px] text-white/70">{book.publisher}</span>
              <span className="font-mono-tabular shrink-0 text-[9px] text-white/80">
                {book.year}
              </span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
