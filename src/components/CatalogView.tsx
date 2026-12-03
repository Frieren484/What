/**
 * Основной модуль «Электронный каталог» библиотеки ГАПОУ СО «БТМСХ».
 * Спроектирован в современной двухколоночной архитектуре ведущих ЭБС:
 * - слева: переключатели-тумблеры («Только в наличии», «Новые поступления», «Показывать издательства»),
 *   персональная «Книжная полка» с экспортом списка литературы по ГОСТ Р 7.0.100-2018
 *   и тематический рубрикатор разделов с подсчетом изданий;
 * - справа: строка поиска с быстрой отправкой, хлебные крошки, сортировка,
 *   проверка заявок студента, тур по системе и карточки книг с обложками.
 */

import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpDown,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  Copy,
  RotateCcw,
  Search,
  Ticket,
} from 'lucide-react';
import {
  Book,
  BookCategory,
  BookStatus,
  CatalogSortOption,
  Reservation,
} from '../types/library';
import {
  BOOK_CATEGORIES,
  filterCatalogBooks,
  formatBulkGostBibliography,
  getCategoryCounts,
  getUniquePublishers,
  getWaitlistQueueForBook,
  isWaitlistBook,
  sortCatalogBooks,
} from '../utils/libraryLogic';
import { BookCover } from './BookCover';

interface CatalogViewProps {
  books: Book[];
  reservations: Reservation[];
  bookshelfIds: string[];
  searchQuery: string;
  selectedCategory: BookCategory | 'all';
  selectedStatus: BookStatus | 'all';
  selectedPublisher: string | 'all';
  onlyNewArrivals: boolean;
  onlyBookshelf: boolean;
  selectedSort: CatalogSortOption;
  myActiveTicketsCount: number;
  onSearchChange: (value: string) => void;
  onCategoryChange: (value: BookCategory | 'all') => void;
  onStatusChange: (value: BookStatus | 'all') => void;
  onPublisherChange: (value: string | 'all') => void;
  onOnlyNewArrivalsChange: (value: boolean) => void;
  onOnlyBookshelfChange: (value: boolean) => void;
  onSortChange: (value: CatalogSortOption) => void;
  onToggleBookshelf: (bookId: string) => void;
  onResetFilters: () => void;
  onNavigateHome: () => void;
  onSelectBookDetail: (book: Book) => void;
  onOpenBooking: (book: Book) => void;
  onOpenMyTickets: () => void;
  onOpenTour: () => void;
}

export function CatalogView({
  books,
  reservations,
  bookshelfIds,
  searchQuery,
  selectedCategory,
  selectedStatus,
  selectedPublisher,
  onlyNewArrivals,
  onlyBookshelf,
  selectedSort,
  myActiveTicketsCount,
  onSearchChange,
  onCategoryChange,
  onStatusChange,
  onPublisherChange,
  onOnlyNewArrivalsChange,
  onOnlyBookshelfChange,
  onSortChange,
  onToggleBookshelf,
  onResetFilters,
  onNavigateHome,
  onSelectBookDetail,
  onOpenBooking,
  onOpenMyTickets,
  onOpenTour,
}: CatalogViewProps) {
  const [showPublishers, setShowPublishers] = useState(false);
  const [copiedShelfGost, setCopiedShelfGost] = useState(false);

  const categoryCounts = getCategoryCounts(books);
  const publishers = getUniquePublishers(books);
  const shelfBooks = books.filter((b) => bookshelfIds.includes(b.id));

  const filteredBooks = sortCatalogBooks(
    filterCatalogBooks(books, {
      query: searchQuery,
      category: selectedCategory,
      status: selectedStatus,
      publisher: selectedPublisher,
      onlyNewArrivals,
      onlyBookshelf,
      bookshelfIds,
    }),
    selectedSort
  );

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedCategory !== 'all' ||
    selectedStatus !== 'all' ||
    selectedPublisher !== 'all' ||
    onlyNewArrivals ||
    onlyBookshelf ||
    selectedSort !== 'default';

  const handleCopyBookshelfGost = async () => {
    if (shelfBooks.length === 0) return;
    const text = formatBulkGostBibliography(shelfBooks);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setCopiedShelfGost(true);
      window.setTimeout(() => setCopiedShelfGost(false), 2500);
    } catch {
      setCopiedShelfGost(true);
      window.setTimeout(() => setCopiedShelfGost(false), 2500);
    }
  };

  return (
    <section
      aria-labelledby="catalog-heading"
      className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10"
    >
      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* ЛЕВАЯ КОЛОНКА: ТЕМАТИЧЕСКИЙ РУБРИКАТОР, ТУМБЛЕРЫ И КНИЖНАЯ ПОЛКА (В СТИЛЕ ЭБС) */}
        <aside
          aria-label="Рубрикатор и фильтры каталога"
          className="a11y-surface space-y-5 rounded-lg border border-[#DCE3DE] bg-white p-4 lg:sticky lg:top-24 lg:col-span-3"
        >
          {/* Быстрые тумблеры фильтрации */}
          <div className="space-y-3 border-b border-[#EDF1EE] pb-4">
            <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-[#111D29]">
              <span>Только в наличии</span>
              <button
                type="button"
                role="switch"
                aria-checked={selectedStatus === 'available'}
                onClick={() =>
                  onStatusChange(selectedStatus === 'available' ? 'all' : 'available')
                }
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                  selectedStatus === 'available' ? 'bg-[#14532D]' : 'bg-[#CBD5CE]'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                    selectedStatus === 'available' ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </button>
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-[#111D29]">
              <span>Новые поступления</span>
              <button
                type="button"
                role="switch"
                aria-checked={onlyNewArrivals}
                onClick={() => onOnlyNewArrivalsChange(!onlyNewArrivals)}
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                  onlyNewArrivals ? 'bg-[#14532D]' : 'bg-[#CBD5CE]'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                    onlyNewArrivals ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </button>
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-[#111D29]">
              <span>Показывать издательства</span>
              <button
                type="button"
                role="switch"
                aria-checked={showPublishers}
                onClick={() => {
                  const next = !showPublishers;
                  setShowPublishers(next);
                  if (!next) onPublisherChange('all');
                }}
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                  showPublishers ? 'bg-[#14532D]' : 'bg-[#CBD5CE]'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                    showPublishers ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </button>
            </label>
          </div>

          {/* Персональная книжная полка студента */}
          <div className="border-b border-[#EDF1EE] pb-4">
            <button
              type="button"
              aria-pressed={onlyBookshelf}
              onClick={() => onOnlyBookshelfChange(!onlyBookshelf)}
              data-primary={onlyBookshelf ? 'true' : undefined}
              className={`flex min-h-10 w-full items-center justify-between rounded-md px-3 py-2 text-left text-xs font-semibold transition-colors ${
                onlyBookshelf
                  ? 'bg-[#14532D] text-white'
                  : 'bg-[#F8FAF9] text-[#111D29] hover:bg-[#EDF3EE]'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Bookmark
                  className={`h-3.5 w-3.5 ${onlyBookshelf ? 'fill-current' : 'text-[#14532D]'}`}
                  aria-hidden="true"
                />
                <span>Книжная полка</span>
              </span>
              <span className="font-mono-tabular">{shelfBooks.length}</span>
            </button>

            {shelfBooks.length > 0 && (
              <button
                type="button"
                onClick={handleCopyBookshelfGost}
                className="mt-2 inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-md border border-[#14532D]/35 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#14532D] transition-colors hover:bg-[#F0F7F2]"
              >
                {copiedShelfGost ? (
                  <>
                    <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Список по ГОСТ скопирован</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Список с полки по ГОСТ ({shelfBooks.length})</span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Тематический рубрикатор разделов */}
          <div>
            <p className="px-2 text-[11px] font-semibold tracking-wide text-[#5C6E7C] uppercase">
              Тематический рубрикатор
            </p>
            <ul className="mt-2 space-y-1" role="list">
              <li>
                <button
                  type="button"
                  aria-pressed={selectedCategory === 'all' && !onlyBookshelf}
                  onClick={() => {
                    onCategoryChange('all');
                    onOnlyBookshelfChange(false);
                  }}
                  className={`flex min-h-9 w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                    selectedCategory === 'all' && !onlyBookshelf
                      ? 'bg-[#F0F7F2] font-semibold text-[#14532D]'
                      : 'text-[#2C3B47] hover:bg-[#F8FAF9] hover:text-[#111D29]'
                  }`}
                >
                  <span className="truncate">Все разделы фонда</span>
                  <span className="font-mono-tabular text-[11px] text-[#5C6E7C]">
                    {books.length}
                  </span>
                </button>
              </li>

              {BOOK_CATEGORIES.map((category) => {
                const isSelected = selectedCategory === category;
                return (
                  <li key={category}>
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => {
                        onCategoryChange(category);
                        onOnlyBookshelfChange(false);
                      }}
                      className={`flex min-h-9 w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                        isSelected
                          ? 'bg-[#F0F7F2] font-semibold text-[#14532D]'
                          : 'text-[#2C3B47] hover:bg-[#F8FAF9] hover:text-[#111D29]'
                      }`}
                    >
                      <span className="min-w-0 leading-snug">{category}</span>
                      <span className="inline-flex shrink-0 items-center gap-1 font-mono-tabular text-[11px] text-[#5C6E7C]">
                        <span>{categoryCounts[category] ?? 0}</span>
                        <ChevronRight className="h-3.5 w-3.5 opacity-65" aria-hidden="true" />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Выдвижной список издательств (по тумблеру «Показывать издательства») */}
          {showPublishers && (
            <div className="border-t border-[#EDF1EE] pt-4">
              <p className="px-2 text-[11px] font-semibold tracking-wide text-[#5C6E7C] uppercase">
                Издательства
              </p>
              <ul className="mt-2 space-y-1" role="list">
                <li>
                  <button
                    type="button"
                    aria-pressed={selectedPublisher === 'all'}
                    onClick={() => onPublisherChange('all')}
                    className={`flex min-h-8 w-full items-center justify-between rounded-md px-2.5 py-1 text-left text-xs transition-colors ${
                      selectedPublisher === 'all'
                        ? 'bg-[#F0F7F2] font-semibold text-[#14532D]'
                        : 'text-[#2C3B47] hover:bg-[#F8FAF9]'
                    }`}
                  >
                    <span>Все издательства</span>
                    <span className="font-mono-tabular text-[11px] text-[#5C6E7C]">
                      {books.length}
                    </span>
                  </button>
                </li>
                {publishers.map((pub) => (
                  <li key={pub.name}>
                    <button
                      type="button"
                      aria-pressed={selectedPublisher === pub.name}
                      onClick={() => onPublisherChange(pub.name)}
                      className={`flex min-h-8 w-full items-center justify-between rounded-md px-2.5 py-1 text-left text-xs transition-colors ${
                        selectedPublisher === pub.name
                          ? 'bg-[#F0F7F2] font-semibold text-[#14532D]'
                          : 'text-[#2C3B47] hover:bg-[#F8FAF9]'
                      }`}
                    >
                      <span className="truncate">{pub.name}</span>
                      <span className="font-mono-tabular text-[11px] text-[#5C6E7C]">
                        {pub.count}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {hasActiveFilters && (
            <div className="border-t border-[#EDF1EE] pt-3">
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-md border border-[#DCE3DE] bg-[#F8FAF9] px-3 py-1.5 text-xs font-semibold text-[#B45309] transition-colors hover:bg-[#FEF8EE]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Сбросить фильтры</span>
              </button>
            </div>
          )}
        </aside>

        {/* ПРАВАЯ КОЛОНКА: ПОИСК, ХЛЕБНЫЕ КРОШКИ И СПИСОК КНИГ */}
        <div className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-5 sm:p-6 lg:col-span-9">
          {/* Фирменная широкая строка поиска в стиле ЭБС */}
          <div className="relative">
            <label htmlFor="catalog-search-input" className="sr-only">
              Поиск по системе: название книги, автор, ISBN или шифр специальности
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#14532D]"
              aria-hidden="true"
            />
            <input
              id="catalog-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Поиск по каталогу БТМСХ. Например: Тракторы МТЗ, Python, 09.02.07..."
              className="min-h-12 w-full rounded-full border border-[#14532D]/45 bg-[#F8FAF9] py-2.5 pr-14 pl-11 text-sm text-[#111D29] placeholder:text-[#6B7C88] focus:border-[#14532D] focus:bg-white focus:outline-none"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-[#14532D] text-white"
            >
              <ArrowRight className="h-4 w-4" />
            </span>
          </div>

          {/* Хлебные крошки */}
          <nav
            aria-label="Хлебные крошки"
            className="mt-4 flex flex-wrap items-center gap-2 border-b border-[#EDF1EE] pb-3 text-xs text-[#5C6E7C]"
          >
            <button
              type="button"
              onClick={onNavigateHome}
              className="transition-colors hover:text-[#14532D]"
            >
              Главная
            </button>
            <span aria-hidden="true" className="text-[#14532D]">
              •
            </span>
            <button
              type="button"
              onClick={() => {
                onCategoryChange('all');
                onOnlyBookshelfChange(false);
                onPublisherChange('all');
              }}
              className="font-medium text-[#14532D] hover:underline"
            >
              Книги и учебники
            </button>
            {onlyBookshelf && (
              <>
                <span aria-hidden="true" className="text-[#14532D]">
                  •
                </span>
                <span className="font-semibold text-[#111D29]">Моя книжная полка</span>
              </>
            )}
            {selectedCategory !== 'all' && !onlyBookshelf && (
              <>
                <span aria-hidden="true" className="text-[#14532D]">
                  •
                </span>
                <span className="font-semibold text-[#111D29]">{selectedCategory}</span>
              </>
            )}
            {selectedPublisher !== 'all' && (
              <>
                <span aria-hidden="true" className="text-[#14532D]">
                  •
                </span>
                <span className="font-semibold text-[#111D29]">Изд-во «{selectedPublisher}»</span>
              </>
            )}
          </nav>

          {/* Заголовок и панель инструментов */}
          <div className="mt-4 flex flex-col justify-between gap-4 border-b border-[#EDF1EE] pb-4 sm:flex-row sm:items-center">
            <div>
              <h1
                id="catalog-heading"
                className="font-display text-2xl font-semibold text-[#111D29] sm:text-3xl"
              >
                {onlyBookshelf
                  ? 'Моя книжная полка'
                  : selectedCategory !== 'all'
                    ? selectedCategory
                    : 'Электронный каталог'}
              </h1>
              <p className="mt-0.5 text-xs text-[#4A5B69] tabular-nums">
                Найдено изданий: <strong className="text-[#111D29]">{filteredBooks.length}</strong>{' '}
                из {books.length}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5">
                <label htmlFor="catalog-sort-select" className="sr-only">
                  Сортировка каталога
                </label>
                <ArrowUpDown className="h-3.5 w-3.5 text-[#5C6E7C]" aria-hidden="true" />
                <select
                  id="catalog-sort-select"
                  value={selectedSort}
                  onChange={(e) => onSortChange(e.target.value as CatalogSortOption)}
                  className="min-h-9 rounded-md border border-[#C6D1CA] bg-[#F8FAF9] px-2.5 py-1.5 text-xs font-medium text-[#111D29] focus:border-[#14532D] focus:bg-white focus:outline-none"
                >
                  <option value="default">По умолчанию</option>
                  <option value="year_desc">Сначала новые издания</option>
                  <option value="available_first">Сначала в наличии</option>
                  <option value="title_asc">По названию (А–Я)</option>
                </select>
              </div>

              <button
                type="button"
                onClick={onOpenMyTickets}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[#14532D]/35 bg-white px-3 py-1.5 text-xs font-semibold text-[#14532D] transition-colors hover:bg-[#F0F7F2]"
              >
                <Ticket className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Мои заявки{myActiveTicketsCount > 0 ? ` (${myActiveTicketsCount})` : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenTour}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[#C6D1CA] bg-white px-3 py-1.5 text-xs font-semibold text-[#2C3B47] transition-colors hover:bg-[#F0F4F1]"
              >
                <Compass className="h-3.5 w-3.5 shrink-0 text-[#14532D]" aria-hidden="true" />
                <span>Тур</span>
              </button>
            </div>
          </div>

          {/* Быстрый переключатель статуса наличия */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div
              className="inline-flex items-center gap-1 rounded-md bg-[#F0F4F1] p-1"
              role="group"
              aria-label="Фильтр по статусу книги"
            >
              {(
                [
                  { id: 'all', label: 'Все книги' },
                  { id: 'available', label: 'В наличии' },
                  { id: 'borrowed', label: 'На руках' },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={selectedStatus === option.id}
                  onClick={() => onStatusChange(option.id)}
                  className={`min-h-8 rounded px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                    selectedStatus === option.id
                      ? 'bg-white text-[#14532D] shadow-xs'
                      : 'text-[#4A5B69] hover:text-[#111D29]'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            {onlyBookshelf && shelfBooks.length > 0 && (
              <button
                type="button"
                onClick={handleCopyBookshelfGost}
                className="inline-flex min-h-8 items-center gap-1.5 text-xs font-semibold text-[#14532D] underline decoration-[#14532D]/35 underline-offset-4 hover:text-[#0F3F22]"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {copiedShelfGost
                    ? 'Список источников по ГОСТ скопирован'
                    : 'Скопировать весь список по ГОСТ Р 7.0.100-2018'}
                </span>
              </button>
            )}
          </div>

          {/* Результаты каталога */}
          {filteredBooks.length === 0 ? (
            <div className="mt-8 rounded-lg border border-[#EDF1EE] bg-[#F8FAF9] p-10 text-center">
              <p className="font-display text-xl font-semibold text-[#111D29]">
                {onlyBookshelf
                  ? 'На вашей книжной полке пока пусто'
                  : 'По вашему запросу издания не найдены'}
              </p>
              <p className="mt-2 text-sm text-[#4A5B69]">
                {onlyBookshelf
                  ? 'Нажмите «На полку» на карточке любого учебника, чтобы сохранить его для курсовой или экзамена и сформировать список по ГОСТ.'
                  : 'Попробуйте изменить ключевые слова или сбросить фильтры в левом рубрикаторе.'}
              </p>
              <button
                type="button"
                onClick={onResetFilters}
                className="mt-5 min-h-10 rounded-md border border-[#14532D] bg-white px-4 py-2 text-sm font-semibold text-[#14532D] hover:bg-[#F0F7F2]"
              >
                Показать весь каталог
              </button>
            </div>
          ) : (
            <div data-testid="catalog-book-list" className="mt-6 space-y-4">
              {filteredBooks.map((book) => {
                const waitlistMode = isWaitlistBook(book);
                const queueCount = getWaitlistQueueForBook(reservations, book.id).length;
                const isOnShelf = bookshelfIds.includes(book.id);

                return (
                  <article
                    key={book.id}
                    className="a11y-surface flex flex-col gap-5 rounded-lg border border-[#DCE3DE] bg-[#FAFDFB] p-4 transition-colors hover:border-[#14532D]/40 hover:bg-white sm:flex-row sm:p-5"
                  >
                    <div className="flex justify-center sm:justify-start">
                      <BookCover book={book} compact />
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs text-[#4A5B69]">
                            {book.category} <span aria-hidden="true">·</span> {book.publisher},{' '}
                            <span className="tabular-nums">{book.year}</span> г.
                            {book.isNewArrival && (
                              <>
                                {' '}
                                <span aria-hidden="true">·</span>{' '}
                                <span className="font-semibold text-[#B45309]">Новинка</span>
                              </>
                            )}
                          </p>
                          <span className="font-mono-tabular text-[11px] text-[#5C6E7C]">
                            ISBN {book.isbn}
                          </span>
                        </div>

                        <h2 className="mt-1 font-display text-lg leading-snug font-semibold text-[#111D29]">
                          <button
                            type="button"
                            onClick={() => onSelectBookDetail(book)}
                            className="text-left transition-colors hover:text-[#14532D]"
                          >
                            {book.title}
                          </button>
                        </h2>

                        <p className="mt-1 text-sm font-medium text-[#2C3B47]">{book.author}</p>
                        <p className="mt-0.5 text-xs text-[#4A5B69]">{book.specialty}</p>

                        {/* Ключевые библиографические характеристики издания */}
                        <dl className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 rounded-md border border-[#E6ECE8] bg-[#F5F8F6] px-3 py-2 text-[11px] text-[#2C3B47]">
                          <div className="inline-flex gap-1">
                            <dt className="text-[#5C6E7C]">Год:</dt>
                            <dd className="font-semibold tabular-nums">{book.year} г.</dd>
                          </div>
                          <div className="inline-flex gap-1">
                            <dt className="text-[#5C6E7C]">Объём:</dt>
                            <dd className="font-semibold tabular-nums">{book.pages} с.</dd>
                          </div>
                          <div className="inline-flex gap-1">
                            <dt className="text-[#5C6E7C]">Переплёт:</dt>
                            <dd className="font-medium">{book.binding ?? 'Твёрдый переплёт'}</dd>
                          </div>
                          <div className="inline-flex gap-1">
                            <dt className="text-[#5C6E7C]">Язык:</dt>
                            <dd className="font-medium">{book.language ?? 'Русский'}</dd>
                          </div>
                          <div className="inline-flex gap-1">
                            <dt className="text-[#5C6E7C]">Возраст:</dt>
                            <dd className="font-semibold tabular-nums">{book.ageRating ?? '12+'}</dd>
                          </div>
                          <div className="inline-flex gap-1">
                            <dt className="text-[#5C6E7C]">Хранение:</dt>
                            <dd className="font-medium">{book.shelfLocation}</dd>
                          </div>
                        </dl>

                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#4A5B69]">
                          {book.description}
                        </p>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EDF1EE] pt-3">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                          {!waitlistMode ? (
                            <>
                              <CheckCircle2
                                className="h-4 w-4 text-[#14532D]"
                                aria-hidden="true"
                              />
                              <span className="text-[#14532D]">
                                В наличии ({book.copiesAvailable} экз.)
                              </span>
                            </>
                          ) : (
                            <>
                              <Clock className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                              <span className="text-[#B45309]">
                                На руках
                                {queueCount > 0 ? ` · в очереди: ${queueCount}` : ''}
                              </span>
                            </>
                          )}
                        </span>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            aria-pressed={isOnShelf}
                            onClick={() => onToggleBookshelf(book.id)}
                            aria-label={
                              isOnShelf
                                ? `Убрать книгу «${book.title}» с книжной полки`
                                : `Добавить книгу «${book.title}» на книжную полку`
                            }
                            className={`inline-flex min-h-9 items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                              isOnShelf
                                ? 'border-[#14532D] bg-[#F0F7F2] text-[#14532D]'
                                : 'border-[#C6D1CA] bg-white text-[#2C3B47] hover:bg-[#F0F4F1]'
                            }`}
                          >
                            <Bookmark
                              className={`h-3.5 w-3.5 ${isOnShelf ? 'fill-current' : ''}`}
                              aria-hidden="true"
                            />
                            <span>{isOnShelf ? 'На полке' : 'На полку'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onSelectBookDetail(book)}
                            aria-label={`Подробнее о книге «${book.title}»`}
                            className="min-h-9 rounded-md border border-[#C6D1CA] bg-white px-3 py-1.5 text-xs font-medium text-[#111D29] transition-colors hover:bg-[#F0F4F1]"
                          >
                            О книге
                          </button>

                          {!waitlistMode ? (
                            <button
                              type="button"
                              data-primary="true"
                              onClick={() => onOpenBooking(book)}
                              aria-label={`Забронировать книгу «${book.title}»`}
                              className="min-h-9 rounded-md bg-[#14532D] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0F3F22]"
                            >
                              Забронировать
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onOpenBooking(book)}
                              aria-label={`Встать в очередь на книгу «${book.title}»`}
                              className="min-h-9 rounded-md border border-[#B45309] bg-[#FEF8EE] px-4 py-1.5 text-xs font-semibold text-[#92400E] transition-colors hover:bg-[#FDEFD9]"
                            >
                              Встать в очередь
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
