/**
 * Модальное окно «Мои заявки» для студентов БТМСХ.
 * Позволяет студенту проверить статус своей брони или позицию в листе ожидания
 * по номеру талона (БР-... / ОЖ-...) либо номеру учебной группы (ИП-41, М-32),
 * автоматически показывает заявки, созданные в этом браузере, и дает возможность
 * самостоятельно отменить активную бронь или запись в очередь.
 */

import { useState } from 'react';
import { CheckCircle2, Clock, Download, Search, Ticket, X, XCircle } from 'lucide-react';
import { BOOKING_PICKUP_DAYS } from '../data/seedData';
import { Book, Reservation, ReservationStatus } from '../types/library';
import {
  computePickupDeadline,
  findStudentReservations,
  formatRussianDate,
  getWaitlistQueueForBook,
} from '../utils/libraryLogic';
import { downloadReservationVoucher } from '../utils/voucherDownload';

interface StudentTicketsModalProps {
  books: Book[];
  reservations: Reservation[];
  deviceTicketIds: string[];
  onCancelReservation: (reservationId: string) => void;
  onClose: () => void;
}

const STATUS_DESCRIPTIONS: Record<ReservationStatus, { label: string; tone: string }> = {
  new: {
    label: 'Забронировано · ожидает выдачи в ауд. 204',
    tone: 'text-[#14532D]',
  },
  waiting: {
    label: 'В листе ожидания',
    tone: 'text-[#B45309]',
  },
  approved: {
    label: 'Книга выдана на руки',
    tone: 'text-[#162A3E]',
  },
  returned: {
    label: 'Книга возвращена в фонд',
    tone: 'text-[#4A5B69]',
  },
  rejected: {
    label: 'Заявка отменена / снята',
    tone: 'text-[#991B1B]',
  },
};

export function StudentTicketsModal({
  books,
  reservations,
  deviceTicketIds,
  onCancelReservation,
  onClose,
}: StudentTicketsModalProps) {
  const [query, setQuery] = useState('');
  const [lastDownloadedId, setLastDownloadedId] = useState<string | null>(null);

  const matchingReservations = findStudentReservations(reservations, query, deviceTicketIds);

  const handleDownloadTicket = (res: Reservation) => {
    const matchedBook = books.find((b) => b.id === res.bookId);
    downloadReservationVoucher(res, matchedBook);
    setLastDownloadedId(res.id);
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
        aria-labelledby="student-tickets-title"
        className="a11y-surface relative m-0 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-[#DCE3DE] bg-white p-6 text-[#111D29] shadow-xl sm:p-8"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#DCE3DE] pb-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#14532D]">
              <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Личный контроль студента</span>
            </p>
            <h2
              id="student-tickets-title"
              className="mt-1 font-display text-2xl font-semibold text-[#111D29]"
            >
              Мои заявки и лист ожидания
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно моих заявок"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md text-[#4A5B69] transition-colors hover:bg-[#F0F4F1] hover:text-[#111D29]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Поиск по номеру талона или группе */}
        <div className="mt-5">
          <label htmlFor="student-ticket-search" className="block text-xs font-medium text-[#4A5B69]">
            Проверка статуса по номеру талона или учебной группе
          </label>
          <div className="relative mt-1.5">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              id="student-ticket-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Например: БР-2026-002, ОЖ-2026-003 или ИП-41"
              className="min-h-11 w-full rounded-md border border-[#C6D1CA] bg-[#F8FAF9] py-2 pr-4 pl-10 text-sm text-[#111D29] placeholder:text-[#7B8B96] focus:border-[#14532D] focus:bg-white focus:outline-none"
            />
          </div>
          <p className="mt-1.5 text-xs text-[#5C6E7C]">
            Заявки, оформленные с этого устройства, отображаются автоматически. В целях защиты
            персональных данных (152-ФЗ) общий список читателей скрыт.
          </p>
        </div>

        {/* Список найденных заявок */}
        <div className="mt-5 space-y-3" data-testid="student-tickets-list">
          {matchingReservations.length === 0 ? (
            <div className="a11y-surface rounded-md border border-[#DCE3DE] bg-[#F8FAF9] p-6 text-center">
              <p className="text-sm font-semibold text-[#111D29]">
                {query.trim()
                  ? 'Заявки по указанному талону или группе не найдены'
                  : 'С этого устройства заявки еще не оформлялись'}
              </p>
              <p className="mt-1.5 text-xs text-[#4A5B69]">
                Введите номер талона (например, <span className="font-mono-tabular">БР-2026-002</span>{' '}
                или <span className="font-mono-tabular">ОЖ-2026-003</span>) либо код группы{' '}
                <span className="font-mono-tabular">ИП-41</span>, чтобы проверить статус.
              </p>
            </div>
          ) : (
            matchingReservations.map((res) => {
              const statusMeta = STATUS_DESCRIPTIONS[res.status];
              const waitlistPosition =
                res.status === 'waiting'
                  ? getWaitlistQueueForBook(reservations, res.bookId).findIndex(
                      (item) => item.id === res.id
                    ) + 1
                  : 0;
              const canCancel = res.status === 'new' || res.status === 'waiting';
              const canDownload =
                res.status === 'new' || res.status === 'waiting' || res.status === 'approved';
              const deadlineRu = formatRussianDate(
                computePickupDeadline(res.createdAt, BOOKING_PICKUP_DAYS)
              );

              return (
                <article
                  key={res.id}
                  className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-4"
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="min-w-0 flex-1">
                      <p className="font-mono-tabular text-xs text-[#4A5B69]">
                        Талон <strong className="text-[#111D29]">{res.ticketCode}</strong>{' '}
                        <span aria-hidden="true">·</span> {formatRussianDate(res.createdAt)}{' '}
                        <span aria-hidden="true">·</span> Группа{' '}
                        <strong className="text-[#111D29]">{res.studentGroup}</strong>
                      </p>
                      <h3 className="mt-1 text-sm font-semibold text-[#111D29]">
                        {res.bookTitle}
                      </h3>

                      <p
                        className={`mt-2 inline-flex items-center gap-1.5 text-xs font-semibold ${statusMeta.tone}`}
                      >
                        {res.status === 'new' && (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        {res.status === 'waiting' && (
                          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        {res.status === 'rejected' && (
                          <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {statusMeta.label}
                          {waitlistPosition > 0 ? ` · позиция в очереди № ${waitlistPosition}` : ''}
                        </span>
                      </p>

                      {res.status === 'new' && (
                        <p className="mt-1 text-xs text-[#4A5B69]">
                          Талон действителен <strong>2 недели (14 дней)</strong> — заберите книгу на
                          абонементе (ауд. 204) до <strong>{deadlineRu}</strong>. Библиотека не
                          несёт ответственности за пропуск срока получения.
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                      {canDownload && (
                        <button
                          type="button"
                          onClick={() => handleDownloadTicket(res)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[#14532D]/30 bg-[#F0F7F2] px-3 py-1.5 text-xs font-semibold text-[#14532D] transition-colors hover:bg-[#E1EFE5]"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {lastDownloadedId === res.id ? 'Талон скачан' : 'Скачать талон'}
                          </span>
                        </button>
                      )}
                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => onCancelReservation(res.id)}
                          className="min-h-9 rounded-md border border-[#C6D1CA] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#991B1B] transition-colors hover:bg-[#FEF2F2]"
                        >
                          Отменить заявку
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>

        <div className="mt-6 flex justify-end border-t border-[#DCE3DE] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 rounded-md bg-[#14532D] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0F3F22]"
            data-primary="true"
          >
            Готово
          </button>
        </div>
      </dialog>
    </div>
  );
}
