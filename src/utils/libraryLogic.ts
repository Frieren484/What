/**
 * Модуль чистой бизнес-логики библиотеки ГАПОУ СО «БТМСХ».
 * Изолирован от React-компонентов для удобства модульного тестирования (node:test)
 * и переиспользования в различных программных модулях (ПМ.02).
 */

import {
  BOOK_CONDITION_LABELS,
  BOOK_COVER_POOL,
  BOOK_COVERS_BY_CATEGORY,
  BOOK_LOAN_RETURN_DAYS,
  BOOKING_PICKUP_DAYS,
  LIBRARY_BOOKING_DISCLAIMER,
  LIBRARY_CONTACTS,
  LIBRARY_PENALTIES,
  OVERDUE_DAILY_PENALTY_RUB,
  READER_DOCUMENT_LABELS,
  READER_ROLE_META,
} from '../data/seedData';
import {
  Book,
  BookCategory,
  BookCondition,
  BookStatus,
  CatalogSortOption,
  FeedbackMessage,
  FeedbackType,
  LibraryState,
  LoanType,
  NewsCategory,
  NewsItem,
  PenaltyReasonId,
  ReaderCard,
  ReaderDocumentType,
  ReaderRole,
  Reservation,
  ReservationFine,
  ReservationStatus,
} from '../types/library';

export const BOOK_CATEGORIES: BookCategory[] = [
  'Механизация и ремонт',
  'Сельское хозяйство и агрономия',
  'ИТ и программирование',
  'Художественная литература',
  'Фантастика и приключения',
  'История и мемуары',
  'Научно-популярная литература',
  'Детективы и классика',
];

export const NEWS_CATEGORIES: NewsCategory[] = ['Выставки', 'Поступления', 'Мероприятия'];

/** Учетные данные демонстрационного администратора CMS для защиты практики ПМ.02 */
export const DEMO_ADMIN_CREDENTIALS = {
  login: 'admin',
  password: 'btmsx2026',
} as const;

export interface CatalogFilterOptions {
  query: string;
  category: BookCategory | 'all';
  status: BookStatus | 'all';
  publisher?: string | 'all';
  onlyNewArrivals?: boolean;
  onlyBookshelf?: boolean;
  bookshelfIds?: string[];
  includeArchived?: boolean;
}

/**
 * Фильтрация электронного каталога по поисковой строке (название, автор, ISBN, специальность),
 * выбранной категории, статусу наличия, издательству, новинкам и «Книжной полке».
 * Снятые с выдачи книги (archived: true) скрыты по умолчанию.
 */
export function filterCatalogBooks(books: Book[], options: CatalogFilterOptions): Book[] {
  const normalizedQuery = options.query.trim().toLowerCase();
  const bookshelfSet = options.bookshelfIds ? new Set(options.bookshelfIds) : null;

  return books.filter((book) => {
    if (!options.includeArchived && book.archived) {
      return false;
    }

    if (options.category !== 'all' && book.category !== options.category) {
      return false;
    }

    if (options.status !== 'all' && book.status !== options.status) {
      return false;
    }

    if (options.publisher && options.publisher !== 'all' && book.publisher !== options.publisher) {
      return false;
    }

    if (options.onlyNewArrivals && !book.isNewArrival) {
      return false;
    }

    if (options.onlyBookshelf && (!bookshelfSet || !bookshelfSet.has(book.id))) {
      return false;
    }

    if (!normalizedQuery) {
      return true;
    }

    const haystack = [
      book.title,
      book.author,
      book.isbn,
      book.specialty,
      book.publisher,
      String(book.year),
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(normalizedQuery);
  });
}

/**
 * Подсчет количества изданий в каждом разделе тематического рубрикатора.
 */
export function getCategoryCounts(books: Book[]): Record<BookCategory, number> {
  const counts: Record<BookCategory, number> = {
    'Механизация и ремонт': 0,
    'Сельское хозяйство и агрономия': 0,
    'ИТ и программирование': 0,
    'Художественная литература': 0,
    'Фантастика и приключения': 0,
    'История и мемуары': 0,
    'Научно-популярная литература': 0,
    'Детективы и классика': 0,
  };
  for (const book of books) {
    counts[book.category] = (counts[book.category] ?? 0) + 1;
  }
  return counts;
}

/**
 * Возвращает список издательств каталога с количеством книг, отсортированный по убыванию числа изданий.
 */
export function getUniquePublishers(books: Book[]): Array<{ name: string; count: number }> {
  const map = new Map<string, number>();
  for (const book of books) {
    const pub = book.publisher.trim();
    if (!pub) continue;
    map.set(pub, (map.get(pub) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ru'));
}

/**
 * Сортировка отфильтрованного списка книг в электронном каталоге.
 */
export function sortCatalogBooks(books: Book[], sortBy: CatalogSortOption): Book[] {
  if (sortBy === 'default') return books;
  const copy = books.slice();
  if (sortBy === 'year_desc') {
    return copy.sort((a, b) => b.year - a.year || a.title.localeCompare(b.title, 'ru'));
  }
  if (sortBy === 'title_asc') {
    return copy.sort((a, b) => a.title.localeCompare(b.title, 'ru'));
  }
  if (sortBy === 'available_first') {
    return copy.sort(
      (a, b) =>
        Number(b.copiesAvailable > 0) - Number(a.copiesAvailable > 0) ||
        b.copiesAvailable - a.copiesAvailable ||
        a.title.localeCompare(b.title, 'ru')
    );
  }
  return copy;
}

/**
 * Выбирает случайную фотографическую обложку книги из профильного пула категории
 * (или общего пула обложек), стараясь не повторять текущую обложку при перегенерации.
 */
export function pickRandomBookCover(
  category: BookCategory,
  excludeUrl?: string,
  randomFn: () => number = Math.random
): string {
  const categoryPool = BOOK_COVERS_BY_CATEGORY[category] ?? BOOK_COVER_POOL;
  const filteredCategory = excludeUrl
    ? categoryPool.filter((url) => url !== excludeUrl)
    : categoryPool;
  const pool =
    filteredCategory.length > 0
      ? filteredCategory
      : BOOK_COVER_POOL.filter((url) => url !== excludeUrl);
  const safePool = pool.length > 0 ? pool : BOOK_COVER_POOL;
  const idx = Math.floor(Math.max(0, Math.min(0.999999, randomFn())) * safePool.length);
  return safePool[idx];
}

/**
 * Формирует готовую библиографическую ссылку по ГОСТ Р 7.0.100-2018
 * для вставки в список литературы отчета по практике, курсовой или ВКР.
 */
export function formatGostBookCitation(
  book: Pick<Book, 'author' | 'title' | 'publisher' | 'year' | 'pages' | 'isbn'>
): string {
  const authorClean = book.author.trim().replace(/\.$/, '');
  const titleClean = book.title.trim().replace(/\.$/, '');
  const parts = [`${authorClean}. ${titleClean}. – ${book.publisher.trim()}, ${book.year}.`];
  if (book.pages > 0) {
    parts.push(`– ${book.pages} с.`);
  }
  if (book.isbn.trim()) {
    parts.push(`– ISBN ${book.isbn.trim()}.`);
  }
  return parts.join(' ');
}

/**
 * Формирует нумерованный список использованных источников по ГОСТ Р 7.0.100-2018
 * в алфавитном порядке для всех книг на «Книжной полке» студента.
 */
export function formatBulkGostBibliography(books: Book[]): string {
  return books
    .slice()
    .sort((a, b) => a.author.localeCompare(b.author, 'ru') || a.title.localeCompare(b.title, 'ru'))
    .map((book, idx) => `${idx + 1}. ${formatGostBookCitation(book)}`)
    .join('\n');
}

/**
 * Поиск заявок студента для раздела «Мои заявки»:
 * - При пустом запросе показывает только заявки, созданные в этом браузере (приватность 152-ФЗ).
 * - При вводе номера талона (БР-2026-002 / ОЖ-2026-003) или учебной группы (ИП-41)
 *   возвращает соответствующие заявки.
 */
export function findStudentReservations(
  reservations: Reservation[],
  query: string,
  deviceReservationIds: string[] = []
): Reservation[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    if (deviceReservationIds.length === 0) return [];
    const idSet = new Set(deviceReservationIds);
    return reservations.filter((r) => idSet.has(r.id));
  }

  return reservations.filter((r) => {
    const ticketMatch = r.ticketCode.toLowerCase() === normalized || r.ticketCode.toLowerCase().includes(normalized);
    const groupMatch = r.studentGroup.toLowerCase() === normalized;
    return ticketMatch || groupMatch;
  });
}

export interface BookingInput {
  book: Book | undefined;
  studentName: string;
  studentGroup: string;
  contactInfo?: string;
  comment?: string;
  termsAccepted?: boolean;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

/**
 * Определяет, должна ли заявка на книгу попасть в лист ожидания (когда свободных экземпляров нет).
 */
export function isWaitlistBook(book: Pick<Book, 'copiesAvailable' | 'status'>): boolean {
  return book.copiesAvailable <= 0 || book.status === 'borrowed';
}

/**
 * Валидация заявки студента на бронирование книги или запись в лист ожидания.
 * Если copiesAvailable === 0, заявка разрешена (попадет в очередь status: 'waiting'),
 * при этом требуется контакт для обратной связи библиотекаря.
 */
export function validateBookingInput(input: BookingInput): ValidationResult {
  const errors: Record<string, string> = {};

  if (!input.book) {
    errors.book = 'Выбранное издание не найдено в каталоге.';
  }

  const waitlistMode = input.book ? isWaitlistBook(input.book) : false;

  const trimmedName = input.studentName.trim();
  if (!trimmedName) {
    errors.studentName = 'Укажите фамилию, имя и отчество студента.';
  } else if (trimmedName.length < 5 || trimmedName.split(/\s+/).length < 2) {
    errors.studentName = 'Введите как минимум фамилию и имя (например, Иванов Алексей).';
  }

  const trimmedGroup = input.studentGroup.trim();
  const groupPattern = /^[А-ЯЁA-Z]{1,4}-?\d{2,3}[А-ЯЁA-Z]?$/i;
  if (!trimmedGroup) {
    errors.studentGroup = 'Укажите номер учебной группы (например, ИП-41 или М-32).';
  } else if (!groupPattern.test(trimmedGroup)) {
    errors.studentGroup = 'Некорректный формат группы. Пример: ИП-41, М-32, АГ-21.';
  }

  const trimmedContact = (input.contactInfo ?? '').trim();
  if (waitlistMode) {
    if (trimmedContact.length < 5) {
      errors.contactInfo =
        'Укажите телефон или e-mail, чтобы библиотекарь мог сообщить о поступлении книги.';
    }
  } else if (trimmedContact && trimmedContact.length < 5) {
    errors.contactInfo = 'Укажите корректный номер телефона или e-mail.';
  }

  if (input.termsAccepted === false) {
    errors.termsAccepted =
      'Подтвердите ознакомление с 2-недельным сроком получения, отказом библиотеки от ответственности и тарифами штрафов.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Создает новую запись о бронировании (status: 'new') или заявке на ожидание (status: 'waiting'),
 * если copiesAvailable равен 0.
 */
export function createReservationRecord(
  existingReservations: Reservation[],
  book: Book,
  studentName: string,
  studentGroup: string,
  comment = '',
  isoDate = new Date().toISOString().slice(0, 10),
  contactInfo = ''
): Reservation {
  const nextNumber = existingReservations.length + 1;
  const padded = String(nextNumber).padStart(3, '0');
  const year = isoDate.slice(0, 4) || '2026';
  const waitlist = isWaitlistBook(book);

  return {
    id: `res-${Date.now()}-${nextNumber}`,
    ticketCode: `${waitlist ? 'ОЖ' : 'БР'}-${year}-${padded}`,
    bookId: book.id,
    bookTitle: book.title,
    studentName: studentName.trim(),
    studentGroup: studentGroup.trim().toUpperCase(),
    contactInfo: contactInfo.trim() || undefined,
    comment: comment.trim() || undefined,
    createdAt: isoDate,
    status: waitlist ? 'waiting' : 'new',
  };
}

/**
 * Регистрирует новую заявку в состоянии библиотеки:
 * - Если экземпляры есть (copiesAvailable > 0): создает заявку 'new' и сразу резервирует 1 экземпляр.
 * - Если copiesAvailable === 0: ставит студента в очередь ожидания ('waiting') без уменьшения счетчика ниже 0.
 */
export function submitReservationToState(
  state: LibraryState,
  bookId: string,
  studentName: string,
  studentGroup: string,
  comment = '',
  contactInfo = '',
  isoDate = new Date().toISOString().slice(0, 10)
): { nextState: LibraryState; reservation: Reservation } | null {
  const targetBook = state.books.find((b) => b.id === bookId);
  if (!targetBook || targetBook.archived) {
    return null;
  }

  const reservation = createReservationRecord(
    state.reservations,
    targetBook,
    studentName,
    studentGroup,
    comment,
    isoDate,
    contactInfo
  );

  const updatedBooks =
    reservation.status === 'new'
      ? state.books.map((book) => {
          if (book.id !== bookId) return book;
          const nextAvailable = Math.max(0, book.copiesAvailable - 1);
          return {
            ...book,
            copiesAvailable: nextAvailable,
            status: (nextAvailable === 0 ? 'borrowed' : 'available') as BookStatus,
          };
        })
      : state.books;

  return {
    reservation,
    nextState: {
      ...state,
      books: updatedBooks,
      reservations: [reservation, ...state.reservations],
    },
  };
}

/**
 * Возвращает список активных заявок в листе ожидания по конкретной книге в порядке очереди (FIFO).
 */
export function getWaitlistQueueForBook(
  reservations: Reservation[],
  bookId: string
): Reservation[] {
  return reservations
    .filter((r) => r.bookId === bookId && r.status === 'waiting')
    .slice()
    .reverse();
}

/**
 * Форматирует сумму в рублях с неразрывными пробелами между разрядами (например, «1 250 ₽»).
 */
export function formatRubles(amount: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(amount) ? amount : 0));
  return `${safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0')} ₽`;
}

/**
 * Вычисляет точную разницу в календарных днях (toIso - fromIso) в UTC без сдвига часовых поясов.
 */
export function diffIsoCalendarDays(fromIso: string, toIso: string): number {
  const parse = (iso: string): number | null => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
    if (!match) return null;
    return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  };
  const fromMs = parse(fromIso);
  const toMs = parse(toIso);
  if (fromMs === null || toMs === null) return 0;
  return Math.round((toMs - fromMs) / 86_400_000);
}

/**
 * Склонение слова «день» для русского языка (1 день, 2 дня, 5 дней).
 */
export function pluralizeDaysRu(count: number): string {
  const abs = Math.abs(Math.trunc(count));
  const mod100 = abs % 100;
  const mod10 = abs % 10;
  if (mod100 >= 11 && mod100 <= 14) return `${abs} дней`;
  if (mod10 === 1) return `${abs} день`;
  if (mod10 >= 2 && mod10 <= 4) return `${abs} дня`;
  return `${abs} дней`;
}

export interface ReservationCountdownInfo {
  kind: 'return' | 'pickup' | 'none';
  deadlineIso: string;
  daysRemaining: number;
  overdueDays: number;
  suggestedOverdueFineRub: number;
  urgency: 'ok' | 'soon' | 'overdue' | 'neutral';
  label: string;
}

/**
 * Возвращает крайнюю дату сдачи (для выданной книги) или получения (для новой брони).
 */
export function getReservationDeadlineIso(reservation: Reservation): string {
  if (reservation.status === 'approved') {
    if (reservation.dueDate) return reservation.dueDate;
    return computePickupDeadline(reservation.issuedAt ?? reservation.createdAt, BOOK_LOAN_RETURN_DAYS);
  }
  if (reservation.dueDate && reservation.status === 'returned') {
    return reservation.dueDate;
  }
  return computePickupDeadline(reservation.createdAt, BOOKING_PICKUP_DAYS);
}

/**
 * Рассчитывает оставшееся время на сдачу выданной книги или получение книги по талону,
 * а также количество дней просрочки и рекомендуемый размер пени (25 ₽ / день).
 */
export function computeReservationTimeRemaining(
  reservation: Reservation,
  referenceDateIso = new Date().toISOString().slice(0, 10)
): ReservationCountdownInfo {
  const deadlineIso = getReservationDeadlineIso(reservation);

  if (reservation.status === 'approved') {
    const daysRemaining = diffIsoCalendarDays(referenceDateIso, deadlineIso);
    if (daysRemaining < 0) {
      const overdueDays = Math.abs(daysRemaining);
      return {
        kind: 'return',
        deadlineIso,
        daysRemaining,
        overdueDays,
        suggestedOverdueFineRub: overdueDays * OVERDUE_DAILY_PENALTY_RUB,
        urgency: 'overdue',
        label: `Просрочка сдачи: ${pluralizeDaysRu(overdueDays)}`,
      };
    }
    if (daysRemaining === 0) {
      return {
        kind: 'return',
        deadlineIso,
        daysRemaining: 0,
        overdueDays: 0,
        suggestedOverdueFineRub: 0,
        urgency: 'soon',
        label: 'Сдача сегодня',
      };
    }
    return {
      kind: 'return',
      deadlineIso,
      daysRemaining,
      overdueDays: 0,
      suggestedOverdueFineRub: 0,
      urgency: daysRemaining <= 3 ? 'soon' : 'ok',
      label: `Осталось на сдачу: ${pluralizeDaysRu(daysRemaining)}`,
    };
  }

  if (reservation.status === 'new') {
    const daysRemaining = diffIsoCalendarDays(referenceDateIso, deadlineIso);
    if (daysRemaining < 0) {
      const overdueDays = Math.abs(daysRemaining);
      return {
        kind: 'pickup',
        deadlineIso,
        daysRemaining,
        overdueDays,
        suggestedOverdueFineRub: 100,
        urgency: 'overdue',
        label: `Просрочен срок получения на ${pluralizeDaysRu(overdueDays)}`,
      };
    }
    if (daysRemaining === 0) {
      return {
        kind: 'pickup',
        deadlineIso,
        daysRemaining: 0,
        overdueDays: 0,
        suggestedOverdueFineRub: 0,
        urgency: 'soon',
        label: 'Последний день получения по талону',
      };
    }
    return {
      kind: 'pickup',
      deadlineIso,
      daysRemaining,
      overdueDays: 0,
      suggestedOverdueFineRub: 0,
      urgency: daysRemaining <= 3 ? 'soon' : 'ok',
      label: `На получение по талону: ${pluralizeDaysRu(daysRemaining)}`,
    };
  }

  return {
    kind: 'none',
    deadlineIso,
    daysRemaining: 0,
    overdueDays: 0,
    suggestedOverdueFineRub: 0,
    urgency: 'neutral',
    label: reservation.status === 'waiting' ? 'В очереди ожидания' : 'Заявка закрыта',
  };
}

/**
 * Возвращает справочник причины штрафа по ее идентификатору.
 */
export function getPenaltyReasonDefinition(reasonId: PenaltyReasonId) {
  return LIBRARY_PENALTIES.find((p) => p.id === reasonId) ?? LIBRARY_PENALTIES[0];
}

/**
 * Рассчитывает рекомендуемую стоимость штрафа в рублях по выбранной причине
 * (для просрочки возврата — 25 ₽ × количество дней).
 */
export function calculatePenaltyAmount(reasonId: PenaltyReasonId, daysOverdue = 1): number {
  const def = getPenaltyReasonDefinition(reasonId);
  if (def.perDay) {
    const safeDays = Math.max(1, Math.round(Number.isFinite(daysOverdue) ? daysOverdue : 1));
    return def.baseAmountRub * safeDays;
  }
  return def.baseAmountRub;
}

export interface AddFineInput {
  reasonId: PenaltyReasonId;
  amountRub?: number;
  daysOverdue?: number;
  note?: string;
  issuedAt?: string;
}

/** Причины штрафов, которые библиотекарь может выбрать вручную для выданной/возвращённой книги */
export const MANUAL_PENALTY_IDS: readonly PenaltyReasonId[] = [
  'lost-ticket',
  'damaged-book',
  'lost-book',
  'third-party',
] as const;

export interface ManualFineAvailability {
  allowed: boolean;
  badge?: string;
  reason?: string;
  fixedAmount?: boolean;
  minAmountRub: number;
}

/**
 * Определяет, можно ли выписывать штраф по данной заявке:
 * штраф разрешен ТОЛЬКО после того, как студент получил книгу на руки
 * (статус 'approved' — книга выдана, или 'returned' — книга возвращена).
 * Для неполученных броней ('new'), листа ожидания ('waiting') и отклонённых заявок ('rejected')
 * выписка штрафа запрещена.
 */
export function canIssueFineForReservation(
  reservation: Pick<Reservation, 'status'>
): boolean {
  return reservation.status === 'approved' || reservation.status === 'returned';
}

/**
 * Проверяет применимость каждого вида штрафа для конкретной заявки с учётом логических правил:
 * - «Просрочка возврата» рассчитывается и обновляется системой автоматически (вручную не дублируется);
 * - «Неявка за бронью» неприменима, так как книга уже получена студентом;
 * - «Утеря книги» неприменима для уже возвращённой книги ('returned');
 * - «Порча издания» и «Утеря книги» взаимоисключающие (нельзя выписать оба за одну книгу);
 * - Каждый ручной штраф можно выписать не более 1 раза по одной заявке (защита от дублей).
 */
export function getManualFineAvailability(
  reservation: Reservation,
  selectedInForm: PenaltyReasonId[] = [],
  referenceDateIso = new Date().toISOString().slice(0, 10)
): Record<PenaltyReasonId, ManualFineAvailability> {
  const existingReasons = new Set((reservation.fines ?? []).map((f) => f.reasonId));
  const selectedSet = new Set(selectedInForm);
  const canFine = canIssueFineForReservation(reservation);
  const countdown = computeReservationTimeRemaining(reservation, referenceDateIso);

  const hasLostBook = existingReasons.has('lost-book') || selectedSet.has('lost-book');
  const hasDamagedBook = existingReasons.has('damaged-book') || selectedSet.has('damaged-book');

  const result = {} as Record<PenaltyReasonId, ManualFineAvailability>;

  for (const def of LIBRARY_PENALTIES) {
    if (!canFine) {
      result[def.id] = {
        allowed: false,
        badge: 'Книга не выдана',
        reason: 'Штрафы доступны только после выдачи книги студенту.',
        minAmountRub: def.baseAmountRub,
      };
      continue;
    }

    if (def.id === 'overdue-book') {
      result[def.id] = {
        allowed: false,
        badge: 'Авторасчёт',
        reason:
          reservation.overdueWaived
            ? 'Автоматическая просрочка списана библиотекарем.'
            : reservation.status === 'approved' && countdown.overdueDays > 0
              ? `Начисляется автоматически (${OVERDUE_DAILY_PENALTY_RUB} ₽ × ${countdown.overdueDays} дн. = ${formatRubles(countdown.suggestedOverdueFineRub)}).`
              : 'Рассчитывается системой автоматически при нарушении срока сдачи.',
        minAmountRub: OVERDUE_DAILY_PENALTY_RUB,
      };
      continue;
    }

    if (def.id === 'no-show') {
      result[def.id] = {
        allowed: false,
        badge: 'Неприменимо',
        reason: 'Студент уже получил книгу на руки — штраф за неявку не применяется.',
        fixedAmount: true,
        minAmountRub: def.baseAmountRub,
      };
      continue;
    }

    if (existingReasons.has(def.id)) {
      result[def.id] = {
        allowed: false,
        badge: 'Уже начислен',
        reason: 'Этот вид штрафа уже начислен по данной заявке.',
        fixedAmount: def.id === 'lost-ticket' || def.id === 'third-party',
        minAmountRub: def.baseAmountRub,
      };
      continue;
    }

    if (def.id === 'lost-book') {
      if (reservation.status === 'returned') {
        result[def.id] = {
          allowed: false,
          badge: 'Книга возвращена',
          reason: 'Книга уже сдана в фонд — штраф за утерю не применяется.',
          minAmountRub: def.baseAmountRub,
        };
        continue;
      }
      if (hasDamagedBook && !selectedSet.has('lost-book')) {
        result[def.id] = {
          allowed: false,
          badge: 'Несовместимо',
          reason: 'Нельзя начислить утерю одновременно с порчей той же книги.',
          minAmountRub: def.baseAmountRub,
        };
        continue;
      }
      result[def.id] = {
        allowed: true,
        minAmountRub: def.baseAmountRub,
      };
      continue;
    }

    if (def.id === 'damaged-book') {
      if (hasLostBook && !selectedSet.has('damaged-book')) {
        result[def.id] = {
          allowed: false,
          badge: 'Несовместимо',
          reason: 'Книга отмечена утерянной — штраф за порчу не применяется.',
          minAmountRub: def.baseAmountRub,
        };
        continue;
      }
      result[def.id] = {
        allowed: true,
        minAmountRub: def.baseAmountRub,
      };
      continue;
    }

    // lost-ticket и third-party — фиксированный тариф, макс. 1 раз на заявку
    result[def.id] = {
      allowed: true,
      fixedAmount: true,
      minAmountRub: def.baseAmountRub,
    };
  }

  return result;
}

/**
 * Автоматически рассчитывает и синхронизирует единственный штраф за просрочку возврата
 * (25 ₽ / день) для всех выданных книг ('approved'), у которых истёк срок сдачи.
 * Гарантирует отсутствие дублей, остановку начисления при утере или списании,
 * и точное обновление суммы при изменении даты.
 */
export function syncAutoOverdueFines(
  state: LibraryState,
  referenceDateIso = new Date().toISOString().slice(0, 10)
): LibraryState {
  let changed = false;

  const nextReservations = state.reservations.map((res) => {
    if (res.status !== 'approved' || res.overdueWaived) {
      return res;
    }

    const currentFines = res.fines ?? [];
    // Если книга уже оформлена как утерянная, пеня за просрочку больше не растёт
    if (currentFines.some((f) => f.reasonId === 'lost-book')) {
      return res;
    }

    const countdown = computeReservationTimeRemaining(res, referenceDateIso);
    if (countdown.overdueDays <= 0) {
      return res;
    }

    const overdueDays = countdown.overdueDays;
    const expectedAmount = overdueDays * OVERDUE_DAILY_PENALTY_RUB;
    const expectedNote = `Авторасчёт: ${OVERDUE_DAILY_PENALTY_RUB} ₽ × ${overdueDays} дн. (обновляется ежедневно до возврата книги)`;

    const existingOverdueFines = currentFines.filter((f) => f.reasonId === 'overdue-book');
    const paidOverdue = existingOverdueFines.find((f) => f.paid);
    if (paidOverdue) {
      // Если студент уже оплатил просрочку, не начисляем дубликат поверх оплаченного
      return res;
    }

    const def = getPenaltyReasonDefinition('overdue-book');
    const unpaidOverdue = existingOverdueFines[0];

    if (
      unpaidOverdue &&
      existingOverdueFines.length === 1 &&
      unpaidOverdue.daysOverdue === overdueDays &&
      unpaidOverdue.amountRub === expectedAmount &&
      unpaidOverdue.autoCalculated === true
    ) {
      return res;
    }

    changed = true;
    const otherFines = currentFines.filter((f) => f.reasonId !== 'overdue-book');
    const syncedFine: ReservationFine = {
      id: unpaidOverdue?.id ?? `fine-auto-overdue-${res.id}`,
      reasonId: 'overdue-book',
      reasonLabel: def.violation,
      amountRub: expectedAmount,
      daysOverdue: overdueDays,
      note: expectedNote,
      issuedAt: unpaidOverdue?.issuedAt ?? referenceDateIso,
      paid: false,
      autoCalculated: true,
    };

    return {
      ...res,
      fines: [syncedFine, ...otherFines],
    };
  });

  if (!changed) return state;
  return {
    ...state,
    reservations: nextReservations,
  };
}

/**
 * Возобновляет автоматический расчёт просрочки, если ранее он был списан библиотекарем.
 */
export function restoreAutoOverdueForReservation(
  state: LibraryState,
  reservationId: string,
  referenceDateIso = new Date().toISOString().slice(0, 10)
): LibraryState {
  const cleared: LibraryState = {
    ...state,
    reservations: state.reservations.map((res) =>
      res.id === reservationId ? { ...res, overdueWaived: false } : res
    ),
  };
  return syncAutoOverdueFines(cleared, referenceDateIso);
}

function buildReservationFineRecord(input: AddFineInput, indexOffset = 0): ReservationFine {
  const def = getPenaltyReasonDefinition(input.reasonId);
  const isFixed = input.reasonId === 'lost-ticket' || input.reasonId === 'third-party';
  const days = def.perDay ? Math.max(1, Math.round(input.daysOverdue ?? 1)) : undefined;

  let computedAmount: number;
  if (isFixed) {
    computedAmount = def.baseAmountRub;
  } else if (input.amountRub !== undefined && Number.isFinite(input.amountRub) && input.amountRub > 0) {
    computedAmount = Math.max(def.baseAmountRub, Math.round(input.amountRub));
  } else {
    computedAmount = calculatePenaltyAmount(input.reasonId, days ?? 1);
  }

  return {
    id: `fine-${Date.now()}-${indexOffset}-${Math.floor(Math.random() * 10000)}`,
    reasonId: input.reasonId,
    reasonLabel: def.violation,
    amountRub: computedAmount,
    daysOverdue: days,
    note: input.note?.trim() || undefined,
    issuedAt: input.issuedAt ?? new Date().toISOString().slice(0, 10),
    paid: false,
  };
}

/**
 * Начисляет один или несколько ручных штрафов конкретной заявке в панели администратора CMS.
 * Соблюдает все логические ограничения:
 * - запрет для неполученных книг ('new', 'waiting', 'rejected');
 * - запрет ручного дублирования 'overdue-book' (считается автоматически) и 'no-show';
 * - запрет 'lost-book' для возвращённых книг;
 * - запрет дублей одного и того же вида штрафа и взаимоисключение 'damaged-book' / 'lost-book'.
 */
export function addFinesToReservation(
  state: LibraryState,
  reservationId: string,
  inputs: AddFineInput[]
): LibraryState {
  if (inputs.length === 0) return state;
  const target = state.reservations.find((r) => r.id === reservationId);
  if (!target || !canIssueFineForReservation(target)) return state;

  const acceptedRecords: ReservationFine[] = [];
  const acceptedReasons: PenaltyReasonId[] = [];

  for (let idx = 0; idx < inputs.length; idx += 1) {
    const input = inputs[idx];
    const availability = getManualFineAvailability(target, acceptedReasons);
    const rule = availability[input.reasonId];
    if (!rule?.allowed || acceptedReasons.includes(input.reasonId)) {
      continue;
    }
    acceptedReasons.push(input.reasonId);
    acceptedRecords.push(buildReservationFineRecord(input, idx));
  }

  if (acceptedRecords.length === 0) return state;

  const hasNewLostBook = acceptedReasons.includes('lost-book');

  return {
    ...state,
    reservations: state.reservations.map((res) => {
      if (res.id !== reservationId) return res;
      const existing = (res.fines ?? []).map((fine) =>
        hasNewLostBook && fine.reasonId === 'overdue-book' && !fine.paid
          ? {
              ...fine,
              note: `Зафиксировано при оформлении утери книги (${OVERDUE_DAILY_PENALTY_RUB} ₽ × ${fine.daysOverdue ?? 1} дн.)`,
            }
          : fine
      );
      return {
        ...res,
        fines: [...acceptedRecords, ...existing],
      };
    }),
  };
}

/**
 * Начисляет один ручной штраф конкретной заявке в панели администратора CMS
 * (обертка над addFinesToReservation со всеми логическими проверками).
 */
export function addFineToReservation(
  state: LibraryState,
  reservationId: string,
  input: AddFineInput
): LibraryState {
  return addFinesToReservation(state, reservationId, [input]);
}

/**
 * Переключает статус оплаты начисленного штрафа (оплачен / к оплате).
 */
export function toggleReservationFinePaid(
  state: LibraryState,
  reservationId: string,
  fineId: string
): LibraryState {
  return {
    ...state,
    reservations: state.reservations.map((res) => {
      if (res.id !== reservationId || !res.fines) return res;
      return {
        ...res,
        fines: res.fines.map((fine) =>
          fine.id === fineId ? { ...fine, paid: !fine.paid } : fine
        ),
      };
    }),
  };
}

/**
 * Удаляет (списывает) штраф у заявки.
 * Если списан автоматический штраф за просрочку, устанавливает флаг overdueWaived,
 * чтобы система не начислила его повторно автоматически.
 */
export function removeReservationFine(
  state: LibraryState,
  reservationId: string,
  fineId: string
): LibraryState {
  return {
    ...state,
    reservations: state.reservations.map((res) => {
      if (res.id !== reservationId || !res.fines) return res;
      const targetFine = res.fines.find((f) => f.id === fineId);
      if (!targetFine) return res;
      return {
        ...res,
        overdueWaived: targetFine.reasonId === 'overdue-book' ? true : res.overdueWaived,
        fines: res.fines.filter((fine) => fine.id !== fineId),
      };
    }),
  };
}

/**
 * Переключает флаг снятия книги с выдачи (archived: true — скрыта из публичного каталога,
 * но остаётся на складе фонда; все существующие заявки и штрафы сохраняются).
 */
export function toggleBookArchived(state: LibraryState, bookId: string): LibraryState {
  return {
    ...state,
    books: state.books.map((book) =>
      book.id === bookId ? { ...book, archived: !book.archived } : book
    ),
  };
}

/**
 * Корректирует общее количество экземпляров книги на складе фонда (+delta / -delta).
 * Не позволяет уменьшить общий остаток ниже числа экземпляров, уже выданных или забронированных.
 */
export function adjustBookStock(
  state: LibraryState,
  bookId: string,
  deltaTotal: number
): LibraryState {
  const safeDelta = Math.trunc(deltaTotal);
  if (!safeDelta) return state;

  return {
    ...state,
    books: state.books.map((book) => {
      if (book.id !== bookId) return book;
      const borrowedCopies = Math.max(0, book.copiesTotal - book.copiesAvailable);
      const minAllowedTotal = Math.max(1, borrowedCopies);
      const nextTotal = Math.max(minAllowedTotal, Math.min(999, book.copiesTotal + safeDelta));
      const nextAvailable = Math.max(0, nextTotal - borrowedCopies);
      return {
        ...book,
        copiesTotal: nextTotal,
        copiesAvailable: nextAvailable,
        status: (nextAvailable > 0 ? 'available' : 'borrowed') as BookStatus,
      };
    }),
  };
}

/**
 * Удаляет книгу из каталога с полным сохранением всех связанных заявок на бронирование,
 * выдач, талонов, штрафов и статистики в аналитике.
 */
export function deleteBookPreservingRecords(state: LibraryState, bookId: string): LibraryState {
  return {
    ...state,
    books: state.books.filter((book) => book.id !== bookId),
  };
}

/**
 * Обновляет статус заявки администратором с корректным пересчетом экземпляров:
 * - 'new' -> 'approved': книга уже была зарезервирована при подаче заявки; фиксируется срок сдачи (+14 дн.);
 * - 'new' -> 'rejected': освобождает зарезервированный экземпляр (+1);
 * - 'waiting' -> 'approved' или 'new': переводит читателя из очереди и списывает 1 доступный экземпляр;
 * - 'approved' -> 'returned': фиксирует итоговую просрочку на дату возврата, возвращает экземпляр в фонд (+1).
 */
export function applyReservationStatusTransition(
  state: LibraryState,
  reservationId: string,
  nextStatus: ReservationStatus,
  actionIsoDate = new Date().toISOString().slice(0, 10)
): LibraryState {
  // Перед возвратом синхронизируем просрочку на дату возврата, чтобы зафиксировать точное число дней
  const syncedState =
    nextStatus === 'returned' ? syncAutoOverdueFines(state, actionIsoDate) : state;

  const targetReservation = syncedState.reservations.find((r) => r.id === reservationId);
  if (!targetReservation || targetReservation.status === nextStatus) {
    return syncedState;
  }

  const prevStatus = targetReservation.status;
  const targetBook = syncedState.books.find((b) => b.id === targetReservation.bookId);

  // Нельзя выдать или перевести в бронь из листа ожидания, если в фонде все еще 0 экземпляров
  if (
    prevStatus === 'waiting' &&
    (nextStatus === 'approved' || nextStatus === 'new') &&
    (!targetBook || targetBook.copiesAvailable <= 0)
  ) {
    return syncedState;
  }

  const updatedReservations = syncedState.reservations.map((r) => {
    if (r.id !== reservationId) return r;
    if (nextStatus === 'approved') {
      const issuedAt = r.issuedAt ?? actionIsoDate;
      const dueDate = r.dueDate ?? computePickupDeadline(issuedAt, BOOK_LOAN_RETURN_DAYS);
      return { ...r, status: nextStatus, issuedAt, dueDate };
    }
    if (nextStatus === 'returned') {
      const frozenFines = (r.fines ?? []).map((fine) =>
        fine.reasonId === 'overdue-book' && fine.autoCalculated
          ? {
              ...fine,
              note: `Зафиксировано при возврате книги ${formatRussianDate(actionIsoDate)} (${OVERDUE_DAILY_PENALTY_RUB} ₽ × ${fine.daysOverdue ?? 1} дн.)`,
            }
          : fine
      );
      return {
        ...r,
        status: nextStatus,
        returnedAt: actionIsoDate,
        fines: frozenFines,
      };
    }
    return { ...r, status: nextStatus };
  });

  let deltaCopies = 0;
  if (prevStatus === 'waiting' && (nextStatus === 'approved' || nextStatus === 'new')) {
    deltaCopies = -1;
  } else if (prevStatus === 'new' && nextStatus === 'rejected') {
    deltaCopies = 1;
  } else if (prevStatus === 'approved' && nextStatus === 'returned') {
    deltaCopies = 1;
  }

  const updatedBooks =
    deltaCopies === 0
      ? syncedState.books
      : syncedState.books.map((book) => {
          if (book.id !== targetReservation.bookId) return book;
          const nextAvailable = Math.min(
            book.copiesTotal,
            Math.max(0, book.copiesAvailable + deltaCopies)
          );
          return {
            ...book,
            copiesAvailable: nextAvailable,
            status: (nextAvailable > 0 ? 'available' : 'borrowed') as BookStatus,
          };
        });

  return {
    ...syncedState,
    books: updatedBooks,
    reservations: updatedReservations,
  };
}

export interface FeedbackInput {
  type: FeedbackType;
  senderName: string;
  senderGroupOrRole: string;
  contactEmail: string;
  subject: string;
  message: string;
}

/**
 * Валидация формы обратной связи (вопрос библиотекарю или заявка на закупку книги).
 */
export function validateFeedbackInput(input: FeedbackInput): ValidationResult {
  const errors: Record<string, string> = {};

  if (input.senderName.trim().length < 3) {
    errors.senderName = 'Укажите ваше имя и фамилию.';
  }

  if (input.senderGroupOrRole.trim().length < 2) {
    errors.senderGroupOrRole = 'Укажите группу или должность (например, ИП-41 или Преподаватель).';
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(input.contactEmail.trim())) {
    errors.contactEmail = 'Введите корректный адрес электронной почты для ответа.';
  }

  if (input.subject.trim().length < 4) {
    errors.subject = 'Укажите тему обращения или название нужной книги.';
  }

  if (input.message.trim().length < 10) {
    errors.message = 'Опишите ваш вопрос или укажите автора/издательство (не менее 10 символов).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function createFeedbackRecord(
  input: FeedbackInput,
  isoDate = new Date().toISOString().slice(0, 10)
): FeedbackMessage {
  return {
    id: `fb-${Date.now()}`,
    type: input.type,
    senderName: input.senderName.trim(),
    senderGroupOrRole: input.senderGroupOrRole.trim(),
    contactEmail: input.contactEmail.trim(),
    subject: input.subject.trim(),
    message: input.message.trim(),
    createdAt: isoDate,
    resolved: false,
  };
}

export interface BookFormInput {
  title: string;
  author: string;
  category: BookCategory;
  specialty: string;
  year: number;
  publisher: string;
  isbn: string;
  pages: number;
  bbk: string;
  shelfLocation: string;
  status: BookStatus;
  isNewArrival: boolean;
  description: string;
  copiesTotal: number;
  coverUrl?: string;
}

/**
 * Валидация карточки книги в CMS-панели администратора.
 */
export function validateBookForm(input: BookFormInput): ValidationResult {
  const errors: Record<string, string> = {};

  if (input.title.trim().length < 3) {
    errors.title = 'Введите название издания (минимум 3 символа).';
  }
  if (input.author.trim().length < 3) {
    errors.author = 'Укажите автора или составителя.';
  }
  if (!Number.isFinite(input.year) || input.year < 1950 || input.year > 2030) {
    errors.year = 'Укажите корректный год издания (1950–2030).';
  }
  if (input.publisher.trim().length < 2) {
    errors.publisher = 'Укажите издательство.';
  }
  if (!Number.isFinite(input.copiesTotal) || input.copiesTotal < 1) {
    errors.copiesTotal = 'Количество экземпляров должно быть не меньше 1.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Проверка учетных данных администратора CMS.
 */
export function verifyAdminCredentials(login: string, password: string): boolean {
  return (
    login.trim() === DEMO_ADMIN_CREDENTIALS.login &&
    password === DEMO_ADMIN_CREDENTIALS.password
  );
}

/**
 * Форматирование даты ISO (YYYY-MM-DD) в читаемый русский формат (например, «20 ноября 2026»).
 */
export function formatRussianDate(isoDate: string): string {
  const months = [
    'января',
    'февраля',
    'марта',
    'апреля',
    'мая',
    'июня',
    'июля',
    'августа',
    'сентября',
    'октября',
    'ноября',
    'декабря',
  ];
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = parts[0];
  const monthIndex = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (monthIndex < 0 || monthIndex > 11 || !Number.isFinite(day)) return isoDate;
  return `${day} ${months[monthIndex]} ${year}`;
}

/**
 * Подсчет сводной статистики библиотеки для отображения в интерфейсе и CMS.
 */
export function computeLibraryMetrics(state: LibraryState) {
  const totalTitles = state.books.length;
  const availableTitles = state.books.filter((b) => b.status === 'available').length;
  const totalCopies = state.books.reduce((acc, b) => acc + b.copiesTotal, 0);
  const pendingReservations = state.reservations.filter((r) => r.status === 'new').length;
  const waitingReservations = state.reservations.filter((r) => r.status === 'waiting').length;
  const unreadFeedback = state.feedback.filter((f) => !f.resolved).length;

  return {
    totalTitles,
    availableTitles,
    totalCopies,
    pendingReservations,
    waitingReservations,
    unreadFeedback,
  };
}

export function createNewsRecord(
  title: string,
  category: NewsCategory,
  summary: string,
  content: string,
  isoDate = new Date().toISOString().slice(0, 10)
): NewsItem {
  return {
    id: `news-${Date.now()}`,
    title: title.trim(),
    category,
    date: isoDate,
    summary: summary.trim(),
    content: content.trim(),
  };
}

export interface CategoryAnalyticsItem {
  category: BookCategory;
  titlesCount: number;
  copiesTotal: number;
  copiesAvailable: number;
  copiesBorrowed: number;
  utilizationPct: number;
  bookingsCount: number;
}

export interface ReservationStatusAnalyticsItem {
  status: ReservationStatus;
  label: string;
  count: number;
  sharePct: number;
}

export interface BookDemandItem {
  bookId: string;
  title: string;
  author: string;
  category: BookCategory;
  copiesTotal: number;
  copiesAvailable: number;
  totalRequests: number;
  waitlistCount: number;
  activeIssuedCount: number;
}

export interface GroupActivityItem {
  group: string;
  totalRequests: number;
  activeCount: number;
  waitlistCount: number;
}

export interface PublicationEraItem {
  id: 'fresh' | 'recent' | 'older';
  label: string;
  titlesCount: number;
  sharePct: number;
}

export interface FineReasonAnalyticsItem {
  reasonId: PenaltyReasonId;
  violation: string;
  shortLabel: string;
  tariffDisplay: string;
  baseAmountRub: number;
  count: number;
  totalAmountRub: number;
  unpaidAmountRub: number;
  paidAmountRub: number;
  sharePct: number;
}

export interface FineLedgerItem {
  fineId: string;
  reservationId: string;
  ticketCode: string;
  studentName: string;
  studentGroup: string;
  bookTitle: string;
  reasonId: PenaltyReasonId;
  reasonLabel: string;
  amountRub: number;
  daysOverdue?: number;
  note?: string;
  issuedAt: string;
  paid: boolean;
}

export interface FinesAnalyticsSummary {
  totalFinesCount: number;
  unpaidFinesCount: number;
  paidFinesCount: number;
  totalAmountRub: number;
  unpaidAmountRub: number;
  paidAmountRub: number;
  overdueActiveLoansCount: number;
  potentialOverdueAccrualRub: number;
  byReason: FineReasonAnalyticsItem[];
  ledger: FineLedgerItem[];
}

export interface CmsAnalyticsReport {
  summary: {
    totalTitles: number;
    availableTitles: number;
    borrowedTitles: number;
    totalCopies: number;
    availableCopies: number;
    borrowedCopies: number;
    fundUtilizationPct: number;
    newArrivalsCount: number;
    freshFundPct: number;
    totalReservations: number;
    activeLoansCount: number;
    pendingBookingsCount: number;
    waitlistCount: number;
    totalFeedback: number;
    unresolvedFeedback: number;
    purchaseRequestsCount: number;
    totalNews: number;
    totalFinesCount: number;
    totalFinesAmountRub: number;
    unpaidFinesAmountRub: number;
    paidFinesAmountRub: number;
  };
  categoryBreakdown: CategoryAnalyticsItem[];
  reservationBreakdown: ReservationStatusAnalyticsItem[];
  topRequestedBooks: BookDemandItem[];
  deficitBooks: BookDemandItem[];
  groupActivity: GroupActivityItem[];
  publicationEras: PublicationEraItem[];
  finesAnalytics: FinesAnalyticsSummary;
}

const RESERVATION_ANALYTICS_ORDER: Array<{ status: ReservationStatus; label: string }> = [
  { status: 'new', label: 'Новые брони' },
  { status: 'approved', label: 'Выдано на руки' },
  { status: 'waiting', label: 'Лист ожидания' },
  { status: 'returned', label: 'Возвращено' },
  { status: 'rejected', label: 'Отклонено / снято' },
];

/**
 * Рассчитывает полную аналитическую сводку для вкладки «Аналитика» в панели CMS:
 * загруженность фонда, распределение по разделам, структуру заявок и очередей,
 * дефицитные издания (требующие докомплектования), активность учебных групп,
 * обновляемость фонда по годам и полную сводку штрафов с общей стоимостью в рублях.
 */
export function computeCmsAnalytics(
  state: LibraryState,
  referenceYear = 2026,
  referenceDateIso = new Date().toISOString().slice(0, 10)
): CmsAnalyticsReport {
  const totalTitles = state.books.length;
  const availableTitles = state.books.filter((b) => b.status === 'available').length;
  const borrowedTitles = totalTitles - availableTitles;
  const totalCopies = state.books.reduce((sum, b) => sum + Math.max(0, b.copiesTotal), 0);
  const availableCopies = state.books.reduce(
    (sum, b) => sum + Math.min(Math.max(0, b.copiesAvailable), Math.max(0, b.copiesTotal)),
    0
  );
  const borrowedCopies = Math.max(0, totalCopies - availableCopies);
  const fundUtilizationPct =
    totalCopies > 0 ? Math.round((borrowedCopies / totalCopies) * 100) : 0;
  const newArrivalsCount = state.books.filter((b) => b.isNewArrival).length;

  // Индекс свежих изданий (за последние 5 лет — норматив аккредитации СПО)
  const freshCutoff = referenceYear - 4; // 2022..2026
  const freshTitlesCount = state.books.filter((b) => b.year >= freshCutoff).length;
  const freshFundPct = totalTitles > 0 ? Math.round((freshTitlesCount / totalTitles) * 100) : 0;

  // Группировка заявок по книгам
  const requestsByBook = new Map<
    string,
    { total: number; waitlist: number; activeIssued: number }
  >();
  for (const res of state.reservations) {
    const entry = requestsByBook.get(res.bookId) ?? { total: 0, waitlist: 0, activeIssued: 0 };
    entry.total += 1;
    if (res.status === 'waiting') entry.waitlist += 1;
    if (res.status === 'approved' || res.status === 'new') entry.activeIssued += 1;
    requestsByBook.set(res.bookId, entry);
  }

  // Распределение фонда по категориям
  const categoryBreakdown: CategoryAnalyticsItem[] = BOOK_CATEGORIES.map((category) => {
    const catBooks = state.books.filter((b) => b.category === category);
    const catCopiesTotal = catBooks.reduce((s, b) => s + Math.max(0, b.copiesTotal), 0);
    const catCopiesAvail = catBooks.reduce(
      (s, b) => s + Math.min(Math.max(0, b.copiesAvailable), Math.max(0, b.copiesTotal)),
      0
    );
    const catCopiesBorrowed = Math.max(0, catCopiesTotal - catCopiesAvail);
    const bookingsCount = catBooks.reduce(
      (s, b) => s + (requestsByBook.get(b.id)?.total ?? 0),
      0
    );
    return {
      category,
      titlesCount: catBooks.length,
      copiesTotal: catCopiesTotal,
      copiesAvailable: catCopiesAvail,
      copiesBorrowed: catCopiesBorrowed,
      utilizationPct:
        catCopiesTotal > 0 ? Math.round((catCopiesBorrowed / catCopiesTotal) * 100) : 0,
      bookingsCount,
    };
  });

  // Структура заявок по статусам
  const totalReservations = state.reservations.length;
  const reservationBreakdown: ReservationStatusAnalyticsItem[] = RESERVATION_ANALYTICS_ORDER.map(
    ({ status, label }) => {
      const count = state.reservations.filter((r) => r.status === status).length;
      return {
        status,
        label,
        count,
        sharePct: totalReservations > 0 ? Math.round((count / totalReservations) * 100) : 0,
      };
    }
  );

  const activeLoansCount = state.reservations.filter((r) => r.status === 'approved').length;
  const pendingBookingsCount = state.reservations.filter((r) => r.status === 'new').length;
  const waitlistCount = state.reservations.filter((r) => r.status === 'waiting').length;

  // Спрос по книгам и выявление дефицитных изданий
  const demandItems: BookDemandItem[] = state.books.map((book) => {
    const req = requestsByBook.get(book.id) ?? { total: 0, waitlist: 0, activeIssued: 0 };
    return {
      bookId: book.id,
      title: book.title,
      author: book.author,
      category: book.category,
      copiesTotal: book.copiesTotal,
      copiesAvailable: book.copiesAvailable,
      totalRequests: req.total,
      waitlistCount: req.waitlist,
      activeIssuedCount: req.activeIssued,
    };
  });

  const topRequestedBooks = demandItems
    .slice()
    .sort(
      (a, b) =>
        b.totalRequests - a.totalRequests ||
        b.waitlistCount - a.waitlistCount ||
        b.copiesTotal - b.copiesAvailable - (a.copiesTotal - a.copiesAvailable) ||
        a.title.localeCompare(b.title, 'ru')
    )
    .slice(0, 5);

  const deficitBooks = demandItems
    .filter((item) => item.copiesAvailable === 0 || item.waitlistCount > 0)
    .sort(
      (a, b) =>
        b.waitlistCount - a.waitlistCount ||
        a.copiesAvailable - b.copiesAvailable ||
        a.title.localeCompare(b.title, 'ru')
    );

  // Активность учебных групп
  const groupMap = new Map<string, GroupActivityItem>();
  for (const res of state.reservations) {
    const normalizedGroup = res.studentGroup.trim().toUpperCase() || 'НЕ УКАЗАНА';
    const current = groupMap.get(normalizedGroup) ?? {
      group: normalizedGroup,
      totalRequests: 0,
      activeCount: 0,
      waitlistCount: 0,
    };
    current.totalRequests += 1;
    if (res.status === 'new' || res.status === 'approved') current.activeCount += 1;
    if (res.status === 'waiting') current.waitlistCount += 1;
    groupMap.set(normalizedGroup, current);
  }
  const groupActivity = Array.from(groupMap.values()).sort(
    (a, b) => b.totalRequests - a.totalRequests || a.group.localeCompare(b.group, 'ru')
  );

  // Возрастной состав фонда (актуальность учебников)
  const freshEraCount = state.books.filter((b) => b.year >= referenceYear - 2).length; // 2024–2026
  const recentEraCount = state.books.filter(
    (b) => b.year >= referenceYear - 4 && b.year < referenceYear - 2
  ).length; // 2022–2023
  const olderEraCount = Math.max(0, totalTitles - freshEraCount - recentEraCount);

  const publicationEras: PublicationEraItem[] = [
    {
      id: 'fresh',
      label: `${referenceYear - 2}–${referenceYear} гг. (новейшие)`,
      titlesCount: freshEraCount,
      sharePct: totalTitles > 0 ? Math.round((freshEraCount / totalTitles) * 100) : 0,
    },
    {
      id: 'recent',
      label: `${referenceYear - 4}–${referenceYear - 3} гг. (актуальные)`,
      titlesCount: recentEraCount,
      sharePct: totalTitles > 0 ? Math.round((recentEraCount / totalTitles) * 100) : 0,
    },
    {
      id: 'older',
      label: `До ${referenceYear - 4} г. (базовый фонд)`,
      titlesCount: olderEraCount,
      sharePct: totalTitles > 0 ? Math.round((olderEraCount / totalTitles) * 100) : 0,
    },
  ];

  // Аналитика штрафов: разбивка по причинам, реестр и общая стоимость всех штрафов
  const ledger: FineLedgerItem[] = [];
  let overdueActiveLoansCount = 0;
  let potentialOverdueAccrualRub = 0;

  for (const res of state.reservations) {
    if (res.status === 'approved') {
      const countdown = computeReservationTimeRemaining(res, referenceDateIso);
      if (countdown.overdueDays > 0) {
        overdueActiveLoansCount += 1;
        potentialOverdueAccrualRub += countdown.suggestedOverdueFineRub;
      }
    }
    for (const fine of res.fines ?? []) {
      ledger.push({
        fineId: fine.id,
        reservationId: res.id,
        ticketCode: res.ticketCode,
        studentName: res.studentName,
        studentGroup: res.studentGroup,
        bookTitle: res.bookTitle,
        reasonId: fine.reasonId,
        reasonLabel: fine.reasonLabel,
        amountRub: Math.max(0, Math.round(fine.amountRub)),
        daysOverdue: fine.daysOverdue,
        note: fine.note,
        issuedAt: fine.issuedAt,
        paid: fine.paid,
      });
    }
  }

  ledger.sort((a, b) => Number(a.paid) - Number(b.paid) || b.issuedAt.localeCompare(a.issuedAt));

  const totalFinesCount = ledger.length;
  const paidFinesCount = ledger.filter((f) => f.paid).length;
  const unpaidFinesCount = totalFinesCount - paidFinesCount;
  const totalFinesAmountRub = ledger.reduce((sum, f) => sum + f.amountRub, 0);
  const paidFinesAmountRub = ledger.filter((f) => f.paid).reduce((sum, f) => sum + f.amountRub, 0);
  const unpaidFinesAmountRub = totalFinesAmountRub - paidFinesAmountRub;

  const byReason: FineReasonAnalyticsItem[] = LIBRARY_PENALTIES.map((def) => {
    const matched = ledger.filter((f) => f.reasonId === def.id);
    const totalAmountRub = matched.reduce((s, f) => s + f.amountRub, 0);
    const paidAmountRub = matched.filter((f) => f.paid).reduce((s, f) => s + f.amountRub, 0);
    return {
      reasonId: def.id,
      violation: def.violation,
      shortLabel: def.shortLabel,
      tariffDisplay: def.amount,
      baseAmountRub: def.baseAmountRub,
      count: matched.length,
      totalAmountRub,
      unpaidAmountRub: totalAmountRub - paidAmountRub,
      paidAmountRub,
      sharePct: totalFinesAmountRub > 0 ? Math.round((totalAmountRub / totalFinesAmountRub) * 100) : 0,
    };
  });

  const finesAnalytics: FinesAnalyticsSummary = {
    totalFinesCount,
    unpaidFinesCount,
    paidFinesCount,
    totalAmountRub: totalFinesAmountRub,
    unpaidAmountRub: unpaidFinesAmountRub,
    paidAmountRub: paidFinesAmountRub,
    overdueActiveLoansCount,
    potentialOverdueAccrualRub,
    byReason,
    ledger,
  };

  return {
    summary: {
      totalTitles,
      availableTitles,
      borrowedTitles,
      totalCopies,
      availableCopies,
      borrowedCopies,
      fundUtilizationPct,
      newArrivalsCount,
      freshFundPct,
      totalReservations,
      activeLoansCount,
      pendingBookingsCount,
      waitlistCount,
      totalFeedback: state.feedback.length,
      unresolvedFeedback: state.feedback.filter((f) => !f.resolved).length,
      purchaseRequestsCount: state.feedback.filter((f) => f.type === 'purchase_request').length,
      totalNews: state.news.length,
      totalFinesCount,
      totalFinesAmountRub,
      unpaidFinesAmountRub,
      paidFinesAmountRub,
    },
    categoryBreakdown,
    reservationBreakdown,
    topRequestedBooks,
    deficitBooks,
    groupActivity,
    publicationEras,
    finesAnalytics,
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[;"\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Формирует аналитический отчет в формате CSV (разделитель «;» для русской локали Excel)
 * для выгрузки из панели администратора CMS, включая полную ведомость штрафов.
 */
export function buildAnalyticsCsvReport(
  report: CmsAnalyticsReport,
  generatedDate = new Date().toISOString().slice(0, 10)
): string {
  const rows: Array<Array<string | number>> = [
    ['Отчет по аналитике библиотеки ГАПОУ СО «БТМСХ»', generatedDate],
    [],
    ['Сводный показатель', 'Значение'],
    ['Наименований в электронном каталоге', report.summary.totalTitles],
    ['Всего экземпляров', report.summary.totalCopies],
    ['Доступно на полках', report.summary.availableCopies],
    ['Выдано и в брони (экз.)', report.summary.borrowedCopies],
    ['Загруженность фонда (%)', `${report.summary.fundUtilizationPct}%`],
    ['Доля актуальных изданий за 5 лет (%)', `${report.summary.freshFundPct}%`],
    ['Всего заявок студентов', report.summary.totalReservations],
    ['Активных заявок в листе ожидания', report.summary.waitlistCount],
    ['Необработанных обращений', report.summary.unresolvedFeedback],
    ['Всего начислено штрафов (шт.)', report.finesAnalytics.totalFinesCount],
    ['Общая стоимость за все штрафы (₽)', report.finesAnalytics.totalAmountRub],
    ['К оплате / непогашенные штрафы (₽)', report.finesAnalytics.unpaidAmountRub],
    ['Оплаченные штрафы (₽)', report.finesAnalytics.paidAmountRub],
    [],
    [
      'Раздел каталога',
      'Наименований',
      'Всего экз.',
      'В наличии',
      'На руках/бронь',
      'Загруженность (%)',
      'Заявок',
    ],
    ...report.categoryBreakdown.map((c) => [
      c.category,
      c.titlesCount,
      c.copiesTotal,
      c.copiesAvailable,
      c.copiesBorrowed,
      `${c.utilizationPct}%`,
      c.bookingsCount,
    ]),
    [],
    [
      'Вид штрафа',
      'Тариф',
      'Начислений (шт.)',
      'Стоимость по виду (₽)',
      'К оплате (₽)',
      'Оплачено (₽)',
    ],
    ...report.finesAnalytics.byReason.map((f) => [
      f.violation,
      f.tariffDisplay,
      f.count,
      f.totalAmountRub,
      f.unpaidAmountRub,
      f.paidAmountRub,
    ]),
    [
      'ИТОГО: Общая стоимость за все штрафы',
      '-',
      report.finesAnalytics.totalFinesCount,
      report.finesAnalytics.totalAmountRub,
      report.finesAnalytics.unpaidAmountRub,
      report.finesAnalytics.paidAmountRub,
    ],
    [],
    ['Дефицитные издания (0 экз. или есть очередь)', 'Автор', 'Всего экз.', 'В наличии', 'В очереди'],
    ...(report.deficitBooks.length > 0
      ? report.deficitBooks.map((d) => [
          d.title,
          d.author,
          d.copiesTotal,
          d.copiesAvailable,
          d.waitlistCount,
        ])
      : [['Дефицитных позиций не выявлено', '-', 0, 0, 0]]),
  ];

  return rows.map((row) => row.map(escapeCsvCell).join(';')).join('\r\n');
}

/**
 * Рассчитывает крайнюю дату получения забронированной книги (по умолчанию +14 календарных дней = 2 недели).
 * Работает в UTC без сдвига часовых поясов.
 */
export function computePickupDeadline(
  isoDate: string,
  days: number = BOOKING_PICKUP_DAYS
): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month, day + days));
  const y = utc.getUTCFullYear();
  const m = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const d = String(utc.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Формирует безопасное имя файла для скачиваемого талона бронирования.
 */
export function getPickupVoucherFilename(reservation: Pick<Reservation, 'ticketCode'>): string {
  const transliterated = reservation.ticketCode
    .replace(/БР/g, 'BR')
    .replace(/ОЖ/g, 'OZH')
    .replace(/[^A-Za-z0-9_-]/g, '-');
  return `talon-btmsx-${transliterated}.html`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildBarcodeSvg(code: string): string {
  const bars: string[] = [];
  let x = 4;
  for (let i = 0; i < code.length; i += 1) {
    const charCode = code.charCodeAt(i);
    const w1 = (charCode % 3) + 1;
    const g1 = ((charCode >> 2) % 2) + 1;
    const w2 = ((charCode >> 3) % 2) + 1;
    bars.push(`<rect x="${x}" y="0" width="${w1}" height="34" fill="#111D29" />`);
    x += w1 + g1;
    bars.push(`<rect x="${x}" y="0" width="${w2}" height="34" fill="#111D29" />`);
    x += w2 + 2;
  }
  const width = Math.max(120, x + 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="38" viewBox="0 0 ${width} 38" role="img" aria-label="Штрихкод талона ${escapeHtml(code)}">${bars.join('')}</svg>`;
}

/**
 * Генерирует автономный печатный HTML-талон на получение книги (или постановку в лист ожидания)
 * со сроком действия 2 недели (14 дней), отказом библиотеки от ответственности и полной таблицей штрафов.
 */
export function buildPickupVoucherHtml(
  reservation: Reservation,
  book?: Pick<Book, 'author' | 'publisher' | 'year' | 'pages' | 'isbn' | 'bbk' | 'shelfLocation'>
): string {
  const isWaitlist = reservation.status === 'waiting';
  const deadlineIso = computePickupDeadline(reservation.createdAt, BOOKING_PICKUP_DAYS);
  const createdRu = formatRussianDate(reservation.createdAt);
  const deadlineRu = formatRussianDate(deadlineIso);

  const docTitle = isWaitlist
    ? `Талон листа ожидания ${reservation.ticketCode} — Библиотека БТМСХ`
    : `Талон на получение книги ${reservation.ticketCode} — Библиотека БТМСХ`;

  const penaltiesRows = LIBRARY_PENALTIES.map(
    (item) => `
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #DCE3DE;font-weight:600;color:#111D29;">${escapeHtml(item.violation)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #DCE3DE;white-space:nowrap;font-weight:700;color:#991B1B;">${escapeHtml(item.amount)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #DCE3DE;color:#4A5B69;">${escapeHtml(item.details)}</td>
      </tr>`
  ).join('');

  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(docTitle)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px 16px;
      background: #F4F7F5;
      color: #111D29;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      font-size: 13px;
      line-height: 1.48;
    }
    .sheet {
      max-width: 780px;
      margin: 0 auto;
      background: #FFFFFF;
      border: 2px solid #14532D;
      border-radius: 10px;
      padding: 28px 32px;
      box-shadow: 0 8px 28px rgba(17, 29, 41, 0.08);
    }
    .toolbar {
      max-width: 780px;
      margin: 0 auto 14px;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
    .print-btn {
      background: #14532D;
      color: #FFFFFF;
      border: none;
      border-radius: 6px;
      padding: 9px 16px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      border-bottom: 2px solid #14532D;
      padding-bottom: 16px;
    }
    .org {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #14532D;
      font-weight: 700;
      margin: 0 0 4px;
    }
    h1 {
      margin: 0;
      font-size: 21px;
      color: #111D29;
    }
    .ticket-box {
      text-align: right;
      background: #F0F7F2;
      border: 1px dashed #14532D;
      border-radius: 8px;
      padding: 10px 14px;
      min-width: 190px;
    }
    .ticket-code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 19px;
      font-weight: 700;
      color: #14532D;
      margin: 2px 0 6px;
    }
    .deadline-banner {
      margin-top: 18px;
      padding: 14px 16px;
      border-radius: 8px;
      background: ${isWaitlist ? '#FEF8EE' : '#F0F7F2'};
      border: 1px solid ${isWaitlist ? '#D97706' : '#14532D'};
    }
    .deadline-banner strong {
      color: ${isWaitlist ? '#92400E' : '#14532D'};
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      margin-top: 18px;
    }
    .card {
      border: 1px solid #DCE3DE;
      border-radius: 8px;
      padding: 14px 16px;
      background: #FBFDFC;
    }
    .card h2 {
      margin: 0 0 10px;
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #4A5B69;
    }
    .row {
      margin: 5px 0;
    }
    .label {
      color: #4A5B69;
    }
    .disclaimer {
      margin-top: 18px;
      padding: 14px 16px;
      border-radius: 8px;
      background: #FEF2F2;
      border: 1px solid #FCA5A5;
      color: #7F1D1D;
    }
    .disclaimer h2 {
      margin: 0 0 6px;
      font-size: 13px;
      color: #991B1B;
    }
    .penalties {
      margin-top: 18px;
    }
    .penalties h2 {
      margin: 0 0 8px;
      font-size: 14px;
      color: #111D29;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #DCE3DE;
      font-size: 12px;
    }
    th {
      text-align: left;
      padding: 8px 10px;
      background: #F0F4F1;
      border-bottom: 1px solid #DCE3DE;
      color: #111D29;
    }
    .stub {
      margin-top: 22px;
      padding-top: 16px;
      border-top: 2px dashed #94A3B8;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
      font-size: 12px;
      color: #4A5B69;
    }
    .sign-line {
      margin-top: 22px;
      border-bottom: 1px solid #4A5B69;
      padding-bottom: 2px;
    }
    @media (max-width: 640px) {
      .header, .grid, .stub { grid-template-columns: 1fr; display: grid; }
      .ticket-box { text-align: left; }
      .sheet { padding: 18px; }
    }
    @media print {
      body { background: #FFFFFF; padding: 0; }
      .toolbar { display: none; }
      .sheet { border: 1.5px solid #000000; box-shadow: none; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button type="button" class="print-btn" onclick="window.print()">Распечатать / Сохранить в PDF</button>
  </div>

  <main class="sheet">
    <header class="header">
      <div>
        <p class="org">${escapeHtml(LIBRARY_CONTACTS.institutionFull)}</p>
        <h1>${isWaitlist ? 'ТАЛОН ЛИСТА ОЖИДАНИЯ' : 'ТАЛОН НА ПОЛУЧЕНИЕ КНИГИ'}</h1>
        <p style="margin:6px 0 0;color:#4A5B69;">
          Абонемент: ${escapeHtml(LIBRARY_CONTACTS.address)}, ауд. 204<br />
          Тел.: ${escapeHtml(LIBRARY_CONTACTS.phone)} · E-mail: ${escapeHtml(LIBRARY_CONTACTS.email)}
        </p>
      </div>
      <div class="ticket-box">
        <div style="font-size:11px;color:#4A5B69;">Номер электронного талона</div>
        <div class="ticket-code">${escapeHtml(reservation.ticketCode)}</div>
        <div>${buildBarcodeSvg(reservation.ticketCode)}</div>
      </div>
    </header>

    <section class="deadline-banner">
      ${
        isWaitlist
          ? `<strong>Режим листа ожидания:</strong> заявка зарегистрирована <strong>${escapeHtml(createdRu)}</strong>. Как только книга вернётся в фонд, библиотекарь уведомит вас; после уведомления на получение книги даётся <strong>2 недели (14 календарных дней)</strong>.`
          : `<strong>Срок действия талона — ровно 2 недели (14 календарных дней) с момента оставления заявки.</strong><br />Дата оформления: <strong>${escapeHtml(createdRu)}</strong> · Забрать книгу необходимо до <strong>${escapeHtml(deadlineRu)}</strong> включительно. Предъявите этот талон (в распечатанном виде или на экране смартфона) и студенческий билет библиотекарю в ауд. 204.`
      }
    </section>

    <section class="grid">
      <div class="card">
        <h2>Данные читателя</h2>
        <div class="row"><span class="label">ФИО:</span> <strong>${escapeHtml(reservation.studentName)}</strong></div>
        <div class="row"><span class="label">Учебная группа:</span> <strong>${escapeHtml(reservation.studentGroup)}</strong></div>
        ${reservation.contactInfo ? `<div class="row"><span class="label">Контакт:</span> ${escapeHtml(reservation.contactInfo)}</div>` : ''}
        ${reservation.comment ? `<div class="row"><span class="label">Комментарий:</span> ${escapeHtml(reservation.comment)}</div>` : ''}
        <div class="row"><span class="label">Режим выдачи:</span> ${escapeHtml(LIBRARY_CONTACTS.scheduleWeekdays)} (${escapeHtml(LIBRARY_CONTACTS.scheduleBreak)})</div>
      </div>

      <div class="card">
        <h2>Забронированное издание</h2>
        <div class="row"><strong>${escapeHtml(reservation.bookTitle)}</strong></div>
        ${book ? `<div class="row"><span class="label">Автор:</span> ${escapeHtml(book.author)}</div>` : ''}
        ${book ? `<div class="row"><span class="label">Издательство, год и объём:</span> ${escapeHtml(book.publisher)}, ${book.year} г., ${book.pages} с.</div>` : ''}
        ${book ? `<div class="row"><span class="label">ISBN / ББК:</span> ${escapeHtml(book.isbn)} · ${escapeHtml(book.bbk)}</div>` : ''}
        ${book ? `<div class="row"><span class="label">Хранение:</span> ${escapeHtml(book.shelfLocation)}</div>` : ''}
      </div>
    </section>

    <section class="disclaimer">
      <h2>Отказ от ответственности библиотеки</h2>
      <p style="margin:0;">${escapeHtml(LIBRARY_BOOKING_DISCLAIMER)}</p>
    </section>

    <section class="penalties">
      <h2>Тарифы штрафов и материальная ответственность читателя</h2>
      <table>
        <thead>
          <tr>
            <th>Нарушение</th>
            <th>Размер штрафа</th>
            <th>Примечание и санкции</th>
          </tr>
        </thead>
        <tbody>
          ${penaltiesRows}
        </tbody>
      </table>
    </section>

    <footer class="stub">
      <div>
        <div><strong>Отметка читателя:</strong> с 2-недельным сроком получения, отказом библиотеки от ответственности и тарифами штрафов ознакомлен(а).</div>
        <div class="sign-line">Подпись читателя / Дата</div>
      </div>
      <div>
        <div><strong>Служебная отметка абонемента (ауд. 204):</strong> книга выдана / талон погашен.</div>
        <div class="sign-line">Подпись библиотекаря / М.П.</div>
      </div>
    </footer>
  </main>
</body>
</html>`;
}

// =============================================================================
// ЦИФРОВЫЕ ФОРМУЛЯРЫ ЧИТАТЕЛЕЙ И ОЧНАЯ ВЫДАЧА КНИГ БЕЗ БРОНИ (ТОЛЬКО CMS)
// =============================================================================

export interface ReaderCardFormInput {
  cardNumber?: string;
  fullName: string;
  role: ReaderRole;
  groupOrDepartment: string;
  documentType: ReaderDocumentType;
  documentNumber: string;
  phone: string;
  email?: string;
  address?: string;
  notes?: string;
}

/**
 * Генерирует следующий уникальный номер цифрового читательского формуляра (ЧБ-2026-013).
 */
export function generateNextReaderCardNumber(
  existingCards: ReaderCard[],
  isoDate = new Date().toISOString().slice(0, 10)
): string {
  const year = isoDate.slice(0, 4) || '2026';
  let maxNum = 0;
  for (const card of existingCards) {
    const match = /(\d+)$/.exec(card.cardNumber.trim());
    if (match) {
      maxNum = Math.max(maxNum, Number(match[1]));
    }
  }
  const nextNum = Math.max(maxNum + 1, existingCards.length + 1);
  return `ЧБ-${year}-${String(nextNum).padStart(3, '0')}`;
}

/**
 * Валидирует анкету цифрового формуляра читателя при создании или редактировании библиотекарем.
 */
export function validateReaderCardInput(input: ReaderCardFormInput): ValidationResult {
  const errors: Record<string, string> = {};

  const fullName = input.fullName.trim();
  if (fullName.length < 5 || fullName.split(/\s+/).length < 2) {
    errors.fullName = 'Укажите фамилию и имя (желательно полностью ФИО).';
  }

  if (input.groupOrDepartment.trim().length < 2) {
    const roleMeta = READER_ROLE_META[input.role];
    errors.groupOrDepartment = `Заполните поле «${roleMeta.groupLabel}».`;
  }

  if (input.documentNumber.trim().length < 3) {
    errors.documentNumber =
      'Укажите номер предъявленного документа (студенческий, паспорт или удостоверение).';
  }

  if (input.phone.trim().length < 6) {
    errors.phone = 'Укажите контактный номер телефона читателя.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Создаёт новый цифровой формуляр читателя в базе CMS.
 */
export function createReaderCard(
  state: LibraryState,
  input: ReaderCardFormInput,
  isoDate = new Date().toISOString().slice(0, 10)
): { nextState: LibraryState; card: ReaderCard } {
  const existing = state.readerCards ?? [];
  const cardNumber =
    input.cardNumber && input.cardNumber.trim().length >= 3
      ? input.cardNumber.trim().toUpperCase()
      : generateNextReaderCardNumber(existing, isoDate);

  const card: ReaderCard = {
    id: `rc-${Date.now()}-${existing.length + 1}`,
    cardNumber,
    fullName: input.fullName.trim(),
    role: input.role,
    groupOrDepartment:
      input.role === 'student'
        ? input.groupOrDepartment.trim().toUpperCase()
        : input.groupOrDepartment.trim(),
    documentType: input.documentType,
    documentNumber: input.documentNumber.trim(),
    phone: input.phone.trim(),
    email: input.email?.trim() || undefined,
    address: input.address?.trim() || undefined,
    registeredAt: isoDate,
    status: 'active',
    notes: input.notes?.trim() || undefined,
  };

  return {
    card,
    nextState: {
      ...state,
      readerCards: [card, ...existing],
    },
  };
}

/**
 * Редактирует существующий цифровой формуляр читателя и синхронизирует базовые поля
 * активных заявок, привязанных к этому формуляру.
 */
export function updateReaderCard(
  state: LibraryState,
  cardId: string,
  input: ReaderCardFormInput
): LibraryState {
  const existing = state.readerCards ?? [];
  const target = existing.find((c) => c.id === cardId);
  if (!target) return state;

  const updatedCard: ReaderCard = {
    ...target,
    cardNumber:
      input.cardNumber && input.cardNumber.trim().length >= 3
        ? input.cardNumber.trim().toUpperCase()
        : target.cardNumber,
    fullName: input.fullName.trim(),
    role: input.role,
    groupOrDepartment:
      input.role === 'student'
        ? input.groupOrDepartment.trim().toUpperCase()
        : input.groupOrDepartment.trim(),
    documentType: input.documentType,
    documentNumber: input.documentNumber.trim(),
    phone: input.phone.trim(),
    email: input.email?.trim() || undefined,
    address: input.address?.trim() || undefined,
    notes: input.notes?.trim() || undefined,
  };

  return {
    ...state,
    readerCards: existing.map((c) => (c.id === cardId ? updatedCard : c)),
    reservations: state.reservations.map((res) =>
      res.readerCardId === cardId
        ? {
            ...res,
            readerCardNumber: updatedCard.cardNumber,
            studentName: updatedCard.fullName,
            studentGroup: updatedCard.groupOrDepartment,
            contactInfo: updatedCard.phone,
            readerRole: updatedCard.role,
          }
        : res
    ),
  };
}

/**
 * Переключает блокировку читательского формуляра (при блокировке новые выдачи запрещены).
 */
export function toggleReaderCardBlocked(
  state: LibraryState,
  cardId: string,
  blockedReason?: string
): LibraryState {
  return {
    ...state,
    readerCards: (state.readerCards ?? []).map((card) => {
      if (card.id !== cardId) return card;
      if (card.status === 'blocked') {
        return { ...card, status: 'active', blockedReason: undefined };
      }
      return {
        ...card,
        status: 'blocked',
        blockedReason:
          blockedReason?.trim() || 'Временная приостановка выдачи по решению библиотекаря',
      };
    }),
  };
}

/**
 * Удаляет цифровой формуляр читателя с сохранением всех оформленных выдач и штрафов в журнале.
 */
export function deleteReaderCardPreservingLoans(
  state: LibraryState,
  cardId: string
): LibraryState {
  return {
    ...state,
    readerCards: (state.readerCards ?? []).filter((c) => c.id !== cardId),
  };
}

/**
 * Находит все заявки и выдачи, относящиеся к конкретному цифровому формуляру читателя
 * (по readerCardId или точному совпадению ФИО + группы/отдела для старых онлайн-броней).
 */
export function getReservationsForReaderCard(
  reservations: Reservation[],
  card: Pick<ReaderCard, 'id' | 'fullName' | 'groupOrDepartment'>
): Reservation[] {
  const normName = card.fullName.trim().toLowerCase();
  const normGroup = card.groupOrDepartment.trim().toLowerCase();
  return reservations.filter((r) => {
    if (r.readerCardId && r.readerCardId === card.id) return true;
    return (
      r.studentName.trim().toLowerCase() === normName &&
      r.studentGroup.trim().toLowerCase() === normGroup
    );
  });
}

export interface ReaderLoanSummary {
  allLoans: Reservation[];
  activeLoans: Reservation[];
  overdueLoans: Reservation[];
  unpaidFinesRub: number;
  unpaidFinesCount: number;
  maxLoansAllowed: number;
  remainingQuota: number;
  warnings: string[];
}

/**
 * Рассчитывает сводку допуска по цифровому формуляру читателя перед очной выдачей книги:
 * сколько книг сейчас на руках, сколько просрочено, сумма неоплаченных штрафов, лимит и предупреждения.
 */
export function getReaderLoanSummary(
  state: LibraryState,
  card: ReaderCard,
  referenceDateIso = new Date().toISOString().slice(0, 10)
): ReaderLoanSummary {
  const allLoans = getReservationsForReaderCard(state.reservations, card);
  const activeLoans = allLoans.filter((r) => r.status === 'approved');
  const overdueLoans = activeLoans.filter((r) => {
    const cd = computeReservationTimeRemaining(r, referenceDateIso);
    const hasLost = (r.fines ?? []).some((f) => f.reasonId === 'lost-book');
    return cd.overdueDays > 0 && !hasLost;
  });

  let unpaidFinesRub = 0;
  let unpaidFinesCount = 0;
  for (const res of allLoans) {
    for (const fine of res.fines ?? []) {
      if (!fine.paid) {
        unpaidFinesRub += fine.amountRub;
        unpaidFinesCount += 1;
      }
    }
  }

  const roleMeta = READER_ROLE_META[card.role];
  const maxLoansAllowed = roleMeta.maxActiveLoans;
  const remainingQuota = Math.max(0, maxLoansAllowed - activeLoans.length);
  const warnings: string[] = [];

  if (card.status === 'blocked') {
    warnings.push(
      `Формуляр заблокирован: ${card.blockedReason ?? 'выдача новых книг приостановлена'}.`
    );
  }
  if (overdueLoans.length > 0) {
    warnings.push(`Есть просроченные книги на руках: ${overdueLoans.length} шт.`);
  }
  if (unpaidFinesRub > 0) {
    warnings.push(
      `Неоплаченные штрафы: ${formatRubles(unpaidFinesRub)} (${unpaidFinesCount} шт.).`
    );
  }
  if (remainingQuota === 0) {
    warnings.push(`Достигнут лимит книг на руках (${activeLoans.length} из ${maxLoansAllowed}).`);
  }

  return {
    allLoans,
    activeLoans,
    overdueLoans,
    unpaidFinesRub,
    unpaidFinesCount,
    maxLoansAllowed,
    remainingQuota,
    warnings,
  };
}

export interface WalkInLoanItemInput {
  bookId: string;
  inventoryNumber?: string;
  bookConditionOnIssue?: BookCondition;
}

export interface IssueWalkInBooksInput {
  /** Либо ID существующего формуляра, либо данные для моментального создания нового формуляра */
  readerCardId?: string;
  newReaderCard?: ReaderCardFormInput;
  items: WalkInLoanItemInput[];
  loanType: LoanType;
  loanDays: number;
  comment?: string;
}

export type IssueWalkInBooksResult =
  | {
      ok: true;
      nextState: LibraryState;
      card: ReaderCard;
      createdReservations: Reservation[];
      wasNewCardCreated: boolean;
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Оформляет очную выдачу 1 или нескольких книг БЕЗ предварительной брони:
 * - При необходимости создаёт цифровой формуляр читателя прямо во время приёма;
 * - Проверяет статус формуляра (не заблокирован), права роли (гости — только читальный зал),
 *   лимит одновременных книг на руках, отсутствие дубликата той же книги на руках;
 * - Создаёт записи выдачи (source: 'walk-in', код ВД-YYYY-NNN, status: 'approved');
 * - АВТОМАТИЧЕСКИ уменьшает copiesAvailable каждой выданной книги на 1 (и переводит в 'borrowed' при 0).
 */
export function issueBooksWithoutReservation(
  state: LibraryState,
  input: IssueWalkInBooksInput,
  isoDate = new Date().toISOString().slice(0, 10)
): IssueWalkInBooksResult {
  if (!input.items || input.items.length === 0) {
    return { ok: false, error: 'Выберите хотя бы одну книгу для очной выдачи.' };
  }

  let workingState = state;
  let card: ReaderCard | undefined;
  let wasNewCardCreated = false;

  if (input.readerCardId) {
    card = (workingState.readerCards ?? []).find((c) => c.id === input.readerCardId);
    if (!card) {
      return { ok: false, error: 'Выбранный формуляр читателя не найден.' };
    }
  } else if (input.newReaderCard) {
    const validation = validateReaderCardInput(input.newReaderCard);
    if (!validation.valid) {
      const firstErr = Object.values(validation.errors)[0];
      return { ok: false, error: firstErr || 'Заполните обязательные поля формуляра читателя.' };
    }
    const created = createReaderCard(workingState, input.newReaderCard, isoDate);
    workingState = created.nextState;
    card = created.card;
    wasNewCardCreated = true;
  } else {
    return { ok: false, error: 'Выберите существующий формуляр читателя или оформите новый.' };
  }

  if (card.status === 'blocked') {
    return {
      ok: false,
      error: `Выдача невозможна: формуляр ${card.cardNumber} заблокирован (${card.blockedReason ?? 'есть непогашенные нарушения'}).`,
    };
  }

  const roleMeta = READER_ROLE_META[card.role];
  const effectiveLoanType: LoanType = roleMeta.homeLoanAllowed ? input.loanType : 'reading_room';
  const safeLoanDays =
    effectiveLoanType === 'reading_room'
      ? 1
      : Math.max(1, Math.min(180, Math.round(input.loanDays || roleMeta.defaultLoanDays)));

  const summary = getReaderLoanSummary(workingState, card, isoDate);
  if (summary.activeLoans.length + input.items.length > summary.maxLoansAllowed) {
    return {
      ok: false,
      error: `Превышен лимит выдачи для категории «${roleMeta.shortLabel}»: на руках ${summary.activeLoans.length}, пытаетесь выдать ещё ${input.items.length} при максимуме ${summary.maxLoansAllowed} экз.`,
    };
  }

  // Проверяем все выбранные книги перед изменением состояния (атомарность операции)
  const seenBookIds = new Set<string>();
  const alreadyHeldBookIds = new Set(summary.activeLoans.map((r) => r.bookId));

  for (const item of input.items) {
    if (seenBookIds.has(item.bookId)) {
      return { ok: false, error: 'Нельзя выдать два экземпляра одной и той же книги одному читателю.' };
    }
    seenBookIds.add(item.bookId);

    const book = workingState.books.find((b) => b.id === item.bookId);
    if (!book) {
      return { ok: false, error: 'Одна из выбранных книг не найдена в каталоге.' };
    }
    if (book.archived) {
      return {
        ok: false,
        error: `Книга «${book.title}» снята с выдачи и не может быть выдана читателю.`,
      };
    }
    if (book.copiesAvailable <= 0) {
      return {
        ok: false,
        error: `У книги «${book.title}» нет свободных экземпляров на полках (0 шт.).`,
      };
    }
    if (alreadyHeldBookIds.has(book.id)) {
      return {
        ok: false,
        error: `У читателя уже находится на руках экземпляр книги «${book.title}».`,
      };
    }
  }

  const year = isoDate.slice(0, 4) || '2026';
  const dueDate = computePickupDeadline(isoDate, safeLoanDays);
  const baseSequence = workingState.reservations.length;
  const createdReservations: Reservation[] = [];
  const bookIdsToDecrement = new Set<string>();

  input.items.forEach((item, index) => {
    const book = workingState.books.find((b) => b.id === item.bookId)!;
    const seqNum = baseSequence + index + 1;
    const padded = String(seqNum).padStart(3, '0');
    bookIdsToDecrement.add(book.id);

    createdReservations.push({
      id: `res-walkin-${Date.now()}-${seqNum}`,
      ticketCode: `ВД-${year}-${padded}`,
      bookId: book.id,
      bookTitle: book.title,
      studentName: card.fullName,
      studentGroup: card.groupOrDepartment,
      contactInfo: card.phone,
      comment:
        input.comment?.trim() ||
        (effectiveLoanType === 'reading_room'
          ? 'Очная выдача без брони в читальном зале'
          : `Очная выдача без брони на ${pluralizeDaysRu(safeLoanDays)}`),
      createdAt: isoDate,
      source: 'walk-in',
      readerCardId: card.id,
      readerCardNumber: card.cardNumber,
      readerRole: card.role,
      loanType: effectiveLoanType,
      inventoryNumber: item.inventoryNumber?.trim() || undefined,
      bookConditionOnIssue: item.bookConditionOnIssue ?? 'good',
      issuedAt: isoDate,
      dueDate,
      status: 'approved',
      fines: [],
    });
  });

  // Автоматическое уменьшение остатков на складе (-1 экз. за каждую выданную книгу)
  const updatedBooks = workingState.books.map((book) => {
    if (!bookIdsToDecrement.has(book.id)) return book;
    const nextAvailable = Math.max(0, book.copiesAvailable - 1);
    return {
      ...book,
      copiesAvailable: nextAvailable,
      status: (nextAvailable > 0 ? 'available' : 'borrowed') as BookStatus,
    };
  });

  return {
    ok: true,
    card,
    createdReservations,
    wasNewCardCreated,
    nextState: {
      ...workingState,
      books: updatedBooks,
      reservations: [...createdReservations, ...workingState.reservations],
    },
  };
}

/**
 * Продлевает срок сдачи выданной книги (по умолчанию на +14 дней).
 * Блокирует продление, если книга не выдана, оформлена утеря, исчерпан лимит 2 продлений
 * или на эту книгу есть активный лист ожидания (очередь других читателей).
 */
export function extendReservationLoan(
  state: LibraryState,
  reservationId: string,
  extraDays = BOOK_LOAN_RETURN_DAYS,
  referenceDateIso = new Date().toISOString().slice(0, 10)
): { ok: true; nextState: LibraryState; newDueDate: string } | { ok: false; error: string } {
  const target = state.reservations.find((r) => r.id === reservationId);
  if (!target || target.status !== 'approved') {
    return { ok: false, error: 'Продлить срок можно только для книги, которая сейчас на руках.' };
  }
  if ((target.fines ?? []).some((f) => f.reasonId === 'lost-book')) {
    return { ok: false, error: 'Нельзя продлить книгу, по которой оформлен акт утери.' };
  }
  const currentExtensions = target.extensionsCount ?? 0;
  if (currentExtensions >= 2) {
    return { ok: false, error: 'Достигнут лимит продлений (не более 2 раз подряд).' };
  }
  const waitlist = getWaitlistQueueForBook(state.reservations, target.bookId);
  if (waitlist.length > 0) {
    return {
      ok: false,
      error: `Продление невозможно: на книгу ожидают ${waitlist.length} чел. в листе ожидания.`,
    };
  }

  const baseDate = target.dueDate && target.dueDate > referenceDateIso ? target.dueDate : referenceDateIso;
  const newDueDate = computePickupDeadline(baseDate, Math.max(1, Math.round(extraDays)));

  const nextState: LibraryState = {
    ...state,
    reservations: state.reservations.map((r) =>
      r.id === reservationId
        ? {
            ...r,
            dueDate: newDueDate,
            extensionsCount: currentExtensions + 1,
          }
        : r
    ),
  };

  return { ok: true, nextState, newDueDate };
}

/**
 * Генерирует печатный HTML «Контрольный листок срока возврата / Расписка очной выдачи»
 * для выдачи читателю на руки при оформлении книги без брони.
 */
export function buildWalkInLoanReceiptHtml(
  reservation: Reservation,
  book?: Book,
  card?: ReaderCard
): string {
  const issuedRu = formatRussianDate(reservation.issuedAt ?? reservation.createdAt);
  const dueRu = formatRussianDate(getReservationDeadlineIso(reservation));
  const roleLabel = reservation.readerRole
    ? READER_ROLE_META[reservation.readerRole].label
    : 'Читатель БТМСХ';
  const loanTypeLabel =
    reservation.loanType === 'reading_room'
      ? 'Читальный зал (без выноса из здания)'
      : 'Абонемент (на дом)';
  const conditionLabel = reservation.bookConditionOnIssue
    ? BOOK_CONDITION_LABELS[reservation.bookConditionOnIssue]
    : BOOK_CONDITION_LABELS.good;
  const docLabel = card
    ? `${READER_DOCUMENT_LABELS[card.documentType]} · ${card.documentNumber}`
    : 'Проверен библиотекарем при выдаче';

  const penaltiesRows = LIBRARY_PENALTIES.filter((p) => p.id !== 'no-show')
    .map(
      (item) => `
        <tr>
          <td style="padding:7px 10px;border-bottom:1px solid #DCE3DE;font-weight:600;color:#111D29;">${escapeHtml(item.violation)}</td>
          <td style="padding:7px 10px;border-bottom:1px solid #DCE3DE;font-weight:700;color:#991B1B;white-space:nowrap;">${escapeHtml(item.amount)}</td>
          <td style="padding:7px 10px;border-bottom:1px solid #DCE3DE;color:#4A5B69;">${escapeHtml(item.details)}</td>
        </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Контрольный листок выдачи ${escapeHtml(reservation.ticketCode)} — Библиотека БТМСХ</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 24px; background: #F4F7F5; color: #111D29; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; font-size: 13px; line-height: 1.5; }
    .toolbar { max-width: 780px; margin: 0 auto 14px; display: flex; justify-content: flex-end; }
    .print-btn { background: #14532D; color: #FFF; border: none; border-radius: 6px; padding: 10px 18px; font-size: 13px; font-weight: 600; cursor: pointer; }
    .sheet { max-width: 780px; margin: 0 auto; background: #FFF; border: 2px solid #14532D; border-radius: 10px; padding: 26px 30px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 2px solid #DCE3DE; padding-bottom: 14px; }
    h1 { margin: 4px 0 0; font-size: 20px; color: #111D29; }
    .code-box { text-align: right; background: #F0F7F2; border: 1px dashed #14532D; border-radius: 8px; padding: 10px 14px; min-width: 190px; }
    .code { font-family: ui-monospace, monospace; font-size: 18px; font-weight: 700; color: #14532D; }
    .banner { margin-top: 16px; padding: 12px 16px; border-radius: 8px; background: #F0F7F2; border: 1px solid #14532D; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 16px; }
    .card { border: 1px solid #DCE3DE; border-radius: 8px; padding: 14px; background: #FBFDFC; }
    .card h2 { margin: 0 0 8px; font-size: 11px; text-transform: uppercase; color: #4A5B69; }
    .row { margin: 4px 0; }
    table { width: 100%; border-collapse: collapse; border: 1px solid #DCE3DE; font-size: 12px; margin-top: 10px; }
    th { text-align: left; padding: 8px 10px; background: #F0F4F1; border-bottom: 1px solid #DCE3DE; }
    .stub { margin-top: 20px; padding-top: 14px; border-top: 2px dashed #94A3B8; display: grid; grid-template-columns: 1fr 1fr; gap: 20px; font-size: 12px; color: #4A5B69; }
    .sign { margin-top: 22px; border-bottom: 1px solid #4A5B69; padding-bottom: 2px; }
    @media print { body { background: #FFF; padding: 0; } .toolbar { display: none; } }
  </style>
</head>
<body>
  <div class="toolbar">
    <button type="button" class="print-btn" onclick="window.print()">Распечатать / Сохранить в PDF</button>
  </div>
  <main class="sheet">
    <header class="header">
      <div>
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#14532D;">${escapeHtml(LIBRARY_CONTACTS.institutionFull)}</div>
        <h1>КОНТРОЛЬНЫЙ ЛИСТОК ОЧНОЙ ВЫДАЧИ</h1>
        <div style="color:#4A5B69;margin-top:4px;">Абонемент: ${escapeHtml(LIBRARY_CONTACTS.address)}, ауд. 204 · Тел.: ${escapeHtml(LIBRARY_CONTACTS.phone)}</div>
      </div>
      <div class="code-box">
        <div style="font-size:11px;color:#4A5B69;">Номер выдачи (без брони)</div>
        <div class="code">${escapeHtml(reservation.ticketCode)}</div>
        ${reservation.readerCardNumber ? `<div style="font-size:11px;margin-top:4px;">Формуляр: <strong>${escapeHtml(reservation.readerCardNumber)}</strong></div>` : ''}
      </div>
    </header>

    <section class="banner">
      <strong>Дата выдачи:</strong> ${escapeHtml(issuedRu)} · <strong>Крайний срок возврата:</strong> ${escapeHtml(dueRu)}<br />
      <strong>Режим выдачи:</strong> ${escapeHtml(loanTypeLabel)}
    </section>

    <section class="grid">
      <div class="card">
        <h2>Читатель (формуляр)</h2>
        <div class="row">ФИО: <strong>${escapeHtml(reservation.studentName)}</strong></div>
        <div class="row">Категория: <strong>${escapeHtml(roleLabel)}</strong></div>
        <div class="row">Группа / отдел: <strong>${escapeHtml(reservation.studentGroup)}</strong></div>
        <div class="row">Документ: ${escapeHtml(docLabel)}</div>
        ${reservation.contactInfo ? `<div class="row">Телефон: ${escapeHtml(reservation.contactInfo)}</div>` : ''}
      </div>
      <div class="card">
        <h2>Выданный экземпляр</h2>
        <div class="row"><strong>${escapeHtml(reservation.bookTitle)}</strong></div>
        ${book ? `<div class="row">Автор: ${escapeHtml(book.author)}</div>` : ''}
        ${book ? `<div class="row">Издание: ${escapeHtml(book.publisher)}, ${book.year} г., ${book.pages} с.</div>` : ''}
        ${reservation.inventoryNumber ? `<div class="row">Инвентарный №: <strong>${escapeHtml(reservation.inventoryNumber)}</strong></div>` : ''}
        <div class="row">Состояние при выдаче: <strong>${escapeHtml(conditionLabel)}</strong></div>
      </div>
    </section>

    <section style="margin-top:16px;">
      <h2 style="margin:0;font-size:13px;">Ответственность читателя и тарифы штрафов БТМСХ</h2>
      <table>
        <thead><tr><th>Нарушение</th><th>Размер штрафа</th><th>Примечание</th></tr></thead>
        <tbody>${penaltiesRows}</tbody>
      </table>
    </section>

    <footer class="stub">
      <div>
        <div><strong>Расписка читателя:</strong> книгу получил(а), состояние проверил(а), обязуюсь вернуть до ${escapeHtml(dueRu)}.</div>
        <div class="sign">Подпись читателя / Дата</div>
      </div>
      <div>
        <div><strong>Отметка библиотекаря:</strong> экземпляр списан со склада и записан в цифровой формуляр.</div>
        <div class="sign">Подпись библиотекаря</div>
      </div>
    </footer>
  </main>
</body>
</html>`;
}


