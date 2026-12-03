/**
 * Модуль аналитики библиотеки для панели администратора (CMS) ГАПОУ СО «БТМСХ».
 * Визуализирует загруженность и актуальность фонда (ФГОС СПО), распределение экземпляров
 * по разделам каталога, структуру заявок (SVG-диаграмма), дефицитные издания для закупки
 * и читательскую активность учебных групп с поддержкой выгрузки отчета в CSV.
 */

import { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Banknote,
  BarChart3,
  BookOpen,
  Check,
  Download,
  GraduationCap,
  TrendingUp,
} from 'lucide-react';
import { LibraryState, ReservationStatus } from '../types/library';
import {
  buildAnalyticsCsvReport,
  computeCmsAnalytics,
  formatRubles,
  formatRussianDate,
} from '../utils/libraryLogic';

interface AdminAnalyticsPanelProps {
  state: LibraryState;
  onJumpToWaitlist: () => void;
  onJumpToFines: () => void;
  onJumpToCatalog: () => void;
  onJumpToFeedback: () => void;
}

const STATUS_COLORS: Record<ReservationStatus, string> = {
  new: '#14532D',
  approved: '#1D4ED8',
  waiting: '#B45309',
  returned: '#64748B',
  rejected: '#991B1B',
};

export function AdminAnalyticsPanel({
  state,
  onJumpToWaitlist,
  onJumpToFines,
  onJumpToCatalog,
  onJumpToFeedback,
}: AdminAnalyticsPanelProps) {
  const [exported, setExported] = useState(false);

  const report = computeCmsAnalytics(state);
  const { summary, finesAnalytics } = report;

  const handleExportCsv = () => {
    const today = new Date().toISOString().slice(0, 10);
    const csvContent = buildAnalyticsCsvReport(report, today);
    // BOM (\uFEFF) нужен для корректного открытия кириллицы в Microsoft Excel
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `btmsx-library-analytics-${today}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setExported(true);
    window.setTimeout(() => setExported(false), 3000);
  };

  // Геометрия кольцевой SVG-диаграммы статусов заявок
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const nonZeroStatuses = report.reservationBreakdown.filter((item) => item.count > 0);
  let cumulativeOffset = 0;

  const maxCategoryCopies = Math.max(
    1,
    ...report.categoryBreakdown.map((c) => c.copiesTotal)
  );
  const maxGroupRequests = Math.max(
    1,
    ...report.groupActivity.map((g) => g.totalRequests)
  );

  return (
    <div className="mt-6 space-y-6" data-testid="cms-analytics-panel">
      {/* Заголовок блока аналитики и кнопка экспорта отчета */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#111D29]">
            Аналитика фонда и читательской активности
          </h2>
          <p className="mt-0.5 text-xs text-[#4A5B69]">
            Расчет показателей в реальном времени по данным электронного каталога, заявок и обращений
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          data-primary="true"
          className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-md bg-[#14532D] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0F3F22]"
        >
          {exported ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Отчет CSV сформирован</span>
            </>
          ) : (
            <>
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Скачать отчет (CSV для Excel)</span>
            </>
          )}
        </button>
      </div>

      {/* 4 ключевых аналитических KPI */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <article className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#4A5B69]">
            <span>Загруженность фонда</span>
            <TrendingUp className="h-4 w-4 text-[#14532D]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-[#111D29] tabular-nums">
            {summary.fundUtilizationPct}%
          </p>
          <p className="mt-1 text-xs text-[#4A5B69] tabular-nums">
            На руках/в брони: <strong className="text-[#111D29]">{summary.borrowedCopies}</strong> из{' '}
            {summary.totalCopies} экз.
          </p>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#EDF1EE]">
            <div
              className="h-full rounded-full bg-[#14532D] transition-all"
              style={{ width: `${summary.fundUtilizationPct}%` }}
            />
          </div>
        </article>

        <article className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#4A5B69]">
            <span>Актуальность (ФГОС СПО)</span>
            <BookOpen className="h-4 w-4 text-[#14532D]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-[#14532D] tabular-nums">
            {summary.freshFundPct}%
          </p>
          <p className="mt-1 text-xs text-[#4A5B69] tabular-nums">
            Изданий за последние 5 лет · Новинок:{' '}
            <strong className="text-[#111D29]">{summary.newArrivalsCount}</strong>
          </p>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#EDF1EE]">
            <div
              className="h-full rounded-full bg-[#15803D] transition-all"
              style={{ width: `${summary.freshFundPct}%` }}
            />
          </div>
        </article>

        <article className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#4A5B69]">
            <span>Обработка заявок</span>
            <BarChart3 className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-[#111D29] tabular-nums">
            {summary.totalReservations}
          </p>
          <p className="mt-1 text-xs text-[#4A5B69] tabular-nums">
            Новых: <strong className="text-[#14532D]">{summary.pendingBookingsCount}</strong> ·
            Выдано: <strong className="text-[#1D4ED8]">{summary.activeLoansCount}</strong> ·
            Очередь: <strong className="text-[#B45309]">{summary.waitlistCount}</strong>
          </p>
          <button
            type="button"
            onClick={onJumpToWaitlist}
            className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#14532D] hover:underline"
          >
            <span>Открыть лист ожидания</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </article>

        <article className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#4A5B69]">
            <span>Общая сумма штрафов</span>
            <Banknote className="h-4 w-4 text-[#991B1B]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-[#991B1B] tabular-nums">
            {formatRubles(finesAnalytics.totalAmountRub)}
          </p>
          <p className="mt-1 text-xs text-[#4A5B69] tabular-nums">
            К оплате:{' '}
            <strong className="text-[#991B1B]">{formatRubles(finesAnalytics.unpaidAmountRub)}</strong> ·
            Оплачено:{' '}
            <strong className="text-[#14532D]">{formatRubles(finesAnalytics.paidAmountRub)}</strong>
          </p>
          <button
            type="button"
            onClick={onJumpToFines}
            className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#991B1B] hover:underline"
          >
            <span>Управлять штрафами ({finesAnalytics.totalFinesCount})</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </article>
      </div>

      {/* Секция аналитики штрафов: виды, тарифы, стоимость и общая сумма за все штрафы */}
      <section
        aria-labelledby="analytics-fines-heading"
        data-testid="cms-analytics-fines"
        className="a11y-surface overflow-hidden rounded-lg border border-[#DCE3DE] bg-white"
      >
        <div className="flex flex-col justify-between gap-4 border-b border-[#DCE3DE] bg-[#FCF8F8] px-6 py-5 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-[#991B1B]">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <span className="text-xs font-semibold">Финансовая дисциплина и санкции фонда</span>
            </div>
            <h3
              id="analytics-fines-heading"
              className="mt-1 font-display text-lg font-semibold text-[#111D29]"
            >
              Штрафы: виды нарушений, стоимость и общая сумма
            </h3>
            <p className="mt-0.5 text-xs text-[#4A5B69]">
              Учёт начисленных библиотекой штрафов по каждой категории с расчётом общей стоимости
              {finesAnalytics.overdueActiveLoansCount > 0 && (
                <>
                  {' '}
                  · Просроченных книг на руках:{' '}
                  <strong className="text-[#991B1B]">
                    {finesAnalytics.overdueActiveLoansCount}
                  </strong>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-md border border-[#991B1B]/25 bg-white px-4 py-2.5 text-right">
              <p className="text-[11px] font-medium text-[#4A5B69]">
                Общая стоимость за все штрафы
              </p>
              <p
                data-testid="analytics-fines-grand-total"
                className="font-display text-2xl font-bold text-[#991B1B] tabular-nums"
              >
                {formatRubles(finesAnalytics.totalAmountRub)}
              </p>
            </div>
            <button
              type="button"
              onClick={onJumpToFines}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-[#991B1B]/35 bg-white px-3.5 py-2 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2]"
            >
              <span>Выставить штраф в заявках</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Таблица 1: Виды штрафов и их стоимость */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[#DCE3DE] text-left text-sm">
            <thead className="bg-[#F8FAF9] text-xs font-semibold text-[#4A5B69]">
              <tr>
                <th scope="col" className="px-6 py-3">
                  Вид штрафа (причина нарушения)
                </th>
                <th scope="col" className="px-4 py-3 whitespace-nowrap">
                  Стоимость / тариф
                </th>
                <th scope="col" className="px-4 py-3 text-right whitespace-nowrap">
                  Начислений
                </th>
                <th scope="col" className="px-4 py-3 text-right whitespace-nowrap">
                  К оплате
                </th>
                <th scope="col" className="px-4 py-3 text-right whitespace-nowrap">
                  Оплачено
                </th>
                <th scope="col" className="px-6 py-3 text-right whitespace-nowrap">
                  Итого по виду
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF1EE]">
              {finesAnalytics.byReason.map((item) => (
                <tr key={item.reasonId} className="hover:bg-[#FAFDFB]">
                  <td className="px-6 py-3">
                    <p className="font-medium text-[#111D29]">{item.violation}</p>
                    {item.totalAmountRub > 0 && (
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-1.5 w-28 overflow-hidden rounded-full bg-[#EDF1EE]">
                          <div
                            className="h-full rounded-full bg-[#991B1B]"
                            style={{ width: `${Math.max(6, item.sharePct)}%` }}
                          />
                        </div>
                        <span className="font-mono-tabular text-[11px] text-[#4A5B69]">
                          {item.sharePct}% от общей суммы
                        </span>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold whitespace-nowrap text-[#2C3B47] tabular-nums">
                    {item.tariffDisplay}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular text-xs font-semibold text-[#111D29]">
                    {item.count}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular text-xs font-semibold whitespace-nowrap text-[#991B1B]">
                    {formatRubles(item.unpaidAmountRub)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular text-xs font-semibold whitespace-nowrap text-[#14532D]">
                    {formatRubles(item.paidAmountRub)}
                  </td>
                  <td className="px-6 py-3 text-right font-mono-tabular text-sm font-bold whitespace-nowrap text-[#111D29]">
                    {formatRubles(item.totalAmountRub)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-[#DCE3DE] bg-[#F8FAF9]">
              <tr>
                <td colSpan={2} className="px-6 py-3.5 text-sm font-bold text-[#111D29]">
                  ИТОГО — Общая стоимость за все штрафы
                </td>
                <td className="px-4 py-3.5 text-right font-mono-tabular text-sm font-bold text-[#111D29]">
                  {finesAnalytics.totalFinesCount}
                </td>
                <td className="px-4 py-3.5 text-right font-mono-tabular text-sm font-bold whitespace-nowrap text-[#991B1B]">
                  {formatRubles(finesAnalytics.unpaidAmountRub)}
                </td>
                <td className="px-4 py-3.5 text-right font-mono-tabular text-sm font-bold whitespace-nowrap text-[#14532D]">
                  {formatRubles(finesAnalytics.paidAmountRub)}
                </td>
                <td className="px-6 py-3.5 text-right font-mono-tabular text-base font-bold whitespace-nowrap text-[#991B1B]">
                  {formatRubles(finesAnalytics.totalAmountRub)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Реестр конкретных начислений по читателям */}
        {finesAnalytics.ledger.length > 0 && (
          <div className="border-t border-[#DCE3DE] px-6 py-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-semibold tracking-wide text-[#4A5B69] uppercase">
                Реестр начисленных штрафов ({finesAnalytics.ledger.length})
              </h4>
              <span className="text-xs text-[#4A5B69]">
                Непогашено: <strong className="text-[#991B1B]">{finesAnalytics.unpaidFinesCount}</strong> ·
                Погашено: <strong className="text-[#14532D]">{finesAnalytics.paidFinesCount}</strong>
              </span>
            </div>
            <div className="mt-3 divide-y divide-[#EDF1EE] rounded-md border border-[#EDF1EE]">
              {finesAnalytics.ledger.map((row) => (
                <div
                  key={row.fineId}
                  className="flex flex-col justify-between gap-2 px-4 py-3 text-xs sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#111D29]">
                      {row.studentName}{' '}
                      <span className="font-mono-tabular font-normal text-[#4A5B69]">
                        (гр. {row.studentGroup} · {row.ticketCode})
                      </span>
                    </p>
                    <p className="mt-0.5 text-[#2C3B47]">
                      {row.reasonLabel} — <span className="text-[#4A5B69]">«{row.bookTitle}»</span>
                    </p>
                    {row.note && <p className="mt-0.5 text-[11px] text-[#64748B]">{row.note}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-[11px] text-[#64748B]">
                      {formatRussianDate(row.issuedAt)}
                    </span>
                    <span
                      className={`rounded border px-2 py-0.5 font-semibold whitespace-nowrap ${
                        row.paid
                          ? 'border-[#14532D]/30 bg-[#F0F7F2] text-[#14532D]'
                          : 'border-[#991B1B]/30 bg-[#FEF2F2] text-[#991B1B]'
                      }`}
                    >
                      {row.paid ? 'Оплачен' : 'К оплате'}
                    </span>
                    <span className="min-w-20 text-right font-mono-tabular text-sm font-bold text-[#111D29]">
                      {formatRubles(row.amountRub)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Сигналы на закупку и обращения (компактная строка статуса) */}
      <div className="a11y-surface flex flex-col justify-between gap-3 rounded-lg border border-[#DCE3DE] bg-[#F8FAF9] px-5 py-3.5 text-xs sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#2C3B47]">
          <span>
            Дефицитных позиций (0 экз.):{' '}
            <strong className="text-[#B45309]">{report.deficitBooks.length}</strong>
          </span>
          <span>
            Заявок на закупку от читателей:{' '}
            <strong className="text-[#111D29]">{summary.purchaseRequestsCount}</strong>
          </span>
          <span>
            Необработанных обращений:{' '}
            <strong className="text-[#111D29]">{summary.unresolvedFeedback}</strong>
          </span>
        </div>
        <button
          type="button"
          onClick={onJumpToFeedback}
          className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#14532D] hover:underline"
        >
          <span>Перейти к обращениям</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Основная сетка графиков: Распределение по разделам + Кольцевая диаграмма заявок */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Левая колонка: Распределение фонда по категориям */}
        <section
          aria-labelledby="analytics-categories-heading"
          className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-6 lg:col-span-7"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#EDF1EE] pb-3">
            <h3
              id="analytics-categories-heading"
              className="font-display text-lg font-semibold text-[#111D29]"
            >
              Распределение фонда по разделам каталога
            </h3>
            <div className="flex items-center gap-4 text-[11px] text-[#4A5B69]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#14532D]" aria-hidden="true" />
                В наличии
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#D97706]" aria-hidden="true" />
                На руках / бронь
              </span>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            {report.categoryBreakdown.map((cat) => {
              const totalBarWidth = Math.max(
                4,
                Math.round((cat.copiesTotal / maxCategoryCopies) * 100)
              );
              const availPctOfCat =
                cat.copiesTotal > 0 ? Math.round((cat.copiesAvailable / cat.copiesTotal) * 100) : 0;
              const borrowedPctOfCat = 100 - availPctOfCat;

              return (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#111D29]">{cat.category}</span>
                    <span className="text-[#4A5B69] tabular-nums">
                      {cat.titlesCount} наим. ·{' '}
                      <strong className="text-[#14532D]">{cat.copiesAvailable}</strong> свободно /{' '}
                      <strong className="text-[#B45309]">{cat.copiesBorrowed}</strong> выдано (всего{' '}
                      {cat.copiesTotal} экз.)
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="h-4 flex-1 overflow-hidden rounded bg-[#F0F4F1]">
                      <div
                        className="flex h-full overflow-hidden rounded"
                        style={{ width: `${totalBarWidth}%` }}
                        role="img"
                        aria-label={`${cat.category}: ${cat.copiesAvailable} доступно, ${cat.copiesBorrowed} выдано из ${cat.copiesTotal} экземпляров`}
                      >
                        {cat.copiesAvailable > 0 && (
                          <div
                            className="h-full bg-[#14532D]"
                            style={{ width: `${availPctOfCat}%` }}
                          />
                        )}
                        {cat.copiesBorrowed > 0 && (
                          <div
                            className="h-full bg-[#D97706]"
                            style={{ width: `${borrowedPctOfCat}%` }}
                          />
                        )}
                      </div>
                    </div>
                    <span className="w-12 text-right font-mono-tabular text-xs font-semibold text-[#2C3B47]">
                      {cat.utilizationPct}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Правая колонка: Кольцевая SVG-диаграмма статусов заявок */}
        <section
          aria-labelledby="analytics-reservations-heading"
          className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-6 lg:col-span-5"
        >
          <h3
            id="analytics-reservations-heading"
            className="border-b border-[#EDF1EE] pb-3 font-display text-lg font-semibold text-[#111D29]"
          >
            Структура заявок студентов
          </h3>

          <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row lg:flex-col xl:flex-row">
            <div className="relative h-36 w-36 shrink-0">
              <svg
                viewBox="0 0 140 140"
                className="h-full w-full -rotate-90"
                role="img"
                aria-label={`Диаграмма распределения ${summary.totalReservations} заявок по статусам`}
              >
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="#EDF1EE"
                  strokeWidth="16"
                />
                {summary.totalReservations > 0 &&
                  nonZeroStatuses.map((item) => {
                    const segLength = (item.count / summary.totalReservations) * circumference;
                    const dashArray = `${segLength} ${circumference - segLength}`;
                    const dashOffset = -cumulativeOffset;
                    cumulativeOffset += segLength;
                    return (
                      <circle
                        key={item.status}
                        cx="70"
                        cy="70"
                        r={radius}
                        fill="none"
                        stroke={STATUS_COLORS[item.status]}
                        strokeWidth="16"
                        strokeDasharray={dashArray}
                        strokeDashoffset={dashOffset}
                      />
                    );
                  })}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-display text-2xl font-bold text-[#111D29] tabular-nums">
                  {summary.totalReservations}
                </span>
                <span className="text-[11px] text-[#4A5B69]">заявок</span>
              </div>
            </div>

            <ul className="w-full flex-1 space-y-2.5 text-xs">
              {report.reservationBreakdown.map((item) => (
                <li key={item.status} className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-[#2C3B47]">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-xs"
                      style={{ backgroundColor: STATUS_COLORS[item.status] }}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </span>
                  <span className="font-mono-tabular font-semibold text-[#111D29]">
                    {item.count}{' '}
                    <span className="font-normal text-[#64748B]">({item.sharePct}%)</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      {/* Вторая строка аналитики: Дефицит / докомплектование + Активность групп и свежесть фонда */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Дефицитные позиции */}
        <section
          aria-labelledby="analytics-deficit-heading"
          className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-6 lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDF1EE] pb-3">
            <div>
              <h3
                id="analytics-deficit-heading"
                className="font-display text-lg font-semibold text-[#111D29]"
              >
                Дефицитные издания и контроль очереди
              </h3>
              <p className="text-xs text-[#4A5B69]">
                Книги с нулевым остатком на полках или активным листом ожидания
              </p>
            </div>
            <button
              type="button"
              onClick={onJumpToCatalog}
              className="text-xs font-semibold text-[#14532D] hover:underline"
            >
              Изменить тираж в каталоге →
            </button>
          </div>

          {report.deficitBooks.length === 0 ? (
            <p className="mt-5 rounded-md border border-[#DCE3DE] bg-[#F8FAF9] p-4 text-xs text-[#14532D]">
              Все издания каталога доступны на полках, дефицитных позиций и очередей ожидания сейчас
              нет.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[#EDF1EE]">
              {report.deficitBooks.map((book) => (
                <div
                  key={book.bookId}
                  className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#111D29]">{book.title}</p>
                    <p className="text-xs text-[#4A5B69]">
                      {book.author} · {book.category}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 text-xs tabular-nums">
                    <span className="rounded border border-[#B45309]/35 bg-[#FEF8EE] px-2 py-0.5 font-semibold text-[#92400E]">
                      Остаток: {book.copiesAvailable} из {book.copiesTotal}
                    </span>
                    {book.waitlistCount > 0 && (
                      <span className="rounded border border-[#991B1B]/30 bg-[#FEF2F2] px-2 py-0.5 font-semibold text-[#991B1B]">
                        Очередь: {book.waitlistCount}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Правая колонка: Активность учебных групп + Возраст фонда */}
        <div className="space-y-6 lg:col-span-5">
          <section
            aria-labelledby="analytics-groups-heading"
            className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-6"
          >
            <div className="flex items-center gap-2 border-b border-[#EDF1EE] pb-3">
              <GraduationCap className="h-4 w-4 text-[#14532D]" aria-hidden="true" />
              <h3
                id="analytics-groups-heading"
                className="font-display text-lg font-semibold text-[#111D29]"
              >
                Активность учебных групп
              </h3>
            </div>

            {report.groupActivity.length === 0 ? (
              <p className="mt-4 text-xs text-[#4A5B69]">
                Пока нет зарегистрированных заявок от учебных групп.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {report.groupActivity.slice(0, 6).map((item) => {
                  const widthPct = Math.max(
                    12,
                    Math.round((item.totalRequests / maxGroupRequests) * 100)
                  );
                  return (
                    <div key={item.group} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono-tabular font-semibold text-[#111D29]">
                          Группа {item.group}
                        </span>
                        <span className="text-[#4A5B69] tabular-nums">
                          {item.totalRequests} заяв.
                          {item.waitlistCount > 0 ? ` · очередь: ${item.waitlistCount}` : ''}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded bg-[#F0F4F1]">
                        <div
                          className="h-full rounded bg-[#14532D]"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section
            aria-labelledby="analytics-eras-heading"
            className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-6"
          >
            <h3
              id="analytics-eras-heading"
              className="border-b border-[#EDF1EE] pb-3 font-display text-lg font-semibold text-[#111D29]"
            >
              Обновляемость фонда по годам издания
            </h3>
            <div className="mt-4 space-y-3">
              {report.publicationEras.map((era) => (
                <div key={era.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#2C3B47]">{era.label}</span>
                    <span className="font-mono-tabular font-semibold text-[#111D29]">
                      {era.titlesCount} наим. ({era.sharePct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded bg-[#EDF1EE]">
                    <div
                      className={`h-full rounded ${
                        era.id === 'fresh'
                          ? 'bg-[#14532D]'
                          : era.id === 'recent'
                            ? 'bg-[#2563EB]'
                            : 'bg-[#94A3B8]'
                      }`}
                      style={{ width: `${era.sharePct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Топ-5 востребованных изданий */}
      <section
        aria-labelledby="analytics-top-books-heading"
        className="a11y-surface overflow-x-auto rounded-lg border border-[#DCE3DE] bg-white"
      >
        <div className="border-b border-[#DCE3DE] px-6 py-4">
          <h3
            id="analytics-top-books-heading"
            className="font-display text-lg font-semibold text-[#111D29]"
          >
            Топ-5 самых востребованных изданий каталога
          </h3>
        </div>
        <table className="min-w-full divide-y divide-[#DCE3DE] text-left text-sm">
          <thead className="bg-[#F8FAF9] text-xs font-semibold text-[#4A5B69]">
            <tr>
              <th scope="col" className="px-6 py-3">
                #
              </th>
              <th scope="col" className="px-4 py-3">
                Издание и автор
              </th>
              <th scope="col" className="px-4 py-3">
                Раздел
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                Заявок
              </th>
              <th scope="col" className="px-6 py-3 text-right">
                Наличие (экз.)
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDF1EE]">
            {report.topRequestedBooks.map((item, idx) => (
              <tr key={item.bookId} className="hover:bg-[#FAFDFB]">
                <td className="px-6 py-3 font-mono-tabular text-xs font-semibold text-[#4A5B69]">
                  {idx + 1}
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium text-[#111D29]">{item.title}</p>
                  <p className="text-xs text-[#4A5B69]">{item.author}</p>
                </td>
                <td className="px-4 py-3 text-xs text-[#4A5B69]">{item.category}</td>
                <td className="px-4 py-3 text-right font-mono-tabular text-xs font-semibold text-[#111D29]">
                  {item.totalRequests}
                  {item.waitlistCount > 0 && (
                    <span className="ml-1 text-[#B45309]">(+{item.waitlistCount} ож.)</span>
                  )}
                </td>
                <td className="px-6 py-3 text-right font-mono-tabular text-xs">
                  <span
                    className={
                      item.copiesAvailable === 0
                        ? 'font-semibold text-[#B45309]'
                        : 'font-semibold text-[#14532D]'
                    }
                  >
                    {item.copiesAvailable}
                  </span>{' '}
                  <span className="text-[#64748B]">/ {item.copiesTotal}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
