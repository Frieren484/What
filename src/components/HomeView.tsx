/**
 * Главная страница библиотеки ГАПОУ СО «БТМСХ».
 * Содержит: приветственный баннер с быстрым поиском по каталогу,
 * информационную ленту режима работы, блок «Новые поступления»,
 * анонсы новостей и выставок, а также блок контактов и обратной связи.
 */

import { FormEvent, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  Search,
  Ticket,
} from 'lucide-react';
import { LIBRARY_CONTACTS, LIBRARY_IMAGES } from '../data/seedData';
import { Book, NavSection, NewsItem } from '../types/library';
import { FeedbackInput, formatRussianDate } from '../utils/libraryLogic';
import { BookCover } from './BookCover';
import { FeedbackForm } from './FeedbackForm';

interface HomeViewProps {
  books: Book[];
  news: NewsItem[];
  bookshelfIds: string[];
  myActiveTicketsCount: number;
  onQuickSearch: (query: string) => void;
  onNavigate: (section: NavSection) => void;
  onSelectBookDetail: (book: Book) => void;
  onOpenBooking: (book: Book) => void;
  onToggleBookshelf: (bookId: string) => void;
  onOpenMyTickets: () => void;
  onOpenTour: () => void;
  onSubmitFeedback: (input: FeedbackInput) => void;
}

export function HomeView({
  books,
  news,
  bookshelfIds,
  myActiveTicketsCount,
  onQuickSearch,
  onNavigate,
  onSelectBookDetail,
  onOpenBooking,
  onToggleBookshelf,
  onOpenMyTickets,
  onOpenTour,
  onSubmitFeedback,
}: HomeViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const newArrivals = books.filter((b) => b.isNewArrival).slice(0, 4);
  const displayArrivals = newArrivals.length > 0 ? newArrivals : books.slice(0, 4);
  const latestNews = news.slice(0, 3);
  const availableCount = books.filter((b) => b.status === 'available').length;

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    onQuickSearch(searchTerm);
  };

  return (
    <div className="space-y-16 pb-16">
      {/* Приветственный баннер + быстрый поиск */}
      <section aria-labelledby="hero-heading" className="border-b border-[#DCE3DE] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
          <div className="grid items-stretch gap-8 lg:grid-cols-12">
            {/* Левая колонка: официальный заголовок и форма быстрого поиска */}
            <div className="flex flex-col justify-between lg:col-span-6">
              <div>
                <p className="text-xs font-medium text-[#14532D]">
                  ГАПОУ СО «Балашовский техникум механизации сельского хозяйства» · г. Балашов
                </p>
                <h1
                  id="hero-heading"
                  className="mt-3 font-display text-3xl leading-[1.15] font-semibold tracking-tight text-[#111D29] [text-wrap:balance] sm:text-4xl lg:text-[2.75rem]"
                >
                  Информационно-библиотечный центр БТМСХ
                </h1>
                <p className="mt-4 max-w-xl text-base leading-relaxed text-[#4A5B69]">
                  Электронный каталог учебной и технической литературы, онлайн-бронирование
                  учебников для студентов, доступ к профильным ЭБС и стандартам ГОСТ.
                </p>

                {/* Форма быстрого поиска по каталогу */}
                <form
                  onSubmit={handleSearchSubmit}
                  role="search"
                  aria-label="Быстрый поиск по электронному каталогу"
                  className="mt-7"
                >
                  <label htmlFor="home-quick-search" className="sr-only">
                    Поиск книги по названию, автору или специальности
                  </label>
                  <div className="flex flex-col gap-2.5 sm:flex-row">
                    <div className="relative flex-1">
                      <Search
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                        aria-hidden="true"
                      />
                      <input
                        id="home-quick-search"
                        type="search"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Название книги, автор или ISBN..."
                        className="min-h-12 w-full rounded-md border border-[#C6D1CA] bg-[#F8FAF9] py-2.5 pr-4 pl-10 text-sm text-[#111D29] placeholder:text-[#6B7C88] focus:border-[#14532D] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      data-primary="true"
                      className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-md bg-[#14532D] px-6 py-2.5 text-sm font-semibold whitespace-nowrap text-white transition-colors hover:bg-[#0F3F22]"
                    >
                      <span>Найти в каталоге</span>
                    </button>
                  </div>
                </form>

                {/* Быстрые тематические запросы */}
                <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#4A5B69]">
                  <span>Популярные запросы:</span>
                  {['Тракторы', 'Python', 'Стругацкие', 'Достоевский', 'Хокинг'].map((hint) => (
                    <button
                      key={hint}
                      type="button"
                      onClick={() => onQuickSearch(hint)}
                      className="font-medium text-[#14532D] underline decoration-[#14532D]/35 underline-offset-4 transition-colors hover:text-[#0F3F22] hover:decoration-[#0F3F22]"
                    >
                      {hint}
                    </button>
                  ))}
                </div>
              </div>

              {/* Ссылка на полный каталог, ресурсы и проверку заявок */}
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2.5 border-t border-[#EDF1EE] pt-5 text-sm">
                <button
                  type="button"
                  onClick={() => onNavigate('catalog')}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#111D29] transition-colors hover:text-[#14532D]"
                >
                  <span>Открыть весь каталог</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onOpenMyTickets}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#14532D] transition-colors hover:text-[#0F3F22]"
                >
                  <Ticket className="h-4 w-4" aria-hidden="true" />
                  <span>
                    Мои заявки{myActiveTicketsCount > 0 ? ` (${myActiveTicketsCount})` : ''}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('resources')}
                  className="inline-flex items-center gap-1.5 font-medium text-[#4A5B69] transition-colors hover:text-[#14532D]"
                >
                  <span>ЭБС и ГОСТы</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onOpenTour}
                  className="inline-flex items-center gap-1.5 font-medium text-[#4A5B69] transition-colors hover:text-[#14532D]"
                >
                  <Compass className="h-4 w-4 text-[#14532D]" aria-hidden="true" />
                  <span>Тур по порталу</span>
                </button>
              </div>
            </div>

            {/* Правая колонка: реальная фотография читального зала БТМСХ */}
            <div className="lg:col-span-6">
              <figure className="relative h-full overflow-hidden rounded-lg border border-[#DCE3DE] bg-[#EAEFED]">
                {!heroImgFailed ? (
                  <>
                    <img
                      src={LIBRARY_IMAGES.heroHall}
                      alt="Реальный читальный зал библиотеки ГАПОУ СО «Балашовский техникум механизации сельского хозяйства» со студентами и книжными стеллажами"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="h-72 w-full object-cover object-center sm:h-80 lg:h-full"
                    />
                    <figcaption className="absolute right-2.5 bottom-2.5 rounded bg-[#111D29]/80 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
                      Читальный зал БТМСХ · г. Балашов
                    </figcaption>
                  </>
                ) : (
                  <div className="flex h-72 flex-col items-center justify-center bg-gradient-to-br from-[#14532D] to-[#162A3E] p-8 text-center text-white lg:h-full">
                    <BookOpen className="h-10 w-10 text-white/80" aria-hidden="true" />
                    <p className="mt-3 font-display text-xl font-semibold">
                      Читальный зал БТМСХ
                    </p>
                    <p className="mt-1 text-sm text-white/75">{LIBRARY_CONTACTS.streetShort}</p>
                  </div>
                )}
              </figure>
            </div>
          </div>

          {/* Операционная лента (4 колонки на всю ширину под героем) */}
          <div className="mt-10 grid grid-cols-1 gap-4 border-t border-[#DCE3DE] pt-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="a11y-surface rounded-md border border-[#DCE3DE] bg-[#F8FAF9] p-4">
              <p className="text-xs text-[#4A5B69]">Режим работы БТМСХ</p>
              <p className="mt-1 text-sm font-semibold text-[#111D29]">
                Пн–Пт · <span className="tabular-nums">08:00 – 17:00</span>
              </p>
              <p className="mt-0.5 text-xs text-[#4A5B69]">Обед 12:00 – 13:00 · Сб 08:00 – 14:00</p>
            </div>
            <div className="a11y-surface rounded-md border border-[#DCE3DE] bg-[#F8FAF9] p-4">
              <p className="text-xs text-[#4A5B69]">Расположение</p>
              <p className="mt-1 text-sm font-semibold text-[#111D29]">
                Главный учебный корпус
              </p>
              <p className="mt-0.5 text-xs text-[#4A5B69]">{LIBRARY_CONTACTS.streetShort}</p>
            </div>
            <div className="a11y-surface rounded-md border border-[#DCE3DE] bg-[#F8FAF9] p-4">
              <p className="text-xs text-[#4A5B69]">Доступно в электронном каталоге</p>
              <p className="mt-1 text-sm font-semibold text-[#111D29] tabular-nums">
                {availableCount} из {books.length} наименований
              </p>
              <p className="mt-0.5 text-xs text-[#4A5B69]">Общий печатный фонд: 34 800 экз.</p>
            </div>
            <div className="a11y-surface rounded-md border border-[#DCE3DE] bg-[#F8FAF9] p-4">
              <p className="text-xs text-[#4A5B69]">Справка и продление книг</p>
              <p className="mt-1 text-sm font-semibold text-[#111D29] tabular-nums">
                {LIBRARY_CONTACTS.phone}
              </p>
              <p className="mt-0.5 text-xs text-[#4A5B69]">{LIBRARY_CONTACTS.email}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Блок «Новые поступления» */}
      <section aria-labelledby="new-arrivals-heading" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 border-b border-[#DCE3DE] pb-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium text-[#14532D]">Обновление учебного фонда</p>
            <h2
              id="new-arrivals-heading"
              className="mt-1 font-display text-2xl font-semibold text-[#111D29] sm:text-3xl"
            >
              Новые поступления
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('catalog')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#14532D] transition-colors hover:text-[#0F3F22]"
          >
            <span>Перейти в электронный каталог</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {displayArrivals.map((book) => {
            const isAvailable = book.status === 'available';
            const isOnShelf = bookshelfIds.includes(book.id);
            return (
              <article
                key={book.id}
                className="a11y-surface flex flex-col gap-5 rounded-lg border border-[#DCE3DE] bg-white p-5 transition-colors hover:border-[#B6C5BC] sm:flex-row"
              >
                <div className="flex justify-center sm:justify-start">
                  <BookCover book={book} compact />
                </div>

                <div className="flex flex-1 flex-col justify-between">
                  <div>
                    <p className="text-xs text-[#4A5B69]">
                      {book.category} <span aria-hidden="true">·</span> {book.publisher}
                    </p>
                    <h3 className="mt-1.5 text-base leading-snug font-semibold text-[#111D29]">
                      <button
                        type="button"
                        onClick={() => onSelectBookDetail(book)}
                        className="text-left transition-colors hover:text-[#14532D]"
                      >
                        {book.title}
                      </button>
                    </h3>
                    <p className="mt-1 text-sm text-[#4A5B69]">{book.author}</p>
                    <p className="mt-2 text-xs text-[#5C6E7C] tabular-nums">
                      {book.year} г. <span aria-hidden="true">·</span> {book.pages} с.{' '}
                      <span aria-hidden="true">·</span> {book.binding ?? 'Твёрдый переплёт'}{' '}
                      <span aria-hidden="true">·</span> {book.ageRating ?? '12+'}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EDF1EE] pt-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                      {isAvailable ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#14532D]" aria-hidden="true" />
                          <span className="text-[#14532D]">В наличии</span>
                        </>
                      ) : (
                        <>
                          <Clock className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
                          <span className="text-[#B45309]">На руках</span>
                        </>
                      )}
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-pressed={isOnShelf}
                        onClick={() => onToggleBookshelf(book.id)}
                        aria-label={
                          isOnShelf
                            ? `Убрать книгу «${book.title}» с книжной полки`
                            : `Добавить книгу «${book.title}» на книжную полку`
                        }
                        className={`inline-flex min-h-9 w-9 items-center justify-center rounded-md border transition-colors ${
                          isOnShelf
                            ? 'border-[#14532D] bg-[#F0F7F2] text-[#14532D]'
                            : 'border-[#C6D1CA] text-[#4A5B69] hover:bg-[#F0F4F1] hover:text-[#111D29]'
                        }`}
                      >
                        <Bookmark
                          className={`h-4 w-4 ${isOnShelf ? 'fill-current' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectBookDetail(book)}
                        className="min-h-9 rounded-md border border-[#C6D1CA] px-3 py-1.5 text-xs font-medium text-[#111D29] transition-colors hover:bg-[#F0F4F1]"
                      >
                        Подробнее
                      </button>
                      {isAvailable && book.copiesAvailable > 0 ? (
                        <button
                          type="button"
                          data-primary="true"
                          onClick={() => onOpenBooking(book)}
                          className="min-h-9 rounded-md bg-[#14532D] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0F3F22]"
                        >
                          Забронировать
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenBooking(book)}
                          className="min-h-9 rounded-md border border-[#B45309] bg-[#FEF8EE] px-3.5 py-1.5 text-xs font-semibold text-[#92400E] transition-colors hover:bg-[#FDEFD9]"
                        >
                          В очередь
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Блок «Новости и выставки» (анонс) */}
      <section aria-labelledby="home-news-heading" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 border-b border-[#DCE3DE] pb-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium text-[#14532D]">События читального зала</p>
            <h2
              id="home-news-heading"
              className="mt-1 font-display text-2xl font-semibold text-[#111D29] sm:text-3xl"
            >
              Новости и книжные выставки
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('news')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#14532D] transition-colors hover:text-[#0F3F22]"
          >
            <span>Все новости и мероприятия</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {latestNews.map((item) => (
            <article
              key={item.id}
              className="a11y-surface flex flex-col justify-between rounded-lg border border-[#DCE3DE] bg-white p-5"
            >
              <div>
                <p className="text-xs text-[#4A5B69]">
                  {item.category} <span aria-hidden="true">·</span>{' '}
                  <time dateTime={item.date}>{formatRussianDate(item.date)}</time>
                </p>
                <h3 className="mt-2 font-display text-lg leading-snug font-semibold text-[#111D29]">
                  {item.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#4A5B69]">{item.summary}</p>
              </div>
              <div className="mt-5 pt-3 border-t border-[#EDF1EE]">
                <button
                  type="button"
                  onClick={() => onNavigate('news')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14532D] hover:text-[#0F3F22]"
                >
                  <span>Читать полностью</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Блок «Наш техникум ГАПОУ СО «БТМСХ»» */}
      <section aria-labelledby="campus-heading" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 border-b border-[#DCE3DE] pb-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium text-[#14532D]">
              Основан в {LIBRARY_CONTACTS.foundedYear} году · Программа «Профессионалитет»
            </p>
            <h2
              id="campus-heading"
              className="mt-1 font-display text-2xl font-semibold text-[#111D29] sm:text-3xl"
            >
              ГАПОУ СО «БТМСХ» сегодня
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-sm">
            <button
              type="button"
              onClick={() => onNavigate('about')}
              className="inline-flex items-center gap-1.5 font-semibold text-[#14532D] transition-colors hover:text-[#0F3F22]"
            >
              <span>О библиотеке и кампусе</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <a
              href={LIBRARY_CONTACTS.officialWebsite}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-[#4A5B69] transition-colors hover:text-[#14532D]"
            >
              <span>Официальный сайт БТМСХ</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          <figure className="a11y-surface overflow-hidden rounded-lg border border-[#DCE3DE] bg-white lg:col-span-7">
            <img
              src={LIBRARY_IMAGES.btmsxCampusHistoric}
              alt="Главный учебный корпус ГАПОУ СО «Балашовский техникум механизации сельского хозяйства» и трактор-памятник СХТЗ 1936 года на ул. Луначарского, д. 100"
              referrerPolicy="no-referrer"
              loading="lazy"
              className="h-64 w-full object-cover object-center sm:h-72"
            />
            <figcaption className="p-4 text-xs leading-relaxed text-[#4A5B69]">
              <strong className="text-[#111D29]">Главный учебный корпус БТМСХ и трактор-памятник СХТЗ 1936 г.</strong>{' '}
              ({LIBRARY_CONTACTS.streetShort}). В здании расположены учебные аудитории, лаборатории
              «Профессионалитет» и информационно-библиотечный центр. Фото: официальный портал БТМСХ.
            </figcaption>
          </figure>

          <figure className="a11y-surface overflow-hidden rounded-lg border border-[#DCE3DE] bg-white lg:col-span-5">
            <img
              src={LIBRARY_IMAGES.btmsxWorkshopsAgro}
              alt="Учебная мастерская «Обслуживание грузовой техники» ГАПОУ СО «БТМСХ» во время практического занятия со студентами"
              referrerPolicy="no-referrer"
              loading="lazy"
              className="h-64 w-full object-cover object-center sm:h-72"
            />
            <figcaption className="p-4 text-xs leading-relaxed text-[#4A5B69]">
              <strong className="text-[#111D29]">Учебная мастерская «Обслуживание грузовой техники»</strong>{' '}
              — практическая площадка федерального проекта «Профессионалитет» в БТМСХ, обеспеченная
              профильной технической литературой из фонда библиотеки. Фото: официальный портал БТМСХ.
            </figcaption>
          </figure>
        </div>
      </section>

      {/* График работы, контакты и обратная связь */}
      <section
        id="feedback-section"
        aria-labelledby="home-contacts-heading"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
      >
        <div className="grid gap-10 lg:grid-cols-12">
          {/* Левая часть: График и контакты */}
          <div className="space-y-6 lg:col-span-5">
            <div>
              <p className="text-xs font-medium text-[#14532D]">Посещение и связь</p>
              <h2
                id="home-contacts-heading"
                className="mt-1 font-display text-2xl font-semibold text-[#111D29] sm:text-3xl"
              >
                График работы и обратная связь
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#4A5B69]">
                Не нашли нужный учебник в каталоге или требуется справка по оформлению
                библиографического списка? Задайте вопрос библиотекарю или оставьте заявку на
                закупку литературы.
              </p>
            </div>

            <div className="a11y-surface space-y-4 rounded-lg border border-[#DCE3DE] bg-white p-6">
              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#14532D]" aria-hidden="true" />
                <div className="text-sm">
                  <p className="font-semibold text-[#111D29]">Часы работы библиотеки</p>
                  <p className="mt-1 text-[#4A5B69]">{LIBRARY_CONTACTS.scheduleWeekdays}</p>
                  <p className="text-[#4A5B69]">{LIBRARY_CONTACTS.scheduleBreak}</p>
                  <p className="text-[#4A5B69]">{LIBRARY_CONTACTS.scheduleWeekend}</p>
                  <p className="mt-1 text-xs text-[#B45309]">{LIBRARY_CONTACTS.sanitaryDay}</p>
                </div>
              </div>

              <div className="flex items-start gap-3 border-t border-[#EDF1EE] pt-4">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#14532D]" aria-hidden="true" />
                <div className="text-sm">
                  <p className="font-semibold text-[#111D29]">Адрес</p>
                  <p className="mt-1 text-[#4A5B69]">{LIBRARY_CONTACTS.address}</p>
                </div>
              </div>

              <div className="flex items-start gap-3 border-t border-[#EDF1EE] pt-4">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#14532D]" aria-hidden="true" />
                <div className="text-sm">
                  <p className="font-semibold text-[#111D29]">Телефон и ответственный</p>
                  <p className="mt-1 text-[#4A5B69] tabular-nums">{LIBRARY_CONTACTS.phone}</p>
                  <p className="text-xs text-[#4A5B69]">{LIBRARY_CONTACTS.headLibrarian}</p>
                </div>
              </div>

              <div className="flex items-start gap-3 border-t border-[#EDF1EE] pt-4">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#14532D]" aria-hidden="true" />
                <div className="text-sm">
                  <p className="font-semibold text-[#111D29]">Электронная почта</p>
                  <p className="mt-1 text-[#4A5B69]">{LIBRARY_CONTACTS.email}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Правая часть: Форма обратной связи */}
          <div className="lg:col-span-7">
            <FeedbackForm onSubmitFeedback={onSubmitFeedback} idPrefix="home-fb" />
          </div>
        </div>
      </section>
    </div>
  );
}
