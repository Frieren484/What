/**
 * Модульные тесты (node:test) для проверки бизнес-логики библиотеки ГАПОУ СО «БТМСХ»,
 * включая поддержку листа ожидания (status: 'waiting') и учет экземпляров.
 * Запуск: npx --yes tsx --test src/utils/libraryLogic.test.ts
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_BOOKS,
  INITIAL_FEEDBACK,
  INITIAL_NEWS,
  INITIAL_READER_CARDS,
  INITIAL_RESERVATIONS,
} from '../data/seedData';
import {
  addFinesToReservation,
  addFineToReservation,
  adjustBookStock,
  applyReservationStatusTransition,
  buildAnalyticsCsvReport,
  buildPickupVoucherHtml,
  buildWalkInLoanReceiptHtml,
  calculatePenaltyAmount,
  canIssueFineForReservation,
  computeCmsAnalytics,
  computeLibraryMetrics,
  computePickupDeadline,
  computeReservationTimeRemaining,
  createReaderCard,
  createReservationRecord,
  deleteBookPreservingRecords,
  deleteReaderCardPreservingLoans,
  DEMO_ADMIN_CREDENTIALS,
  diffIsoCalendarDays,
  extendReservationLoan,
  filterCatalogBooks,
  findStudentReservations,
  formatBulkGostBibliography,
  formatGostBookCitation,
  formatRubles,
  formatRussianDate,
  getCategoryCounts,
  getManualFineAvailability,
  getPickupVoucherFilename,
  getReaderLoanSummary,
  getUniquePublishers,
  getWaitlistQueueForBook,
  issueBooksWithoutReservation,
  isWaitlistBook,
  pickRandomBookCover,
  removeReservationFine,
  restoreAutoOverdueForReservation,
  sortCatalogBooks,
  submitReservationToState,
  syncAutoOverdueFines,
  toggleBookArchived,
  toggleReaderCardBlocked,
  toggleReservationFinePaid,
  updateReaderCard,
  validateBookForm,
  validateBookingInput,
  validateFeedbackInput,
  validateReaderCardInput,
  verifyAdminCredentials,
} from './libraryLogic';
import { LibraryState } from '../types/library';

function createFreshState(): LibraryState {
  return {
    books: INITIAL_BOOKS.map((b) => ({ ...b })),
    reservations: INITIAL_RESERVATIONS.map((r) => ({ ...r })),
    readerCards: INITIAL_READER_CARDS.map((c) => ({ ...c })),
    news: INITIAL_NEWS.map((n) => ({ ...n })),
    feedback: INITIAL_FEEDBACK.map((f) => ({ ...f })),
  };
}

test('filterCatalogBooks находит учебники по ключевому слову в названии и авторе без учета регистра', () => {
  const tractorBooks = filterCatalogBooks(INITIAL_BOOKS, {
    query: 'трактор',
    category: 'all',
    status: 'all',
  });
  assert.ok(tractorBooks.length >= 2);
  assert.ok(tractorBooks.some((b) => b.id === 'bk-001'));

  const authorSearch = filterCatalogBooks(INITIAL_BOOKS, {
    query: 'шолохов',
    category: 'all',
    status: 'all',
  });
  assert.equal(authorSearch.length, 1);
  assert.equal(authorSearch[0].id, 'bk-010');
});

test('filterCatalogBooks корректно фильтрует по категории и статусу наличия', () => {
  const itAvailable = filterCatalogBooks(INITIAL_BOOKS, {
    query: '',
    category: 'ИТ и программирование',
    status: 'available',
  });
  assert.equal(itAvailable.length, 8);
  assert.ok(itAvailable.every((b) => b.category === 'ИТ и программирование'));
  assert.ok(itAvailable.every((b) => b.status === 'available'));

  const borrowed = filterCatalogBooks(INITIAL_BOOKS, {
    query: '',
    category: 'all',
    status: 'borrowed',
  });
  assert.equal(borrowed.length, 2);
});

test('validateBookingInput разрешает запись в лист ожидания при copiesAvailable === 0 и требует контакт', () => {
  const availableBook = INITIAL_BOOKS.find((b) => b.status === 'available')!;
  const zeroCopiesBook = INITIAL_BOOKS.find((b) => b.copiesAvailable === 0)!;

  assert.equal(isWaitlistBook(availableBook), false);
  assert.equal(isWaitlistBook(zeroCopiesBook), true);

  // Пустые поля отклоняются
  const emptyResult = validateBookingInput({
    book: availableBook,
    studentName: '',
    studentGroup: '',
  });
  assert.equal(emptyResult.valid, false);
  assert.ok(emptyResult.errors.studentName);
  assert.ok(emptyResult.errors.studentGroup);

  // Обычная книга в наличии валидна без обязательного контакта
  const validStandard = validateBookingInput({
    book: availableBook,
    studentName: 'Иванов Алексей Сергеевич',
    studentGroup: 'ИП-41',
  });
  assert.equal(validStandard.valid, true);

  // Книга с 0 экземпляров требует контакт для обратной связи
  const waitlistNoContact = validateBookingInput({
    book: zeroCopiesBook,
    studentName: 'Орлов Кирилл Павлович',
    studentGroup: 'М-32',
    contactInfo: '',
  });
  assert.equal(waitlistNoContact.valid, false);
  assert.ok(waitlistNoContact.errors.contactInfo);

  // Книга с 0 экземпляров + контакт -> валидна
  const waitlistValid = validateBookingInput({
    book: zeroCopiesBook,
    studentName: 'Орлов Кирилл Павлович',
    studentGroup: 'М-32',
    contactInfo: '+7 (905) 321-44-55',
  });
  assert.equal(waitlistValid.valid, true);
});

test('submitReservationToState списывает последний экземпляр и отправляет следующего читателя в status: waiting', () => {
  const state = createFreshState();
  // Оставляем у книги bk-001 ровно 1 доступный экземпляр
  const bk1 = state.books.find((b) => b.id === 'bk-001')!;
  bk1.copiesAvailable = 1;
  bk1.status = 'available';

  // Первый студент забирает последний экземпляр -> status: 'new', copiesAvailable становится 0
  const first = submitReservationToState(
    state,
    'bk-001',
    'Петров Дмитрий Олегович',
    'м-31',
    'К завтрашней паре',
    '',
    '2026-11-23'
  )!;
  assert.equal(first.reservation.status, 'new');
  assert.equal(first.reservation.ticketCode, 'БР-2026-028');
  assert.equal(first.reservation.studentGroup, 'М-31');
  const bk1AfterFirst = first.nextState.books.find((b) => b.id === 'bk-001')!;
  assert.equal(bk1AfterFirst.copiesAvailable, 0);
  assert.equal(bk1AfterFirst.status, 'borrowed');

  // Второй студент подает заявку на ту же книгу (0 экз.) -> попадает в очередь 'waiting'
  const second = submitReservationToState(
    first.nextState,
    'bk-001',
    'Кузнецов Артем Иванович',
    'М-32',
    'Позвоните как появится',
    '+7 917 000-11-22',
    '2026-11-23'
  )!;
  assert.equal(second.reservation.status, 'waiting');
  assert.equal(second.reservation.ticketCode, 'ОЖ-2026-029');
  assert.equal(second.reservation.contactInfo, '+7 917 000-11-22');

  // Счетчик не уходит ниже 0
  const bk1AfterSecond = second.nextState.books.find((b) => b.id === 'bk-001')!;
  assert.equal(bk1AfterSecond.copiesAvailable, 0);

  // Очередь ожидания содержит заявку второго студента
  const queue = getWaitlistQueueForBook(second.nextState.reservations, 'bk-001');
  assert.equal(queue.length, 1);
  assert.equal(queue[0].id, second.reservation.id);
});

test('applyReservationStatusTransition корректно обрабатывает выдачу, возврат и перевод из очереди waiting', () => {
  const state = createFreshState();
  // У bk-004 сейчас 0 экземпляров (на руках по заявке res-101)
  const queued = submitReservationToState(
    state,
    'bk-004',
    'Орлов Кирилл Павлович',
    'М-32',
    'Жду возврата',
    '+7 905 321-44-55',
    '2026-11-23'
  )!;
  assert.equal(queued.reservation.status, 'waiting');

  // Пока 0 экземпляров — нельзя выдать книгу из очереди
  const blockedPromote = applyReservationStatusTransition(
    queued.nextState,
    queued.reservation.id,
    'approved'
  );
  assert.equal(
    blockedPromote.reservations.find((r) => r.id === queued.reservation.id)?.status,
    'waiting'
  );

  // Предыдущий читатель возвращает книгу (res-101 -> returned) -> появляется 1 экземпляр
  const afterReturn = applyReservationStatusTransition(
    queued.nextState,
    'res-101',
    'returned'
  );
  const bk4AfterReturn = afterReturn.books.find((b) => b.id === 'bk-004')!;
  assert.equal(bk4AfterReturn.copiesAvailable, 1);
  assert.equal(bk4AfterReturn.status, 'available');

  // Теперь библиотекарь выдает книгу из листа ожидания -> экземпляр снова 0, статус 'approved'
  const afterIssueWaitlist = applyReservationStatusTransition(
    afterReturn,
    queued.reservation.id,
    'approved'
  );
  assert.equal(
    afterIssueWaitlist.reservations.find((r) => r.id === queued.reservation.id)?.status,
    'approved'
  );
  const bk4Final = afterIssueWaitlist.books.find((b) => b.id === 'bk-004')!;
  assert.equal(bk4Final.copiesAvailable, 0);
  assert.equal(bk4Final.status, 'borrowed');
});

test('отклонение обычной брони (new -> rejected) возвращает зарезервированный экземпляр', () => {
  const state = createFreshState();
  const bk2Before = state.books.find((b) => b.id === 'bk-002')!.copiesAvailable;
  const booked = submitReservationToState(
    state,
    'bk-002',
    'Смирнов Павел',
    'ИП-41'
  )!;
  assert.equal(
    booked.nextState.books.find((b) => b.id === 'bk-002')!.copiesAvailable,
    bk2Before - 1
  );

  const rejected = applyReservationStatusTransition(
    booked.nextState,
    booked.reservation.id,
    'rejected'
  );
  assert.equal(
    rejected.books.find((b) => b.id === 'bk-002')!.copiesAvailable,
    bk2Before
  );
});

test('validateFeedbackInput, validateBookForm, verifyAdminCredentials и computeLibraryMetrics работают точно', () => {
  const invalidFb = validateFeedbackInput({
    type: 'question',
    senderName: 'А',
    senderGroupOrRole: '',
    contactEmail: 'not-an-email',
    subject: 'Нет',
    message: 'Коротко',
  });
  assert.equal(invalidFb.valid, false);
  assert.equal(Object.keys(invalidFb.errors).length, 5);

  assert.equal(verifyAdminCredentials('admin', DEMO_ADMIN_CREDENTIALS.password), true);
  assert.equal(verifyAdminCredentials('admin', 'wrong'), false);
  assert.equal(formatRussianDate('2026-11-20'), '20 ноября 2026');

  const badBook = validateBookForm({
    title: 'А',
    author: '',
    category: 'ИТ и программирование',
    specialty: '09.02.07',
    year: 1800,
    publisher: '',
    isbn: '',
    pages: 100,
    bbk: '',
    shelfLocation: '',
    status: 'available',
    isNewArrival: true,
    description: '',
    copiesTotal: 0,
  });
  assert.equal(badBook.valid, false);

  const metrics = computeLibraryMetrics(createFreshState());
  assert.equal(metrics.totalTitles, 42);
  assert.equal(metrics.availableTitles, 40);
  assert.equal(metrics.pendingReservations, 5);
  assert.equal(metrics.waitingReservations, 3);
  assert.equal(metrics.unreadFeedback, 1);

  const directWaiting = createReservationRecord(
    [],
    INITIAL_BOOKS.find((b) => b.copiesAvailable === 0)!,
    'Тестов Иван',
    'М-11',
    '',
    '2026-11-23',
    'test@btmsx.ru'
  );
  assert.equal(directWaiting.status, 'waiting');
  assert.equal(directWaiting.ticketCode, 'ОЖ-2026-001');
});

test('pickRandomBookCover, formatGostBookCitation, sortCatalogBooks и findStudentReservations работают корректно', () => {
  // Проверка случайной обложки и смены без повтора
  const firstCover = pickRandomBookCover('ИТ и программирование', undefined, () => 0);
  const secondCover = pickRandomBookCover('ИТ и программирование', firstCover, () => 0);
  assert.ok(firstCover.startsWith('/src/assets/images/covers/bk-'));
  assert.notEqual(firstCover, secondCover);

  // Проверка генерации ссылки по ГОСТ Р 7.0.100-2018
  const gost = formatGostBookCitation(INITIAL_BOOKS[1]);
  assert.ok(gost.includes('Федоров Д. Ю.'));
  assert.ok(gost.includes('Юрайт, 2025'));
  assert.ok(gost.includes('342 с.'));
  assert.ok(gost.includes(`ISBN ${INITIAL_BOOKS[1].isbn}`));

  // Проверка сортировки каталога
  const byYear = sortCatalogBooks(INITIAL_BOOKS, 'year_desc');
  assert.ok(byYear[0].year >= byYear[byYear.length - 1].year);

  const byTitle = sortCatalogBooks(INITIAL_BOOKS, 'title_asc');
  assert.ok(byTitle[0].title.localeCompare(byTitle[1].title, 'ru') <= 0);

  const availableFirst = sortCatalogBooks(INITIAL_BOOKS, 'available_first');
  assert.ok(availableFirst[0].copiesAvailable > 0);
  assert.equal(availableFirst[availableFirst.length - 1].copiesAvailable, 0);

  // Проверка поиска заявок студента по талону, группе и ID устройства
  const byTicket = findStudentReservations(INITIAL_RESERVATIONS, 'БР-2026-002');
  assert.equal(byTicket.length, 1);
  assert.equal(byTicket[0].studentGroup, 'ИП-41');

  const byGroup = findStudentReservations(INITIAL_RESERVATIONS, 'м-21');
  assert.equal(byGroup.length, 2);
  assert.ok(byGroup.some((r) => r.ticketCode === 'ОЖ-2026-003'));

  const byDevice = findStudentReservations(INITIAL_RESERVATIONS, '', ['res-102']);
  assert.equal(byDevice.length, 1);
  assert.equal(byDevice[0].id, 'res-102');
});

test('42 реальные книги по 8 жанрам имеют полные метаданные (год, страницы, обложка, переплёт, язык, возраст)', () => {
  assert.equal(INITIAL_BOOKS.length, 42);
  for (const book of INITIAL_BOOKS) {
    assert.ok(book.year >= 1950 && book.year <= 2030, `Некорректный год у ${book.id}`);
    assert.ok(book.pages > 50, `Некорректное число страниц у ${book.id}`);
    assert.ok(
      book.coverUrl?.startsWith('/src/assets/images/covers/bk-'),
      `Отсутствует локальная обложка у ${book.id}`
    );
    assert.ok(book.language && book.language.length > 0, `Нет языка у ${book.id}`);
    assert.ok(book.binding && book.binding.length > 0, `Нет переплёта у ${book.id}`);
    assert.ok(book.ageRating && book.ageRating.length > 0, `Нет возраста у ${book.id}`);
    assert.ok(book.isbn.length >= 10, `Нет ISBN у ${book.id}`);
  }

  const counts = getCategoryCounts(INITIAL_BOOKS);
  assert.equal(counts['Механизация и ремонт'], 7);
  assert.equal(counts['Сельское хозяйство и агрономия'], 5);
  assert.equal(counts['ИТ и программирование'], 8);
  assert.equal(counts['Художественная литература'], 6);
  assert.equal(counts['Фантастика и приключения'], 5);
  assert.equal(counts['История и мемуары'], 4);
  assert.equal(counts['Научно-популярная литература'], 4);
  assert.equal(counts['Детективы и классика'], 3);

  const publishers = getUniquePublishers(INITIAL_BOOKS);
  assert.ok(publishers.length >= 6);
  const topPub = publishers[0];
  const filteredTopPub = filterCatalogBooks(INITIAL_BOOKS, {
    query: '',
    category: 'all',
    status: 'all',
    publisher: topPub.name,
  });
  assert.equal(filteredTopPub.length, topPub.count);

  const shelfBooks = filterCatalogBooks(INITIAL_BOOKS, {
    query: '',
    category: 'all',
    status: 'all',
    onlyBookshelf: true,
    bookshelfIds: ['bk-002', 'bk-001'],
  });
  assert.equal(shelfBooks.length, 2);

  const bulkGost = formatBulkGostBibliography(shelfBooks);
  assert.ok(bulkGost.startsWith('1. Богатырев'));
  assert.ok(bulkGost.includes('\n2. Федоров'));
});

test('computeCmsAnalytics корректно рассчитывает фонд, дефицит, штрафы с общей стоимостью и CSV-отчет', () => {
  const state = createFreshState();
  const report = computeCmsAnalytics(state, 2026, '2026-11-23');

  const expectedCopiesTotal = INITIAL_BOOKS.reduce((s, b) => s + b.copiesTotal, 0);
  const expectedCopiesAvail = INITIAL_BOOKS.reduce((s, b) => s + b.copiesAvailable, 0);
  const expectedBorrowed = expectedCopiesTotal - expectedCopiesAvail;

  const activeHoldsCount = INITIAL_RESERVATIONS.filter(
    (r) => r.status === 'new' || r.status === 'approved'
  ).length;

  // Суммы экземпляров и строгая 1-к-1 согласованность с активными бронями/выдачами
  assert.equal(report.summary.totalTitles, 42);
  assert.equal(report.summary.totalCopies, expectedCopiesTotal);
  assert.equal(report.summary.availableCopies, expectedCopiesAvail);
  assert.equal(report.summary.borrowedCopies, expectedBorrowed);
  assert.equal(report.summary.borrowedCopies, activeHoldsCount);
  assert.equal(activeHoldsCount, 19);
  assert.equal(
    report.summary.fundUtilizationPct,
    Math.round((expectedBorrowed / expectedCopiesTotal) * 100)
  );
  assert.equal(report.summary.waitlistCount, 3);
  assert.equal(report.summary.purchaseRequestsCount, 1);

  // Категории в сумме дают полный фонд
  const catCopiesSum = report.categoryBreakdown.reduce((acc, c) => acc + c.copiesTotal, 0);
  assert.equal(catCopiesSum, report.summary.totalCopies);

  // Дефицитные книги (0 экз. в наличии): bk-008 (2 в очереди) и bk-004 (1 в очереди)
  assert.equal(report.deficitBooks.length, 2);
  assert.equal(report.deficitBooks[0].bookId, 'bk-008');
  assert.equal(report.deficitBooks[0].waitlistCount, 2);

  // Аналитика штрафов по начальным данным (на 2026-11-23): 12 штрафов на общую сумму 3475 ₽ (оплачено 650 ₽, к оплате 2825 ₽)
  assert.equal(report.finesAnalytics.totalFinesCount, 12);
  assert.equal(report.finesAnalytics.totalAmountRub, 3475);
  assert.equal(report.finesAnalytics.paidAmountRub, 650);
  assert.equal(report.finesAnalytics.unpaidAmountRub, 2825);
  assert.equal(report.finesAnalytics.overdueActiveLoansCount, 4);
  assert.equal(report.finesAnalytics.byReason.length, 6);
  const byReasonSum = report.finesAnalytics.byReason.reduce((s, r) => s + r.totalAmountRub, 0);
  assert.equal(byReasonSum, report.finesAnalytics.totalAmountRub);

  // Безопасность на пустом состоянии (без деления на ноль)
  const emptyReport = computeCmsAnalytics({
    books: [],
    reservations: [],
    readerCards: [],
    news: [],
    feedback: [],
  });
  assert.equal(emptyReport.summary.fundUtilizationPct, 0);
  assert.equal(emptyReport.summary.freshFundPct, 0);
  assert.equal(emptyReport.finesAnalytics.totalAmountRub, 0);

  // Проверка формирования CSV-отчета (включая виды штрафов и итоговую сумму)
  const csv = buildAnalyticsCsvReport(report, '2026-11-23');
  assert.ok(csv.includes('Отчет по аналитике библиотеки ГАПОУ СО «БТМСХ»'));
  assert.ok(csv.includes('Механизация и ремонт'));
  assert.ok(csv.includes('ИТОГО: Общая стоимость за все штрафы'));
  assert.ok(csv.includes(';3475;'));
});

test('контроль срока сдачи, авторасчёт просрочки, запрет до выдачи и мультивыбор штрафов работают корректно', () => {
  assert.equal(diffIsoCalendarDays('2026-11-23', '2026-12-02'), 9);
  assert.equal(diffIsoCalendarDays('2026-11-23', '2026-11-15'), -8);
  assert.equal(formatRubles(1250), '1\u00A0250 ₽');

  const state = createFreshState();

  // Проверка права на выставление штрафа: только после выдачи книги ('approved' / 'returned')
  assert.equal(canIssueFineForReservation({ status: 'new' }), false);
  assert.equal(canIssueFineForReservation({ status: 'waiting' }), false);
  assert.equal(canIssueFineForReservation({ status: 'rejected' }), false);
  assert.equal(canIssueFineForReservation({ status: 'approved' }), true);
  assert.equal(canIssueFineForReservation({ status: 'returned' }), true);

  // Попытка выписать штраф неполученным заявкам ('new', 'waiting', 'rejected') полностью блокируется
  const blockedNew = addFineToReservation(state, 'res-102', { reasonId: 'damaged-book', amountRub: 300 });
  assert.equal(blockedNew.reservations.find((r) => r.id === 'res-102')!.fines?.length ?? 0, 0);
  const blockedWaiting = addFineToReservation(state, 'res-103', { reasonId: 'lost-ticket', amountRub: 150 });
  assert.equal(blockedWaiting.reservations.find((r) => r.id === 'res-103')!.fines?.length ?? 0, 0);
  const blockedRejected = addFineToReservation(state, 'res-106', { reasonId: 'lost-ticket', amountRub: 150 });
  assert.equal(blockedRejected.reservations.find((r) => r.id === 'res-106')!.fines?.length ?? 0, 0);

  // Автоматический подсчёт просрочки: на 2026-11-24 у res-104 (до 15 ноя) ровно ОДИН штраф 9 дн. = 225 ₽ без дублей
  const syncedNov24 = syncAutoOverdueFines(state, '2026-11-24');
  const res104Nov24 = syncedNov24.reservations.find((r) => r.id === 'res-104')!;
  const overdueFines = (res104Nov24.fines ?? []).filter((f) => f.reasonId === 'overdue-book');
  assert.equal(overdueFines.length, 1);
  assert.equal(overdueFines[0].daysOverdue, 9);
  assert.equal(overdueFines[0].amountRub, 225);
  assert.equal(overdueFines[0].autoCalculated, true);

  // Повторный sync в тот же день не дублирует и не меняет состояние
  assert.equal(syncAutoOverdueFines(syncedNov24, '2026-11-24'), syncedNov24);

  // Вручную нельзя начислить дубль просрочки ('overdue-book') или 'no-show' на выданную книгу
  const blockedAutoDup = addFinesToReservation(syncedNov24, 'res-104', [
    { reasonId: 'overdue-book', daysOverdue: 9, amountRub: 225 },
    { reasonId: 'no-show', amountRub: 100 },
  ]);
  assert.equal(blockedAutoDup.reservations.find((r) => r.id === 'res-104')!.fines!.length, 1);

  // При возврате книги просрочка фиксируется на дате возврата и перестаёт расти
  const returnedOn24 = applyReservationStatusTransition(syncedNov24, 'res-104', 'returned', '2026-11-24');
  const afterLaterSync = syncAutoOverdueFines(returnedOn24, '2026-12-01');
  const res104Frozen = afterLaterSync.reservations.find((r) => r.id === 'res-104')!;
  assert.equal(res104Frozen.returnedAt, '2026-11-24');
  assert.equal(res104Frozen.fines![0].daysOverdue, 9);
  assert.equal(res104Frozen.fines![0].amountRub, 225);

  // На возвращённую книгу нельзя выписать штраф «Утеря книги»
  const availReturned = getManualFineAvailability(res104Frozen, []);
  assert.equal(availReturned['lost-book'].allowed, false);
  const blockedLostReturned = addFineToReservation(afterLaterSync, 'res-104', {
    reasonId: 'lost-book',
    amountRub: 1000,
  });
  assert.equal(blockedLostReturned.reservations.find((r) => r.id === 'res-104')!.fines!.length, 1);

  // Списание автопросрочки ставит overdueWaived и не даёт системе начислить её заново, а restore возобновляет
  const waived = removeReservationFine(syncedNov24, 'res-104', overdueFines[0].id);
  assert.equal(waived.reservations.find((r) => r.id === 'res-104')!.overdueWaived, true);
  assert.equal(syncAutoOverdueFines(waived, '2026-11-25').reservations.find((r) => r.id === 'res-104')!.fines!.length, 0);
  const restored = restoreAutoOverdueForReservation(waived, 'res-104', '2026-11-25');
  assert.equal(restored.reservations.find((r) => r.id === 'res-104')!.fines![0].daysOverdue, 10);
  assert.equal(restored.reservations.find((r) => r.id === 'res-104')!.fines![0].amountRub, 250);

  // Выдача новой брони (new -> approved) автоматически ставит срок сдачи +14 дней
  const issuedState = applyReservationStatusTransition(state, 'res-102', 'approved', '2026-11-23');
  const issuedRes = issuedState.reservations.find((r) => r.id === 'res-102')!;
  assert.equal(issuedRes.issuedAt, '2026-11-23');
  assert.equal(issuedRes.dueDate, '2026-12-07');

  // Мультивыбор: начисляем 3 совместимых штрафа одновременно + проверяем взаимоисключение порчи и утери
  const withMultiFines = addFinesToReservation(issuedState, 'res-102', [
    { reasonId: 'lost-ticket', amountRub: 150, note: 'Акт № 12', issuedAt: '2026-11-23' },
    { reasonId: 'damaged-book', amountRub: 450, note: 'Акт № 12', issuedAt: '2026-11-23' },
    { reasonId: 'lost-book', amountRub: 1000, note: 'Конфликт с порчей — должен быть отклонён' },
    { reasonId: 'third-party', amountRub: 200, note: 'Акт № 12', issuedAt: '2026-11-23' },
  ]);
  const res102Fines = withMultiFines.reservations.find((r) => r.id === 'res-102')!.fines!;
  // lost-book отклонён из-за конфликта с damaged-book -> ровно 3 штрафа (150 + 450 + 200 = 800 ₽)
  assert.equal(res102Fines.length, 3);
  assert.equal(res102Fines.some((f) => f.reasonId === 'lost-book'), false);

  const reportAfterAdd = computeCmsAnalytics(withMultiFines, 2026, '2026-11-23');
  assert.equal(reportAfterAdd.finesAnalytics.totalAmountRub, 4275);
  assert.equal(reportAfterAdd.finesAnalytics.unpaidAmountRub, 3625);

  // Отметка об оплате и удаление одного штрафа
  const damagedFine = res102Fines.find((f) => f.reasonId === 'damaged-book')!;
  const paidState = toggleReservationFinePaid(withMultiFines, 'res-102', damagedFine.id);
  const reportAfterPay = computeCmsAnalytics(paidState, 2026, '2026-11-23');
  assert.equal(reportAfterPay.finesAnalytics.paidAmountRub, 1100);

  const removedState = removeReservationFine(paidState, 'res-102', damagedFine.id);
  const reportAfterRemove = computeCmsAnalytics(removedState, 2026, '2026-11-23');
  assert.equal(reportAfterRemove.finesAnalytics.totalAmountRub, 3825);

  // Расчет тарифов штрафов
  assert.equal(calculatePenaltyAmount('lost-ticket'), 150);
  assert.equal(calculatePenaltyAmount('overdue-book', 5), 125);
  assert.equal(calculatePenaltyAmount('lost-book'), 1000);
});

test('снятие книги с выдачи, управление остатками на складе и безопасное удаление сохраняют все брони и штрафы', () => {
  const state = createFreshState();

  // 1. Снятие книги MySQL (bk-003) с выдачи скрывает её из публичного каталога и блокирует новые брони
  const archivedState = toggleBookArchived(state, 'bk-003');
  const publicVisible = filterCatalogBooks(archivedState.books, {
    query: 'MySQL',
    category: 'all',
    status: 'all',
  });
  assert.equal(publicVisible.length, 0);

  const adminVisible = filterCatalogBooks(archivedState.books, {
    query: 'MySQL',
    category: 'all',
    status: 'all',
    includeArchived: true,
  });
  assert.equal(adminVisible.length, 1);
  assert.equal(adminVisible[0].archived, true);
  assert.equal(
    submitReservationToState(archivedState, 'bk-003', 'Иванов Иван', 'ИП-41'),
    null
  );

  // 2. Склад: изменение количества экземпляров не даёт уйти ниже числа выданных копий
  // У bk-004: copiesTotal=3, copiesAvailable=0 (все 3 на руках) -> уменьшить нельзя, увеличить можно
  const afterDecBlocked = adjustBookStock(state, 'bk-004', -3);
  assert.equal(afterDecBlocked.books.find((b) => b.id === 'bk-004')!.copiesTotal, 3);
  assert.equal(afterDecBlocked.books.find((b) => b.id === 'bk-004')!.copiesAvailable, 0);

  const afterInc = adjustBookStock(state, 'bk-004', 2);
  const bk4Inc = afterInc.books.find((b) => b.id === 'bk-004')!;
  assert.equal(bk4Inc.copiesTotal, 5);
  assert.equal(bk4Inc.copiesAvailable, 2);
  assert.equal(bk4Inc.status, 'available');

  // 3. Сценарий пользователя: выдали MySQL (bk-003) студенту и затем удалили книгу — бронь и штрафы полностью сохранились!
  const bookedMysql = submitReservationToState(
    state,
    'bk-003',
    'Сидоров Алексей Петрович',
    'ИП-41',
    'Для практики по базам данных',
    '+7 905 555-66-77',
    '2026-11-23'
  )!;
  const issuedMysql = applyReservationStatusTransition(
    bookedMysql.nextState,
    bookedMysql.reservation.id,
    'approved',
    '2026-11-23'
  );
  const finedMysql = addFineToReservation(issuedMysql, bookedMysql.reservation.id, {
    reasonId: 'lost-ticket',
    amountRub: 150,
    issuedAt: '2026-11-23',
  });

  // Удаляем книгу MySQL из каталога
  const afterDelete = deleteBookPreservingRecords(finedMysql, 'bk-003');
  assert.equal(afterDelete.books.some((b) => b.id === 'bk-003'), false);

  // Бронь, данные студента и штраф полностью сохранились!
  const preservedRes = afterDelete.reservations.find((r) => r.id === bookedMysql.reservation.id);
  assert.ok(preservedRes);
  assert.equal(preservedRes.bookTitle, 'MySQL на примерах');
  assert.equal(preservedRes.studentName, 'Сидоров Алексей Петрович');
  assert.equal(preservedRes.status, 'approved');
  assert.equal(preservedRes.fines?.length, 1);
  assert.equal(preservedRes.fines![0].amountRub, 150);

  // И можно принять возврат даже после удаления книги без ошибок!
  const returnedAfterDelete = applyReservationStatusTransition(
    afterDelete,
    bookedMysql.reservation.id,
    'returned',
    '2026-11-24'
  );
  assert.equal(
    returnedAfterDelete.reservations.find((r) => r.id === bookedMysql.reservation.id)!.status,
    'returned'
  );
});

test('талон бронирования рассчитывает срок 2 недели (14 дней), проверяет согласие и включает отказ от ответственности и штрафы', () => {
  // 14 дней с переходом через границу месяца
  assert.equal(computePickupDeadline('2026-11-23', 14), '2026-12-07');
  assert.equal(computePickupDeadline('2026-12-25', 14), '2027-01-08');

  const availableBook = INITIAL_BOOKS[0];

  // Неотмеченная галочка согласия блокирует бронирование
  const rejectedWithoutTerms = validateBookingInput({
    book: availableBook,
    studentName: 'Иванов Алексей Сергеевич',
    studentGroup: 'ИП-41',
    termsAccepted: false,
  });
  assert.equal(rejectedWithoutTerms.valid, false);
  assert.ok(rejectedWithoutTerms.errors.termsAccepted);

  // С отмеченной галочкой согласия форма валидна
  const acceptedWithTerms = validateBookingInput({
    book: availableBook,
    studentName: 'Иванов Алексей Сергеевич',
    studentGroup: 'ИП-41',
    termsAccepted: true,
  });
  assert.equal(acceptedWithTerms.valid, true);

  // Генерация имени файла и HTML-талона (с экранированием пользовательского ввода)
  const reservation = createReservationRecord(
    INITIAL_RESERVATIONS,
    availableBook,
    'Сидоров <script>alert(1)</script> Иван',
    'ИП-41',
    'Заберу после пары',
    '2026-11-23',
    '+7 (905) 111-22-33'
  );
  assert.equal(getPickupVoucherFilename(reservation), 'talon-btmsx-BR-2026-028.html');

  const html = buildPickupVoucherHtml(reservation, availableBook);
  assert.ok(html.includes('ТАЛОН НА ПОЛУЧЕНИЕ КНИГИ'));
  assert.ok(html.includes('БР-2026-028'));
  assert.ok(html.includes('2 недели (14 календарных дней)'));
  assert.ok(html.includes('7 декабря 2026'));
  assert.ok(html.includes('не несёт никакой ответственности'));
  assert.ok(html.includes('Утеря или порча талона'));
  assert.ok(html.includes('150 ₽'));
  assert.ok(html.includes('Просрочка возврата книги'));
  assert.ok(html.includes('25 ₽ / день'));
  // Защита от XSS в HTML-талоне
  assert.equal(html.includes('<script>alert(1)</script>'), false);
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
});

test('цифровые формуляры читателей, очная выдача без брони, автосписание/пополнение склада, продление и контрольный листок', () => {
  const state = createFreshState();
  assert.equal(state.readerCards.length, 12);

  // 1. Валидация анкеты формуляра
  const invalidCard = validateReaderCardInput({
    fullName: 'Иван',
    role: 'student',
    groupOrDepartment: '',
    documentType: 'student_id',
    documentNumber: '1',
    phone: '123',
  });
  assert.equal(invalidCard.valid, false);
  assert.equal(Object.keys(invalidCard.errors).length, 4);

  // 2. Очная выдача 2 книг с моментальным созданием нового цифрового формуляра (ЧБ-2026-013)
  const bk5Before = state.books.find((b) => b.id === 'bk-005')!.copiesAvailable;
  const bk6Before = state.books.find((b) => b.id === 'bk-006')!.copiesAvailable;

  const walkIn = issueBooksWithoutReservation(
    state,
    {
      newReaderCard: {
        fullName: 'Смирнов Егор Андреевич',
        role: 'student',
        groupOrDepartment: 'аг-11',
        documentType: 'student_id',
        documentNumber: 'СБ № 26-104',
        phone: '+7 (905) 999-88-77',
      },
      items: [
        { bookId: 'bk-005', inventoryNumber: 'ИНВ-105', bookConditionOnIssue: 'excellent' },
        { bookId: 'bk-006', inventoryNumber: 'ИНВ-206', bookConditionOnIssue: 'worn' },
      ],
      loanType: 'home',
      loanDays: 14,
      comment: 'Для подготовки к лабораторной',
    },
    '2026-11-23'
  );
  assert.equal(walkIn.ok, true);
  if (!walkIn.ok) return;

  assert.equal(walkIn.wasNewCardCreated, true);
  assert.equal(walkIn.card.cardNumber, 'ЧБ-2026-013');
  assert.equal(walkIn.card.groupOrDepartment, 'АГ-11');
  assert.equal(walkIn.createdReservations.length, 2);
  assert.equal(walkIn.createdReservations[0].ticketCode, 'ВД-2026-028');
  assert.equal(walkIn.createdReservations[1].ticketCode, 'ВД-2026-029');
  assert.equal(walkIn.createdReservations[0].source, 'walk-in');
  assert.equal(walkIn.createdReservations[0].dueDate, '2026-12-07');

  // Остатки обеих книг автоматически уменьшились ровно на 1
  assert.equal(
    walkIn.nextState.books.find((b) => b.id === 'bk-005')!.copiesAvailable,
    bk5Before - 1
  );
  assert.equal(
    walkIn.nextState.books.find((b) => b.id === 'bk-006')!.copiesAvailable,
    bk6Before - 1
  );

  // 3. Возврат первой книги автоматически пополняет склад на +1
  const afterReturnOne = applyReservationStatusTransition(
    walkIn.nextState,
    walkIn.createdReservations[0].id,
    'returned',
    '2026-11-25'
  );
  assert.equal(
    afterReturnOne.books.find((b) => b.id === 'bk-005')!.copiesAvailable,
    bk5Before
  );

  // 4. Защита допуска: заблокированный формуляр rc-008 не может получить книгу
  const blockedAttempt = issueBooksWithoutReservation(
    afterReturnOne,
    {
      readerCardId: 'rc-008',
      items: [{ bookId: 'bk-005' }],
      loanType: 'home',
      loanDays: 14,
    },
    '2026-11-23'
  );
  assert.equal(blockedAttempt.ok, false);

  // Повторная выдача книги, которая уже на руках у читателя (bk-006), блокируется
  const duplicateAttempt = issueBooksWithoutReservation(
    afterReturnOne,
    {
      readerCardId: walkIn.card.id,
      items: [{ bookId: 'bk-006' }],
      loanType: 'home',
      loanDays: 14,
    },
    '2026-11-23'
  );
  assert.equal(duplicateAttempt.ok, false);

  // Гость (guest) принудительно получает режим «читальный зал» на 1 день, даже если запрошен 'home'
  const guestCardCreated = createReaderCard(
    afterReturnOne,
    {
      fullName: 'Гостевой <script>x</script> Читатель',
      role: 'guest',
      groupOrDepartment: 'Сторонний слушатель',
      documentType: 'passport',
      documentNumber: '63 14 № 123456',
      phone: '+7 (900) 111-22-33',
    },
    '2026-11-23'
  );
  const guestLoan = issueBooksWithoutReservation(
    guestCardCreated.nextState,
    {
      readerCardId: guestCardCreated.card.id,
      items: [{ bookId: 'bk-005', inventoryNumber: 'ИНВ-555', bookConditionOnIssue: 'good' }],
      loanType: 'home',
      loanDays: 30,
    },
    '2026-11-23'
  );
  assert.equal(guestLoan.ok, true);
  if (!guestLoan.ok) return;
  assert.equal(guestLoan.createdReservations[0].loanType, 'reading_room');
  assert.equal(guestLoan.createdReservations[0].dueDate, '2026-11-24');

  // 5. Продление срока (+14 дней): успешно до 2 раз, на 3-й раз и при наличии листа ожидания — блокируется
  const ext1 = extendReservationLoan(
    walkIn.nextState,
    walkIn.createdReservations[1].id,
    14,
    '2026-11-23'
  );
  assert.equal(ext1.ok, true);
  if (!ext1.ok) return;
  assert.equal(ext1.newDueDate, '2026-12-21');

  const ext2 = extendReservationLoan(
    ext1.nextState,
    walkIn.createdReservations[1].id,
    14,
    '2026-11-23'
  );
  assert.equal(ext2.ok, true);
  if (!ext2.ok) return;
  assert.equal(ext2.newDueDate, '2027-01-04');

  const ext3Blocked = extendReservationLoan(
    ext2.nextState,
    walkIn.createdReservations[1].id,
    14,
    '2026-11-23'
  );
  assert.equal(ext3Blocked.ok, false);

  // res-101 на книгу bk-004 имеет читателя в листе ожидания (res-119) -> продление блокируется
  const waitlistExtBlocked = extendReservationLoan(state, 'res-101', 14, '2026-11-23');
  assert.equal(waitlistExtBlocked.ok, false);

  // 6. Редактирование, блокировка и безопасное удаление формуляра (выдачи сохраняются)
  const renamed = updateReaderCard(walkIn.nextState, walkIn.card.id, {
    fullName: 'Смирнов Егор Андреевич-Обновлённый',
    role: 'student',
    groupOrDepartment: 'АГ-12',
    documentType: 'student_id',
    documentNumber: 'СБ № 26-104',
    phone: '+7 (905) 999-88-77',
  });
  assert.equal(
    renamed.reservations.find((r) => r.id === walkIn.createdReservations[0].id)!.studentGroup,
    'АГ-12'
  );

  const blocked = toggleReaderCardBlocked(renamed, walkIn.card.id, 'Не сдал учебники');
  const blockedCard = blocked.readerCards.find((c) => c.id === walkIn.card.id)!;
  assert.equal(blockedCard.status, 'blocked');
  const summaryBlocked = getReaderLoanSummary(blocked, blockedCard, '2026-11-23');
  assert.equal(summaryBlocked.activeLoans.length, 2);
  assert.ok(summaryBlocked.warnings.some((w) => w.includes('Формуляр заблокирован')));

  const deletedCardState = deleteReaderCardPreservingLoans(blocked, walkIn.card.id);
  assert.equal(
    deletedCardState.readerCards.some((c) => c.id === walkIn.card.id),
    false
  );
  // Записи выдачи в журнале сохранились
  assert.ok(
    deletedCardState.reservations.some((r) => r.id === walkIn.createdReservations[0].id)
  );

  // 7. Печатный HTML «Контрольный листок очной выдачи» с экранированием XSS
  const receiptHtml = buildWalkInLoanReceiptHtml(
    guestLoan.createdReservations[0],
    guestLoan.nextState.books.find((b) => b.id === 'bk-005'),
    guestCardCreated.card
  );
  assert.ok(receiptHtml.includes('КОНТРОЛЬНЫЙ ЛИСТОК ОЧНОЙ ВЫДАЧИ'));
  assert.ok(receiptHtml.includes(guestLoan.createdReservations[0].ticketCode));
  assert.ok(receiptHtml.includes(guestCardCreated.card.cardNumber));
  assert.ok(receiptHtml.includes('ИНВ-555'));
  assert.ok(receiptHtml.includes('Читальный зал'));
  assert.equal(receiptHtml.includes('<script>x</script>'), false);
  assert.ok(receiptHtml.includes('&lt;script&gt;x&lt;/script&gt;'));
});


