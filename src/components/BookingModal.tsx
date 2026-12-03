/**
 * Модальное окно модуля бронирования учебников и книг студентами БТМСХ.
 * Выполняет строгую клиентскую валидацию ФИО, группы и согласия с правилами,
 * отображает 2-недельный срок действия талона, отказ библиотеки от ответственности,
 * тарифы штрафов и формирует скачиваемый электронный талон на получение книги.
 */

import { FormEvent, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Download,
  ShieldAlert,
  Ticket,
  X,
} from 'lucide-react';
import {
  BOOKING_PICKUP_DAYS,
  LIBRARY_BOOKING_DISCLAIMER,
  LIBRARY_CONTACTS,
  LIBRARY_PENALTIES,
} from '../data/seedData';
import { Book, Reservation } from '../types/library';
import {
  computePickupDeadline,
  formatRussianDate,
  isWaitlistBook,
  validateBookingInput,
} from '../utils/libraryLogic';
import { downloadReservationVoucher } from '../utils/voucherDownload';

interface BookingModalProps {
  book: Book;
  existingQueueCount?: number;
  onClose: () => void;
  onConfirmBooking: (
    book: Book,
    studentName: string,
    studentGroup: string,
    comment: string,
    contactInfo: string
  ) => Reservation;
}

export function BookingModal({
  book,
  existingQueueCount = 0,
  onClose,
  onConfirmBooking,
}: BookingModalProps) {
  const [studentName, setStudentName] = useState('');
  const [studentGroup, setStudentGroup] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [comment, setComment] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [createdTicket, setCreatedTicket] = useState<Reservation | null>(null);
  const [downloadedFilename, setDownloadedFilename] = useState<string | null>(null);

  const isWaitlist = isWaitlistBook(book);
  const ticketIsWaiting = createdTicket?.status === 'waiting';
  const todayIso = new Date().toISOString().slice(0, 10);
  const previewDeadlineRu = formatRussianDate(computePickupDeadline(todayIso, BOOKING_PICKUP_DAYS));

  const ticketDeadlineRu = createdTicket
    ? formatRussianDate(computePickupDeadline(createdTicket.createdAt, BOOKING_PICKUP_DAYS))
    : previewDeadlineRu;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const validation = validateBookingInput({
      book,
      studentName,
      studentGroup,
      contactInfo,
      comment,
      termsAccepted,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    const ticket = onConfirmBooking(book, studentName, studentGroup, comment, contactInfo);
    setCreatedTicket(ticket);
    setDownloadedFilename(null);
  };

  const handleDownloadVoucher = () => {
    if (!createdTicket) return;
    const filename = downloadReservationVoucher(createdTicket, book);
    setDownloadedFilename(filename);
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
        aria-labelledby="booking-modal-title"
        className="a11y-surface relative m-0 max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-[#DCE3DE] bg-white p-6 text-[#111D29] shadow-xl sm:p-8"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#DCE3DE] pb-4">
          <div>
            <p className="text-xs font-medium text-[#4A5B69]">
              {isWaitlist
                ? 'Абонемент БТМСХ · Лист ожидания'
                : 'Абонемент БТМСХ · Онлайн-бронирование'}
            </p>
            <h2
              id="booking-modal-title"
              className="mt-1 font-display text-xl font-semibold text-[#111D29]"
            >
              {createdTicket
                ? ticketIsWaiting
                  ? 'Заявка добавлена в лист ожидания'
                  : 'Талон на получение книги готов'
                : isWaitlist
                  ? 'Запись в лист ожидания'
                  : 'Бронирование издания'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно бронирования"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-[#4A5B69] transition-colors hover:bg-[#F0F4F1] hover:text-[#111D29]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {createdTicket ? (
          <div className="mt-5 space-y-5" data-testid="booking-confirmation-voucher">
            {/* Визуальный электронный талон на получение книги */}
            <div
              className={`a11y-surface rounded-lg border-2 border-dashed p-5 ${
                ticketIsWaiting
                  ? 'border-[#D97706] bg-[#FEF8EE]'
                  : 'border-[#14532D] bg-[#F5FAF7]'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DCE3DE] pb-3.5">
                <div className="flex items-start gap-2.5">
                  {ticketIsWaiting ? (
                    <Clock
                      className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]"
                      aria-hidden="true"
                    />
                  ) : (
                    <Ticket
                      className="mt-0.5 h-5 w-5 shrink-0 text-[#14532D]"
                      aria-hidden="true"
                    />
                  )}
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#4A5B69]">
                      {LIBRARY_CONTACTS.institutionShort} · Абонемент (ауд. 204)
                    </p>
                    <p
                      className={`mt-0.5 text-sm font-semibold ${
                        ticketIsWaiting ? 'text-[#92400E]' : 'text-[#14532D]'
                      }`}
                    >
                      {ticketIsWaiting
                        ? 'Электронный талон листа ожидания'
                        : 'Электронный талон на получение книги'}
                    </p>
                  </div>
                </div>
                <div className="rounded-md border border-[#DCE3DE] bg-white px-3 py-1.5 text-right">
                  <p className="text-[10px] text-[#4A5B69]">Номер талона</p>
                  <p className="font-mono-tabular text-base font-bold text-[#14532D]">
                    {createdTicket.ticketCode}
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-2 text-sm">
                <p className="font-semibold text-[#111D29]">{createdTicket.bookTitle}</p>
                <p className="text-xs text-[#4A5B69]">
                  {book.author} · {book.publisher}, {book.year} · {book.shelfLocation}
                </p>
              </div>

              <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-[#DCE3DE] pt-3.5 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-[#4A5B69]">Читатель и группа</dt>
                  <dd className="mt-0.5 font-medium text-[#111D29]">
                    {createdTicket.studentName} ({createdTicket.studentGroup})
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#4A5B69]">Дата оформления заявки</dt>
                  <dd className="mt-0.5 font-medium text-[#111D29]">
                    {formatRussianDate(createdTicket.createdAt)}
                  </dd>
                </div>
                {ticketIsWaiting ? (
                  <>
                    <div>
                      <dt className="text-xs text-[#4A5B69]">Позиция в очереди</dt>
                      <dd className="mt-0.5 font-semibold text-[#92400E] tabular-nums">
                        № {existingQueueCount + 1}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#4A5B69]">Срок получения после уведомления</dt>
                      <dd className="mt-0.5 font-semibold text-[#111D29]">
                        2 недели (14 календарных дней)
                      </dd>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <dt className="text-xs text-[#4A5B69]">Срок действия талона</dt>
                      <dd className="mt-0.5 font-semibold text-[#14532D]">
                        2 недели (14 дней) · до {ticketDeadlineRu}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#4A5B69]">Место и режим выдачи</dt>
                      <dd className="mt-0.5 font-medium text-[#111D29]">
                        Главный корпус, ауд. 204 · Пн–Пт 08:00–17:00
                      </dd>
                    </div>
                  </>
                )}
              </dl>

              {/* Памятка об ответственности и штрафах в талоне */}
              <div className="mt-4 rounded-md border border-[#FCA5A5]/70 bg-[#FEF2F2] p-3 text-xs leading-relaxed text-[#7F1D1D]">
                <p className="font-semibold text-[#991B1B]">
                  Важно: отказ библиотеки от ответственности и штрафы
                </p>
                <p className="mt-1">
                  Библиотека БТМСХ не несёт ответственности за время и факт получения книги, утерю
                  талона и учебные последствия. Штрафы: утеря талона — <strong>150 ₽</strong>,
                  просрочка возврата — <strong>25 ₽/день</strong>, неявка за 14 дней —{' '}
                  <strong>100 ₽</strong>, порча книги — <strong>от 300 ₽</strong>, утеря книги —{' '}
                  <strong>3× стоимость</strong>. Полная таблица штрафов включена в скачиваемый
                  талон.
                </p>
              </div>
            </div>

            {/* Кнопка скачивания талона */}
            <div className="flex flex-col gap-3 border-t border-[#DCE3DE] pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs text-[#4A5B69]">
                {downloadedFilename ? (
                  <p className="inline-flex items-center gap-1.5 font-medium text-[#14532D]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Талон сохранён (<span className="font-mono-tabular">{downloadedFilename}</span>
                      ). Его можно распечатать или показать с телефона.
                    </span>
                  </p>
                ) : (
                  <p>
                    Скачайте талон сейчас — его нужно предъявить библиотекарю в ауд. 204 вместе со
                    студенческим билетом.
                  </p>
                )}
              </div>

              <div className="flex shrink-0 flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  data-primary="true"
                  onClick={handleDownloadVoucher}
                  className="inline-flex min-h-10 items-center gap-2 rounded-md bg-[#14532D] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0F3F22]"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Скачать талон (.html)</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-10 rounded-md border border-[#C6D1CA] bg-white px-4 py-2 text-sm font-medium text-[#111D29] transition-colors hover:bg-[#F0F4F1]"
                >
                  Вернуться в каталог
                </button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            <div className="a11y-surface rounded-md border border-[#DCE3DE] bg-[#F8FAF9] p-3.5">
              <p className="text-sm font-semibold text-[#111D29]">{book.title}</p>
              <p className="mt-0.5 text-xs text-[#4A5B69]">
                {book.author} · {book.publisher}, {book.year} · {book.shelfLocation}
              </p>
              {isWaitlist && (
                <p className="mt-2 text-xs font-medium text-[#92400E]">
                  Все экземпляры сейчас на руках (в очереди: {existingQueueCount}). Оставьте контакт
                  — библиотекарь сообщит, когда книга освободится.
                </p>
              )}
            </div>

            {errors.book && (
              <p role="alert" className="text-sm font-medium text-[#991B1B]">
                {errors.book}
              </p>
            )}

            <div>
              <label
                htmlFor="booking-student-name"
                className="block text-sm font-medium text-[#111D29]"
              >
                ФИО студента или преподавателя <span className="text-[#B45309]">*</span>
              </label>
              <input
                id="booking-student-name"
                name="studentName"
                type="text"
                required
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Например: Иванов Алексей Сергеевич"
                className="mt-1.5 block w-full rounded-md border border-[#C6D1CA] bg-white px-3.5 py-2.5 text-sm text-[#111D29] placeholder:text-[#7B8B96] focus:border-[#14532D] focus:outline-none"
              />
              {errors.studentName && (
                <p role="alert" className="mt-1 text-xs font-medium text-[#991B1B]">
                  {errors.studentName}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="booking-student-group"
                  className="block text-sm font-medium text-[#111D29]"
                >
                  Номер учебной группы <span className="text-[#B45309]">*</span>
                </label>
                <input
                  id="booking-student-group"
                  name="studentGroup"
                  type="text"
                  required
                  value={studentGroup}
                  onChange={(e) => setStudentGroup(e.target.value)}
                  placeholder="Например: ИП-41, М-32"
                  className="mt-1.5 block w-full rounded-md border border-[#C6D1CA] bg-white px-3.5 py-2.5 text-sm text-[#111D29] placeholder:text-[#7B8B96] focus:border-[#14532D] focus:outline-none"
                />
                {errors.studentGroup && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[#991B1B]">
                    {errors.studentGroup}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="booking-contact"
                  className="block text-sm font-medium text-[#111D29]"
                >
                  Телефон или e-mail{' '}
                  {isWaitlist ? (
                    <span className="text-[#B45309]">*</span>
                  ) : (
                    <span className="text-xs font-normal text-[#4A5B69]">(необязательно)</span>
                  )}
                </label>
                <input
                  id="booking-contact"
                  name="contactInfo"
                  type="text"
                  required={isWaitlist}
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                  placeholder="+7 (905) 123-45-67"
                  className="mt-1.5 block w-full rounded-md border border-[#C6D1CA] bg-white px-3.5 py-2.5 text-sm text-[#111D29] placeholder:text-[#7B8B96] focus:border-[#14532D] focus:outline-none"
                />
                {errors.contactInfo && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[#991B1B]">
                    {errors.contactInfo}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="booking-comment"
                className="block text-sm font-medium text-[#111D29]"
              >
                Комментарий (необязательно)
              </label>
              <textarea
                id="booking-comment"
                name="comment"
                rows={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={
                  isWaitlist
                    ? 'Например: нужна к лабораторной работе или курсовому проекту'
                    : 'Например: заберу завтра на второй перемене'
                }
                className="mt-1.5 block w-full rounded-md border border-[#C6D1CA] bg-white px-3.5 py-2 text-sm text-[#111D29] placeholder:text-[#7B8B96] focus:border-[#14532D] focus:outline-none"
              />
            </div>

            {/* Условия бронирования: срок 2 недели, отказ от ответственности и штрафы */}
            <section
              aria-label="Условия бронирования, отказ от ответственности и штрафы"
              className="a11y-surface space-y-3 rounded-lg border border-[#DCE3DE] bg-[#F8FAF9] p-4"
            >
              <div className="flex items-start gap-2.5">
                <CalendarClock
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#14532D]"
                  aria-hidden="true"
                />
                <div className="text-xs leading-relaxed text-[#111D29]">
                  <p className="font-semibold text-[#14532D]">
                    Срок получения книги по талону — 2 недели ({BOOKING_PICKUP_DAYS} календарных
                    дней)
                  </p>
                  <p className="mt-0.5 text-[#4A5B69]">
                    {isWaitlist
                      ? 'После отправки заявки вы получите талон листа ожидания. Когда книга вернётся в фонд, на её получение даётся ровно 2 недели (14 дней).'
                      : `После оформления заявки вы сможете сразу скачать талон на получение книги. При оформлении сегодня талон действует до ${previewDeadlineRu} включительно.`}
                  </p>
                </div>
              </div>

              <div className="rounded-md border border-[#FCA5A5] bg-[#FEF2F2] p-3">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#991B1B]">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Отказ библиотеки от ответственности</span>
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#7F1D1D]">
                  {LIBRARY_BOOKING_DISCLAIMER}
                </p>
              </div>

              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111D29]">
                  <AlertTriangle
                    className="h-3.5 w-3.5 shrink-0 text-[#B45309]"
                    aria-hidden="true"
                  />
                  <span>Тарифы штрафов и материальная ответственность читателя</span>
                </p>
                <div className="mt-2 overflow-hidden rounded-md border border-[#DCE3DE] bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#DCE3DE] bg-[#F0F4F1] text-[#4A5B69]">
                      <tr>
                        <th className="px-2.5 py-1.5 font-semibold">Нарушение</th>
                        <th className="px-2.5 py-1.5 text-right font-semibold">Штраф</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDF1EE]">
                      {LIBRARY_PENALTIES.map((item) => (
                        <tr key={item.id}>
                          <td className="px-2.5 py-1.5 text-[#111D29]">
                            <span className="font-medium">{item.violation}</span>
                            <span className="block text-[11px] text-[#5C6E7C]">{item.details}</span>
                          </td>
                          <td className="px-2.5 py-1.5 text-right font-semibold whitespace-nowrap text-[#991B1B] tabular-nums">
                            {item.amount}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="border-t border-[#DCE3DE] pt-3">
                <label
                  htmlFor="booking-accept-terms"
                  className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-[#111D29]"
                >
                  <input
                    id="booking-accept-terms"
                    name="termsAccepted"
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#C6D1CA] accent-[#14532D]"
                  />
                  <span>
                    Подтверждаю, что ознакомлен(а) с 2-недельным сроком действия талона, полным
                    отказом библиотеки от ответственности за получение книги и тарифами штрафов за
                    утерю талона, просрочку и порчу литературы.{' '}
                    <span className="text-[#B45309]">*</span>
                  </span>
                </label>
                {errors.termsAccepted && (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-[#991B1B]">
                    {errors.termsAccepted}
                  </p>
                )}
              </div>
            </section>

            <div className="flex items-center justify-end gap-3 border-t border-[#DCE3DE] pt-4">
              <button
                type="button"
                onClick={onClose}
                className="min-h-10 rounded-md border border-[#C6D1CA] bg-white px-4 py-2 text-sm font-medium text-[#111D29] transition-colors hover:bg-[#F0F4F1]"
              >
                Отмена
              </button>
              <button
                type="submit"
                data-primary="true"
                className={`min-h-10 rounded-md px-5 py-2 text-sm font-semibold text-white transition-colors ${
                  isWaitlist
                    ? 'bg-[#B45309] hover:bg-[#92400E]'
                    : 'bg-[#14532D] hover:bg-[#0F3F22]'
                }`}
              >
                {isWaitlist
                  ? 'Встать в очередь и получить талон'
                  : 'Оформить бронь и получить талон'}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}
