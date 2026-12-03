/**
 * Раздел «Электронные ресурсы и ГОСТы» библиотеки ГАПОУ СО «БТМСХ».
 * Содержит ссылки на профильные ЭБС (Знаниум, Юрайт, Лань, НЭБ, КиберЛенинка)
 * и справочник действующих стандартов ГОСТ для оформления учебных работ.
 */

import { useState } from 'react';
import { Check, Copy, ExternalLink, FileText } from 'lucide-react';
import { EBS_PORTALS, GOST_STANDARDS } from '../data/seedData';

export function ResourcesView() {
  const [copiedGostId, setCopiedGostId] = useState<string | null>(null);

  const handleCopyCitation = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Фолбэк для окружений без clipboard API
    }
    setCopiedGostId(id);
    window.setTimeout(() => setCopiedGostId(null), 2200);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-14 px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
      {/* Заголовок раздела */}
      <div className="border-b border-[#DCE3DE] pb-6">
        <p className="text-xs font-medium text-[#14532D]">
          Удаленный доступ к научным и учебным материалам
        </p>
        <h1 className="mt-1.5 font-display text-3xl font-semibold text-[#111D29] sm:text-4xl">
          Электронные ресурсы и ГОСТы
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#4A5B69]">
          Студентам и преподавателям БТМСХ предоставлен бесплатный доступ к лицензионным
          электронно-библиотечным системам и актуальным стандартам оформления учебной документации.
        </p>
      </div>

      {/* Секция 1: Электронно-библиотечные системы (ЭБС) */}
      <section aria-labelledby="ebs-section-heading">
        <h2
          id="ebs-section-heading"
          className="font-display text-2xl font-semibold text-[#111D29]"
        >
          01. Электронно-библиотечные системы (ЭБС)
        </h2>

        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {EBS_PORTALS.map((portal) => (
            <article
              key={portal.id}
              className="a11y-surface flex flex-col justify-between rounded-lg border border-[#DCE3DE] bg-white p-5"
            >
              <div>
                <p className="text-xs text-[#14532D]">{portal.accessNote}</p>
                <h3 className="mt-1.5 font-display text-lg font-semibold text-[#111D29]">
                  {portal.name}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4A5B69]">
                  {portal.description}
                </p>
                <p className="mt-3 text-xs text-[#5C6E7C]">{portal.disciplines}</p>
              </div>

              <div className="mt-5 border-t border-[#EDF1EE] pt-3">
                <a
                  href={portal.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#14532D] transition-colors hover:text-[#0F3F22]"
                >
                  <span>Перейти на портал</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Секция 2: Действующие стандарты ГОСТ */}
      <section aria-labelledby="gost-section-heading">
        <h2
          id="gost-section-heading"
          className="font-display text-2xl font-semibold text-[#111D29]"
        >
          02. Действующие ГОСТы для оформления работ
        </h2>
        <p className="mt-1 text-sm text-[#4A5B69]">
          Ключевые нормативы и готовые образцы библиографических записей для отчетов по практике.
        </p>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {GOST_STANDARDS.map((gost) => (
            <article
              key={gost.id}
              className="a11y-surface flex flex-col justify-between rounded-lg border border-[#DCE3DE] bg-white p-5"
            >
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#14532D]">
                  <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="font-mono-tabular">{gost.code}</span>
                </div>
                <h3 className="mt-1.5 text-base font-semibold text-[#111D29]">{gost.title}</h3>
                <p className="mt-1 text-xs text-[#4A5B69]">{gost.scope}</p>

                <ul className="mt-3 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-[#2C3B47]">
                  {gost.keyRules.map((rule) => (
                    <li key={rule}>{rule}</li>
                  ))}
                </ul>

                <div className="a11y-surface mt-4 rounded border border-[#E2E8E4] bg-[#F8FAF9] p-3">
                  <p className="text-[11px] font-medium text-[#4A5B69]">
                    Образец записи для списка литературы:
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#111D29]">
                    {gost.citationExample}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => handleCopyCitation(gost.id, gost.citationExample)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[#C6D1CA] px-3 py-1.5 text-xs font-medium text-[#111D29] transition-colors hover:bg-[#F0F4F1]"
                >
                  {copiedGostId === gost.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#14532D]" aria-hidden="true" />
                      <span>Скопировано</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Копировать образец</span>
                    </>
                  )}
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
