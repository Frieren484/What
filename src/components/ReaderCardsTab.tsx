/**
 * Вкладка CMS «Читатели (цифровые формуляры)» — закрытая служебная картотека,
 * доступная исключительно библиотекарю в панели администратора.
 * Позволяет заводить, редактировать, блокировать и просматривать цифровые формуляры
 * читателей (как бумажный формуляр на реальном приёме), оформлять очную выдачу,
 * продлевать срок и принимать возврат книг с автоматическим пополнением склада.
 */

import { FormEvent, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CalendarPlus,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Edit3,
  Lock,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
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
  LibraryState,
  ReaderCard,
  ReaderDocumentType,
  ReaderRole,
  Reservation,
} from '../types/library';
import {
  buildWalkInLoanReceiptHtml,
  computeReservationTimeRemaining,
  formatRubles,
  formatRussianDate,
  generateNextReaderCardNumber,
  getReaderLoanSummary,
  ReaderCardFormInput,
  validateReaderCardInput,
} from '../utils/libraryLogic';

interface ReaderCardsTabProps {
  state: LibraryState;
  onCreateReaderCard: (input: ReaderCardFormInput) => ReaderCard;
  onUpdateReaderCard: (cardId: string, input: ReaderCardFormInput) => void;
  onToggleReaderCardBlocked: (cardId: string, reason?: string) => void;
  onDeleteReaderCard: (cardId: string) => void;
  onOpenWalkInLoanForReader: (cardId: string) => void;
  onReturnLoan: (reservationId: string) => void;
  onExtendLoan: (reservationId: string) => { ok: boolean; error?: string };
}

const EMPTY_READER_FORM: ReaderCardFormInput = {
  cardNumber: '',
  fullName: '',
  role: 'student',
  groupOrDepartment: '',
  documentType: 'student_id',
  documentNumber: '',
  phone: '',
  email: '',
  address: '',
  notes: '',
};

function downloadReceiptHtml(res: Reservation, state: LibraryState, card?: ReaderCard) {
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
}

export function ReaderCardsTab({
  state,
  onCreateReaderCard,
  onUpdateReaderCard,
  onToggleReaderCardBlocked,
  onDeleteReaderCard,
  onOpenWalkInLoanForReader,
  onReturnLoan,
  onExtendLoan,
}: ReaderCardsTabProps) {
  const cards = state.readerCards ?? [];
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'students' | 'staff' | 'active_loans' | 'issues'>(
    'all'
  );
  const [selectedCardId, setSelectedCardId] = useState<string | null>(cards[0]?.id ?? null);

  // Форма создания / редактирования формуляра
  const [formOpen, setFormOpen] = useState(false);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [form, setForm] = useState<ReaderCardFormInput>(EMPTY_READER_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Подтверждение блокировки (с указанием причины) и удаления (без window.confirm)
  const [blockingCardId, setBlockingCardId] = useState<string | null>(null);
  const [blockReasonInput, setBlockReasonInput] = useState('');
  const [cardPendingDelete, setCardPendingDelete] = useState<ReaderCard | null>(null);
  const [actionBanner, setActionBanner] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  const summariesById = new Map(cards.map((c) => [c.id, getReaderLoanSummary(state, c)]));

  const activeReadersWithBooks = cards.filter(
    (c) => (summariesById.get(c.id)?.activeLoans.length ?? 0) > 0
  ).length;
  const blockedOrDebtCount = cards.filter((c) => {
    const s = summariesById.get(c.id);
    return (
      c.status === 'blocked' ||
      (s?.overdueLoans.length ?? 0) > 0 ||
      (s?.unpaidFinesRub ?? 0) > 0
    );
  }).length;

  const q = query.trim().toLowerCase();
  const filteredCards = cards.filter((card) => {
    const summary = summariesById.get(card.id);
    if (filter === 'students' && card.role !== 'student') return false;
    if (filter === 'staff' && card.role !== 'teacher' && card.role !== 'staff') return false;
    if (filter === 'active_loans' && (summary?.activeLoans.length ?? 0) === 0) return false;
    if (filter === 'issues') {
      const hasIssue =
        card.status === 'blocked' ||
        (summary?.overdueLoans.length ?? 0) > 0 ||
        (summary?.unpaidFinesRub ?? 0) > 0;
      if (!hasIssue) return false;
    }
    if (!q) return true;
    return (
      card.fullName.toLowerCase().includes(q) ||
      card.cardNumber.toLowerCase().includes(q) ||
      card.groupOrDepartment.toLowerCase().includes(q) ||
      card.phone.toLowerCase().includes(q) ||
      card.documentNumber.toLowerCase().includes(q) ||
      (card.notes ?? '').toLowerCase().includes(q)
    );
  });

  const selectedCard =
    cards.find((c) => c.id === selectedCardId) ?? filteredCards[0] ?? null;
  const selectedSummary = selectedCard ? summariesById.get(selectedCard.id) : null;

  const openCreateForm = () => {
    setEditingCardId(null);
    setForm({
      ...EMPTY_READER_FORM,
      cardNumber: generateNextReaderCardNumber(cards),
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const openEditForm = (card: ReaderCard) => {
    setEditingCardId(card.id);
    setForm({
      cardNumber: card.cardNumber,
      fullName: card.fullName,
      role: card.role,
      groupOrDepartment: card.groupOrDepartment,
      documentType: card.documentType,
      documentNumber: card.documentNumber,
      phone: card.phone,
      email: card.email ?? '',
      address: card.address ?? '',
      notes: card.notes ?? '',
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const handleRoleChange = (nextRole: ReaderRole) => {
    setForm((prev) => ({
      ...prev,
      role: nextRole,
      documentType: READER_ROLE_META[nextRole].defaultDocumentType,
    }));
  };

  const handleSaveCard = (event: FormEvent) => {
    event.preventDefault();
    const validation = validateReaderCardInput(form);
    if (!validation.valid) {
      setFormErrors(validation.errors);
      return;
    }
    setFormErrors({});
    if (editingCardId) {
      onUpdateReaderCard(editingCardId, form);
      setActionBanner({
        kind: 'success',
        text: `Цифровой формуляр «${form.fullName.trim()}» обновлён.`,
      });
    } else {
      const created = onCreateReaderCard(form);
      setSelectedCardId(created.id);
      setActionBanner({
        kind: 'success',
        text: `Оформлен новый цифровой формуляр ${created.cardNumber} (${created.fullName}).`,
      });
    }
    setFormOpen(false);
    setEditingCardId(null);
  };

  const handleExtendClick = (resId: string) => {
    const result = onExtendLoan(resId);
    if (result.ok) {
      setActionBanner({
        kind: 'success',
        text: 'Срок возврата книги продлён на 14 календарных дней.',
      });
    } else {
      setActionBanner({
        kind: 'error',
        text: result.error ?? 'Не удалось продлить срок возврата.',
      });
    }
  };

  const roleMeta = READER_ROLE_META[form.role];

  return (
    <div className="mt-6 space-y-6" data-testid="cms-readers-panel">
      {/* Заголовок и служебное уведомление о приватности */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-xl font-semibold text-[#111D29]">
              Цифровые формуляры читателей (картотека библиотекаря)
            </h2>
            <span className="inline-flex items-center gap-1 rounded border border-[#14532D]/30 bg-[#F0F7F2] px-2 py-0.5 text-[11px] font-semibold text-[#14532D]">
              <Lock className="h-3 w-3" aria-hidden="true" />
              Только для CMS
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#4A5B69]">
            Электронная замена бумажных формуляров: учёт документов, книг на руках, продлений,
            штрафов и очных выдач без предварительной брони
          </p>
        </div>

        <button
          type="button"
          data-primary="true"
          data-testid="create-reader-card-btn"
          onClick={openCreateForm}
          className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-md bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22]"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span>Оформить формуляр читателя</span>
        </button>
      </div>

      {/* Уведомление об успешном действии / ошибке */}
      {actionBanner && (
        <div
          role={actionBanner.kind === 'error' ? 'alert' : 'status'}
          className={`flex items-center justify-between gap-3 rounded-md border px-4 py-2.5 text-xs font-medium ${
            actionBanner.kind === 'error'
              ? 'border-[#991B1B]/35 bg-[#FEF2F2] text-[#991B1B]'
              : 'border-[#14532D]/30 bg-[#F0F7F2] text-[#14532D]'
          }`}
        >
          <span>{actionBanner.text}</span>
          <button
            type="button"
            onClick={() => setActionBanner(null)}
            aria-label="Скрыть уведомление"
            className="opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* 4 карточки сводки картотеки */}
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-4">
          <dt className="text-xs text-[#4A5B69]">Всего формуляров</dt>
          <dd className="mt-1 font-display text-2xl font-semibold text-[#111D29] tabular-nums">
            {cards.length}
          </dd>
          <p className="mt-0.5 text-[11px] text-[#4A5B69]">
            Активных: {cards.filter((c) => c.status === 'active').length}
          </p>
        </div>
        <div className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-4">
          <dt className="text-xs text-[#4A5B69]">Сейчас с книгами на руках</dt>
          <dd className="mt-1 font-display text-2xl font-semibold text-[#1D4ED8] tabular-nums">
            {activeReadersWithBooks}
          </dd>
          <p className="mt-0.5 text-[11px] text-[#4A5B69]">Читателей с открытыми выдачами</p>
        </div>
        <div className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-4">
          <dt className="text-xs text-[#4A5B69]">Преподаватели и сотрудники</dt>
          <dd className="mt-1 font-display text-2xl font-semibold text-[#14532D] tabular-nums">
            {cards.filter((c) => c.role === 'teacher' || c.role === 'staff').length}
          </dd>
          <p className="mt-0.5 text-[11px] text-[#4A5B69]">Повышенный лимит выдачи</p>
        </div>
        <div className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-4">
          <dt className="text-xs text-[#4A5B69]">Долги / блокировки</dt>
          <dd className="mt-1 font-display text-2xl font-semibold text-[#991B1B] tabular-nums">
            {blockedOrDebtCount}
          </dd>
          <p className="mt-0.5 text-[11px] text-[#4A5B69]">
            Заблокировано билетов: {cards.filter((c) => c.status === 'blocked').length}
          </p>
        </div>
      </dl>

      {/* Форма создания / редактирования цифрового формуляра */}
      {formOpen && (
        <form
          onSubmit={handleSaveCard}
          noValidate
          data-testid="reader-card-form"
          className="a11y-surface rounded-lg border border-[#14532D]/40 bg-white p-6"
        >
          <div className="flex items-center justify-between border-b border-[#DCE3DE] pb-3">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#111D29]">
                {editingCardId
                  ? 'Редактирование цифрового формуляра'
                  : 'Оформление нового цифрового формуляра читателя'}
              </h3>
              <p className="mt-0.5 text-xs text-[#4A5B69]">
                Что спросить у читателя: {roleMeta.requiredDocumentHint}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Закрыть форму формуляра"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[#4A5B69] hover:bg-[#F0F4F1]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="rc-number" className="block text-xs font-medium text-[#111D29]">
                № читательского формуляра
              </label>
              <input
                id="rc-number"
                type="text"
                value={form.cardNumber ?? ''}
                onChange={(e) => setForm({ ...form, cardNumber: e.target.value })}
                placeholder="ЧБ-2026-013"
                className="font-mono-tabular mt-1 block w-full rounded-md border border-[#C6D1CA] px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="rc-fullname" className="block text-xs font-medium text-[#111D29]">
                ФИО читателя *
              </label>
              <input
                id="rc-fullname"
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Например, Смирнов Егор Андреевич"
                className="mt-1 block w-full rounded-md border border-[#C6D1CA] px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
              />
              {formErrors.fullName && (
                <p role="alert" className="mt-1 text-xs text-[#991B1B]">
                  {formErrors.fullName}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="rc-role" className="block text-xs font-medium text-[#111D29]">
                Категория читателя *
              </label>
              <select
                id="rc-role"
                value={form.role}
                onChange={(e) => handleRoleChange(e.target.value as ReaderRole)}
                className="mt-1 block w-full rounded-md border border-[#C6D1CA] bg-white px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
              >
                {(Object.keys(READER_ROLE_META) as ReaderRole[]).map((role) => (
                  <option key={role} value={role}>
                    {READER_ROLE_META[role].label} (до {READER_ROLE_META[role].maxActiveLoans} кн.)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="rc-group" className="block text-xs font-medium text-[#111D29]">
                {roleMeta.groupLabel} *
              </label>
              <input
                id="rc-group"
                type="text"
                required
                value={form.groupOrDepartment}
                onChange={(e) => setForm({ ...form, groupOrDepartment: e.target.value })}
                placeholder={roleMeta.groupPlaceholder}
                className="mt-1 block w-full rounded-md border border-[#C6D1CA] px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
              />
              {formErrors.groupOrDepartment && (
                <p role="alert" className="mt-1 text-xs text-[#991B1B]">
                  {formErrors.groupOrDepartment}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="rc-phone" className="block text-xs font-medium text-[#111D29]">
                Контактный телефон *
              </label>
              <input
                id="rc-phone"
                type="text"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+7 (905) 123-45-67"
                className="mt-1 block w-full rounded-md border border-[#C6D1CA] px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
              />
              {formErrors.phone && (
                <p role="alert" className="mt-1 text-xs text-[#991B1B]">
                  {formErrors.phone}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="rc-doctype" className="block text-xs font-medium text-[#111D29]">
                Предъявленный документ *
              </label>
              <select
                id="rc-doctype"
                value={form.documentType}
                onChange={(e) =>
                  setForm({ ...form, documentType: e.target.value as ReaderDocumentType })
                }
                className="mt-1 block w-full rounded-md border border-[#C6D1CA] bg-white px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
              >
                {(Object.keys(READER_DOCUMENT_LABELS) as ReaderDocumentType[]).map((docType) => (
                  <option key={docType} value={docType}>
                    {READER_DOCUMENT_LABELS[docType]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="rc-docnum" className="block text-xs font-medium text-[#111D29]">
                Серия / номер документа *
              </label>
              <input
                id="rc-docnum"
                type="text"
                required
                value={form.documentNumber}
                onChange={(e) => setForm({ ...form, documentNumber: e.target.value })}
                placeholder="СБ № 26-104 или 63 18 № 412095"
                className="mt-1 block w-full rounded-md border border-[#C6D1CA] px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
              />
              {formErrors.documentNumber && (
                <p role="alert" className="mt-1 text-xs text-[#991B1B]">
                  {formErrors.documentNumber}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="rc-email" className="block text-xs font-medium text-[#111D29]">
                E-mail (необязательно)
              </label>
              <input
                id="rc-email"
                type="email"
                value={form.email ?? ''}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="student@edu-btmsx.ru"
                className="mt-1 block w-full rounded-md border border-[#C6D1CA] px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="rc-address" className="block text-xs font-medium text-[#111D29]">
                Адрес проживания / общежитие (как в бумажном формуляре)
              </label>
              <input
                id="rc-address"
                type="text"
                value={form.address ?? ''}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Например, Общежитие БТМСХ № 1, комн. 205"
                className="mt-1 block w-full rounded-md border border-[#C6D1CA] px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label htmlFor="rc-notes" className="block text-xs font-medium text-[#111D29]">
                Служебные пометки библиотекаря (скрыты от читателей)
              </label>
              <input
                id="rc-notes"
                type="text"
                value={form.notes ?? ''}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Например, староста группы / аккуратный читатель / требуется контроль возврата"
                className="mt-1 block w-full rounded-md border border-[#C6D1CA] px-3 py-2 text-sm focus:border-[#14532D] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-5 flex justify-end gap-3 border-t border-[#EDF1EE] pt-4">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="min-h-10 rounded-md border border-[#C6D1CA] px-4 py-2 text-xs font-semibold text-[#111D29]"
            >
              Отмена
            </button>
            <button
              type="submit"
              data-primary="true"
              data-testid="save-reader-card-submit"
              className="min-h-10 rounded-md bg-[#14532D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22]"
            >
              {editingCardId ? 'Сохранить формуляр' : 'Завести цифровой формуляр'}
            </button>
          </div>
        </form>
      )}

      {/* Поиск и фильтры по картотеке */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-md">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            type="search"
            data-testid="cms-readers-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по ФИО, № билета (ЧБ-...), группе, телефону, документу..."
            aria-label="Поиск по цифровым формулярам читателей"
            className="min-h-10 w-full rounded-md border border-[#C6D1CA] bg-white py-2 pr-3 pl-9 text-xs text-[#111D29] focus:border-[#14532D] focus:outline-none"
          />
        </div>

        <div
          role="group"
          aria-label="Фильтр картотеки читателей"
          className="inline-flex flex-wrap rounded-md bg-[#F0F4F1] p-1"
        >
          {(
            [
              { id: 'all', label: `Все (${cards.length})` },
              {
                id: 'students',
                label: `Студенты (${cards.filter((c) => c.role === 'student').length})`,
              },
              {
                id: 'staff',
                label: `Препод./сотр. (${cards.filter((c) => c.role === 'teacher' || c.role === 'staff').length})`,
              },
              { id: 'active_loans', label: `На руках (${activeReadersWithBooks})` },
              { id: 'issues', label: `Долги/блок (${blockedOrDebtCount})` },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={filter === opt.id}
              onClick={() => setFilter(opt.id)}
              className={`min-h-8 rounded px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                filter === opt.id
                  ? 'bg-white text-[#14532D] shadow-xs'
                  : 'text-[#4A5B69] hover:text-[#111D29]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Двухколоночная картотека: список слева + открытый электронный формуляр справа */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Список карточек читателей */}
        <div className="space-y-2.5 lg:col-span-5">
          {filteredCards.length === 0 ? (
            <div className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-6 text-center text-xs text-[#4A5B69]">
              По запросу «{query}» формуляры не найдены. Нажмите «Оформить формуляр читателя», чтобы
              завести новую цифровую карточку.
            </div>
          ) : (
            filteredCards.map((card) => {
              const summary = summariesById.get(card.id)!;
              const isSelected = selectedCard?.id === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  data-testid={`reader-card-item-${card.id}`}
                  onClick={() => setSelectedCardId(card.id)}
                  className={`a11y-surface w-full rounded-lg border p-3.5 text-left transition-colors ${
                    isSelected
                      ? 'border-[#14532D] bg-[#F4F9F6] ring-1 ring-[#14532D]/30'
                      : 'border-[#DCE3DE] bg-white hover:bg-[#FAFDFB]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-tabular text-xs font-bold text-[#14532D]">
                      {card.cardNumber}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-[#F0F4F1] px-2 py-0.5 text-[11px] font-medium text-[#2C3B47]">
                        {READER_ROLE_META[card.role].shortLabel}
                      </span>
                      {card.status === 'blocked' && (
                        <span className="rounded border border-[#991B1B]/35 bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-semibold text-[#991B1B]">
                          Заблокирован
                        </span>
                      )}
                      {summary.overdueLoans.length > 0 && (
                        <span className="rounded border border-[#991B1B]/35 bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-semibold text-[#991B1B]">
                          Просрочка: {summary.overdueLoans.length}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[#111D29]">{card.fullName}</p>
                  <p className="mt-0.5 text-xs text-[#4A5B69]">
                    {card.groupOrDepartment} · {card.phone}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-[#4A5B69]">
                    <span>
                      На руках:{' '}
                      <strong className="text-[#111D29]">
                        {summary.activeLoans.length}/{summary.maxLoansAllowed}
                      </strong>
                    </span>
                    <span>Всего записей: {summary.allLoans.length}</span>
                    {summary.unpaidFinesRub > 0 && (
                      <span className="font-semibold text-[#991B1B]">
                        Долг: {formatRubles(summary.unpaidFinesRub)}
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Открытый цифровой формуляр выбранного читателя */}
        <div className="lg:col-span-7">
          {selectedCard && selectedSummary ? (
            <div
              data-testid="reader-card-detail"
              className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-5 sm:p-6"
            >
              {/* Шапка формуляра */}
              <div className="flex flex-col justify-between gap-4 border-b border-[#DCE3DE] pb-4 sm:flex-row sm:items-start">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded border border-[#14532D]/35 bg-[#F0F7F2] px-2.5 py-0.5 font-mono-tabular text-xs font-bold text-[#14532D]">
                      <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                      {selectedCard.cardNumber}
                    </span>
                    <span className="rounded bg-[#F0F4F1] px-2.5 py-0.5 text-xs font-semibold text-[#2C3B47]">
                      {READER_ROLE_META[selectedCard.role].label}
                    </span>
                    {selectedCard.status === 'active' ? (
                      <span className="inline-flex items-center gap-1 rounded border border-[#14532D]/30 bg-[#F0F7F2] px-2 py-0.5 text-xs font-semibold text-[#14532D]">
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        Билет активен
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded border border-[#991B1B]/35 bg-[#FEF2F2] px-2 py-0.5 text-xs font-semibold text-[#991B1B]">
                        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                        Заблокирован
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2 font-display text-xl font-semibold text-[#111D29]">
                    {selectedCard.fullName}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#4A5B69]">
                    Записан в библиотеку: {formatRussianDate(selectedCard.registeredAt)} · Лимит
                    выдачи: до {selectedSummary.maxLoansAllowed} кн.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-primary="true"
                    disabled={selectedCard.status === 'blocked'}
                    onClick={() => onOpenWalkInLoanForReader(selectedCard.id)}
                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      selectedCard.status === 'blocked'
                        ? 'cursor-not-allowed bg-[#CBD5E1] text-[#64748B]'
                        : 'bg-[#14532D] text-white hover:bg-[#0F3F22]'
                    }`}
                  >
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Выдать книгу без брони</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditForm(selectedCard)}
                    aria-label="Редактировать формуляр"
                    className="inline-flex min-h-9 items-center gap-1 rounded-md border border-[#C6D1CA] bg-white px-3 py-1.5 text-xs font-semibold text-[#2C3B47] hover:bg-[#F0F4F1]"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Изменить</span>
                  </button>
                </div>
              </div>

              {/* Предупреждения по формуляру */}
              {selectedSummary.warnings.length > 0 && (
                <div className="mt-4 rounded-md border border-[#991B1B]/30 bg-[#FEF2F2] p-3.5 text-xs text-[#7F1D1D]">
                  <p className="flex items-center gap-1.5 font-semibold text-[#991B1B]">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Обратите внимание перед выдачей:
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5">
                    {selectedSummary.warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Анкетные данные (паспортная часть формуляра) */}
              <dl className="mt-4 grid gap-3 rounded-md border border-[#DCE3DE] bg-[#F8FAF9] p-4 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-[#4A5B69]">
                    {READER_ROLE_META[selectedCard.role].groupLabel}
                  </dt>
                  <dd className="mt-0.5 font-semibold text-[#111D29]">
                    {selectedCard.groupOrDepartment}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#4A5B69]">Предъявленный документ</dt>
                  <dd className="mt-0.5 font-semibold text-[#111D29]">
                    {READER_DOCUMENT_LABELS[selectedCard.documentType]} ·{' '}
                    <span className="font-mono-tabular">{selectedCard.documentNumber}</span>
                  </dd>
                </div>
                <div>
                  <dt className="text-[#4A5B69]">Телефон / E-mail</dt>
                  <dd className="mt-0.5 font-semibold text-[#111D29]">
                    {selectedCard.phone}
                    {selectedCard.email ? ` · ${selectedCard.email}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#4A5B69]">Адрес / общежитие</dt>
                  <dd className="mt-0.5 font-medium text-[#111D29]">
                    {selectedCard.address || 'Не указан'}
                  </dd>
                </div>
                {selectedCard.notes && (
                  <div className="sm:col-span-2">
                    <dt className="text-[#4A5B69]">Служебная заметка библиотекаря</dt>
                    <dd className="mt-0.5 font-medium text-[#111D29]">{selectedCard.notes}</dd>
                  </div>
                )}
              </dl>

              {/* Блок управления блокировкой и удалением */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#EDF1EE] pb-4">
                {blockingCardId === selectedCard.id ? (
                  <div className="flex w-full flex-wrap items-center gap-2 rounded-md border border-[#991B1B]/30 bg-[#FEF2F2] p-2.5 text-xs">
                    <input
                      type="text"
                      value={blockReasonInput}
                      onChange={(e) => setBlockReasonInput(e.target.value)}
                      placeholder="Причина блокировки (например, утеря книги / долг)..."
                      className="min-h-8 flex-1 rounded border border-[#C6D1CA] bg-white px-2.5 py-1 text-xs text-[#111D29]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onToggleReaderCardBlocked(selectedCard.id, blockReasonInput);
                        setBlockingCardId(null);
                        setBlockReasonInput('');
                      }}
                      className="min-h-8 rounded bg-[#991B1B] px-3 py-1 font-semibold text-white hover:bg-[#7F1D1D]"
                    >
                      Подтвердить блокировку
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBlockingCardId(null);
                        setBlockReasonInput('');
                      }}
                      className="min-h-8 rounded border border-[#C6D1CA] bg-white px-2.5 py-1 text-[#4A5B69]"
                    >
                      Отмена
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedCard.status === 'blocked') {
                          onToggleReaderCardBlocked(selectedCard.id);
                          setActionBanner({
                            kind: 'success',
                            text: `Формуляр ${selectedCard.cardNumber} разблокирован.`,
                          });
                        } else {
                          setBlockingCardId(selectedCard.id);
                          setBlockReasonInput('');
                        }
                      }}
                      className={`inline-flex min-h-8 items-center gap-1.5 rounded border px-3 py-1 text-xs font-semibold transition-colors ${
                        selectedCard.status === 'blocked'
                          ? 'border-[#14532D]/40 bg-[#F0F7F2] text-[#14532D] hover:bg-[#E1EFE6]'
                          : 'border-[#B45309]/40 bg-[#FEF8EE] text-[#92400E] hover:bg-[#FDEFD9]'
                      }`}
                    >
                      {selectedCard.status === 'blocked' ? (
                        <>
                          <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Разблокировать билет</span>
                        </>
                      ) : (
                        <>
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Заблокировать билет</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setCardPendingDelete(selectedCard)}
                      className="inline-flex min-h-8 items-center gap-1 rounded border border-[#DCE3DE] px-2.5 py-1 text-xs font-medium text-[#991B1B] hover:bg-[#FEF2F2]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Удалить формуляр</span>
                    </button>
                  </>
                )}
              </div>

              {/* Книги на руках прямо сейчас */}
              <div className="mt-5">
                <h4 className="flex items-center justify-between text-xs font-semibold tracking-wide text-[#4A5B69] uppercase">
                  <span>
                    Книги сейчас на руках ({selectedSummary.activeLoans.length} из{' '}
                    {selectedSummary.maxLoansAllowed})
                  </span>
                  {selectedSummary.unpaidFinesRub > 0 && (
                    <span className="font-mono-tabular text-[#991B1B] normal-case">
                      Неоплаченные штрафы: {formatRubles(selectedSummary.unpaidFinesRub)}
                    </span>
                  )}
                </h4>

                {selectedSummary.activeLoans.length === 0 ? (
                  <p className="mt-2 rounded-md border border-[#EDF1EE] bg-[#F8FAF9] p-4 text-xs text-[#4A5B69]">
                    Сейчас у читателя нет невозвращённых книг — задолженности по фонду нет.
                  </p>
                ) : (
                  <div className="mt-2.5 space-y-2.5">
                    {selectedSummary.activeLoans.map((loan) => {
                      const cd = computeReservationTimeRemaining(loan);
                      return (
                        <div
                          key={loan.id}
                          className={`rounded-md border p-3.5 ${
                            cd.urgency === 'overdue'
                              ? 'border-[#991B1B]/35 bg-[#FEF2F2]/40'
                              : 'border-[#DCE3DE] bg-[#FAFDFB]'
                          }`}
                        >
                          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                <span className="font-mono-tabular font-bold text-[#111D29]">
                                  {loan.ticketCode}
                                </span>
                                <span className="rounded bg-[#E2EAE4] px-1.5 py-0.5 font-medium text-[#14532D]">
                                  {loan.source === 'walk-in' ? 'Очно (без брони)' : 'Онлайн-бронь'}
                                </span>
                                {loan.loanType === 'reading_room' && (
                                  <span className="rounded bg-[#EFF6FF] px-1.5 py-0.5 font-medium text-[#1D4ED8]">
                                    Читальный зал
                                  </span>
                                )}
                                {loan.inventoryNumber && (
                                  <span className="font-mono-tabular text-[#4A5B69]">
                                    {loan.inventoryNumber}
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-sm font-semibold text-[#111D29]">
                                {loan.bookTitle}
                              </p>
                              <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#4A5B69]">
                                <span>
                                  Выдана: {formatRussianDate(loan.issuedAt ?? loan.createdAt)} · До:{' '}
                                  <strong>{formatRussianDate(cd.deadlineIso)}</strong>
                                </span>
                                <span
                                  className={`inline-flex items-center gap-1 font-semibold ${
                                    cd.urgency === 'overdue'
                                      ? 'text-[#991B1B]'
                                      : cd.urgency === 'soon'
                                        ? 'text-[#B45309]'
                                        : 'text-[#14532D]'
                                  }`}
                                >
                                  <Clock className="h-3 w-3" aria-hidden="true" />
                                  {cd.label}
                                </span>
                              </p>
                              {loan.bookConditionOnIssue && (
                                <p className="mt-0.5 text-[11px] text-[#4A5B69]">
                                  Состояние при выдаче:{' '}
                                  {BOOK_CONDITION_LABELS[loan.bookConditionOnIssue]}
                                  {(loan.extensionsCount ?? 0) > 0
                                    ? ` · Продлений: ${loan.extensionsCount}`
                                    : ''}
                                </p>
                              )}
                            </div>

                            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleExtendClick(loan.id)}
                                className="inline-flex min-h-8 items-center gap-1 rounded border border-[#1D4ED8]/35 bg-white px-2.5 py-1 text-xs font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF]"
                              >
                                <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>+14 дн.</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => downloadReceiptHtml(loan, state, selectedCard)}
                                title="Скачать контрольный листок возврата"
                                className="inline-flex min-h-8 items-center gap-1 rounded border border-[#C6D1CA] bg-white px-2 py-1 text-xs font-medium text-[#2C3B47] hover:bg-[#F0F4F1]"
                              >
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onReturnLoan(loan.id);
                                  setActionBanner({
                                    kind: 'success',
                                    text: `Возврат книги «${loan.bookTitle}» принят — на складе автоматически +1 экз.`,
                                  });
                                }}
                                className="inline-flex min-h-8 items-center gap-1 rounded border border-[#14532D]/40 bg-[#F0F7F2] px-2.5 py-1 text-xs font-semibold text-[#14532D] hover:bg-[#E1EFE6]"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Принять возврат</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Журнал истории формуляра (как таблица бумажной карточки) */}
              <div className="mt-5">
                <h4 className="text-xs font-semibold tracking-wide text-[#4A5B69] uppercase">
                  История записей в формуляре ({selectedSummary.allLoans.length})
                </h4>
                {selectedSummary.allLoans.length === 0 ? (
                  <p className="mt-2 text-xs text-[#4A5B69]">
                    История выдач пуста — читатель ещё не брал книги по этому формуляру.
                  </p>
                ) : (
                  <div className="mt-2 overflow-x-auto rounded-md border border-[#DCE3DE]">
                    <table className="min-w-full divide-y divide-[#EDF1EE] text-left text-xs">
                      <thead className="bg-[#F8FAF9] text-[11px] font-semibold text-[#4A5B69]">
                        <tr>
                          <th className="px-3 py-2">Код / Тип</th>
                          <th className="px-3 py-2">Книга</th>
                          <th className="px-3 py-2">Даты</th>
                          <th className="px-3 py-2 text-right">Статус</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDF1EE]">
                        {selectedSummary.allLoans.map((item) => (
                          <tr key={item.id}>
                            <td className="px-3 py-2 font-mono-tabular whitespace-nowrap">
                              <div className="font-semibold text-[#111D29]">{item.ticketCode}</div>
                              <div className="text-[10px] text-[#4A5B69]">
                                {item.source === 'walk-in' ? 'Без брони' : 'Онлайн'}
                              </div>
                            </td>
                            <td className="px-3 py-2 font-medium text-[#111D29]">
                              {item.bookTitle}
                            </td>
                            <td className="px-3 py-2 text-[11px] whitespace-nowrap text-[#4A5B69]">
                              {formatRussianDate(item.issuedAt ?? item.createdAt)}
                              {item.returnedAt
                                ? ` → сдана ${formatRussianDate(item.returnedAt)}`
                                : item.dueDate
                                  ? ` → до ${formatRussianDate(item.dueDate)}`
                                  : ''}
                            </td>
                            <td className="px-3 py-2 text-right whitespace-nowrap">
                              <span
                                className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${
                                  item.status === 'approved'
                                    ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                                    : item.status === 'returned'
                                      ? 'bg-[#F0F7F2] text-[#14532D]'
                                      : item.status === 'waiting'
                                        ? 'bg-[#FEF8EE] text-[#B45309]'
                                        : 'bg-[#F1F5F9] text-[#475569]'
                                }`}
                              >
                                {item.status === 'approved'
                                  ? 'На руках'
                                  : item.status === 'returned'
                                    ? 'Возвращена'
                                    : item.status === 'new'
                                      ? 'Бронь'
                                      : item.status === 'waiting'
                                        ? 'Очередь'
                                        : 'Отклонена'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="a11y-surface flex min-h-60 flex-col items-center justify-center rounded-lg border border-dashed border-[#C6D1CA] bg-white p-8 text-center">
              <UserCheck className="h-8 w-8 text-[#64748B]" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-[#111D29]">
                Выберите формуляр из списка слева
              </p>
              <p className="mt-1 text-xs text-[#4A5B69]">
                Здесь отобразится электронный формуляр читателя с документами, книгами на руках и
                историей выдач.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Подтверждение удаления формуляра (без window.confirm, с сохранением выдач) */}
      {cardPendingDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-reader-title"
          data-testid="confirm-delete-reader-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111D29]/60 p-4 backdrop-blur-xs"
        >
          <div className="a11y-surface w-full max-w-md rounded-xl border border-[#DCE3DE] bg-white p-6 shadow-xl">
            <h3
              id="confirm-delete-reader-title"
              className="font-display text-lg font-semibold text-[#111D29]"
            >
              Удалить цифровой формуляр {cardPendingDelete.cardNumber}?
            </h3>
            <p className="mt-2 text-sm text-[#2C3B47]">
              Формуляр читателя <strong>{cardPendingDelete.fullName}</strong> (
              {cardPendingDelete.groupOrDepartment}) будет удалён из картотеки. Все оформленные
              выдачи, брони и начисленные штрафы в журнале и аналитике <strong>сохранятся</strong>.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCardPendingDelete(null)}
                className="min-h-10 rounded-md border border-[#C6D1CA] px-4 py-2 text-xs font-semibold text-[#2C3B47]"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteReaderCard(cardPendingDelete.id);
                  if (selectedCardId === cardPendingDelete.id) {
                    setSelectedCardId(null);
                  }
                  setCardPendingDelete(null);
                }}
                className="min-h-10 rounded-md bg-[#991B1B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7F1D1D]"
              >
                Да, удалить формуляр
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
