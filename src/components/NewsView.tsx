/**
 * Раздел «Новости и мероприятия» библиотеки ГАПОУ СО «БТМСХ».
 * Отображает главную книжную выставку, ленту анонсов с фильтрацией по рубрикам
 * и модальное окно для чтения полной статьи.
 */

import { useState } from 'react';
import { ArrowRight, Calendar, X } from 'lucide-react';
import { NewsCategory, NewsItem } from '../types/library';
import { formatRussianDate, NEWS_CATEGORIES } from '../utils/libraryLogic';

interface NewsViewProps {
  news: NewsItem[];
}

export function NewsView({ news }: NewsViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<NewsCategory | 'all'>('all');
  const [activeArticle, setActiveArticle] = useState<NewsItem | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const filteredNews =
    selectedCategory === 'all'
      ? news
      : news.filter((item) => item.category === selectedCategory);

  const leadArticle = filteredNews[0];
  const restArticles = filteredNews.slice(1);

  return (
    <section
      aria-labelledby="news-page-heading"
      className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12"
    >
      {/* Шапка раздела и фильтр рубрик */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#DCE3DE] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[#14532D]">
            Анонсы выставок, поступлений и практикумов
          </p>
          <h1
            id="news-page-heading"
            className="mt-1.5 font-display text-3xl font-semibold text-[#111D29] sm:text-4xl"
          >
            Новости и мероприятия
          </h1>
        </div>

        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Фильтр новостей по рубрикам"
        >
          <button
            type="button"
            aria-pressed={selectedCategory === 'all'}
            data-primary={selectedCategory === 'all' ? 'true' : undefined}
            onClick={() => setSelectedCategory('all')}
            className={`min-h-9 rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
              selectedCategory === 'all'
                ? 'bg-[#14532D] text-white'
                : 'bg-[#F0F4F1] text-[#2C3B47] hover:bg-[#E2EAE4]'
            }`}
          >
            Все события
          </button>
          {NEWS_CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              aria-pressed={selectedCategory === category}
              data-primary={selectedCategory === category ? 'true' : undefined}
              onClick={() => setSelectedCategory(category)}
              className={`min-h-9 rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                selectedCategory === category
                  ? 'bg-[#14532D] text-white'
                  : 'bg-[#F0F4F1] text-[#2C3B47] hover:bg-[#E2EAE4]'
              }`}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      {filteredNews.length === 0 ? (
        <div className="a11y-surface mt-8 rounded-lg border border-[#DCE3DE] bg-white p-10 text-center">
          <p className="text-base font-semibold text-[#111D29]">
            В выбранной рубрике пока нет публикаций
          </p>
        </div>
      ) : (
        <div className="mt-8 space-y-10">
          {/* Главная публикация (Tier 1) */}
          {leadArticle && (
            <article className="a11y-surface grid items-stretch overflow-hidden rounded-lg border border-[#DCE3DE] bg-white lg:grid-cols-12">
              {leadArticle.imageUrl && !failedImages[leadArticle.id] && (
                <div className="lg:col-span-6">
                  <img
                    src={leadArticle.imageUrl}
                    alt={leadArticle.imageAlt ?? leadArticle.title}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [leadArticle.id]: true }))
                    }
                    className="h-64 w-full object-cover sm:h-80 lg:h-full"
                  />
                </div>
              )}

              <div
                className={`flex flex-col justify-between p-6 sm:p-8 ${
                  leadArticle.imageUrl && !failedImages[leadArticle.id]
                    ? 'lg:col-span-6'
                    : 'lg:col-span-12'
                }`}
              >
                <div>
                  <p className="text-xs text-[#14532D]">
                    {leadArticle.category} <span aria-hidden="true">·</span>{' '}
                    <time dateTime={leadArticle.date}>
                      {formatRussianDate(leadArticle.date)}
                    </time>
                  </p>
                  <h2 className="mt-2 font-display text-2xl leading-snug font-semibold text-[#111D29] sm:text-3xl">
                    {leadArticle.title}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#4A5B69]">
                    {leadArticle.summary}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-[#2C3B47] line-clamp-4">
                    {leadArticle.content}
                  </p>
                </div>

                <div className="mt-6 border-t border-[#EDF1EE] pt-4">
                  <button
                    type="button"
                    onClick={() => setActiveArticle(leadArticle)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#14532D] transition-colors hover:text-[#0F3F22]"
                  >
                    <span>Открыть полный текст</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          )}

          {/* Остальные новости и анонсы (Tier 2) */}
          {restArticles.length > 0 && (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {restArticles.map((item) => (
                <article
                  key={item.id}
                  className="a11y-surface flex flex-col overflow-hidden rounded-lg border border-[#DCE3DE] bg-white"
                >
                  {item.imageUrl && !failedImages[item.id] && (
                    <img
                      src={item.imageUrl}
                      alt={item.imageAlt ?? item.title}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className="h-48 w-full object-cover"
                    />
                  )}
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <p className="text-xs text-[#4A5B69]">
                        {item.category} <span aria-hidden="true">·</span>{' '}
                        <time dateTime={item.date}>{formatRussianDate(item.date)}</time>
                      </p>
                      <h3 className="mt-2 font-display text-lg leading-snug font-semibold text-[#111D29]">
                        {item.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#4A5B69]">
                        {item.summary}
                      </p>
                    </div>
                    <div className="mt-5 border-t border-[#EDF1EE] pt-3">
                      <button
                        type="button"
                        onClick={() => setActiveArticle(item)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14532D] hover:text-[#0F3F22]"
                      >
                        <span>Подробнее</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Модальное окно чтения статьи */}
      {activeArticle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111D29]/60 p-4 backdrop-blur-[1px]"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveArticle(null);
          }}
        >
          <dialog
            open
            aria-modal="true"
            aria-labelledby="news-modal-title"
            className="a11y-surface relative m-0 max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-[#DCE3DE] bg-white p-6 text-[#111D29] shadow-xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#DCE3DE] pb-4">
              <div className="flex items-center gap-2 text-xs text-[#4A5B69]">
                <Calendar className="h-3.5 w-3.5 text-[#14532D]" aria-hidden="true" />
                <span>{activeArticle.category}</span>
                <span aria-hidden="true">·</span>
                <time dateTime={activeArticle.date}>
                  {formatRussianDate(activeArticle.date)}
                </time>
              </div>
              <button
                type="button"
                onClick={() => setActiveArticle(null)}
                aria-label="Закрыть новость"
                className="inline-flex h-10 w-10 items-center justify-center rounded-md text-[#4A5B69] hover:bg-[#F0F4F1] hover:text-[#111D29]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <h2
              id="news-modal-title"
              className="mt-5 font-display text-2xl leading-snug font-semibold text-[#111D29]"
            >
              {activeArticle.title}
            </h2>

            {activeArticle.imageUrl && !failedImages[activeArticle.id] && (
              <img
                src={activeArticle.imageUrl}
                alt={activeArticle.imageAlt ?? activeArticle.title}
                referrerPolicy="no-referrer"
                className="mt-5 h-60 w-full rounded-md object-cover"
              />
            )}

            <p className="mt-5 text-sm leading-relaxed font-medium text-[#2C3B47]">
              {activeArticle.summary}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#2C3B47]">
              {activeArticle.content}
            </p>

            <div className="mt-6 flex justify-end border-t border-[#DCE3DE] pt-4">
              <button
                type="button"
                data-primary="true"
                onClick={() => setActiveArticle(null)}
                className="min-h-10 rounded-md bg-[#14532D] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0F3F22]"
              >
                Закрыть
              </button>
            </div>
          </dialog>
        </div>
      )}
    </section>
  );
}
