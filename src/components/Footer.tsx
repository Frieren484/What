/**
 * Подвал сайта библиотеки ГАПОУ СО «БТМСХ».
 * Содержит официальные реквизиты учреждения, график работы, навигацию по разделам
 * и контактную информацию читального зала.
 */

import { LIBRARY_CONTACTS } from '../data/seedData';
import { NavSection } from '../types/library';

interface FooterProps {
  onNavigate: (section: NavSection) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-[#DCE3DE] bg-[#111D29] text-[#E6ECE8]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-3">
          {/* Колонка 1: Наименование учреждения */}
          <div>
            <p className="font-display text-lg font-semibold text-white">
              {LIBRARY_CONTACTS.institutionShort}
            </p>
            <p className="mt-2.5 text-sm leading-relaxed text-[#B7C4CE]">
              {LIBRARY_CONTACTS.institutionFull}. Информационно-библиотечный центр
              обеспечения образовательного процесса по программам СПО.
            </p>
          </div>

          {/* Колонка 2: Разделы портала */}
          <div>
            <h3 className="text-sm font-semibold text-white">Разделы портала</h3>
            <ul className="mt-3 space-y-2 text-sm text-[#B7C4CE]">
              {(
                [
                  { id: 'home', label: 'Главная страница' },
                  { id: 'catalog', label: 'Электронный каталог' },
                  { id: 'resources', label: 'ЭБС и ГОСТы' },
                  { id: 'about', label: 'О библиотеке и правила' },
                  { id: 'news', label: 'Новости и выставки' },
                  { id: 'admin', label: 'Панель администратора (CMS)' },
                ] as const
              ).map((link) => (
                <li key={link.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate(link.id)}
                    className="transition-colors hover:text-white"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Колонка 3: Контакты и режим работы */}
          <div>
            <h3 className="text-sm font-semibold text-white">Контакты и график</h3>
            <dl className="mt-3 space-y-2 text-sm text-[#B7C4CE]">
              <div>
                <dt className="sr-only">Адрес</dt>
                <dd>{LIBRARY_CONTACTS.address}</dd>
              </div>
              <div>
                <dt className="sr-only">Телефон</dt>
                <dd className="tabular-nums">{LIBRARY_CONTACTS.phone}</dd>
              </div>
              <div>
                <dt className="sr-only">Электронная почта</dt>
                <dd>{LIBRARY_CONTACTS.email}</dd>
              </div>
              <div className="pt-1 text-[#DCE6DF]">
                <dt className="sr-only">Режим работы</dt>
                <dd>{LIBRARY_CONTACTS.scheduleWeekdays}</dd>
                <dd className="text-xs text-[#9BB0BF]">{LIBRARY_CONTACTS.scheduleBreak}</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-xs text-[#9BB0BF] sm:flex-row sm:items-center">
          <p>
            © 2026 {LIBRARY_CONTACTS.institutionFull} ({LIBRARY_CONTACTS.city})
          </p>
          <p>Производственная практика ПМ.02 · Прототип информационно-библиотечного портала</p>
        </div>
      </div>
    </footer>
  );
}
