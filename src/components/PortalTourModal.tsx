/**
 * Интерактивный «Тур по системе» библиотеки ГАПОУ СО «БТМСХ».
 * Помогает первокурсникам и преподавателям за 4 шага освоить ключевые модули:
 * тематический рубрикатор, онлайн-бронирование/очередь, книжную полку с экспортом ГОСТ
 * и панель администратора (CMS).
 */

import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Compass,
  Eye,
  FolderTree,
  Ticket,
  X,
} from 'lucide-react';
import { NavSection } from '../types/library';

interface PortalTourModalProps {
  onClose: () => void;
  onNavigate: (section: NavSection) => void;
}

const TOUR_STEPS = [
  {
    step: 'Шаг 1 из 4',
    title: 'Тематический рубрикатор и быстрый поиск',
    icon: FolderTree,
    description:
      'Электронный каталог организован по стандарту современных ЭБС: слева расположен тематический рубрикатор по специальностям БТМСХ, тумблеры «Только в наличии», «Новые поступления» и фильтр по издательствам («Лань», «Юрайт», «Академия» и др.).',
    tip: 'Попробуйте ввести в поиск шифр специальности (например, 09.02.07 или 35.02.16) — каталог сразу подберет профильные учебники.',
    actionLabel: 'Перейти в каталог',
    targetSection: 'catalog' as NavSection,
  },
  {
    step: 'Шаг 2 из 4',
    title: 'Онлайн-бронирование и лист ожидания',
    icon: Ticket,
    description:
      'Если книга есть в фонде, нажмите «Забронировать» — 1 экземпляр сразу резервируется за вами на 3 рабочих дня с выдачей талона БР-2026-XXX. Если все экземпляры на руках (0 экз.), вы можете встать в лист ожидания (талон ОЖ-2026-XXX).',
    tip: 'Статус своих заявок, место в очереди и отмену брони можно проверить в любой момент через окно «Мои заявки».',
    actionLabel: 'Открыть каталог для брони',
    targetSection: 'catalog' as NavSection,
  },
  {
    step: 'Шаг 3 из 4',
    title: 'Книжная полка и список литературы по ГОСТ',
    icon: Bookmark,
    description:
      'Отмечайте нужные учебники кнопкой «На полку» — они сохраняются в вашей персональной «Книжной полке» в браузере. Когда подборка для курсовой или отчета по ПМ.02 готова, скопируйте сразу весь пронумерованный список литературы по ГОСТ Р 7.0.100-2018 одной кнопкой.',
    tip: 'В разделе «ЭБС и ГОСТы» также собраны прямые переходы к «Знаниум», «Юрайт», «Лань» и методические указания БТМСХ.',
    actionLabel: 'Открыть ЭБС и ГОСТы',
    targetSection: 'resources' as NavSection,
  },
  {
    step: 'Шаг 4 из 4',
    title: 'Доступность по ГОСТ и панель администратора (CMS)',
    icon: Eye,
    description:
      'В правом верхнем углу доступна «Версия для слабовидящих» (ГОСТ Р 52872-2019: выбор контрастной темы, масштаба шрифта и отключения изображений). Для библиотекаря предусмотрена отдельная «Панель CMS» с управлением книгами, случайным подбором обложек и журналом заявок.',
    tip: 'Демо-доступ в CMS для проверки практики: логин admin, пароль btmsx2026.',
    actionLabel: 'Открыть панель CMS',
    targetSection: 'admin' as NavSection,
  },
];

export function PortalTourModal({ onClose, onNavigate }: PortalTourModalProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const current = TOUR_STEPS[stepIndex];
  const Icon = current.icon;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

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
        aria-labelledby="portal-tour-title"
        className="a11y-surface relative m-0 w-full max-w-xl rounded-lg border border-[#DCE3DE] bg-white p-6 text-[#111D29] shadow-xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#DCE3DE] pb-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#14532D]">
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Интерактивный тур · {current.step}</span>
            </p>
            <h2
              id="portal-tour-title"
              className="mt-1 font-display text-xl font-semibold text-[#111D29] sm:text-2xl"
            >
              {current.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть тур по системе"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[#4A5B69] transition-colors hover:bg-[#F0F4F1] hover:text-[#111D29]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Индикатор прогресса шагов */}
        <div className="mt-4 flex items-center gap-1.5" aria-hidden="true">
          {TOUR_STEPS.map((s, idx) => (
            <div
              key={s.step}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                idx <= stepIndex ? 'bg-[#14532D]' : 'bg-[#E2EAE4]'
              }`}
            />
          ))}
        </div>

        <div className="mt-5 flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-[#14532D]/20 bg-[#F0F7F2] text-[#14532D]">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-3">
            <p className="text-sm leading-relaxed text-[#2C3B47]">{current.description}</p>
            <div className="a11y-surface rounded-md border border-[#DCE3DE] bg-[#F8FAF9] p-3 text-xs leading-relaxed text-[#4A5B69]">
              <strong className="text-[#111D29]">Совет:</strong> {current.tip}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE3DE] pt-4">
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigate(current.targetSection);
            }}
            className="text-xs font-semibold text-[#14532D] underline decoration-[#14532D]/35 underline-offset-4 hover:text-[#0F3F22]"
          >
            {current.actionLabel}
          </button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-[#C6D1CA] bg-white px-3.5 py-2 text-xs font-semibold text-[#111D29] hover:bg-[#F0F4F1]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Назад</span>
              </button>
            )}

            {!isLast ? (
              <button
                type="button"
                data-primary="true"
                onClick={() => setStepIndex((prev) => Math.min(TOUR_STEPS.length - 1, prev + 1))}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22]"
              >
                <span>Далее</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                data-primary="true"
                onClick={onClose}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22]"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Завершить тур</span>
              </button>
            )}
          </div>
        </div>
      </dialog>
    </div>
  );
}
