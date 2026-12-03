/**
 * Модальное окно CMS «Очная выдача книги без брони (приём читателя)».
 * Воспроизводит реальный приём на абонементе БТМСХ:
 * 1. Памятка проверки документов (студенческий / паспорт / удостоверение);
 * 2. Поиск существующего цифрового формуляра ИЛИ моментальное оформление нового (если карточки ещё нет);
 * 3. Проверка допуска (блокировка, долги, просрочки, лимит книг на руках);
 * 4. Выбор 1 или нескольких книг с полки с фиксацией инвентарного №, состояния и режима выдачи;
 * 5. Автоматическое уменьшение остатка экземпляров на складе (-1) и печать контрольного листка возврата.
 */

import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Download,
  Lock,
  Search,
  ShieldAlert,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  BOOK_CONDITION_LABELS,
  READER_DOCUMENT_LABELS,
  READER_ROLE_META,
} from '../data/seedData';
import {
  BookCondition,
  LibraryState,
  LoanType,
  ReaderCard,
  ReaderDocumentType,
  ReaderRole,
  Reservation,
} from '../types/library';
import {
  buildWalkInLoanReceiptHtml,
  computePickupDeadline,
  formatRubles,
  formatRussianDate,
  generateNextReaderCardNumber,
  getReaderLoanSummary,
  IssueWalkInBooksInput,
  IssueWalkInBooksResult,
  ReaderCardFormInput,
} from '../utils/libraryLogic';

interface WalkInLoanModalProps {
  state: LibraryState;
  initialBookId?: string;
  initialReaderCardId?: string;
  onClose: () => void;
  onSubmitWalkIn: (input: IssueWalkInBooksInput) => IssueWalkInBooksResult;
}

interface SelectedBookDraft {
  bookId: string;
  inventoryNumber: string;
  bookConditionOnIssue: BookCondition;
}

export function WalkInLoanModal({
  state,
  initialBookId,
  initialReaderCardId,
  onClose,
  onSubmitWalkIn,
}: WalkInLoanModalProps) {
  const cards = state.readerCards ?? [];
  const availableBooks = useMemo(
    () => state.books.filter((b) => !b.archived && b.copiesAvailable > 0),
    [state.books]
  );

  // Режим шага 1: существующий формуляр или оформление нового формуляра прямо на приёме
  const [readerMode, setReaderMode] = useState<'existing' | 'new'>(
    initialReaderCardId || cards.length > 0 ? 'existing' : 'new'
  );
  const [readerQuery, setReaderQuery] = useState('');
  const [selectedCardId, setSelectedCardId] = useState<string>(initialReaderCardId ?? '');

  // Поля нового цифрового формуляра (если читатель пришёл впервые)
  const [newCard, setNewCard] = useState<ReaderCardFormInput>(() => ({
    cardNumber: generateNextReaderCardNumber(cards),
    fullName: '',
    role: 'student',
    groupOrDepartment: '',
    documentType: 'student_id',
    documentNumber: '',
    phone: '',
    email: '',
    address: '',
    notes: '',
  }));

  // Шаг 2: выбор 1 или нескольких книг с полки
  const [bookQuery, setBookQuery] = useState('');
  const [selectedBooks, setSelectedBooks] = useState<SelectedBookDraft[]>(() =>
    initialBookId && availableBooks.some((b) => b.id === initialBookId)
      ? [{ bookId: initialBookId, inventoryNumber: '', bookConditionOnIssue: 'good' }]
      : []
  );

  // Условия выдачи
  const initialRole: ReaderRole =
    cards.find((c) => c.id === initialReaderCardId)?.role ?? 'student';
  const [loanType, setLoanType] = useState<LoanType>(
    READER_ROLE_META[initialRole].homeLoanAllowed ? 'home' : 'reading_room'
  );
  const [loanDays, setLoanDays] = useState<number>(READER_ROLE_META[initialRole].defaultLoanDays);
  const [comment, setComment] = useState('');
  const [docChecked, setDocChecked] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // Результат успешной выдачи
  const [successResult, setSuccessResult] = useState<{
    card: ReaderCard;
    createdReservations: Reservation[];
    wasNewCardCreated: boolean;
  } | null>(null);

  const selectedCard = cards.find((c) => c.id === selectedCardId) ?? null;
  const selectedCardSummary = selectedCard ? getReaderLoanSummary(state, selectedCard) : null;
  const activeRole: ReaderRole =
    readerMode === 'existing' ? selectedCard?.role ?? 'student' : newCard.role;
  const activeRoleMeta = READER_ROLE_META[activeRole];

  const todayIso = new Date().toISOString().slice(0, 10);
  const effectiveLoanType: LoanType = activeRoleMeta.homeLoanAllowed ? loanType : 'reading_room';
  const effectiveLoanDays = effectiveLoanType === 'reading_room' ? 1 : Math.max(1, loanDays);
  const previewDueDate = computePickupDeadline(todayIso, effectiveLoanDays);

  const filteredReaders = useMemo(() => {
    const q = readerQuery.trim().toLowerCase();
    if (!q) return cards.slice(0, 8);
    return cards.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) ||
        c.cardNumber.toLowerCase().includes(q) ||
        c.groupOrDepartment.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.documentNumber.toLowerCase().includes(q)
    );
  }, [cards, readerQuery]);

  const filteredBooks = useMemo(() => {
    const q = bookQuery.trim().toLowerCase();
    if (!q) return availableBooks;
    return availableBooks.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.shelfLocation.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q)
    );
  }, [availableBooks, bookQuery]);

  const handleSelectExistingCard = (card: ReaderCard) => {
    setSelectedCardId(card.id);
    const meta = READER_ROLE_META[card.role];
    setLoanType(meta.homeLoanAllowed ? 'home' : 'reading_room');
    setLoanDays(meta.defaultLoanDays);
    setSubmitError('');
  };

  const handleNewCardRoleChange = (role: ReaderRole) => {
    const meta = READER_ROLE_META[role];
    setNewCard((prev) => ({
      ...prev,
      role,
      documentType: meta.defaultDocumentType,
    }));
    setLoanType(meta.homeLoanAllowed ? 'home' : 'reading_room');
    setLoanDays(meta.defaultLoanDays);
  };

  const toggleBookSelection = (bookId: string) => {
    setSelectedBooks((prev) => {
      if (prev.some((item) => item.bookId === bookId)) {
        return prev.filter((item) => item.bookId !== bookId);
      }
      return [...prev, { bookId, inventoryNumber: '', bookConditionOnIssue: 'good' }];
    });
    setSubmitError('');
  };

  const updateBookDraft = (bookId: string, patch: Partial<SelectedBookDraft>) => {
    setSelectedBooks((prev) =>
      prev.map((item) => (item.bookId === bookId ? { ...item, ...patch } : item))
    );
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!docChecked) {
      setSubmitError(
        'Подтвердите проверку документа читателя и ознакомление со сроком возврата.'
      );
      return;
    }
    if (selectedBooks.length === 0) {
      setSubmitError('Выберите хотя бы одну книгу с полки для выдачи.');
      return;
    }

    const payload: IssueWalkInBooksInput = {
      ...(readerMode === 'existing'
        ? { readerCardId: selectedCardId }
        : { newReaderCard: newCard }),
      items: selectedBooks,
      loanType: effectiveLoanType,
      loanDays: effectiveLoanDays,
      comment,
    };

    const result = onSubmitWalkIn(payload);
    if (!result.ok) {
      setSubmitError(result.error);
      return;
    }

    setSubmitError('');
    setSuccessResult({
      card: result.card,
      createdReservations: result.createdReservations,
      wasNewCardCreated: result.wasNewCardCreated,
    });
  };

  const handleDownloadReceipt = (res: Reservation, card: ReaderCard) => {
    const book = state.books.find((b) => b.id === res.bookId);
    const html = buildWalkInLoanReceiptHtml(res, book, card);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `listok-vydachi-${res.ticketCode.replace(/[^A-Za-z0-9-]/g, '')}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="walkin-loan-title"
      data-testid="walkin-loan-modal"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#111D29]/60 p-4 backdrop-blur-xs"
    >
      <div className="a11y-surface my-6 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#DCE3DE] bg-white shadow-2xl">
        {/* Шапка модального окна */}
        <div className="flex items-start justify-between gap-4 border-b border-[#DCE3DE] bg-[#F8FAF9] px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded border border-[#14532D]/30 bg-[#F0F7F2] px-2 py-0.5 text-[11px] font-semibold text-[#14532D]">
                <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Очный приём на абонементе (без брони)
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-[#4A5B69]">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Видит только библиотекарь
              </span>
            </div>
            <h2
              id="walkin-loan-title"
              className="mt-1 font-display text-xl font-semibold text-[#111D29]"
            >
              Выдача книги без предварительной брони
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно очной выдачи"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[#4A5B69] hover:bg-[#E2EAE4]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Тело окна */}
        {successResult ? (
          <div className="overflow-y-auto p-6" data-testid="walkin-loan-success">
            <div className="rounded-lg border border-[#14532D]/35 bg-[#F0F7F2] p-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-[#14532D]" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-lg font-semibold text-[#14532D]">
                    Очная выдача оформлена ({successResult.createdReservations.length} экз.)
                  </h3>
                  <p className="mt-1 text-sm text-[#111D29]">
                    Читатель: <strong>{successResult.card.fullName}</strong> (
                    {successResult.card.groupOrDepartment}) · Цифровой формуляр:{' '}
                    <strong className="font-mono-tabular">{successResult.card.cardNumber}</strong>
                    {successResult.wasNewCardCreated && (
                      <span className="ml-2 rounded bg-[#14532D] px-2 py-0.5 text-[11px] font-semibold text-white">
                        Новый формуляр создан
                      </span>
                    )}
                  </p>
                  <p className="mt-1 text-xs text-[#2C3B47]">
                    Остаток выданных книг на складе <strong>автоматически уменьшен на −1 экз.</strong>{' '}
                    При приёме возврата остаток автоматически пополнится обратно.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {successResult.createdReservations.map((res) => {
                const updatedBook = state.books.find((b) => b.id === res.bookId);
                return (
                  <div
                    key={res.id}
                    className="flex flex-col justify-between gap-3 rounded-lg border border-[#DCE3DE] bg-white p-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono-tabular font-bold text-[#14532D]">
                          {res.ticketCode}
                        </span>
                        <span className="text-[#4A5B69]">
                          Срок возврата: <strong>{formatRussianDate(res.dueDate ?? '')}</strong>
                        </span>
                        {res.inventoryNumber && (
                          <span className="font-mono-tabular text-[#4A5B69]">
                            · {res.inventoryNumber}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm font-semibold text-[#111D29]">{res.bookTitle}</p>
                      {updatedBook && (
                        <p className="mt-0.5 text-xs text-[#4A5B69]">
                          Новый остаток на полках склада:{' '}
                          <strong className="text-[#14532D]">
                            {updatedBook.copiesAvailable} из {updatedBook.copiesTotal} шт.
                          </strong>
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDownloadReceipt(res, successResult.card)}
                      className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md border border-[#14532D]/40 bg-[#F0F7F2] px-3.5 py-1.5 text-xs font-semibold text-[#14532D] hover:bg-[#E1EFE6]"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Контрольный листок</span>
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex justify-end border-t border-[#EDF1EE] pt-4">
              <button
                type="button"
                data-primary="true"
                onClick={onClose}
                className="min-h-10 rounded-md bg-[#14532D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22]"
              >
                Готово
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
            <div className="space-y-6 overflow-y-auto p-6">
              {/* Памятка библиотекаря на реальном приёме */}
              <div className="rounded-lg border border-[#DCE3DE] bg-[#F8FAF9] p-3.5 text-xs text-[#2C3B47]">
                <p className="font-semibold text-[#111D29]">
                  Регламент очного приёма (что спросить у человека без брони):
                </p>
                <ol className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
                  <li>
                    <strong>1. Документ:</strong> студенческий билет, служебное удостоверение или
                    паспорт РФ (гости — только в читальном зале).
                  </li>
                  <li>
                    <strong>2. Цифровой формуляр:</strong> найдите карточку читателя или заведите
                    новую прямо здесь за 20 секунд.
                  </li>
                  <li>
                    <strong>3. Проверка допуска:</strong> убедитесь, что билет не заблокирован и
                    не превышен лимит книг на руках.
                  </li>
                  <li>
                    <strong>4. Списание со склада:</strong> при выдаче остаток на полке
                    уменьшится автоматически, при возврате — пополнится.
                  </li>
                </ol>
              </div>

              {/* ШАГ 1: ЧИТАТЕЛЬ И ЦИФРОВОЙ ФОРМУЛЯР */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#111D29]">
                    Шаг 1. Читатель и цифровой формуляр
                  </h3>
                  <div
                    role="group"
                    aria-label="Выбор или создание формуляра"
                    className="inline-flex rounded-md bg-[#F0F4F1] p-1"
                  >
                    <button
                      type="button"
                      data-testid="walkin-mode-existing"
                      onClick={() => {
                        setReaderMode('existing');
                        setSubmitError('');
                      }}
                      className={`inline-flex min-h-8 items-center gap-1.5 rounded px-3 py-1 text-xs font-semibold transition-colors ${
                        readerMode === 'existing'
                          ? 'bg-white text-[#14532D] shadow-xs'
                          : 'text-[#4A5B69] hover:text-[#111D29]'
                      }`}
                    >
                      <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Найти формуляр ({cards.length})</span>
                    </button>
                    <button
                      type="button"
                      data-testid="walkin-mode-new"
                      onClick={() => {
                        setReaderMode('new');
                        setSubmitError('');
                      }}
                      className={`inline-flex min-h-8 items-center gap-1.5 rounded px-3 py-1 text-xs font-semibold transition-colors ${
                        readerMode === 'new'
                          ? 'bg-white text-[#14532D] shadow-xs'
                          : 'text-[#4A5B69] hover:text-[#111D29]'
                      }`}
                    >
                      <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Создать новый (пришёл впервые)</span>
                    </button>
                  </div>
                </div>

                {readerMode === 'existing' ? (
                  <div className="space-y-3">
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        data-testid="walkin-reader-search"
                        value={readerQuery}
                        onChange={(e) => setReaderQuery(e.target.value)}
                        placeholder="Поиск формуляра по ФИО, № билета (ЧБ-...), группе, телефону..."
                        className="min-h-10 w-full rounded-md border border-[#C6D1CA] bg-white py-2 pr-3 pl-9 text-xs text-[#111D29] focus:border-[#14532D] focus:outline-none"
                      />
                    </div>

                    <div className="grid max-h-48 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                      {filteredReaders.map((card) => {
                        const s = getReaderLoanSummary(state, card);
                        const isPicked = selectedCardId === card.id;
                        return (
                          <button
                            key={card.id}
                            type="button"
                            data-testid={`walkin-pick-reader-${card.id}`}
                            onClick={() => handleSelectExistingCard(card)}
                            className={`rounded-md border p-2.5 text-left transition-colors ${
                              isPicked
                                ? 'border-[#14532D] bg-[#F0F7F2] ring-1 ring-[#14532D]/30'
                                : 'border-[#DCE3DE] bg-white hover:bg-[#FAFDFB]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 text-[11px]">
                              <span className="font-mono-tabular font-bold text-[#14532D]">
                                {card.cardNumber}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 font-semibold ${
                                  card.status === 'blocked'
                                    ? 'bg-[#FEF2F2] text-[#991B1B]'
                                    : 'bg-[#F0F4F1] text-[#2C3B47]'
                                }`}
                              >
                                {card.status === 'blocked'
                                  ? 'Заблокирован'
                                  : READER_ROLE_META[card.role].shortLabel}
                              </span>
                            </div>
                            <p className="mt-1 truncate text-xs font-semibold text-[#111D29]">
                              {card.fullName}
                            </p>
                            <p className="truncate text-[11px] text-[#4A5B69]">
                              {card.groupOrDepartment} · На руках: {s.activeLoans.length}/
                              {s.maxLoansAllowed}
                              {s.unpaidFinesRub > 0
                                ? ` · Долг ${formatRubles(s.unpaidFinesRub)}`
                                : ''}
                            </p>
                          </button>
                        );
                      })}
                    </div>

                    {selectedCard && selectedCardSummary && (
                      <div
                        className={`rounded-md border p-3 text-xs ${
                          selectedCard.status === 'blocked'
                            ? 'border-[#991B1B]/40 bg-[#FEF2F2] text-[#991B1B]'
                            : selectedCardSummary.warnings.length > 0
                              ? 'border-[#B45309]/40 bg-[#FEF8EE] text-[#92400E]'
                              : 'border-[#14532D]/30 bg-[#F0F7F2] text-[#14532D]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-semibold">
                            {selectedCard.status === 'blocked' ? (
                              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <CreditCard className="h-4 w-4" aria-hidden="true" />
                            )}
                            Выбран формуляр {selectedCard.cardNumber}: {selectedCard.fullName} (
                            {READER_DOCUMENT_LABELS[selectedCard.documentType]}{' '}
                            {selectedCard.documentNumber})
                          </span>
                          <span className="font-mono-tabular font-semibold">
                            Доступно к выдаче ещё: {selectedCardSummary.remainingQuota} кн.
                          </span>
                        </div>
                        {selectedCardSummary.warnings.length > 0 && (
                          <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
                            {selectedCardSummary.warnings.map((w) => (
                              <li key={w}>{w}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid gap-3 rounded-lg border border-[#14532D]/30 bg-[#FAFDFB] p-4 sm:grid-cols-2 lg:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#111D29]">
                        ФИО читателя *
                      </label>
                      <input
                        type="text"
                        data-testid="walkin-new-fullname"
                        value={newCard.fullName}
                        onChange={(e) => setNewCard({ ...newCard, fullName: e.target.value })}
                        placeholder="Например, Смирнов Егор Андреевич"
                        className="mt-1 block w-full rounded-md border border-[#C6D1CA] bg-white px-3 py-2 text-xs focus:border-[#14532D] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#111D29]">
                        Категория читателя *
                      </label>
                      <select
                        data-testid="walkin-new-role"
                        value={newCard.role}
                        onChange={(e) => handleNewCardRoleChange(e.target.value as ReaderRole)}
                        className="mt-1 block w-full rounded-md border border-[#C6D1CA] bg-white px-3 py-2 text-xs focus:border-[#14532D] focus:outline-none"
                      >
                        {(Object.keys(READER_ROLE_META) as ReaderRole[]).map((role) => (
                          <option key={role} value={role}>
                            {READER_ROLE_META[role].label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#111D29]">
                        {READER_ROLE_META[newCard.role].groupLabel} *
                      </label>
                      <input
                        type="text"
                        data-testid="walkin-new-group"
                        value={newCard.groupOrDepartment}
                        onChange={(e) =>
                          setNewCard({ ...newCard, groupOrDepartment: e.target.value })
                        }
                        placeholder={READER_ROLE_META[newCard.role].groupPlaceholder}
                        className="mt-1 block w-full rounded-md border border-[#C6D1CA] bg-white px-3 py-2 text-xs focus:border-[#14532D] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#111D29]">
                        Предъявленный документ *
                      </label>
                      <select
                        value={newCard.documentType}
                        onChange={(e) =>
                          setNewCard({
                            ...newCard,
                            documentType: e.target.value as ReaderDocumentType,
                          })
                        }
                        className="mt-1 block w-full rounded-md border border-[#C6D1CA] bg-white px-3 py-2 text-xs focus:border-[#14532D] focus:outline-none"
                      >
                        {(Object.keys(READER_DOCUMENT_LABELS) as ReaderDocumentType[]).map((dt) => (
                          <option key={dt} value={dt}>
                            {READER_DOCUMENT_LABELS[dt]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#111D29]">
                        Серия / № документа *
                      </label>
                      <input
                        type="text"
                        data-testid="walkin-new-docnum"
                        value={newCard.documentNumber}
                        onChange={(e) =>
                          setNewCard({ ...newCard, documentNumber: e.target.value })
                        }
                        placeholder="СБ № 26-104"
                        className="mt-1 block w-full rounded-md border border-[#C6D1CA] bg-white px-3 py-2 text-xs focus:border-[#14532D] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#111D29]">
                        Контактный телефон *
                      </label>
                      <input
                        type="text"
                        data-testid="walkin-new-phone"
                        value={newCard.phone}
                        onChange={(e) => setNewCard({ ...newCard, phone: e.target.value })}
                        placeholder="+7 (905) 123-45-67"
                        className="mt-1 block w-full rounded-md border border-[#C6D1CA] bg-white px-3 py-2 text-xs focus:border-[#14532D] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#111D29]">
                        Присваиваемый № формуляра
                      </label>
                      <input
                        type="text"
                        value={newCard.cardNumber ?? ''}
                        onChange={(e) => setNewCard({ ...newCard, cardNumber: e.target.value })}
                        className="font-mono-tabular mt-1 block w-full rounded-md border border-[#C6D1CA] bg-white px-3 py-2 text-xs focus:border-[#14532D] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#111D29]">
                        Адрес / общежитие (опц.)
                      </label>
                      <input
                        type="text"
                        value={newCard.address ?? ''}
                        onChange={(e) => setNewCard({ ...newCard, address: e.target.value })}
                        placeholder="Общежитие № 1, комн. 205"
                        className="mt-1 block w-full rounded-md border border-[#C6D1CA] bg-white px-3 py-2 text-xs focus:border-[#14532D] focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </section>

              {/* ШАГ 2: ВЫБОР КНИГ С ПОЛКИ (МОЖНО НЕСКОЛЬКО ЗА ОДИН ВИЗИТ) */}
              <section className="space-y-3 border-t border-[#EDF1EE] pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#111D29]">
                    Шаг 2. Выбор книг с полки (выбрано: {selectedBooks.length})
                  </h3>
                  <span className="text-[11px] text-[#4A5B69]">
                    Доступно на полках: {availableBooks.length} наименований
                  </span>
                </div>

                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    data-testid="walkin-book-search"
                    value={bookQuery}
                    onChange={(e) => setBookQuery(e.target.value)}
                    placeholder="Найти книгу по названию, автору, стеллажу или ISBN..."
                    className="min-h-10 w-full rounded-md border border-[#C6D1CA] bg-white py-2 pr-3 pl-9 text-xs text-[#111D29] focus:border-[#14532D] focus:outline-none"
                  />
                </div>

                <div className="max-h-48 divide-y divide-[#EDF1EE] overflow-y-auto rounded-lg border border-[#DCE3DE] bg-white">
                  {filteredBooks.length === 0 ? (
                    <p className="p-4 text-center text-xs text-[#4A5B69]">
                      Доступные экземпляры по запросу «{bookQuery}» не найдены.
                    </p>
                  ) : (
                    filteredBooks.map((book) => {
                      const isPicked = selectedBooks.some((s) => s.bookId === book.id);
                      const alreadyHeld = selectedCardSummary?.activeLoans.some(
                        (l) => l.bookId === book.id
                      );
                      return (
                        <button
                          key={book.id}
                          type="button"
                          disabled={alreadyHeld}
                          data-testid={`walkin-pick-book-${book.id}`}
                          onClick={() => toggleBookSelection(book.id)}
                          className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition-colors ${
                            alreadyHeld
                              ? 'cursor-not-allowed bg-[#F8FAF9] opacity-55'
                              : isPicked
                                ? 'bg-[#F0F7F2]'
                                : 'hover:bg-[#FAFDFB]'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                isPicked
                                  ? 'border-[#14532D] bg-[#14532D] text-white'
                                  : 'border-[#94A3B8] bg-white'
                              }`}
                            >
                              {isPicked && <Check className="h-3 w-3" aria-hidden="true" />}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-[#111D29]">{book.title}</p>
                              <p className="truncate text-[11px] text-[#4A5B69]">
                                {book.author} · {book.shelfLocation}
                                {alreadyHeld ? ' · Уже на руках у этого читателя' : ''}
                              </p>
                            </div>
                          </div>
                          <div className="shrink-0 text-right font-mono-tabular">
                            <span
                              className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                                book.copiesAvailable === 1
                                  ? 'bg-[#FEF8EE] text-[#B45309]'
                                  : 'bg-[#F0F7F2] text-[#14532D]'
                              }`}
                            >
                              {isPicked
                                ? `${book.copiesAvailable} → ${book.copiesAvailable - 1} шт.`
                                : `${book.copiesAvailable} из ${book.copiesTotal} шт.`}
                            </span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Настройка состояния и инвентарного номера для каждой выбранной книги */}
                {selectedBooks.length > 0 && (
                  <div className="space-y-2 rounded-lg border border-[#14532D]/30 bg-[#FAFDFB] p-3.5">
                    <p className="text-xs font-semibold text-[#14532D]">
                      Выбранные экземпляры к списанию со склада ({selectedBooks.length}):
                    </p>
                    {selectedBooks.map((draft) => {
                      const book = state.books.find((b) => b.id === draft.bookId);
                      if (!book) return null;
                      return (
                        <div
                          key={draft.bookId}
                          className="grid items-center gap-2 rounded-md border border-[#DCE3DE] bg-white p-2.5 sm:grid-cols-12"
                        >
                          <div className="sm:col-span-5">
                            <p className="text-xs font-semibold text-[#111D29]">{book.title}</p>
                            <p className="text-[11px] text-[#4A5B69]">
                              {book.shelfLocation} · Остаток:{' '}
                              <strong>
                                {book.copiesAvailable} → {book.copiesAvailable - 1} шт.
                              </strong>
                              {book.copiesAvailable === 1 && (
                                <span className="ml-1 text-[#B45309]">(последний экз.!)</span>
                              )}
                            </p>
                          </div>
                          <div className="sm:col-span-3">
                            <input
                              type="text"
                              value={draft.inventoryNumber}
                              onChange={(e) =>
                                updateBookDraft(draft.bookId, { inventoryNumber: e.target.value })
                              }
                              placeholder="Инв. № (напр. ИНВ-0412)"
                              aria-label={`Инвентарный номер для книги ${book.title}`}
                              className="font-mono-tabular w-full rounded border border-[#C6D1CA] px-2.5 py-1.5 text-xs focus:border-[#14532D] focus:outline-none"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <select
                              value={draft.bookConditionOnIssue}
                              onChange={(e) =>
                                updateBookDraft(draft.bookId, {
                                  bookConditionOnIssue: e.target.value as BookCondition,
                                })
                              }
                              aria-label={`Состояние экземпляра ${book.title}`}
                              className="w-full rounded border border-[#C6D1CA] bg-white px-2 py-1.5 text-xs focus:border-[#14532D] focus:outline-none"
                            >
                              {(Object.keys(BOOK_CONDITION_LABELS) as BookCondition[]).map((c) => (
                                <option key={c} value={c}>
                                  {BOOK_CONDITION_LABELS[c]}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="flex justify-end sm:col-span-1">
                            <button
                              type="button"
                              onClick={() => toggleBookSelection(draft.bookId)}
                              aria-label={`Убрать книгу ${book.title}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded text-[#991B1B] hover:bg-[#FEF2F2]"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* ШАГ 3: РЕЖИМ ВЫДАЧИ И СРОК ВОЗВРАТА */}
              <section className="grid gap-4 border-t border-[#EDF1EE] pt-5 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#111D29]">Режим выдачи</label>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={!activeRoleMeta.homeLoanAllowed}
                      onClick={() => setLoanType('home')}
                      className={`min-h-10 rounded-md border px-3 py-2 text-xs font-semibold transition-colors ${
                        effectiveLoanType === 'home'
                          ? 'border-[#14532D] bg-[#F0F7F2] text-[#14532D]'
                          : !activeRoleMeta.homeLoanAllowed
                            ? 'cursor-not-allowed border-[#DCE3DE] bg-[#F8FAF9] text-[#94A3B8]'
                            : 'border-[#C6D1CA] bg-white text-[#2C3B47]'
                      }`}
                    >
                      На дом (абонемент)
                    </button>
                    <button
                      type="button"
                      onClick={() => setLoanType('reading_room')}
                      className={`min-h-10 rounded-md border px-3 py-2 text-xs font-semibold transition-colors ${
                        effectiveLoanType === 'reading_room'
                          ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                          : 'border-[#C6D1CA] bg-white text-[#2C3B47]'
                      }`}
                    >
                      Читальный зал (1 дн.)
                    </button>
                  </div>
                  {!activeRoleMeta.homeLoanAllowed && (
                    <p className="mt-1 text-[11px] text-[#B45309]">
                      Для категории «Гость» выдача разрешена только в читальном зале без выноса.
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="walkin-days" className="block text-xs font-semibold text-[#111D29]">
                    Срок возврата ({formatRussianDate(previewDueDate)})
                  </label>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {effectiveLoanType === 'home' ? (
                      <>
                        {[7, 14, 30, 90].map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setLoanDays(d)}
                            className={`min-h-9 rounded border px-2.5 py-1 text-xs font-semibold ${
                              loanDays === d
                                ? 'border-[#14532D] bg-[#14532D] text-white'
                                : 'border-[#C6D1CA] bg-white text-[#2C3B47] hover:bg-[#F0F4F1]'
                            }`}
                          >
                            {d === 90 ? '90 дн. (семестр)' : `${d} дн.`}
                          </button>
                        ))}
                        <input
                          id="walkin-days"
                          type="number"
                          min={1}
                          max={180}
                          value={loanDays}
                          onChange={(e) => setLoanDays(Math.max(1, Number(e.target.value)))}
                          className="w-16 rounded border border-[#C6D1CA] px-2 py-1.5 text-center font-mono-tabular text-xs"
                        />
                      </>
                    ) : (
                      <p className="rounded-md border border-[#1D4ED8]/30 bg-[#EFF6FF] px-3 py-2 text-xs text-[#1D4ED8]">
                        Возврат в день выдачи / не позднее {formatRussianDate(previewDueDate)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="walkin-comment" className="block text-xs font-medium text-[#111D29]">
                    Примечание библиотекаря (необязательно)
                  </label>
                  <input
                    id="walkin-comment"
                    type="text"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Например: выдано для подготовки к практике, переплёт проверен"
                    className="mt-1 block w-full rounded-md border border-[#C6D1CA] px-3 py-2 text-xs focus:border-[#14532D] focus:outline-none"
                  />
                </div>
              </section>

              {/* Подтверждение проверки документа */}
              <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#14532D]/30 bg-[#F0F7F2]/60 p-3.5 text-xs text-[#111D29]">
                <input
                  type="checkbox"
                  data-testid="walkin-doc-checked"
                  checked={docChecked}
                  onChange={(e) => {
                    setDocChecked(e.target.checked);
                    setSubmitError('');
                  }}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#14532D]"
                />
                <span>
                  <strong>Документ проверен, читатель предупреждён:</strong> личность и документ
                  сверены, состояние экземпляра осмотрено, читатель ознакомлен со сроком возврата (
                  <strong>{formatRussianDate(previewDueDate)}</strong>) и тарифами штрафов БТМСХ.
                </span>
              </label>

              {submitError && (
                <div
                  role="alert"
                  data-testid="walkin-error"
                  className="flex items-start gap-2 rounded-md border border-[#991B1B]/35 bg-[#FEF2F2] p-3 text-xs font-medium text-[#991B1B]"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{submitError}</span>
                </div>
              )}
            </div>

            {/* Подвал формы */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE3DE] bg-[#F8FAF9] px-6 py-4">
              <p className="text-xs text-[#4A5B69]">
                Книг к выдаче: <strong className="text-[#111D29]">{selectedBooks.length}</strong> ·
                Остаток на складе уменьшится автоматически
              </p>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-10 rounded-md border border-[#C6D1CA] bg-white px-4 py-2 text-xs font-semibold text-[#2C3B47] hover:bg-[#F0F4F1]"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  data-primary="true"
                  data-testid="walkin-submit-btn"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-[#14532D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22]"
                >
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  <span>
                    Оформить выдачу без брони
                    {selectedBooks.length > 0 ? ` (${selectedBooks.length})` : ''}
                  </span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
