/**
 * Шапка сайта библиотеки ГАПОУ СО «БТМСХ».
 * Реализует трехзонную структуру навигации: логотип-словомарка, 5 пунктов меню
 * и кнопка переключения версии для слабовидящих (стандарт госучреждений РФ).
 */

import { useState } from 'react';
import { Eye, Menu, X } from 'lucide-react';
import { LIBRARY_IMAGES } from '../data/seedData';
import { NavSection } from '../types/library';

interface HeaderProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  a11yActive: boolean;
  onToggleA11y: () => void;
}

const NAV_ITEMS: { id: NavSection; label: string }[] = [
  { id: 'catalog', label: 'Каталог' },
  { id: 'resources', label: 'ЭБС и ГОСТы' },
  { id: 'about', label: 'О библиотеке' },
  { id: 'news', label: 'Новости' },
  { id: 'admin', label: 'Панель CMS' },
];

export function Header({
  activeSection,
  onNavigate,
  a11yActive,
  onToggleA11y,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSelectSection = (section: NavSection) => {
    onNavigate(section);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#DCE3DE] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6 lg:gap-8 lg:px-8">
        {/* Зона 1: Логотип и название учреждения в одну строку */}
        <button
          type="button"
          onClick={() => handleSelectSection('home')}
          aria-current={activeSection === 'home' ? 'page' : undefined}
          className="inline-flex min-w-0 shrink items-center gap-2 text-left whitespace-nowrap focus-visible:rounded sm:shrink-0 sm:gap-2.5"
        >
          <img
            src={LIBRARY_IMAGES.btmsxLogo}
            alt=""
            aria-hidden="true"
            width={30}
            height={30}
            className="h-7 w-7 shrink-0 object-contain sm:h-8 sm:w-8"
          />
          <span className="truncate font-display text-base font-bold tracking-tight text-[#111D29] whitespace-nowrap sm:text-lg">
            Библиотека БТМСХ
          </span>
        </button>

        {/* Зона 2: Основная навигация для ПК и планшетов */}
        <nav
          aria-label="Основная навигация"
          className="hidden items-center gap-6 lg:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectSection(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'text-[#14532D] after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-[#14532D]'
                    : 'text-[#4A5B69] hover:text-[#111D29]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Зона 3: Основное действие шапки — Версия для слабовидящих + мобильное меню */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            data-primary={a11yActive ? 'true' : undefined}
            aria-pressed={a11yActive}
            aria-label="Версия для слабовидящих"
            onClick={onToggleA11y}
            className={`inline-flex min-h-10 items-center gap-2 rounded-md border px-2.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors sm:px-3.5 sm:text-sm ${
              a11yActive
                ? 'border-[#14532D] bg-[#14532D] text-white'
                : 'border-[#14532D]/30 bg-white text-[#14532D] hover:border-[#14532D] hover:bg-[#F0F4F1]'
            }`}
          >
            <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Версия для слабовидящих</span>
            <span className="sm:hidden" aria-hidden="true">
              Слабовидящим
            </span>
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Закрыть меню навигации' : 'Открыть меню навигации'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-[#DCE3DE] text-[#111D29] hover:bg-[#F0F4F1] lg:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Мобильное выпадающее меню */}
      {mobileMenuOpen && (
        <nav
          aria-label="Мобильная навигация"
          className="border-t border-[#DCE3DE] bg-white px-4 py-3 lg:hidden"
        >
          <ul className="flex flex-col gap-1">
            <li>
              <button
                type="button"
                onClick={() => handleSelectSection('home')}
                aria-current={activeSection === 'home' ? 'page' : undefined}
                className={`flex min-h-11 w-full items-center rounded-md px-3 text-left text-sm font-medium ${
                  activeSection === 'home'
                    ? 'bg-[#F0F4F1] text-[#14532D]'
                    : 'text-[#111D29] hover:bg-[#F8FAF9]'
                }`}
              >
                Главная страница
              </button>
            </li>
            {NAV_ITEMS.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => handleSelectSection(item.id)}
                  aria-current={activeSection === item.id ? 'page' : undefined}
                  className={`flex min-h-11 w-full items-center rounded-md px-3 text-left text-sm font-medium ${
                    activeSection === item.id
                      ? 'bg-[#F0F4F1] text-[#14532D]'
                      : 'text-[#111D29] hover:bg-[#F8FAF9]'
                  }`}
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
