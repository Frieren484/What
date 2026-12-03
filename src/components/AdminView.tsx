/**
 * CMS-модуль «Панель администратора» библиотеки ГАПОУ СО «БТМСХ».
 * Обеспечивает авторизацию сотрудника библиотеки (логин/пароль),
 * CRUD-управление каталогом книг, смену статуса наличия, обработку заявок на бронирование,
 * публикацию новостей и просмотр обращений читателей.
 */

import { FormEvent, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  Banknote,
  BarChart3,
  BookOpen,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Edit3,
  Lock,
  LogOut,
  Minus,
  Package,
  Plus,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  BOOK_CONDITION_LABELS,
  LIBRARY_PENALTIES,
  READER_ROLE_META,
} from '../data/seedData';
import {
  Book,
  BookCategory,
  BookStatus,
  FeedbackMessage,
  LibraryState,
  NewsCategory,
  NewsItem,
  PenaltyReasonId,
  ReaderCard,
  Reservation,
  ReservationStatus,
} from '../types/library';
import {
  AddFineInput,
  BOOK_CATEGORIES,
  BookFormInput,
  buildWalkInLoanReceiptHtml,
  calculatePenaltyAmount,
  canIssueFineForReservation,
  computeLibraryMetrics,
  computeReservationTimeRemaining,
  DEMO_ADMIN_CREDENTIALS,
  formatRubles,
  formatRussianDate,
  getManualFineAvailability,
  getWaitlistQueueForBook,
  IssueWalkInBooksInput,
  IssueWalkInBooksResult,
  MANUAL_PENALTY_IDS,
  NEWS_CATEGORIES,
  pickRandomBookCover,
  ReaderCardFormInput,
  validateBookForm,
  verifyAdminCredentials,
} from '../utils/libraryLogic';
import { AdminAnalyticsPanel } from './AdminAnalyticsPanel';
import { BookCover } from './BookCover';
import { ReaderCardsTab } from './ReaderCardsTab';
import { WalkInLoanModal } from './WalkInLoanModal';

interface AdminViewProps {
  state: LibraryState;
  isAuthenticated: boolean;
  onLoginSuccess: () => void;
  onLogout: () => void;
  onAddBook: (input: BookFormInput) => void;
  onUpdateBook: (bookId: string, input: BookFormInput) => void;
  onDeleteBook: (bookId: string) => void;
  onToggleBookStatus: (bookId: string) => void;
  onToggleBookArchived: (bookId: string) => void;
  onAdjustBookStock: (bookId: string, deltaTotal: number) => void;
  onUpdateReservationStatus: (reservationId: string, status: ReservationStatus) => void;
  onAddReservationFines: (reservationId: string, inputs: AddFineInput[]) => void;
  onToggleFinePaid: (reservationId: string, fineId: string) => void;
  onRemoveReservationFine: (reservationId: string, fineId: string) => void;
  onRestoreAutoOverdue: (reservationId: string) => void;
  onCreateReaderCard: (input: ReaderCardFormInput) => ReaderCard;
  onUpdateReaderCard: (cardId: string, input: ReaderCardFormInput) => void;
  onToggleReaderCardBlocked: (cardId: string, reason?: string) => void;
  onDeleteReaderCard: (cardId: string) => void;
  onIssueWalkInBooks: (input: IssueWalkInBooksInput) => IssueWalkInBooksResult;
  onExtendLoan: (reservationId: string) => { ok: boolean; error?: string };
  onAddNews: (title: string, category: NewsCategory, summary: string, content: string) => void;
  onDeleteNews: (newsId: string) => void;
  onToggleFeedbackResolved: (feedbackId: string) => void;
  onResetDemoData: () => void;
}

type AdminTab =
  | 'analytics'
  | 'books'
  | 'warehouse'
  | 'reservations'
  | 'readers'
  | 'news'
  | 'feedback';

const EMPTY_BOOK_FORM: BookFormInput = {
  title: '',
  author: '',
  category: 'Механизация и ремонт',
  specialty: '35.02.16 Эксплуатация и ремонт с/х техники',
  year: 2026,
  publisher: 'Лань',
  isbn: '978-5-507-00000-0',
  pages: 320,
  bbk: '40.72я723',
  shelfLocation: 'Стеллаж А-1, полка 1',
  status: 'available',
  isNewArrival: true,
  description: '',
  copiesTotal: 5,
  coverUrl: '',
};

const RESERVATION_STATUS_LABELS: Record<ReservationStatus, string> = {
  new: 'Новая заявка',
  waiting: 'В листе ожидания',
  approved: 'Книга выдана',
  returned: 'Возвращена',
  rejected: 'Отклонена',
};

export function AdminView({
  state,
  isAuthenticated,
  onLoginSuccess,
  onLogout,
  onAddBook,
  onUpdateBook,
  onDeleteBook,
  onToggleBookStatus,
  onToggleBookArchived,
  onAdjustBookStock,
  onUpdateReservationStatus,
  onAddReservationFines,
  onToggleFinePaid,
  onRemoveReservationFine,
  onRestoreAutoOverdue,
  onCreateReaderCard,
  onUpdateReaderCard,
  onToggleReaderCardBlocked,
  onDeleteReaderCard,
  onIssueWalkInBooks,
  onExtendLoan,
  onAddNews,
  onDeleteNews,
  onToggleFeedbackResolved,
  onResetDemoData,
}: AdminViewProps) {
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState<AdminTab>('books');
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogStatusFilter, setCatalogStatusFilter] = useState<
    'all' | 'available' | 'borrowed' | 'archived'
  >('all');
  const [reservationFilter, setReservationFilter] = useState<
    'all' | 'standard' | 'walkin' | 'waiting' | 'fines'
  >('all');
  const [reservationQuery, setReservationQuery] = useState('');
  const [reservationNotice, setReservationNotice] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  // Модальное окно очной выдачи книги без брони
  const [walkInModalConfig, setWalkInModalConfig] = useState<{
    open: boolean;
    bookId?: string;
    readerCardId?: string;
  }>({ open: false });

  // Фильтры склада фонда
  const [warehouseQuery, setWarehouseQuery] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState<
    'all' | 'available' | 'low' | 'out' | 'archived'
  >('all');

  // Подтверждение удаления книги (без window.confirm, с сохранением связанных заявок)
  const [bookPendingDelete, setBookPendingDelete] = useState<Book | null>(null);

  // Состояние формы мультивыбора ручных штрафов для конкретной заявки
  const [fineFormResId, setFineFormResId] = useState<string | null>(null);
  const [selectedFineDrafts, setSelectedFineDrafts] = useState<
    Partial<Record<PenaltyReasonId, number>>
  >({});
  const [fineNote, setFineNote] = useState<string>('');
  const [fineFormError, setFineFormError] = useState<string>('');

  // Состояние формы книги (добавление / редактирование)
  const [bookFormOpen, setBookFormOpen] = useState(false);
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [bookForm, setBookForm] = useState<BookFormInput>(EMPTY_BOOK_FORM);
  const [bookFormErrors, setBookFormErrors] = useState<Record<string, string>>({});

  // Состояние формы добавления новости
  const [newsTitle, setNewsTitle] = useState('');
  const [newsCategory, setNewsCategory] = useState<NewsCategory>('Мероприятия');
  const [newsSummary, setNewsSummary] = useState('');
  const [newsContent, setNewsContent] = useState('');
  const [newsError, setNewsError] = useState('');

  // Подтверждение сброса данных (без window.confirm)
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const metrics = computeLibraryMetrics(state);

  const openFineFormForReservation = (res: Reservation) => {
    if (!canIssueFineForReservation(res)) return;
    setFineFormResId(res.id);
    setSelectedFineDrafts({});
    setFineNote('');
    setFineFormError('');
  };

  const toggleFineReasonSelection = (res: Reservation, reasonId: PenaltyReasonId) => {
    setSelectedFineDrafts((prev) => {
      const next = { ...prev };
      if (next[reasonId] !== undefined) {
        delete next[reasonId];
        return next;
      }
      const currentSelected = Object.keys(next) as PenaltyReasonId[];
      const availability = getManualFineAvailability(res, currentSelected);
      if (!availability[reasonId]?.allowed) {
        return prev;
      }
      next[reasonId] = calculatePenaltyAmount(reasonId, 1);
      return next;
    });
    setFineFormError('');
  };

  const updateSelectedFineAmount = (reasonId: PenaltyReasonId, amountRub: number) => {
    setSelectedFineDrafts((prev) => {
      if (prev[reasonId] === undefined) return prev;
      return { ...prev, [reasonId]: amountRub };
    });
    setFineFormError('');
  };

  const handleFineSubmit = (event: FormEvent, res: Reservation) => {
    event.preventDefault();
    const selectedIds = Object.keys(selectedFineDrafts) as PenaltyReasonId[];
    if (selectedIds.length === 0) {
      setFineFormError('Выберите хотя бы один штраф из доступных причин.');
      return;
    }

    const availability = getManualFineAvailability(res, selectedIds);
    const inputs: AddFineInput[] = [];

    for (const reasonId of selectedIds) {
      const rule = availability[reasonId];
      const rawAmount = selectedFineDrafts[reasonId] ?? rule.minAmountRub;
      if (!Number.isFinite(rawAmount) || rawAmount < rule.minAmountRub) {
        setFineFormError(
          `Сумма для выбранного штрафа не может быть ниже минимального тарифа (${formatRubles(rule.minAmountRub)}).`
        );
        return;
      }
      inputs.push({
        reasonId,
        amountRub: rule.fixedAmount ? rule.minAmountRub : Math.round(rawAmount),
        note: fineNote,
      });
    }

    onAddReservationFines(res.id, inputs);
    setFineFormResId(null);
    setSelectedFineDrafts({});
    setFineNote('');
    setFineFormError('');
  };

  const handleLoginSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!verifyAdminCredentials(login, password)) {
      setAuthError('Неверный логин или пароль. Проверьте учетные данные администратора.');
      return;
    }
    setAuthError('');
    setLogin('');
    setPassword('');
    onLoginSuccess();
  };

  const openCreateBookForm = () => {
    setEditingBookId(null);
    setBookForm({
      ...EMPTY_BOOK_FORM,
      coverUrl: pickRandomBookCover(EMPTY_BOOK_FORM.category),
    });
    setBookFormErrors({});
    setBookFormOpen(true);
  };

  const openEditBookForm = (book: Book) => {
    setEditingBookId(book.id);
    setBookForm({
      title: book.title,
      author: book.author,
      category: book.category,
      specialty: book.specialty,
      year: book.year,
      publisher: book.publisher,
      isbn: book.isbn,
      pages: book.pages,
      bbk: book.bbk,
      shelfLocation: book.shelfLocation,
      status: book.status,
      isNewArrival: book.isNewArrival,
      description: book.description,
      copiesTotal: book.copiesTotal,
      coverUrl: book.coverUrl ?? pickRandomBookCover(book.category),
    });
    setBookFormErrors({});
    setBookFormOpen(true);
  };

  const handleSaveBook = (event: FormEvent) => {
    event.preventDefault();
    const validation = validateBookForm(bookForm);
    if (!validation.valid) {
      setBookFormErrors(validation.errors);
      return;
    }
    setBookFormErrors({});
    if (editingBookId) {
      onUpdateBook(editingBookId, bookForm);
    } else {
      onAddBook(bookForm);
    }
    setBookFormOpen(false);
    setEditingBookId(null);
  };

  const handlePublishNews = (event: FormEvent) => {
    event.preventDefault();
    if (newsTitle.trim().length < 5 || newsSummary.trim().length < 10 || newsContent.trim().length < 15) {
      setNewsError('Заполните заголовок (от 5 симв.), краткий анонс и полный текст публикации.');
      return;
    }
    setNewsError('');
    onAddNews(newsTitle, newsCategory, newsSummary, newsContent);
    setNewsTitle('');
    setNewsSummary('');
    setNewsContent('');
  };

  /* Экран авторизации CMS */
  if (!isAuthenticated) {
    return (
      <section
        aria-labelledby="admin-login-heading"
        className="mx-auto max-w-lg px-4 py-14 sm:px-6 lg:py-20"
      >
        <div className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-6 sm:p-8">
          <div className="flex items-center gap-2.5 text-[#14532D]">
            <Lock className="h-5 w-5" aria-hidden="true" />
            <span className="text-xs font-semibold">CMS-модуль · ГАПОУ СО «БТМСХ»</span>
          </div>

          <h1
            id="admin-login-heading"
            className="mt-2 font-display text-2xl font-semibold text-[#111D29] sm:text-3xl"
          >
            Вход в панель администратора
          </h1>
          <p className="mt-2 text-sm text-[#4A5B69]">
            Авторизуйтесь для управления электронным каталогом, обработки заявок на
            бронирование и публикации библиотечных новостей.
          </p>

          <div className="a11y-surface mt-5 rounded-md border border-[#DCE3DE] bg-[#F8FAF9] p-3.5 text-xs text-[#2C3B47]">
            <p className="font-semibold text-[#111D29]">
              Учетные данные для тестирования (отчет ПМ.02):
            </p>
            <p className="font-mono-tabular mt-1">
              Логин: <strong>{DEMO_ADMIN_CREDENTIALS.login}</strong> · Пароль:{' '}
              <strong>{DEMO_ADMIN_CREDENTIALS.password}</strong>
            </p>
          </div>

          <form onSubmit={handleLoginSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-login" className="block text-sm font-medium text-[#111D29]">
                Логин сотрудника
              </label>
              <input
                id="admin-login"
                type="text"
                autoComplete="username"
                required
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                placeholder="admin"
                className="mt-1.5 block w-full rounded-md border border-[#C6D1CA] bg-white px-3.5 py-2.5 text-sm text-[#111D29] focus:border-[#14532D] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-sm font-medium text-[#111D29]">
                Пароль
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Введите пароль"
                className="mt-1.5 block w-full rounded-md border border-[#C6D1CA] bg-white px-3.5 py-2.5 text-sm text-[#111D29] focus:border-[#14532D] focus:outline-none"
              />
            </div>

            {authError && (
              <p role="alert" className="text-xs font-medium text-[#991B1B]">
                {authError}
              </p>
            )}

            <button
              type="submit"
              data-primary="true"
              className="min-h-11 w-full rounded-md bg-[#14532D] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F3F22]"
            >
              Войти в систему управления
            </button>
          </form>
        </div>
      </section>
    );
  }

  /* Авторизованная панель администратора CMS */
  return (
    <section
      aria-labelledby="cms-dashboard-heading"
      className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12"
    >
      {/* Шапка CMS */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#DCE3DE] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[#14532D]">
            Система управления контентом (CMS) · Хранилище: LocalStorage
          </p>
          <h1
            id="cms-dashboard-heading"
            className="mt-1.5 font-display text-3xl font-semibold text-[#111D29]"
          >
            Панель администратора библиотеки
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!confirmResetOpen ? (
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-[#C6D1CA] bg-white px-3.5 py-2 text-xs font-semibold text-[#2C3B47] hover:bg-[#F0F4F1]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Сбросить демо-данные</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-md border border-[#B45309]/40 bg-[#FEF8EE] px-3 py-1.5 text-xs">
              <span className="font-medium text-[#92400E]">Сбросить все изменения?</span>
              <button
                type="button"
                onClick={() => {
                  onResetDemoData();
                  setConfirmResetOpen(false);
                }}
                className="font-bold text-[#991B1B] underline"
              >
                Да
              </button>
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="font-medium text-[#4A5B69]"
              >
                Отмена
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-[#111D29]/25 bg-white px-3.5 py-2 text-xs font-semibold text-[#111D29] hover:bg-[#F0F4F1]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Выйти</span>
          </button>
        </div>
      </div>

      {/* Сводка показателей */}
      {(() => {
        const availableCopiesTotal = state.books.reduce(
          (sum, b) => sum + Math.min(Math.max(0, b.copiesAvailable), Math.max(0, b.copiesTotal)),
          0
        );
        const borrowedCopiesTotal = Math.max(0, metrics.totalCopies - availableCopiesTotal);
        return (
          <dl className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-4">
              <dt className="text-xs text-[#4A5B69]">Наименований в каталоге</dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-[#111D29] tabular-nums">
                {metrics.totalTitles}
              </dd>
              <p className="mt-0.5 text-[11px] text-[#4A5B69] tabular-nums">
                В наличии: <strong className="text-[#14532D]">{metrics.availableTitles}</strong> ·
                Выдано полностью: {metrics.totalTitles - metrics.availableTitles}
              </p>
            </div>
            <div className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-4">
              <dt className="text-xs text-[#4A5B69]">Экземпляров в фонде</dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-[#14532D] tabular-nums">
                {metrics.totalCopies}
              </dd>
              <p className="mt-0.5 text-[11px] text-[#4A5B69] tabular-nums">
                На полках: <strong className="text-[#14532D]">{availableCopiesTotal}</strong> · На
                руках/бронь: <strong className="text-[#1D4ED8]">{borrowedCopiesTotal}</strong>
              </p>
            </div>
            <div className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-4">
              <dt className="text-xs text-[#4A5B69]">Брони · Лист ожидания</dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-[#B45309] tabular-nums">
                {metrics.pendingReservations} / {metrics.waitingReservations}
              </dd>
              <p className="mt-0.5 text-[11px] text-[#4A5B69] tabular-nums">
                Всего заявок в системе: {state.reservations.length}
              </p>
            </div>
            <div className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-4">
              <dt className="text-xs text-[#4A5B69]">Новых обращений</dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-[#111D29] tabular-nums">
                {metrics.unreadFeedback}
              </dd>
              <p className="mt-0.5 text-[11px] text-[#4A5B69] tabular-nums">
                Всего обращений: {state.feedback.length}
              </p>
            </div>
          </dl>
        );
      })()}

      {/* Навигация по вкладкам CMS */}
      <div
        role="tablist"
        aria-label="Разделы панели администратора"
        className="mt-8 flex flex-wrap gap-1.5 border-b border-[#DCE3DE] pb-3"
      >
        {(
          [
            { id: 'books', label: `Каталог книг (${state.books.length})` },
            { id: 'warehouse', label: `Склад фонда (${metrics.totalCopies} экз.)` },
            { id: 'reservations', label: `Заявки и выдачи (${state.reservations.length})` },
            { id: 'readers', label: `Читатели (${(state.readerCards ?? []).length})` },
            { id: 'analytics', label: 'Аналитика' },
            { id: 'news', label: `Новости (${state.news.length})` },
            { id: 'feedback', label: `Обращения (${state.feedback.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            data-primary={activeTab === tab.id ? 'true' : undefined}
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors sm:text-sm ${
              activeTab === tab.id
                ? 'bg-[#14532D] text-white'
                : 'bg-[#F0F4F1] text-[#2C3B47] hover:bg-[#E2EAE4]'
            }`}
          >
            {tab.id === 'warehouse' && <Package className="h-4 w-4" aria-hidden="true" />}
            {tab.id === 'readers' && <Users className="h-4 w-4" aria-hidden="true" />}
            {tab.id === 'analytics' && <BarChart3 className="h-4 w-4" aria-hidden="true" />}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* ВКЛАДКА «ЧИТАТЕЛИ (ЦИФРОВЫЕ ФОРМУЛЯРЫ)» */}
      {activeTab === 'readers' && (
        <ReaderCardsTab
          state={state}
          onCreateReaderCard={onCreateReaderCard}
          onUpdateReaderCard={onUpdateReaderCard}
          onToggleReaderCardBlocked={onToggleReaderCardBlocked}
          onDeleteReaderCard={onDeleteReaderCard}
          onOpenWalkInLoanForReader={(readerCardId) =>
            setWalkInModalConfig({ open: true, readerCardId })
          }
          onReturnLoan={(resId) => onUpdateReservationStatus(resId, 'returned')}
          onExtendLoan={onExtendLoan}
        />
      )}

      {/* ВКЛАДКА АНАЛИТИКИ */}
      {activeTab === 'analytics' && (
        <AdminAnalyticsPanel
          state={state}
          onJumpToWaitlist={() => {
            setReservationFilter('waiting');
            setActiveTab('reservations');
          }}
          onJumpToFines={() => {
            setReservationFilter('fines');
            setActiveTab('reservations');
          }}
          onJumpToCatalog={() => setActiveTab('books')}
          onJumpToFeedback={() => setActiveTab('feedback')}
        />
      )}

      {/* ВКЛАДКА 1: УПРАВЛЕНИЕ КАТАЛОГОМ КНИГ */}
      {activeTab === 'books' && (
        <div className="mt-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold text-[#111D29]">
              Управление фондом каталога
            </h2>
            <button
              type="button"
              data-primary="true"
              onClick={openCreateBookForm}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Добавить книгу</span>
            </button>
          </div>

          {/* Форма добавления / редактирования книги */}
          {bookFormOpen && (
            <form
              onSubmit={handleSaveBook}
              noValidate
              className="a11y-surface rounded-lg border border-[#14532D]/35 bg-white p-6"
            >
              <div className="flex items-center justify-between border-b border-[#DCE3DE] pb-3">
                <h3 className="font-display text-lg font-semibold text-[#111D29]">
                  {editingBookId ? 'Редактирование карточки книги' : 'Добавление новой книги'}
                </h3>
                <button
                  type="button"
                  onClick={() => setBookFormOpen(false)}
                  aria-label="Закрыть форму книги"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[#4A5B69] hover:bg-[#F0F4F1]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="sm:col-span-2">
                  <label htmlFor="cms-book-title" className="block text-xs font-medium text-[#111D29]">
                    Название издания *
                  </label>
                  <input
                    id="cms-book-title"
                    type="text"
                    required
                    value={bookForm.title}
                    onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })}
                    className="mt-1 block w-full rounded-md border border-[#C6D1CA] px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
                  />
                  {bookFormErrors.title && (
                    <p role="alert" className="mt-1 text-xs text-[#991B1B]">
                      {bookFormErrors.title}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="cms-book-author" className="block text-xs font-medium text-[#111D29]">
                    Автор *
                  </label>
                  <input
                    id="cms-book-author"
                    type="text"
                    required
                    value={bookForm.author}
                    onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })}
                    className="mt-1 block w-full rounded-md border border-[#C6D1CA] px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
                  />
                  {bookFormErrors.author && (
                    <p role="alert" className="mt-1 text-xs text-[#991B1B]">
                      {bookFormErrors.author}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="cms-book-category" className="block text-xs font-medium text-[#111D29]">
                    Категория
                  </label>
                  <select
                    id="cms-book-category"
                    value={bookForm.category}
                    onChange={(e) =>
                      setBookForm({ ...bookForm, category: e.target.value as BookCategory })
                    }
                    className="mt-1 block w-full rounded-md border border-[#C6D1CA] bg-white px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
                  >
                    {BOOK_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="cms-book-specialty" className="block text-xs font-medium text-[#111D29]">
                    Специальность
                  </label>
                  <input
                    id="cms-book-specialty"
                    type="text"
                    value={bookForm.specialty}
                    onChange={(e) => setBookForm({ ...bookForm, specialty: e.target.value })}
                    className="mt-1 block w-full rounded-md border border-[#C6D1CA] px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="cms-book-publisher" className="block text-xs font-medium text-[#111D29]">
                    Издательство *
                  </label>
                  <input
                    id="cms-book-publisher"
                    type="text"
                    required
                    value={bookForm.publisher}
                    onChange={(e) => setBookForm({ ...bookForm, publisher: e.target.value })}
                    className="mt-1 block w-full rounded-md border border-[#C6D1CA] px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
                  />
                  {bookFormErrors.publisher && (
                    <p role="alert" className="mt-1 text-xs text-[#991B1B]">
                      {bookFormErrors.publisher}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="cms-book-year" className="block text-xs font-medium text-[#111D29]">
                    Год издания *
                  </label>
                  <input
                    id="cms-book-year"
                    type="number"
                    required
                    value={bookForm.year}
                    onChange={(e) => setBookForm({ ...bookForm, year: Number(e.target.value) })}
                    className="mt-1 block w-full rounded-md border border-[#C6D1CA] px-3 py-2 text-sm tabular-nums focus:border-[#14532D] focus:outline-none"
                  />
                  {bookFormErrors.year && (
                    <p role="alert" className="mt-1 text-xs text-[#991B1B]">
                      {bookFormErrors.year}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="cms-book-isbn" className="block text-xs font-medium text-[#111D29]">
                    ISBN
                  </label>
                  <input
                    id="cms-book-isbn"
                    type="text"
                    value={bookForm.isbn}
                    onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })}
                    className="mt-1 block w-full rounded-md border border-[#C6D1CA] px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="cms-book-copies" className="block text-xs font-medium text-[#111D29]">
                    Всего экземпляров *
                  </label>
                  <input
                    id="cms-book-copies"
                    type="number"
                    min={1}
                    value={bookForm.copiesTotal}
                    onChange={(e) =>
                      setBookForm({ ...bookForm, copiesTotal: Number(e.target.value) })
                    }
                    className="mt-1 block w-full rounded-md border border-[#C6D1CA] px-3 py-2 text-sm tabular-nums focus:border-[#14532D] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="cms-book-status" className="block text-xs font-medium text-[#111D29]">
                    Статус в фонде
                  </label>
                  <select
                    id="cms-book-status"
                    value={bookForm.status}
                    onChange={(e) =>
                      setBookForm({ ...bookForm, status: e.target.value as BookStatus })
                    }
                    className="mt-1 block w-full rounded-md border border-[#C6D1CA] bg-white px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
                  >
                    <option value="available">В наличии</option>
                    <option value="borrowed">На руках</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="cms-book-shelf" className="block text-xs font-medium text-[#111D29]">
                    Стеллаж / полка
                  </label>
                  <input
                    id="cms-book-shelf"
                    type="text"
                    value={bookForm.shelfLocation}
                    onChange={(e) => setBookForm({ ...bookForm, shelfLocation: e.target.value })}
                    className="mt-1 block w-full rounded-md border border-[#C6D1CA] px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
                  />
                </div>

                <div className="flex items-end pb-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#111D29]">
                    <input
                      type="checkbox"
                      checked={bookForm.isNewArrival}
                      onChange={(e) =>
                        setBookForm({ ...bookForm, isNewArrival: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-[#C6D1CA] accent-[#14532D]"
                    />
                    <span>Отображать в «Новых поступлениях»</span>
                  </label>
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <label htmlFor="cms-book-desc" className="block text-xs font-medium text-[#111D29]">
                    Аннотация издания
                  </label>
                  <textarea
                    id="cms-book-desc"
                    rows={2}
                    value={bookForm.description}
                    onChange={(e) => setBookForm({ ...bookForm, description: e.target.value })}
                    className="mt-1 block w-full rounded-md border border-[#C6D1CA] px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
                  />
                </div>

                {/* Обложка издания с превью и случайным подбором */}
                <div className="a11y-surface flex flex-col gap-4 rounded-md border border-[#DCE3DE] bg-[#F8FAF9] p-4 sm:col-span-2 sm:flex-row sm:items-center lg:col-span-3">
                  <BookCover
                    compact
                    book={{
                      title: bookForm.title || 'Новое издание БТМСХ',
                      author: bookForm.author || 'Автор не указан',
                      category: bookForm.category,
                      publisher: bookForm.publisher || 'БТМСХ',
                      year: bookForm.year || 2026,
                      bbk: bookForm.bbk,
                      coverUrl: bookForm.coverUrl,
                    }}
                  />
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor="cms-book-cover" className="text-xs font-semibold text-[#111D29]">
                        Обложка книги (подбирается автоматически по разделу)
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setBookForm((prev) => ({
                            ...prev,
                            coverUrl: pickRandomBookCover(prev.category, prev.coverUrl),
                          }))
                        }
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[#14532D]/40 bg-white px-3 py-1.5 text-xs font-semibold text-[#14532D] hover:bg-[#F0F7F2]"
                      >
                        <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Случайная обложка</span>
                      </button>
                    </div>
                    <input
                      id="cms-book-cover"
                      type="text"
                      value={bookForm.coverUrl ?? ''}
                      onChange={(e) => setBookForm({ ...bookForm, coverUrl: e.target.value })}
                      placeholder="Оставьте пустым для автоматического подбора или укажите путь к файлу"
                      className="block w-full rounded-md border border-[#C6D1CA] bg-white px-3 py-2 text-xs text-[#111D29] focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-5 flex justify-end gap-3 border-t border-[#EDF1EE] pt-4">
                <button
                  type="button"
                  onClick={() => setBookFormOpen(false)}
                  className="min-h-10 rounded-md border border-[#C6D1CA] px-4 py-2 text-xs font-semibold text-[#111D29]"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  data-primary="true"
                  className="min-h-10 rounded-md bg-[#14532D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22]"
                >
                  {editingBookId ? 'Сохранить изменения' : 'Добавить в каталог'}
                </button>
              </div>
            </form>
          )}

          {/* Поиск и быстрые фильтры по каталогу книг в CMS */}
          {(() => {
            const q = catalogQuery.trim().toLowerCase();
            const filteredCatalogBooks = state.books.filter((book) => {
              if (catalogStatusFilter === 'available' && (book.archived || book.status !== 'available')) {
                return false;
              }
              if (catalogStatusFilter === 'borrowed' && (book.archived || book.status !== 'borrowed')) {
                return false;
              }
              if (catalogStatusFilter === 'archived' && !book.archived) {
                return false;
              }
              if (!q) return true;
              return (
                book.title.toLowerCase().includes(q) ||
                book.author.toLowerCase().includes(q) ||
                book.isbn.toLowerCase().includes(q) ||
                book.category.toLowerCase().includes(q) ||
                book.publisher.toLowerCase().includes(q) ||
                book.shelfLocation.toLowerCase().includes(q) ||
                String(book.year).includes(q)
              );
            });

            return (
              <>
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="relative flex-1 sm:max-w-md">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      data-testid="cms-books-search"
                      value={catalogQuery}
                      onChange={(e) => setCatalogQuery(e.target.value)}
                      placeholder="Поиск по названию, автору, ISBN, разделу, году..."
                      aria-label="Поиск по каталогу книг в CMS"
                      className="min-h-10 w-full rounded-md border border-[#C6D1CA] bg-white py-2 pr-3 pl-9 text-xs text-[#111D29] focus:border-[#14532D] focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      role="group"
                      aria-label="Фильтр книг в каталоге CMS"
                      className="inline-flex flex-wrap rounded-md bg-[#F0F4F1] p-1"
                    >
                      {(
                        [
                          { id: 'all', label: `Все (${state.books.length})` },
                          {
                            id: 'available',
                            label: `В наличии (${state.books.filter((b) => !b.archived && b.status === 'available').length})`,
                          },
                          {
                            id: 'borrowed',
                            label: `На руках (${state.books.filter((b) => !b.archived && b.status === 'borrowed').length})`,
                          },
                          {
                            id: 'archived',
                            label: `Сняты (${state.books.filter((b) => b.archived).length})`,
                          },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={catalogStatusFilter === opt.id}
                          onClick={() => setCatalogStatusFilter(opt.id)}
                          className={`min-h-8 rounded px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                            catalogStatusFilter === opt.id
                              ? 'bg-white text-[#14532D] shadow-xs'
                              : 'text-[#4A5B69] hover:text-[#111D29]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Таблица книг каталога */}
                <div className="a11y-surface overflow-x-auto rounded-lg border border-[#DCE3DE] bg-white">
                  <table className="min-w-full divide-y divide-[#DCE3DE] text-left text-sm">
                    <thead className="bg-[#F8FAF9] text-xs font-semibold text-[#4A5B69]">
                      <tr>
                        <th scope="col" className="px-4 py-3">
                          Издание и автор ({filteredCatalogBooks.length})
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Раздел
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Год
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Статус
                        </th>
                        <th scope="col" className="px-4 py-3 text-right">
                          Действия
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDF1EE]">
                      {filteredCatalogBooks.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="px-4 py-8 text-center text-xs text-[#4A5B69]"
                          >
                            По запросу «{catalogQuery}» книги в каталоге не найдены.
                          </td>
                        </tr>
                      ) : (
                        filteredCatalogBooks.map((book) => (
                          <tr
                            key={book.id}
                            data-testid={`cms-book-row-${book.id}`}
                            className={book.archived ? 'bg-[#F8FAF9] opacity-80' : 'hover:bg-[#FAFDFB]'}
                          >
                            <td className="px-4 py-3.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-medium text-[#111D29]">{book.title}</p>
                                {book.archived && (
                                  <span className="rounded border border-[#64748B]/35 bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-semibold text-[#475569]">
                                    Снята с выдачи
                                  </span>
                                )}
                              </div>
                      <p className="text-xs text-[#4A5B69]">
                        {book.author} · <span className="font-mono-tabular">{book.isbn}</span> ·{' '}
                        <span className="tabular-nums">
                          {book.copiesAvailable}/{book.copiesTotal} экз.
                        </span>
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#4A5B69]">{book.category}</td>
                    <td className="px-4 py-3.5 text-xs text-[#111D29] tabular-nums">{book.year}</td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => onToggleBookStatus(book.id)}
                        aria-label={`Изменить статус книги «${book.title}»`}
                        className={`min-h-8 rounded border px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                          book.status === 'available'
                            ? 'border-[#14532D]/30 bg-[#F0F7F2] text-[#14532D] hover:bg-[#E1EFE6]'
                            : 'border-[#B45309]/30 bg-[#FEF8EE] text-[#B45309] hover:bg-[#FDEFD9]'
                        }`}
                      >
                        {book.status === 'available' ? 'В наличии' : 'На руках'}
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onToggleBookArchived(book.id)}
                          aria-label={
                            book.archived
                              ? `Вернуть в каталог книгу «${book.title}»`
                              : `Снять с выдачи книгу «${book.title}»`
                          }
                          className={`inline-flex min-h-9 items-center gap-1 rounded border px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                            book.archived
                              ? 'border-[#14532D]/40 bg-[#F0F7F2] text-[#14532D] hover:bg-[#E1EFE6]'
                              : 'border-[#C6D1CA] bg-white text-[#4A5B69] hover:bg-[#F0F4F1] hover:text-[#111D29]'
                          }`}
                        >
                          {book.archived ? (
                            <>
                              <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Вернуть в каталог</span>
                            </>
                          ) : (
                            <>
                              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Снять с выдачи</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditBookForm(book)}
                          aria-label={`Редактировать книгу «${book.title}»`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded border border-[#DCE3DE] text-[#2C3B47] hover:bg-[#F0F4F1]"
                        >
                          <Edit3 className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setBookPendingDelete(book)}
                          aria-label={`Удалить книгу «${book.title}»`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded border border-[#DCE3DE] text-[#991B1B] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                        </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* ВКЛАДКА «СКЛАД ФОНДА»: ОСТАТКИ ЭКЗЕМПЛЯРОВ, СНЯТИЕ С ВЫДАЧИ И ИНВЕНТАРИЗАЦИЯ */}
      {activeTab === 'warehouse' &&
        (() => {
          const totalCopiesAll = state.books.reduce((s, b) => s + Math.max(0, b.copiesTotal), 0);
          const availableCopiesAll = state.books.reduce(
            (s, b) => s + Math.min(Math.max(0, b.copiesAvailable), Math.max(0, b.copiesTotal)),
            0
          );
          const borrowedCopiesAll = Math.max(0, totalCopiesAll - availableCopiesAll);
          const archivedTitlesCount = state.books.filter((b) => b.archived).length;
          const outOfStockCount = state.books.filter(
            (b) => !b.archived && b.copiesAvailable === 0
          ).length;

          const q = warehouseQuery.trim().toLowerCase();
          const filteredWarehouseBooks = state.books.filter((book) => {
            if (warehouseFilter === 'available' && (book.archived || book.copiesAvailable <= 0)) {
              return false;
            }
            if (
              warehouseFilter === 'low' &&
              (book.archived || book.copiesAvailable <= 0 || book.copiesAvailable > 3)
            ) {
              return false;
            }
            if (warehouseFilter === 'out' && (book.archived || book.copiesAvailable > 0)) {
              return false;
            }
            if (warehouseFilter === 'archived' && !book.archived) {
              return false;
            }
            if (!q) return true;
            return (
              book.title.toLowerCase().includes(q) ||
              book.author.toLowerCase().includes(q) ||
              book.shelfLocation.toLowerCase().includes(q) ||
              book.isbn.toLowerCase().includes(q)
            );
          });

          return (
            <div className="mt-6 space-y-6" data-testid="cms-warehouse-panel">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#111D29]">
                    Склад книжного фонда и учёт остатков
                  </h2>
                  <p className="mt-0.5 text-xs text-[#4A5B69]">
                    Контроль количества экземпляров на полках и на руках, быстрая корректировка
                    остатков и снятие изданий с публичной выдачи
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setWalkInModalConfig({ open: true })}
                    className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-md border border-[#14532D]/40 bg-[#F0F7F2] px-3.5 py-2 text-xs font-semibold text-[#14532D] hover:bg-[#E1EFE6]"
                  >
                    <BookOpen className="h-4 w-4" aria-hidden="true" />
                    <span>Выдать без брони</span>
                  </button>
                  <button
                    type="button"
                    data-primary="true"
                    onClick={() => {
                      setActiveTab('books');
                      openCreateBookForm();
                    }}
                    className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-md bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22]"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Принять новое издание</span>
                  </button>
                </div>
              </div>

              {/* 4 карточки остатков на складе */}
              <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <div className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-4">
                  <dt className="text-xs text-[#4A5B69]">Всего экземпляров на балансе</dt>
                  <dd
                    data-testid="warehouse-total-copies"
                    className="mt-1 font-display text-2xl font-semibold text-[#111D29] tabular-nums"
                  >
                    {totalCopiesAll}
                  </dd>
                  <p className="mt-0.5 text-[11px] text-[#4A5B69]">
                    Наименований: {state.books.length} (снято с выдачи: {archivedTitlesCount})
                  </p>
                </div>
                <div className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-4">
                  <dt className="text-xs text-[#4A5B69]">Свободно на полках</dt>
                  <dd
                    data-testid="warehouse-available-copies"
                    className="mt-1 font-display text-2xl font-semibold text-[#14532D] tabular-nums"
                  >
                    {availableCopiesAll}
                  </dd>
                  <p className="mt-0.5 text-[11px] text-[#4A5B69]">Доступно к бронированию</p>
                </div>
                <div className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-4">
                  <dt className="text-xs text-[#4A5B69]">На руках и в брони</dt>
                  <dd className="mt-1 font-display text-2xl font-semibold text-[#1D4ED8] tabular-nums">
                    {borrowedCopiesAll}
                  </dd>
                  <p className="mt-0.5 text-[11px] text-[#4A5B69]">Занятые экземпляры фонда</p>
                </div>
                <div className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-4">
                  <dt className="text-xs text-[#4A5B69]">Закончились (0 экз.)</dt>
                  <dd className="mt-1 font-display text-2xl font-semibold text-[#B45309] tabular-nums">
                    {outOfStockCount}
                  </dd>
                  <p className="mt-0.5 text-[11px] text-[#4A5B69]">
                    Активных позиций с нулевым остатком
                  </p>
                </div>
              </dl>

              {/* Поиск и фильтры склада */}
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="relative flex-1 sm:max-w-sm">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={warehouseQuery}
                    onChange={(e) => setWarehouseQuery(e.target.value)}
                    placeholder="Поиск по названию, автору, стеллажу..."
                    aria-label="Поиск по складу фонда"
                    className="min-h-10 w-full rounded-md border border-[#C6D1CA] bg-white py-2 pr-3 pl-9 text-xs text-[#111D29] focus:border-[#14532D] focus:outline-none"
                  />
                </div>

                <div
                  role="group"
                  aria-label="Фильтр остатков склада"
                  className="inline-flex flex-wrap rounded-md bg-[#F0F4F1] p-1"
                >
                  {(
                    [
                      { id: 'all', label: `Все (${state.books.length})` },
                      {
                        id: 'available',
                        label: `В наличии (${state.books.filter((b) => !b.archived && b.copiesAvailable > 0).length})`,
                      },
                      {
                        id: 'low',
                        label: `Мало 1–3 (${state.books.filter((b) => !b.archived && b.copiesAvailable > 0 && b.copiesAvailable <= 3).length})`,
                      },
                      { id: 'out', label: `Нет (0 экз.) (${outOfStockCount})` },
                      { id: 'archived', label: `Сняты с выдачи (${archivedTitlesCount})` },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={warehouseFilter === opt.id}
                      onClick={() => setWarehouseFilter(opt.id)}
                      className={`min-h-8 rounded px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                        warehouseFilter === opt.id
                          ? 'bg-white text-[#14532D] shadow-xs'
                          : 'text-[#4A5B69] hover:text-[#111D29]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Таблица остатков склада */}
              <div className="a11y-surface overflow-x-auto rounded-lg border border-[#DCE3DE] bg-white">
                <table className="min-w-full divide-y divide-[#DCE3DE] text-left text-sm">
                  <thead className="bg-[#F8FAF9] text-xs font-semibold text-[#4A5B69]">
                    <tr>
                      <th scope="col" className="px-4 py-3">
                        Издание и место хранения
                      </th>
                      <th scope="col" className="px-4 py-3 text-center">
                        Всего экз.
                      </th>
                      <th scope="col" className="px-4 py-3 text-center">
                        На полках
                      </th>
                      <th scope="col" className="px-4 py-3 text-center">
                        На руках / бронь
                      </th>
                      <th scope="col" className="px-4 py-3 text-right">
                        Управление
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF1EE]">
                    {filteredWarehouseBooks.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-8 text-center text-xs text-[#4A5B69]"
                        >
                          По выбранному фильтру книги на складе не найдены.
                        </td>
                      </tr>
                    ) : (
                      filteredWarehouseBooks.map((book) => {
                        const borrowedCount = Math.max(0, book.copiesTotal - book.copiesAvailable);
                        const linkedActiveRes = state.reservations.filter(
                          (r) =>
                            r.bookId === book.id &&
                            (r.status === 'new' || r.status === 'approved' || r.status === 'waiting')
                        ).length;
                        const canDecrease = book.copiesTotal > Math.max(1, borrowedCount);

                        return (
                          <tr
                            key={book.id}
                            data-testid={`warehouse-row-${book.id}`}
                            className={book.archived ? 'bg-[#F8FAF9] opacity-80' : 'hover:bg-[#FAFDFB]'}
                          >
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-medium text-[#111D29]">{book.title}</p>
                                {book.archived && (
                                  <span className="rounded border border-[#64748B]/35 bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-semibold text-[#475569]">
                                    Снята с выдачи
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#4A5B69]">
                                {book.author} · {book.shelfLocation}
                              </p>
                            </td>
                            <td className="px-4 py-3 text-center">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={!canDecrease}
                                  onClick={() => onAdjustBookStock(book.id, -1)}
                                  aria-label={`Уменьшить количество экземпляров книги «${book.title}»`}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#C6D1CA] bg-white text-[#2C3B47] hover:bg-[#F0F4F1] disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                                <span
                                  data-testid={`warehouse-total-${book.id}`}
                                  className="w-8 text-center font-mono-tabular text-sm font-bold text-[#111D29]"
                                >
                                  {book.copiesTotal}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onAdjustBookStock(book.id, 1)}
                                  aria-label={`Увеличить количество экземпляров книги «${book.title}»`}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#C6D1CA] bg-white text-[#14532D] hover:bg-[#F0F7F2]"
                                >
                                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-center">
                              <span
                                data-testid={`warehouse-avail-${book.id}`}
                                className={`inline-block min-w-10 rounded border px-2 py-0.5 font-mono-tabular text-xs font-bold ${
                                  book.copiesAvailable === 0
                                    ? 'border-[#991B1B]/30 bg-[#FEF2F2] text-[#991B1B]'
                                    : book.copiesAvailable <= 3
                                      ? 'border-[#B45309]/35 bg-[#FEF8EE] text-[#92400E]'
                                      : 'border-[#14532D]/30 bg-[#F0F7F2] text-[#14532D]'
                                }`}
                              >
                                {book.copiesAvailable} шт.
                              </span>
                            </td>
                            <td className="px-4 py-3 text-center text-xs tabular-nums">
                              <span className="font-semibold text-[#111D29]">{borrowedCount}</span>
                              {linkedActiveRes > 0 && (
                                <span className="ml-1.5 text-[11px] text-[#1D4ED8]">
                                  (заявок: {linkedActiveRes})
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                {!book.archived && book.copiesAvailable > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setWalkInModalConfig({ open: true, bookId: book.id })
                                    }
                                    className="inline-flex min-h-8 items-center gap-1 rounded border border-[#14532D]/40 bg-[#F0F7F2] px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-[#14532D] hover:bg-[#E1EFE6]"
                                  >
                                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Выдать очно</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onToggleBookArchived(book.id)}
                                  className={`inline-flex min-h-8 items-center gap-1 rounded border px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                                    book.archived
                                      ? 'border-[#14532D]/40 bg-[#F0F7F2] text-[#14532D] hover:bg-[#E1EFE6]'
                                      : 'border-[#C6D1CA] bg-white text-[#4A5B69] hover:bg-[#F0F4F1] hover:text-[#111D29]'
                                  }`}
                                >
                                  {book.archived ? (
                                    <>
                                      <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                                      <span>Вернуть в каталог</span>
                                    </>
                                  ) : (
                                    <>
                                      <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                                      <span>Снять с выдачи</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setBookPendingDelete(book)}
                                  aria-label={`Удалить книгу «${book.title}» со склада`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#DCE3DE] text-[#991B1B] hover:bg-[#FEF2F2]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}

      {/* ВКЛАДКА 2: ЗАЯВКИ НА БРОНИРОВАНИЕ, СРОКИ СДАЧИ И ШТРАФЫ */}
      {activeTab === 'reservations' && (
        <div className="mt-6 space-y-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#111D29]">
                Заявки на бронирование и очные выдачи без брони
              </h2>
              <p className="mt-0.5 text-xs text-[#4A5B69]">
                При выдаче остаток на складе уменьшается автоматически (−1), при возврате —
                пополняется (+1) · Просрочка (25 ₽/день) считается автоматически
              </p>
            </div>

            <button
              type="button"
              data-primary="true"
              data-testid="open-walkin-loan-btn"
              onClick={() => setWalkInModalConfig({ open: true })}
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-md bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22]"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>Выдать книгу без брони (очно)</span>
            </button>
          </div>

          {reservationNotice && (
            <div
              role={reservationNotice.kind === 'error' ? 'alert' : 'status'}
              className={`flex items-center justify-between gap-3 rounded-md border px-4 py-2.5 text-xs font-medium ${
                reservationNotice.kind === 'error'
                  ? 'border-[#991B1B]/35 bg-[#FEF2F2] text-[#991B1B]'
                  : 'border-[#14532D]/30 bg-[#F0F7F2] text-[#14532D]'
              }`}
            >
              <span>{reservationNotice.text}</span>
              <button
                type="button"
                onClick={() => setReservationNotice(null)}
                aria-label="Скрыть уведомление"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Поисковик и фильтры по заявкам и очным выдачам */}
          <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
            <div className="flex flex-1 items-center gap-2 sm:max-w-md">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  data-testid="cms-reservations-search"
                  value={reservationQuery}
                  onChange={(e) => setReservationQuery(e.target.value)}
                  placeholder="Поиск по коду (БР/ВД/ОЖ), № билета (ЧБ), ФИО, группе, книге..."
                  aria-label="Поиск по заявкам на бронирование и выдачам"
                  className="min-h-10 w-full rounded-md border border-[#C6D1CA] bg-white py-2 pr-3 pl-9 text-xs text-[#111D29] focus:border-[#14532D] focus:outline-none"
                />
              </div>
              {reservationQuery.trim() && (
                <button
                  type="button"
                  onClick={() => setReservationQuery('')}
                  className="shrink-0 text-xs font-semibold text-[#14532D] hover:underline"
                >
                  Сбросить
                </button>
              )}
            </div>

            <div
              role="group"
              aria-label="Фильтр заявок"
              className="inline-flex flex-wrap rounded-md bg-[#F0F4F1] p-1"
            >
              {(() => {
                const finesOrOverdueCount = state.reservations.filter((r) => {
                  const cd = computeReservationTimeRemaining(r);
                  return cd.overdueDays > 0 || (r.fines?.length ?? 0) > 0;
                }).length;
                const walkInCount = state.reservations.filter((r) => r.source === 'walk-in').length;
                return (
                  [
                    { id: 'all', label: `Все (${state.reservations.length})` },
                    {
                      id: 'standard',
                      label: `Онлайн-брони (${state.reservations.filter((r) => r.status !== 'waiting' && r.source !== 'walk-in').length})`,
                    },
                    {
                      id: 'walkin',
                      label: `Без брони (${walkInCount})`,
                    },
                    {
                      id: 'waiting',
                      label: `Лист ожидания (${metrics.waitingReservations})`,
                    },
                    {
                      id: 'fines',
                      label: `Просрочки и штрафы (${finesOrOverdueCount})`,
                    },
                  ] as const
                );
              })().map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={reservationFilter === opt.id}
                  onClick={() => setReservationFilter(opt.id)}
                  className={`min-h-8 rounded px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                    reservationFilter === opt.id
                      ? 'bg-white text-[#14532D] shadow-xs'
                      : 'text-[#4A5B69] hover:text-[#111D29]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {(() => {
            const rq = reservationQuery.trim().toLowerCase();
            const visibleReservations = state.reservations.filter((r) => {
              if (reservationFilter === 'waiting' && r.status !== 'waiting') return false;
              if (
                reservationFilter === 'standard' &&
                (r.status === 'waiting' || r.source === 'walk-in')
              ) {
                return false;
              }
              if (reservationFilter === 'walkin' && r.source !== 'walk-in') return false;
              if (reservationFilter === 'fines') {
                const cd = computeReservationTimeRemaining(r);
                if (!(cd.overdueDays > 0 || (r.fines?.length ?? 0) > 0)) return false;
              }
              if (!rq) return true;
              const sourceKeywords = r.source === 'walk-in' ? 'без брони очно выдача' : 'онлайн бронь';
              return (
                r.ticketCode.toLowerCase().includes(rq) ||
                r.studentName.toLowerCase().includes(rq) ||
                r.studentGroup.toLowerCase().includes(rq) ||
                r.bookTitle.toLowerCase().includes(rq) ||
                (r.readerCardNumber ?? '').toLowerCase().includes(rq) ||
                (r.inventoryNumber ?? '').toLowerCase().includes(rq) ||
                (r.contactInfo ?? '').toLowerCase().includes(rq) ||
                (r.comment ?? '').toLowerCase().includes(rq) ||
                sourceKeywords.includes(rq)
              );
            });

            if (visibleReservations.length === 0) {
              return (
                <p className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-8 text-center text-sm text-[#4A5B69]">
                  {rq
                    ? `По запросу «${reservationQuery}» заявки не найдены.`
                    : 'В выбранном списке заявок пока нет.'}
                </p>
              );
            }

            return (
              <div className="space-y-4">
                {visibleReservations.map((res) => {
                  const linkedBook = state.books.find((b) => b.id === res.bookId);
                  const canPromoteWaiting =
                    res.status === 'waiting' && Boolean(linkedBook && linkedBook.copiesAvailable > 0);
                  const countdown = computeReservationTimeRemaining(res);
                  const fines = res.fines ?? [];
                  const hasLostBookFine = fines.some((f) => f.reasonId === 'lost-book');
                  const unpaidFinesSum = fines
                    .filter((f) => !f.paid)
                    .reduce((sum, f) => sum + f.amountRub, 0);
                  const totalFinesSum = fines.reduce((sum, f) => sum + f.amountRub, 0);
                  const canFine = canIssueFineForReservation(res);
                  const isFineFormOpen = canFine && fineFormResId === res.id;

                  const selectedDraftIds = isFineFormOpen
                    ? (Object.keys(selectedFineDrafts) as PenaltyReasonId[])
                    : [];
                  const manualAvailability = isFineFormOpen
                    ? getManualFineAvailability(res, selectedDraftIds)
                    : null;
                  const draftCombinedTotal = selectedDraftIds.reduce(
                    (sum, id) => sum + Math.max(0, Math.round(selectedFineDrafts[id] ?? 0)),
                    0
                  );

                  return (
                    <article
                      key={res.id}
                      data-testid={`cms-reservation-${res.id}`}
                      className={`a11y-surface rounded-lg border bg-white p-5 ${
                        countdown.urgency === 'overdue' && !hasLostBookFine
                          ? 'border-[#991B1B]/45'
                          : 'border-[#DCE3DE]'
                      }`}
                    >
                      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-mono-tabular text-xs text-[#4A5B69]">
                              {res.ticketCode} <span aria-hidden="true">·</span>{' '}
                              {formatRussianDate(res.createdAt)} <span aria-hidden="true">·</span>{' '}
                              <strong
                                className={`font-sans ${
                                  res.status === 'waiting'
                                    ? 'text-[#B45309]'
                                    : res.status === 'approved'
                                      ? 'text-[#1D4ED8]'
                                      : 'text-[#111D29]'
                                }`}
                              >
                                {RESERVATION_STATUS_LABELS[res.status]}
                              </strong>
                            </p>

                            {/* Бейдж оставшегося времени на сдачу или получение книги */}
                            {countdown.kind !== 'none' && (
                              <span
                                data-testid={`reservation-countdown-${res.id}`}
                                className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-0.5 text-xs font-semibold ${
                                  hasLostBookFine
                                    ? 'border-[#64748B]/35 bg-[#F1F5F9] text-[#475569]'
                                    : countdown.urgency === 'overdue'
                                      ? 'border-[#991B1B]/35 bg-[#FEF2F2] text-[#991B1B]'
                                      : countdown.urgency === 'soon'
                                        ? 'border-[#B45309]/40 bg-[#FEF8EE] text-[#92400E]'
                                        : 'border-[#14532D]/30 bg-[#F0F7F2] text-[#14532D]'
                                }`}
                              >
                                {countdown.urgency === 'overdue' && !hasLostBookFine ? (
                                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                ) : (
                                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                )}
                                <span>
                                  {hasLostBookFine
                                    ? 'Книга утеряна · начисление пени остановлено'
                                    : `${countdown.label} (до ${formatRussianDate(countdown.deadlineIso)})${
                                        countdown.kind === 'return' && countdown.overdueDays > 0
                                          ? res.overdueWaived
                                            ? ' · пеня списана'
                                            : ` · автопеня ${formatRubles(countdown.suggestedOverdueFineRub)}`
                                          : ''
                                      }`}
                                </span>
                              </span>
                            )}

                            {res.source === 'walk-in' && (
                              <span className="rounded border border-[#14532D]/35 bg-[#F0F7F2] px-2 py-0.5 text-[11px] font-semibold text-[#14532D]">
                                Очно · без брони
                              </span>
                            )}
                            {res.readerCardNumber && (
                              <span className="inline-flex items-center gap-1 rounded border border-[#C6D1CA] bg-[#F8FAF9] px-2 py-0.5 font-mono-tabular text-[11px] font-semibold text-[#2C3B47]">
                                <CreditCard className="h-3 w-3" aria-hidden="true" />
                                {res.readerCardNumber}
                              </span>
                            )}
                            {res.loanType === 'reading_room' && (
                              <span className="rounded border border-[#1D4ED8]/30 bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                                Читальный зал
                              </span>
                            )}

                            {/* Метка если книга была удалена из каталога или снята с выдачи */}
                            {!linkedBook && (
                              <span
                                data-testid={`reservation-deleted-book-${res.id}`}
                                className="rounded border border-[#64748B]/35 bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-medium text-[#475569]"
                              >
                                Книга удалена из каталога · данные брони сохранены
                              </span>
                            )}
                            {linkedBook?.archived && (
                              <span className="rounded border border-[#64748B]/35 bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-medium text-[#475569]">
                                Снята с выдачи
                              </span>
                            )}
                          </div>

                          <h3 className="mt-1.5 text-base font-semibold text-[#111D29]">
                            {res.bookTitle}
                          </h3>
                          <p className="mt-1 text-sm text-[#2C3B47]">
                            {res.readerRole ? READER_ROLE_META[res.readerRole].shortLabel : 'Читатель'}
                            : <strong>{res.studentName}</strong> ·{' '}
                            <strong>{res.studentGroup}</strong>
                            {res.contactInfo && (
                              <>
                                {' '}
                                · Связь: <strong>{res.contactInfo}</strong>
                              </>
                            )}
                          </p>
                          {res.issuedAt && res.dueDate && (
                            <p className="mt-1 text-xs text-[#4A5B69]">
                              Выдана: <strong>{formatRussianDate(res.issuedAt)}</strong> · Срок
                              возврата: <strong>{formatRussianDate(res.dueDate)}</strong>
                              {res.returnedAt && (
                                <>
                                  {' '}
                                  · Возвращена:{' '}
                                  <strong>{formatRussianDate(res.returnedAt)}</strong>
                                </>
                              )}
                              {res.inventoryNumber && (
                                <>
                                  {' '}
                                  · Инв. №:{' '}
                                  <strong className="font-mono-tabular">{res.inventoryNumber}</strong>
                                </>
                              )}
                              {res.bookConditionOnIssue && (
                                <>
                                  {' '}
                                  · Состояние:{' '}
                                  <strong>{BOOK_CONDITION_LABELS[res.bookConditionOnIssue]}</strong>
                                </>
                              )}
                              {(res.extensionsCount ?? 0) > 0 && (
                                <> · Продлений: {res.extensionsCount}</>
                              )}
                            </p>
                          )}
                          {res.comment && (
                            <p className="mt-1 text-xs text-[#4A5B69]">
                              Комментарий: {res.comment}
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          {res.status === 'waiting' && (
                            <>
                              {canPromoteWaiting ? (
                                <button
                                  type="button"
                                  data-primary="true"
                                  onClick={() => onUpdateReservationStatus(res.id, 'approved')}
                                  className="min-h-9 rounded-md bg-[#14532D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0F3F22]"
                                >
                                  Выдать из очереди
                                </button>
                              ) : (
                                <span className="text-xs font-medium text-[#B45309]">
                                  {linkedBook
                                    ? 'Ожидает возврата (0 экз.)'
                                    : 'Издание удалено из фонда'}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => onUpdateReservationStatus(res.id, 'rejected')}
                                className="min-h-9 rounded-md border border-[#C6D1CA] px-3.5 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2]"
                              >
                                Снять с очереди
                              </button>
                            </>
                          )}
                          {res.status === 'new' && (
                            <>
                              <button
                                type="button"
                                data-primary="true"
                                onClick={() => onUpdateReservationStatus(res.id, 'approved')}
                                className="min-h-9 rounded-md bg-[#14532D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0F3F22]"
                              >
                                Выдать книгу
                              </button>
                              <button
                                type="button"
                                onClick={() => onUpdateReservationStatus(res.id, 'rejected')}
                                className="min-h-9 rounded-md border border-[#C6D1CA] px-3.5 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2]"
                              >
                                Отклонить
                              </button>
                            </>
                          )}
                          {res.status === 'approved' && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  const result = onExtendLoan(res.id);
                                  if (result.ok) {
                                    setReservationNotice({
                                      kind: 'success',
                                      text: `Срок сдачи по выдаче ${res.ticketCode} продлён на +14 дн.`,
                                    });
                                  } else {
                                    setReservationNotice({
                                      kind: 'error',
                                      text: result.error ?? 'Продление недоступно.',
                                    });
                                  }
                                }}
                                className="inline-flex min-h-9 items-center gap-1 rounded-md border border-[#1D4ED8]/40 bg-white px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF]"
                              >
                                <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>+14 дн.</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const card = (state.readerCards ?? []).find(
                                    (c) => c.id === res.readerCardId
                                  );
                                  const html = buildWalkInLoanReceiptHtml(res, linkedBook, card);
                                  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
                                  const url = URL.createObjectURL(blob);
                                  const link = document.createElement('a');
                                  link.href = url;
                                  link.download = `listok-vydachi-${res.ticketCode.replace(/[^A-Za-z0-9-]/g, '')}.html`;
                                  document.body.appendChild(link);
                                  link.click();
                                  document.body.removeChild(link);
                                  setTimeout(() => URL.revokeObjectURL(url), 1000);
                                }}
                                title="Скачать контрольный листок возврата"
                                className="inline-flex min-h-9 items-center gap-1 rounded-md border border-[#C6D1CA] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#2C3B47] hover:bg-[#F0F4F1]"
                              >
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Листок</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const waitingCount = getWaitlistQueueForBook(
                                    state.reservations,
                                    res.bookId
                                  ).length;
                                  onUpdateReservationStatus(res.id, 'returned');
                                  setReservationNotice({
                                    kind: 'success',
                                    text:
                                      waitingCount > 0
                                        ? `Возврат книги «${res.bookTitle}» принят (+1 экз. на склад). В листе ожидания стоит ${waitingCount} чел. — можно выдать следующему!`
                                        : `Возврат книги «${res.bookTitle}» принят — остаток на складе автоматически пополнен (+1 экз.).`,
                                  });
                                }}
                                className="min-h-9 rounded-md border border-[#14532D] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#14532D] hover:bg-[#F0F7F2]"
                              >
                                Принять возврат
                              </button>
                            </>
                          )}
                          {(res.status === 'returned' || res.status === 'rejected') && (
                            <span className="inline-flex items-center gap-1 text-xs text-[#4A5B69]">
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Обработано</span>
                            </span>
                          )}

                          {/* Кнопка выставления штрафа доступна ТОЛЬКО после получения книги студентом */}
                          {canFine && (
                            <button
                              type="button"
                              aria-expanded={isFineFormOpen}
                              aria-label={`Выставить штраф по заявке ${res.ticketCode}`}
                              onClick={() =>
                                isFineFormOpen
                                  ? setFineFormResId(null)
                                  : openFineFormForReservation(res)
                              }
                              className={`inline-flex min-h-9 items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                isFineFormOpen
                                  ? 'border-[#991B1B] bg-[#991B1B] text-white'
                                  : 'border-[#991B1B]/35 bg-[#FEF2F2] text-[#991B1B] hover:bg-[#FEE2E2]'
                              }`}
                            >
                              <Banknote className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{isFineFormOpen ? 'Скрыть форму штрафа' : 'Выставить штраф'}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Уведомление, если автоматическая просрочка была списана библиотекарем */}
                      {res.overdueWaived &&
                        res.status === 'approved' &&
                        countdown.overdueDays > 0 &&
                        !hasLostBookFine && (
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#DCE3DE] bg-[#F8FAF9] px-3.5 py-2 text-xs text-[#4A5B69]">
                            <span>
                              Автоматическая пеня за просрочку ({countdown.overdueDays} дн.) списана
                              библиотекарем.
                            </span>
                            <button
                              type="button"
                              onClick={() => onRestoreAutoOverdue(res.id)}
                              className="font-semibold text-[#14532D] hover:underline"
                            >
                              Возобновить авторасчёт
                            </button>
                          </div>
                        )}

                      {/* Список начисленных штрафов по заявке */}
                      {fines.length > 0 && (
                        <div className="mt-4 rounded-md border border-[#991B1B]/25 bg-[#FCF8F8] p-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-[#991B1B]">
                              Начисленные штрафы ({fines.length})
                            </span>
                            <span className="font-mono-tabular text-[#2C3B47]">
                              Всего: <strong>{formatRubles(totalFinesSum)}</strong>
                              {unpaidFinesSum > 0 && (
                                <>
                                  {' '}
                                  · К оплате:{' '}
                                  <strong className="text-[#991B1B]">
                                    {formatRubles(unpaidFinesSum)}
                                  </strong>
                                </>
                              )}
                            </span>
                          </div>

                          <ul className="mt-2.5 divide-y divide-[#991B1B]/15">
                            {fines.map((fine) => {
                              const isAuto = Boolean(
                                fine.autoCalculated || fine.reasonId === 'overdue-book'
                              );
                              return (
                                <li
                                  key={fine.id}
                                  className="flex flex-col justify-between gap-2 py-2 text-xs sm:flex-row sm:items-center"
                                >
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <p className="font-medium text-[#111D29]">
                                        {fine.reasonLabel}
                                        {fine.daysOverdue ? ` (${fine.daysOverdue} дн.)` : ''}
                                      </p>
                                      {isAuto && (
                                        <span className="inline-flex items-center gap-1 rounded border border-[#1D4ED8]/25 bg-[#EFF6FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
                                          <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                                          <span>Авторасчёт</span>
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[11px] text-[#4A5B69]">
                                      Начислен {formatRussianDate(fine.issuedAt)}
                                      {fine.note ? ` · ${fine.note}` : ''}
                                    </p>
                                  </div>
                                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                                    <span className="font-mono-tabular text-sm font-bold text-[#991B1B]">
                                      {formatRubles(fine.amountRub)}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => onToggleFinePaid(res.id, fine.id)}
                                      aria-label={`${fine.paid ? 'Вернуть в неоплаченные' : 'Отметить оплаченным'} штраф ${fine.reasonLabel}`}
                                      className={`inline-flex min-h-8 items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                        fine.paid
                                          ? 'border-[#14532D]/35 bg-[#F0F7F2] text-[#14532D]'
                                          : 'border-[#C6D1CA] bg-white text-[#2C3B47] hover:bg-[#F0F4F1]'
                                      }`}
                                    >
                                      <Check className="h-3 w-3" aria-hidden="true" />
                                      <span>{fine.paid ? 'Оплачен' : 'Отметить оплаченным'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onRemoveReservationFine(res.id, fine.id)}
                                      title={
                                        isAuto
                                          ? 'Списать автоматическую пеню (например, по уважительной причине)'
                                          : 'Удалить штраф'
                                      }
                                      aria-label={
                                        isAuto
                                          ? `Списать автоматическую пеню «${fine.reasonLabel}»`
                                          : `Удалить штраф «${fine.reasonLabel}»`
                                      }
                                      className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#DCE3DE] bg-white text-[#991B1B] hover:bg-[#FEF2F2]"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}

                      {/* Встроенная форма мультивыбора ручных штрафов */}
                      {isFineFormOpen && manualAvailability && (
                        <form
                          onSubmit={(e) => handleFineSubmit(e, res)}
                          data-testid={`fine-form-${res.id}`}
                          className="mt-4 rounded-md border border-[#991B1B]/35 bg-[#FEF8F8] p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <h4 className="text-sm font-semibold text-[#111D29]">
                                Начисление штрафов по заявке {res.ticketCode}
                              </h4>
                              <p className="mt-0.5 text-[11px] text-[#4A5B69]">
                                Можно отметить сразу несколько нарушений. Повторное начисление одного
                                вида и конфликтные причины блокируются автоматически.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setFineFormResId(null)}
                              aria-label="Закрыть форму начисления штрафа"
                              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-[#4A5B69] hover:bg-white"
                            >
                              <X className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>

                          {/* Информационная строка об автоматической просрочке и неприменимой неявке */}
                          <div className="mt-3 rounded border border-[#DCE3DE] bg-white px-3 py-2 text-[11px] text-[#4A5B69]">
                            <strong className="text-[#111D29]">Автоматика системы:</strong>{' '}
                            «Просрочка возврата» (25 ₽/день) рассчитывается и обновляется
                            автоматически без дублей. «Неявка за бронью» не применяется, так как
                            студент уже получил книгу.
                          </div>

                          {/* Чекбокс-карточки доступных ручных нарушений (мультивыбор) */}
                          <div className="mt-3">
                            <span className="block text-xs font-medium text-[#2C3B47]">
                              Отметьте одно или несколько нарушений (официальный перечень БТМСХ):
                            </span>
                            <div className="mt-2 grid gap-2 sm:grid-cols-2">
                              {MANUAL_PENALTY_IDS.map((reasonId) => {
                                const penalty = LIBRARY_PENALTIES.find((p) => p.id === reasonId)!;
                                const rule = manualAvailability[reasonId];
                                const isSelected = selectedFineDrafts[reasonId] !== undefined;
                                const isDisabled = !isSelected && !rule.allowed;

                                return (
                                  <button
                                    key={penalty.id}
                                    type="button"
                                    role="checkbox"
                                    aria-checked={isSelected}
                                    disabled={isDisabled}
                                    onClick={() => toggleFineReasonSelection(res, penalty.id)}
                                    data-testid={`fine-option-${res.id}-${penalty.id}`}
                                    className={`flex items-start gap-2.5 rounded-md border px-3 py-2.5 text-left text-xs transition-colors ${
                                      isSelected
                                        ? 'border-[#991B1B] bg-[#991B1B] text-white'
                                        : isDisabled
                                          ? 'cursor-not-allowed border-[#DCE3DE] bg-[#F5F7F6] text-[#64748B] opacity-75'
                                          : 'border-[#DCE3DE] bg-white text-[#111D29] hover:border-[#991B1B]/60'
                                    }`}
                                  >
                                    <span
                                      aria-hidden="true"
                                      className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                        isSelected
                                          ? 'border-white bg-white text-[#991B1B]'
                                          : isDisabled
                                            ? 'border-[#CBD5E1] bg-[#E2E8F0]'
                                            : 'border-[#94A3B8] bg-white'
                                      }`}
                                    >
                                      {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                                    </span>
                                    <span className="min-w-0 flex-1">
                                      <span className="flex flex-wrap items-center justify-between gap-1.5">
                                        <span className="font-semibold">{penalty.shortLabel}</span>
                                        {isDisabled && rule.badge ? (
                                          <span className="rounded bg-[#E2E8F0] px-1.5 py-0.5 text-[10px] font-semibold text-[#475569]">
                                            {rule.badge}
                                          </span>
                                        ) : (
                                          <span
                                            className={`text-[11px] font-semibold ${
                                              isSelected ? 'text-white/95' : 'text-[#991B1B]'
                                            }`}
                                          >
                                            {penalty.amount}
                                          </span>
                                        )}
                                      </span>
                                      <span
                                        className={`mt-0.5 block text-[11px] leading-snug ${
                                          isSelected ? 'text-white/85' : 'text-[#5C6E7C]'
                                        }`}
                                      >
                                        {isDisabled && rule.reason ? rule.reason : penalty.details}
                                      </span>
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Список выбранных штрафов с индивидуальной суммой (для переменных тарифов) */}
                          {selectedDraftIds.length > 0 && (
                            <div className="mt-4 rounded-md border border-[#991B1B]/25 bg-white p-3">
                              <p className="text-xs font-semibold text-[#111D29]">
                                Выбранные штрафы ({selectedDraftIds.length}):
                              </p>
                              <div className="mt-2 divide-y divide-[#EDF1EE]">
                                {selectedDraftIds.map((reasonId) => {
                                  const penalty = LIBRARY_PENALTIES.find((p) => p.id === reasonId)!;
                                  const rule = manualAvailability[reasonId];
                                  const currentAmount =
                                    selectedFineDrafts[reasonId] ?? rule.minAmountRub;

                                  return (
                                    <div
                                      key={reasonId}
                                      className="flex flex-col justify-between gap-2 py-2.5 text-xs sm:flex-row sm:items-center"
                                    >
                                      <div className="min-w-0">
                                        <p className="font-medium text-[#111D29]">
                                          {penalty.violation}
                                        </p>
                                        <p className="text-[11px] text-[#4A5B69]">
                                          {rule.fixedAmount
                                            ? `Фиксированный официальный тариф: ${formatRubles(rule.minAmountRub)}`
                                            : `Оценка ущерба · минимум ${formatRubles(rule.minAmountRub)}`}
                                        </p>
                                      </div>

                                      <div className="flex shrink-0 items-center gap-2">
                                        {rule.fixedAmount ? (
                                          <span className="rounded border border-[#DCE3DE] bg-[#F8FAF9] px-3 py-1.5 font-mono-tabular text-xs font-bold text-[#991B1B]">
                                            {formatRubles(rule.minAmountRub)}
                                          </span>
                                        ) : (
                                          <div className="flex items-center gap-1.5">
                                            <label
                                              htmlFor={`fine-amount-${res.id}-${reasonId}`}
                                              className="text-[11px] text-[#4A5B69]"
                                            >
                                              Сумма (₽):
                                            </label>
                                            <input
                                              id={`fine-amount-${res.id}-${reasonId}`}
                                              type="number"
                                              min={rule.minAmountRub}
                                              required
                                              value={currentAmount}
                                              onChange={(e) =>
                                                updateSelectedFineAmount(
                                                  reasonId,
                                                  Number(e.target.value)
                                                )
                                              }
                                              className="w-24 rounded-md border border-[#C6D1CA] bg-white px-2.5 py-1.5 text-xs font-semibold tabular-nums focus:border-[#991B1B] focus:outline-none"
                                            />
                                          </div>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => toggleFineReasonSelection(res, reasonId)}
                                          aria-label={`Убрать штраф «${penalty.shortLabel}»`}
                                          className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#DCE3DE] text-[#4A5B69] hover:bg-[#FEF2F2] hover:text-[#991B1B]"
                                        >
                                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* Общее примечание / номер акта */}
                          <div className="mt-3">
                            <label
                              htmlFor={`fine-note-${res.id}`}
                              className="block text-xs font-medium text-[#111D29]"
                            >
                              Акт / примечание библиотекаря (необязательно)
                            </label>
                            <input
                              id={`fine-note-${res.id}`}
                              type="text"
                              value={fineNote}
                              onChange={(e) => setFineNote(e.target.value)}
                              placeholder="Например: акт № 14, пометки ручкой на стр. 15–20"
                              className="mt-1 block w-full rounded-md border border-[#C6D1CA] bg-white px-3 py-2 text-xs focus:border-[#991B1B] focus:outline-none"
                            />
                          </div>

                          {fineFormError && (
                            <p role="alert" className="mt-2 text-xs font-medium text-[#991B1B]">
                              {fineFormError}
                            </p>
                          )}

                          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#991B1B]/15 pt-3">
                            <p className="text-xs text-[#4A5B69]">
                              Выбрано штрафов:{' '}
                              <strong className="text-[#111D29]">{selectedDraftIds.length}</strong>{' '}
                              · Итого к начислению:{' '}
                              <strong className="font-mono-tabular text-[#991B1B]">
                                {formatRubles(draftCombinedTotal)}
                              </strong>{' '}
                              (сразу отразится в разделе «Аналитика»)
                            </p>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setFineFormResId(null)}
                                className="min-h-9 rounded-md border border-[#C6D1CA] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#2C3B47]"
                              >
                                Отмена
                              </button>
                              <button
                                type="submit"
                                data-primary="true"
                                disabled={selectedDraftIds.length === 0}
                                className="min-h-9 rounded-md bg-[#991B1B] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#7F1D1D] disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {selectedDraftIds.length > 1
                                  ? `Начислить штрафы (${selectedDraftIds.length})`
                                  : 'Начислить штраф'}
                              </button>
                            </div>
                          </div>
                        </form>
                      )}
                    </article>
                  );
                })}
              </div>
            );
          })()}
        </div>
      )}

      {/* ВКЛАДКА 3: ПУБЛИКАЦИЯ НОВОСТЕЙ И МЕРОПРИЯТИЙ */}
      {activeTab === 'news' && (
        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          <form
            onSubmit={handlePublishNews}
            noValidate
            className="a11y-surface space-y-4 rounded-lg border border-[#DCE3DE] bg-white p-6 lg:col-span-5"
          >
            <h2 className="font-display text-xl font-semibold text-[#111D29]">
              Опубликовать новость
            </h2>

            <div>
              <label htmlFor="cms-news-title" className="block text-xs font-medium text-[#111D29]">
                Заголовок новости *
              </label>
              <input
                id="cms-news-title"
                type="text"
                required
                value={newsTitle}
                onChange={(e) => setNewsTitle(e.target.value)}
                placeholder="Например: Новая выставка учебников по агрономии"
                className="mt-1 block w-full rounded-md border border-[#C6D1CA] px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="cms-news-cat" className="block text-xs font-medium text-[#111D29]">
                Рубрика
              </label>
              <select
                id="cms-news-cat"
                value={newsCategory}
                onChange={(e) => setNewsCategory(e.target.value as NewsCategory)}
                className="mt-1 block w-full rounded-md border border-[#C6D1CA] bg-white px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
              >
                {NEWS_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cms-news-summary" className="block text-xs font-medium text-[#111D29]">
                Краткий анонс *
              </label>
              <textarea
                id="cms-news-summary"
                rows={2}
                required
                value={newsSummary}
                onChange={(e) => setNewsSummary(e.target.value)}
                placeholder="1–2 предложения для карточки новости..."
                className="mt-1 block w-full rounded-md border border-[#C6D1CA] px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="cms-news-content" className="block text-xs font-medium text-[#111D29]">
                Полный текст публикации *
              </label>
              <textarea
                id="cms-news-content"
                rows={4}
                required
                value={newsContent}
                onChange={(e) => setNewsContent(e.target.value)}
                placeholder="Подробное описание мероприятия, даты и места проведения..."
                className="mt-1 block w-full rounded-md border border-[#C6D1CA] px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
              />
            </div>

            {newsError && (
              <p role="alert" className="text-xs font-medium text-[#991B1B]">
                {newsError}
              </p>
            )}

            <button
              type="submit"
              data-primary="true"
              className="min-h-10 w-full rounded-md bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22]"
            >
              Опубликовать в ленте новостей
            </button>
          </form>

          <div className="space-y-3 lg:col-span-7">
            <h2 className="font-display text-xl font-semibold text-[#111D29]">
              Опубликованные материалы ({state.news.length})
            </h2>
            {state.news.map((item: NewsItem) => (
              <article
                key={item.id}
                className="a11y-surface flex items-start justify-between gap-4 rounded-lg border border-[#DCE3DE] bg-white p-4"
              >
                <div>
                  <p className="text-xs text-[#4A5B69]">
                    {item.category} · {formatRussianDate(item.date)}
                  </p>
                  <h3 className="mt-1 text-sm font-semibold text-[#111D29]">{item.title}</h3>
                  <p className="mt-1 text-xs text-[#4A5B69]">{item.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteNews(item.id)}
                  aria-label={`Удалить новость «${item.title}»`}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded border border-[#DCE3DE] text-[#991B1B] hover:bg-[#FEF2F2]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* ВКЛАДКА 4: ОБРАЩЕНИЯ И ЗАЯВКИ НА ЗАКУПКУ */}
      {activeTab === 'feedback' && (
        <div className="mt-6 space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#111D29]">
            Обращения читателей и заявки на закупку книг
          </h2>
          {state.feedback.length === 0 ? (
            <p className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-8 text-center text-sm text-[#4A5B69]">
              Обращений пока нет.
            </p>
          ) : (
            <div className="space-y-3">
              {state.feedback.map((fb: FeedbackMessage) => (
                <article
                  key={fb.id}
                  className="a11y-surface flex flex-col justify-between gap-4 rounded-lg border border-[#DCE3DE] bg-white p-5 sm:flex-row sm:items-start"
                >
                  <div>
                    <p className="text-xs text-[#4A5B69]">
                      {fb.type === 'purchase_request'
                        ? 'Заявка на закупку книги'
                        : 'Вопрос библиотекарю'}{' '}
                      · {formatRussianDate(fb.createdAt)} ·{' '}
                      <strong className="text-[#111D29]">
                        {fb.resolved ? 'Обработано' : 'Ожидает ответа'}
                      </strong>
                    </p>
                    <h3 className="mt-1 text-base font-semibold text-[#111D29]">{fb.subject}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#2C3B47]">{fb.message}</p>
                    <p className="mt-2 text-xs text-[#4A5B69]">
                      Отправитель: {fb.senderName} ({fb.senderGroupOrRole}) · {fb.contactEmail}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleFeedbackResolved(fb.id)}
                    className={`min-h-9 shrink-0 rounded-md border px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                      fb.resolved
                        ? 'border-[#C6D1CA] bg-white text-[#4A5B69]'
                        : 'border-[#14532D] bg-[#F0F7F2] text-[#14532D]'
                    }`}
                  >
                    {fb.resolved ? 'Вернуть в работу' : 'Отметить обработанным'}
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Модальное окно подтверждения удаления книги (с гарантией сохранности броней и штрафов) */}
      {bookPendingDelete &&
        (() => {
          const linkedReservations = state.reservations.filter(
            (r) => r.bookId === bookPendingDelete.id
          );
          const linkedActiveCount = linkedReservations.filter(
            (r) => r.status === 'new' || r.status === 'approved' || r.status === 'waiting'
          ).length;
          const linkedFinesCount = linkedReservations.reduce(
            (sum, r) => sum + (r.fines?.length ?? 0),
            0
          );

          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#111D29]/60 p-4 backdrop-blur-[1px]"
              role="presentation"
              onClick={(e) => {
                if (e.target === e.currentTarget) setBookPendingDelete(null);
              }}
            >
              <dialog
                open
                aria-modal="true"
                aria-labelledby="confirm-delete-book-title"
                data-testid="confirm-delete-book-modal"
                className="a11y-surface relative m-0 w-full max-w-lg rounded-lg border border-[#DCE3DE] bg-white p-6 text-[#111D29] shadow-xl"
              >
                <div className="flex items-start justify-between gap-3 border-b border-[#DCE3DE] pb-3">
                  <div className="flex items-center gap-2 text-[#991B1B]">
                    <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <h3
                      id="confirm-delete-book-title"
                      className="font-display text-lg font-semibold text-[#111D29]"
                    >
                      Подтвердите удаление книги из каталога
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBookPendingDelete(null)}
                    aria-label="Закрыть окно подтверждения удаления"
                    className="inline-flex h-8 w-8 items-center justify-center rounded text-[#4A5B69] hover:bg-[#F0F4F1]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-4 space-y-3 text-sm text-[#2C3B47]">
                  <p>
                    Вы действительно хотите удалить издание{' '}
                    <strong className="text-[#111D29]">«{bookPendingDelete.title}»</strong> (
                    {bookPendingDelete.author})?
                  </p>

                  <div className="rounded-md border border-[#14532D]/25 bg-[#F0F7F2] p-3 text-xs text-[#14532D]">
                    <strong>Данные читателей сохранятся:</strong> все существующие бронирования,
                    выдачи, электронные талоны и начисленные штрафы по этой книге останутся в
                    системе и аналитике и <strong>не будут удалены</strong>.
                  </div>

                  {linkedReservations.length > 0 && (
                    <p className="rounded-md border border-[#B45309]/30 bg-[#FEF8EE] p-3 text-xs text-[#92400E]">
                      По этой книге найдено заявок: <strong>{linkedReservations.length}</strong> (в
                      том числе активных: <strong>{linkedActiveCount}</strong>), связанных штрафов:{' '}
                      <strong>{linkedFinesCount}</strong>. Вы сможете принять возврат и управлять
                      штрафами даже после удаления книги.
                    </p>
                  )}
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-[#EDF1EE] pt-4">
                  <button
                    type="button"
                    onClick={() => setBookPendingDelete(null)}
                    className="min-h-9 rounded-md border border-[#C6D1CA] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#2C3B47] hover:bg-[#F0F4F1]"
                  >
                    Отмена
                  </button>
                  {!bookPendingDelete.archived && (
                    <button
                      type="button"
                      onClick={() => {
                        onToggleBookArchived(bookPendingDelete.id);
                        setBookPendingDelete(null);
                      }}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[#14532D]/40 bg-[#F0F7F2] px-3.5 py-1.5 text-xs font-semibold text-[#14532D] hover:bg-[#E1EFE6]"
                    >
                      <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Снять с выдачи вместо удаления</span>
                    </button>
                  )}
                  <button
                    type="button"
                    data-primary="true"
                    data-testid="confirm-delete-book-submit"
                    onClick={() => {
                      onDeleteBook(bookPendingDelete.id);
                      setBookPendingDelete(null);
                    }}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-[#991B1B] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#7F1D1D]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Да, удалить книгу</span>
                  </button>
                </div>
              </dialog>
            </div>
          );
        })()}

      {/* Модальное окно очной выдачи книги без брони */}
      {walkInModalConfig.open && (
        <WalkInLoanModal
          state={state}
          initialBookId={walkInModalConfig.bookId}
          initialReaderCardId={walkInModalConfig.readerCardId}
          onClose={() => setWalkInModalConfig({ open: false })}
          onSubmitWalkIn={onIssueWalkInBooks}
        />
      )}
    </section>
  );
}
