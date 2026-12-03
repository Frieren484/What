/**
 * Корневой компонент веб-приложения библиотеки ГАПОУ СО «БТМСХ».
 * Координирует маршрутизацию между разделами, синхронизацию состояния с LocalStorage,
 * работу версии для слабовидящих (ГОСТ Р 52872-2019), книжную полку студента,
 * проверку заявок, интерактивный тур и модальные окна.
 */

import { useEffect, useState } from 'react';
import { AboutView } from './components/AboutView';
import { AccessibilityBar } from './components/AccessibilityBar';
import { AdminView } from './components/AdminView';
import { BookDetailModal } from './components/BookDetailModal';
import { BookingModal } from './components/BookingModal';
import { CatalogView } from './components/CatalogView';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { NewsView } from './components/NewsView';
import { PortalTourModal } from './components/PortalTourModal';
import { ResourcesView } from './components/ResourcesView';
import { StudentTicketsModal } from './components/StudentTicketsModal';
import {
  DEFAULT_A11Y_SETTINGS,
  loadAccessibilitySettings,
  loadAdminSession,
  loadBookshelfIds,
  loadDeviceTicketIds,
  loadLibraryState,
  resetLibraryState,
  saveAccessibilitySettings,
  saveAdminSession,
  saveBookshelfIds,
  saveDeviceTicketIds,
  saveLibraryState,
} from './services/storage';
import {
  AccessibilitySettings,
  Book,
  BookCategory,
  BookStatus,
  CatalogSortOption,
  LibraryState,
  NavSection,
  NewsCategory,
  ReaderCard,
  Reservation,
  ReservationStatus,
} from './types/library';
import {
  AddFineInput,
  addFinesToReservation,
  adjustBookStock,
  applyReservationStatusTransition,
  BookFormInput,
  createFeedbackRecord,
  createNewsRecord,
  createReaderCard,
  createReservationRecord,
  deleteBookPreservingRecords,
  deleteReaderCardPreservingLoans,
  extendReservationLoan,
  FeedbackInput,
  getWaitlistQueueForBook,
  issueBooksWithoutReservation,
  IssueWalkInBooksInput,
  IssueWalkInBooksResult,
  pickRandomBookCover,
  ReaderCardFormInput,
  removeReservationFine,
  restoreAutoOverdueForReservation,
  submitReservationToState,
  toggleBookArchived,
  toggleReaderCardBlocked,
  toggleReservationFinePaid,
  updateReaderCard,
} from './utils/libraryLogic';

export default function App() {
  const [libraryState, setLibraryState] = useState<LibraryState>(() => loadLibraryState());
  const [activeSection, setActiveSection] = useState<NavSection>('home');

  // Состояние фильтров и сортировки электронного каталога
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogCategory, setCatalogCategory] = useState<BookCategory | 'all'>('all');
  const [catalogStatus, setCatalogStatus] = useState<BookStatus | 'all'>('all');
  const [catalogPublisher, setCatalogPublisher] = useState<string | 'all'>('all');
  const [catalogOnlyNew, setCatalogOnlyNew] = useState(false);
  const [catalogOnlyBookshelf, setCatalogOnlyBookshelf] = useState(false);
  const [catalogSort, setCatalogSort] = useState<CatalogSortOption>('default');

  // Модальные окна карточки книги, бронирования, студенческих заявок и тура
  const [detailBook, setDetailBook] = useState<Book | null>(null);
  const [bookingBook, setBookingBook] = useState<Book | null>(null);
  const [myTicketsOpen, setMyTicketsOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);

  // Заявки и «Книжная полка» студента в текущем браузере
  const [deviceTicketIds, setDeviceTicketIds] = useState<string[]>(() => loadDeviceTicketIds());
  const [bookshelfIds, setBookshelfIds] = useState<string[]>(() => loadBookshelfIds());

  // Авторизация администратора CMS
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(() =>
    loadAdminSession()
  );

  // Версия для слабовидящих (ГОСТ Р 52872-2019)
  const [a11ySettings, setA11ySettings] = useState<AccessibilitySettings>(() =>
    loadAccessibilitySettings()
  );

  // Автоматическое сохранение изменений каталога, заявок и новостей в LocalStorage
  useEffect(() => {
    saveLibraryState(libraryState);
  }, [libraryState]);

  useEffect(() => {
    saveDeviceTicketIds(deviceTicketIds);
  }, [deviceTicketIds]);

  useEffect(() => {
    saveBookshelfIds(bookshelfIds);
  }, [bookshelfIds]);

  // Применение data-атрибутов режима доступности к корневому <html>
  useEffect(() => {
    saveAccessibilitySettings(a11ySettings);
    const root = document.documentElement;
    if (a11ySettings.active) {
      root.setAttribute('data-a11y-active', 'true');
      root.setAttribute('data-a11y-size', a11ySettings.fontSize);
      root.setAttribute('data-a11y-theme', a11ySettings.theme);
      root.setAttribute('data-a11y-images', a11ySettings.hideImages ? 'hidden' : 'visible');
      root.setAttribute('data-a11y-spacing', a11ySettings.wideSpacing ? 'wide' : 'normal');
    } else {
      root.removeAttribute('data-a11y-active');
      root.removeAttribute('data-a11y-size');
      root.removeAttribute('data-a11y-theme');
      root.removeAttribute('data-a11y-images');
      root.removeAttribute('data-a11y-spacing');
    }
  }, [a11ySettings]);

  // Публичный каталог для студентов (исключает книги, снятые с выдачи)
  const publicBooks = libraryState.books.filter((b) => !b.archived);

  const myActiveTicketsCount = libraryState.reservations.filter(
    (r) => deviceTicketIds.includes(r.id) && (r.status === 'new' || r.status === 'waiting')
  ).length;

  const handleNavigate = (section: NavSection) => {
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickSearch = (query: string) => {
    setCatalogQuery(query);
    setCatalogCategory('all');
    setCatalogStatus('all');
    setCatalogPublisher('all');
    setCatalogOnlyNew(false);
    setCatalogOnlyBookshelf(false);
    setCatalogSort('default');
    handleNavigate('catalog');
  };

  const handleToggleBookshelf = (bookId: string) => {
    setBookshelfIds((prev) =>
      prev.includes(bookId) ? prev.filter((id) => id !== bookId) : [bookId, ...prev]
    );
  };

  const handleConfirmBooking = (
    book: Book,
    studentName: string,
    studentGroup: string,
    comment: string,
    contactInfo: string
  ): Reservation => {
    const result = submitReservationToState(
      libraryState,
      book.id,
      studentName,
      studentGroup,
      comment,
      contactInfo
    );
    if (result) {
      setLibraryState(result.nextState);
      setDeviceTicketIds((prev) => [result.reservation.id, ...prev]);
      return result.reservation;
    }
    const fallback = createReservationRecord(
      libraryState.reservations,
      book,
      studentName,
      studentGroup,
      comment,
      undefined,
      contactInfo
    );
    setLibraryState((prev) => ({
      ...prev,
      reservations: [fallback, ...prev.reservations],
    }));
    setDeviceTicketIds((prev) => [fallback.id, ...prev]);
    return fallback;
  };

  const handleSubmitFeedback = (input: FeedbackInput) => {
    const record = createFeedbackRecord(input);
    setLibraryState((prev) => ({
      ...prev,
      feedback: [record, ...prev.feedback],
    }));
  };

  // --- Операции CMS администратора ---

  const handleAddBook = (input: BookFormInput) => {
    const resolvedCover =
      input.coverUrl && input.coverUrl.trim().length > 0
        ? input.coverUrl.trim()
        : pickRandomBookCover(input.category);

    const newBook: Book = {
      id: `bk-${Date.now()}`,
      ...input,
      coverUrl: resolvedCover,
      copiesAvailable: input.status === 'available' ? input.copiesTotal : 0,
    };
    setLibraryState((prev) => ({
      ...prev,
      books: [newBook, ...prev.books],
    }));
  };

  const handleUpdateBook = (bookId: string, input: BookFormInput) => {
    setLibraryState((prev) => ({
      ...prev,
      books: prev.books.map((book) =>
        book.id === bookId
          ? {
              ...book,
              ...input,
              coverUrl:
                input.coverUrl && input.coverUrl.trim().length > 0
                  ? input.coverUrl.trim()
                  : book.coverUrl || pickRandomBookCover(input.category),
              copiesAvailable:
                input.status === 'available'
                  ? Math.max(
                      1,
                      Math.min(book.copiesAvailable || input.copiesTotal, input.copiesTotal)
                    )
                  : 0,
            }
          : book
      ),
    }));
  };

  const handleDeleteBook = (bookId: string) => {
    setLibraryState((prev) => deleteBookPreservingRecords(prev, bookId));
    setBookshelfIds((prev) => prev.filter((id) => id !== bookId));
    setDetailBook((prev) => (prev?.id === bookId ? null : prev));
    setBookingBook((prev) => (prev?.id === bookId ? null : prev));
  };

  const handleToggleBookArchived = (bookId: string) => {
    setLibraryState((prev) => toggleBookArchived(prev, bookId));
  };

  const handleAdjustBookStock = (bookId: string, deltaTotal: number) => {
    setLibraryState((prev) => adjustBookStock(prev, bookId, deltaTotal));
  };

  const handleToggleBookStatus = (bookId: string) => {
    setLibraryState((prev) => ({
      ...prev,
      books: prev.books.map((book) => {
        if (book.id !== bookId) return book;
        const nextStatus: BookStatus = book.status === 'available' ? 'borrowed' : 'available';
        return {
          ...book,
          status: nextStatus,
          copiesAvailable: nextStatus === 'available' ? Math.max(1, book.copiesTotal) : 0,
        };
      }),
    }));
  };

  const handleUpdateReservationStatus = (
    reservationId: string,
    status: ReservationStatus
  ) => {
    setLibraryState((prev) => applyReservationStatusTransition(prev, reservationId, status));
  };

  const handleAddReservationFines = (reservationId: string, inputs: AddFineInput[]) => {
    setLibraryState((prev) => addFinesToReservation(prev, reservationId, inputs));
  };

  const handleToggleFinePaid = (reservationId: string, fineId: string) => {
    setLibraryState((prev) => toggleReservationFinePaid(prev, reservationId, fineId));
  };

  const handleRemoveReservationFine = (reservationId: string, fineId: string) => {
    setLibraryState((prev) => removeReservationFine(prev, reservationId, fineId));
  };

  const handleRestoreAutoOverdue = (reservationId: string) => {
    setLibraryState((prev) => restoreAutoOverdueForReservation(prev, reservationId));
  };

  const handleCreateReaderCard = (input: ReaderCardFormInput): ReaderCard => {
    const result = createReaderCard(libraryState, input);
    setLibraryState(result.nextState);
    return result.card;
  };

  const handleUpdateReaderCard = (cardId: string, input: ReaderCardFormInput) => {
    setLibraryState((prev) => updateReaderCard(prev, cardId, input));
  };

  const handleToggleReaderCardBlocked = (cardId: string, reason?: string) => {
    setLibraryState((prev) => toggleReaderCardBlocked(prev, cardId, reason));
  };

  const handleDeleteReaderCard = (cardId: string) => {
    setLibraryState((prev) => deleteReaderCardPreservingLoans(prev, cardId));
  };

  const handleIssueWalkInBooks = (input: IssueWalkInBooksInput): IssueWalkInBooksResult => {
    const result = issueBooksWithoutReservation(libraryState, input);
    if (result.ok) {
      setLibraryState(result.nextState);
    }
    return result;
  };

  const handleExtendLoan = (reservationId: string): { ok: boolean; error?: string } => {
    const result = extendReservationLoan(libraryState, reservationId);
    if (result.ok) {
      setLibraryState(result.nextState);
      return { ok: true };
    }
    return { ok: false, error: result.error };
  };

  const handleAddNews = (
    title: string,
    category: NewsCategory,
    summary: string,
    content: string
  ) => {
    const record = createNewsRecord(title, category, summary, content);
    setLibraryState((prev) => ({
      ...prev,
      news: [record, ...prev.news],
    }));
  };

  const handleDeleteNews = (newsId: string) => {
    setLibraryState((prev) => ({
      ...prev,
      news: prev.news.filter((n) => n.id !== newsId),
    }));
  };

  const handleToggleFeedbackResolved = (feedbackId: string) => {
    setLibraryState((prev) => ({
      ...prev,
      feedback: prev.feedback.map((fb) =>
        fb.id === feedbackId ? { ...fb, resolved: !fb.resolved } : fb
      ),
    }));
  };

  const handleResetDemoData = () => {
    const restored = resetLibraryState();
    setLibraryState(restored);
    setDeviceTicketIds([]);
    setBookshelfIds([]);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAF9] text-[#111D29]">
      {/* Ссылка для быстрого перехода к основному контенту с клавиатуры */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-[#14532D] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Перейти к основному содержанию
      </a>

      <Header
        activeSection={activeSection}
        onNavigate={handleNavigate}
        a11yActive={a11ySettings.active}
        onToggleA11y={() =>
          setA11ySettings((prev) => ({ ...prev, active: !prev.active }))
        }
      />

      <AccessibilityBar
        settings={a11ySettings}
        onChange={setA11ySettings}
        onDisable={() => setA11ySettings({ ...DEFAULT_A11Y_SETTINGS })}
      />

      <main id="main-content" className="flex-1">
        {activeSection === 'home' && (
          <HomeView
            books={publicBooks}
            news={libraryState.news}
            bookshelfIds={bookshelfIds}
            myActiveTicketsCount={myActiveTicketsCount}
            onQuickSearch={handleQuickSearch}
            onNavigate={handleNavigate}
            onSelectBookDetail={setDetailBook}
            onOpenBooking={setBookingBook}
            onToggleBookshelf={handleToggleBookshelf}
            onOpenMyTickets={() => setMyTicketsOpen(true)}
            onOpenTour={() => setTourOpen(true)}
            onSubmitFeedback={handleSubmitFeedback}
          />
        )}

        {activeSection === 'catalog' && (
          <CatalogView
            books={publicBooks}
            reservations={libraryState.reservations}
            bookshelfIds={bookshelfIds}
            searchQuery={catalogQuery}
            selectedCategory={catalogCategory}
            selectedStatus={catalogStatus}
            selectedPublisher={catalogPublisher}
            onlyNewArrivals={catalogOnlyNew}
            onlyBookshelf={catalogOnlyBookshelf}
            selectedSort={catalogSort}
            myActiveTicketsCount={myActiveTicketsCount}
            onSearchChange={setCatalogQuery}
            onCategoryChange={setCatalogCategory}
            onStatusChange={setCatalogStatus}
            onPublisherChange={setCatalogPublisher}
            onOnlyNewArrivalsChange={setCatalogOnlyNew}
            onOnlyBookshelfChange={setCatalogOnlyBookshelf}
            onSortChange={setCatalogSort}
            onToggleBookshelf={handleToggleBookshelf}
            onResetFilters={() => {
              setCatalogQuery('');
              setCatalogCategory('all');
              setCatalogStatus('all');
              setCatalogPublisher('all');
              setCatalogOnlyNew(false);
              setCatalogOnlyBookshelf(false);
              setCatalogSort('default');
            }}
            onNavigateHome={() => handleNavigate('home')}
            onSelectBookDetail={setDetailBook}
            onOpenBooking={setBookingBook}
            onOpenMyTickets={() => setMyTicketsOpen(true)}
            onOpenTour={() => setTourOpen(true)}
          />
        )}

        {activeSection === 'resources' && <ResourcesView />}

        {activeSection === 'about' && (
          <AboutView
            totalCatalogTitles={publicBooks.length}
            onSubmitFeedback={handleSubmitFeedback}
          />
        )}

        {activeSection === 'news' && <NewsView news={libraryState.news} />}

        {activeSection === 'admin' && (
          <AdminView
            state={libraryState}
            isAuthenticated={isAdminAuthenticated}
            onLoginSuccess={() => {
              saveAdminSession(true);
              setIsAdminAuthenticated(true);
            }}
            onLogout={() => {
              saveAdminSession(false);
              setIsAdminAuthenticated(false);
            }}
            onAddBook={handleAddBook}
            onUpdateBook={handleUpdateBook}
            onDeleteBook={handleDeleteBook}
            onToggleBookStatus={handleToggleBookStatus}
            onToggleBookArchived={handleToggleBookArchived}
            onAdjustBookStock={handleAdjustBookStock}
            onUpdateReservationStatus={handleUpdateReservationStatus}
            onAddReservationFines={handleAddReservationFines}
            onToggleFinePaid={handleToggleFinePaid}
            onRemoveReservationFine={handleRemoveReservationFine}
            onRestoreAutoOverdue={handleRestoreAutoOverdue}
            onCreateReaderCard={handleCreateReaderCard}
            onUpdateReaderCard={handleUpdateReaderCard}
            onToggleReaderCardBlocked={handleToggleReaderCardBlocked}
            onDeleteReaderCard={handleDeleteReaderCard}
            onIssueWalkInBooks={handleIssueWalkInBooks}
            onExtendLoan={handleExtendLoan}
            onAddNews={handleAddNews}
            onDeleteNews={handleDeleteNews}
            onToggleFeedbackResolved={handleToggleFeedbackResolved}
            onResetDemoData={handleResetDemoData}
          />
        )}
      </main>

      <Footer onNavigate={handleNavigate} />

      {/* Модальное окно библиографической карточки книги */}
      {detailBook && (
        <BookDetailModal
          book={detailBook}
          isOnBookshelf={bookshelfIds.includes(detailBook.id)}
          onToggleBookshelf={handleToggleBookshelf}
          onClose={() => setDetailBook(null)}
          onBookNow={(book) => setBookingBook(book)}
        />
      )}

      {/* Модальное окно онлайн-бронирования и листа ожидания */}
      {bookingBook && (
        <BookingModal
          book={bookingBook}
          existingQueueCount={
            getWaitlistQueueForBook(libraryState.reservations, bookingBook.id).length
          }
          onClose={() => setBookingBook(null)}
          onConfirmBooking={handleConfirmBooking}
        />
      )}

      {/* Модальное окно проверки статуса заявок студента */}
      {myTicketsOpen && (
        <StudentTicketsModal
          books={libraryState.books}
          reservations={libraryState.reservations}
          deviceTicketIds={deviceTicketIds}
          onCancelReservation={(id) => handleUpdateReservationStatus(id, 'rejected')}
          onClose={() => setMyTicketsOpen(false)}
        />
      )}

      {/* Интерактивный тур по порталу */}
      {tourOpen && (
        <PortalTourModal onClose={() => setTourOpen(false)} onNavigate={handleNavigate} />
      )}
    </div>
  );
}
