/**
 * Раздел «О библиотеке и правила пользования» ГАПОУ СО «БТМСХ».
 * Содержит сведения о техникуме и учебном фонде, фотогалерею главного корпуса
 * и мастерских БТМСХ, структурированные правила записи и выдачи книг,
 * режим работы читального зала и встроенную форму обратной связи.
 */

import { useState } from 'react';
import { BookOpen, ExternalLink } from 'lucide-react';
import { LIBRARY_CONTACTS, LIBRARY_IMAGES } from '../data/seedData';
import { FeedbackInput } from '../utils/libraryLogic';
import { FeedbackForm } from './FeedbackForm';

interface AboutViewProps {
  totalCatalogTitles: number;
  onSubmitFeedback: (input: FeedbackInput) => void;
}

const LIBRARY_RULES = [
  {
    number: '01',
    title: 'Запись читателей в библиотеку',
    items: [
      'Правом бесплатного пользования библиотекой обладают все студенты, преподаватели и сотрудники ГАПОУ СО «БТМСХ».',
      'Запись первокурсников производится централизованно по спискам учебных групп при предъявлении студенческого билета.',
      'На каждого читателя оформляется единый читательский формуляр (бумажный и электронный профиль для выдачи учебников).',
    ],
  },
  {
    number: '02',
    title: 'Сроки и порядок выдачи литературы',
    items: [
      'Учебная и методическая литература выдается на один семестр или полный учебный год в соответствии с учебным планом специальности.',
      'Технические справочники, редкие атласы и журналы выдаются для работы исключительно в читальном зале (ауд. 204).',
      'Художественная литература выдается на дом сроком до 14 календарных дней (не более 3 экземпляров одновременно) с правом однократного продления.',
      'Книги, забронированные через электронный каталог на сайте, выдаются по электронному талону в течение 2 недель (14 календарных дней) с момента оставления заявки. Библиотека не несёт ответственности за время и факт получения книги читателем.',
    ],
  },
  {
    number: '03',
    title: 'Обязанности, ответственность и штрафы',
    items: [
      'Читатели обязаны бережно обращаться с изданиями и талоном на получение: за утерю талона предусмотрен штраф 150 ₽, за неявку по брони в течение 14 дней — 100 ₽, за передачу книги третьим лицам — 200 ₽.',
      'За просрочку возврата литературы начисляется штраф 25 ₽ за каждый календарный день просрочки; по окончании учебного года студент обязан сдать все книги и подписать обходной лист.',
      'В случае порчи книги взимается от 300 ₽ до полной стоимости издания, при утере — возмещение в 3-кратном размере стоимости (от 1 000 ₽) либо замена равноценным новым экземпляром.',
    ],
  },
];

const CAMPUS_GALLERY = [
  {
    id: 'campus-historic',
    src: LIBRARY_IMAGES.btmsxCampusHistoric,
    alt: 'Главный корпус ГАПОУ СО «БТМСХ» и памятник трактору СХТЗ 1936 г. на ул. Луначарского, д. 100',
    title: 'Главный учебный корпус и трактор СХТЗ (ул. Луначарского, 100)',
    caption:
      'Центральный вход в главный учебный корпус БТМСХ (открыт в 1960 г.) с установленным в 2019 г. памятником трактору СХТЗ 1936 года. Фото: официальный сайт БТМСХ.',
  },
  {
    id: 'campus-workshops',
    src: LIBRARY_IMAGES.btmsxWorkshopsAgro,
    alt: 'Мастерская «Обслуживание грузовой техники» ГАПОУ СО «БТМСХ» в рамках проекта «Профессионалитет»',
    title: 'Мастерская «Обслуживание грузовой техники»',
    caption:
      'Реальная практическая площадка кластера «Профессионалитет» БТМСХ для отработки навыков диагностики и ремонта техники. Фото: официальный сайт БТМСХ.',
  },
  {
    id: 'campus-archive',
    src: LIBRARY_IMAGES.archiveShelves,
    alt: 'Читальный зал и книжные стеллажи информационно-библиотечного центра ГАПОУ СО «БТМСХ»',
    title: 'Читальный зал библиотеки БТМСХ',
    caption:
      'Информационно-библиотечный центр главного корпуса: открытые стеллажи учебной и художественной литературы, тематические выставки и зона семинаров. Фото: официальный сайт БТМСХ.',
  },
];

export function AboutView({ totalCatalogTitles, onSubmitFeedback }: AboutViewProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <div className="mx-auto max-w-7xl space-y-14 px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
      {/* Вводный редакционный блок */}
      <section aria-labelledby="about-heading" className="grid items-stretch gap-8 lg:grid-cols-12">
        <div className="flex flex-col justify-between lg:col-span-7">
          <div>
            <p className="text-xs font-medium text-[#14532D]">
              ГАПОУ СО «БТМСХ» · Основан в {LIBRARY_CONTACTS.foundedYear} году · г. Балашов
            </p>
            <h1
              id="about-heading"
              className="mt-2 font-display text-3xl font-semibold text-[#111D29] [text-wrap:balance] sm:text-4xl"
            >
              О библиотеке и правила пользования
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#2C3B47]">
              Информационно-библиотечный центр Балашовского техникума механизации сельского
              хозяйства (основан 10 сентября {LIBRARY_CONTACTS.foundedYear} года на базе исторического
              училища {LIBRARY_CONTACTS.historicOriginYear} г.) расположен в главном учебном корпусе
              на ул. Луначарского, д. 100. Фонд формируется в соответствии с требованиями ФГОС СПО и
              федерального проекта «Профессионалитет» по направлениям механизации, агрономии и ИТ.
            </p>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#4A5B69]">
              В читальном зале оборудовано 36 посадочных мест, включая 10 автоматизированных
              рабочих мест с высокоскоростным доступом к электронно-библиотечным системам и
              справочно-правовым базам.
            </p>

            <div className="mt-4">
              <a
                href={LIBRARY_CONTACTS.officialWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#14532D] underline decoration-[#14532D]/35 underline-offset-4 hover:text-[#0F3F22]"
              >
                <span>Официальный портал ГАПОУ СО «БТМСХ» (Госвеб)</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Ключевые показатели фонда */}
          <dl className="mt-8 grid grid-cols-2 gap-4 border-t border-[#DCE3DE] pt-6 sm:grid-cols-4">
            <div>
              <dt className="text-xs text-[#4A5B69]">Печатный фонд</dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-[#111D29] tabular-nums">
                34 800
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#4A5B69]">В каталоге онлайн</dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-[#14532D] tabular-nums">
                {totalCatalogTitles}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#4A5B69]">Мест в зале</dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-[#111D29] tabular-nums">
                36
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#4A5B69]">ЭБС по подписке</dt>
              <dd className="mt-1 font-display text-2xl font-semibold text-[#111D29] tabular-nums">
                3 + НЭБ
              </dd>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-5">
          <figure className="h-full overflow-hidden rounded-lg border border-[#DCE3DE] bg-[#EAEFED]">
            {!heroImgFailed ? (
              <img
                src={LIBRARY_IMAGES.studyIt}
                alt="Компьютерная лаборатория и площадка демонстрационного экзамена ИТ-направлений ГАПОУ СО «БТМСХ»"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="h-72 w-full object-cover object-center lg:h-full"
              />
            ) : (
              <div className="flex h-72 flex-col items-center justify-center bg-[#14532D] p-6 text-white lg:h-full">
                <BookOpen className="h-9 w-9 text-white/80" aria-hidden="true" />
                <p className="mt-2 font-display text-lg">ГАПОУ СО «БТМСХ»</p>
              </div>
            )}
          </figure>
        </div>
      </section>

      {/* Фотогалерея техникума и библиотеки */}
      <section aria-labelledby="campus-gallery-heading" className="border-t border-[#DCE3DE] pt-10">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium text-[#14532D]">Учебная инфраструктура</p>
            <h2
              id="campus-gallery-heading"
              className="mt-1 font-display text-2xl font-semibold text-[#111D29]"
            >
              Корпуса и учебные пространства БТМСХ
            </h2>
          </div>
          <p className="text-xs text-[#4A5B69]">{LIBRARY_CONTACTS.streetShort}</p>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {CAMPUS_GALLERY.map((item) => (
            <figure
              key={item.id}
              className="a11y-surface overflow-hidden rounded-lg border border-[#DCE3DE] bg-white"
            >
              <img
                src={item.src}
                alt={item.alt}
                referrerPolicy="no-referrer"
                loading="lazy"
                className="h-48 w-full object-cover"
              />
              <figcaption className="p-4">
                <p className="text-sm font-semibold text-[#111D29]">{item.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#4A5B69]">{item.caption}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* Правила пользования */}
      <section aria-labelledby="rules-heading" className="border-t border-[#DCE3DE] pt-10">
        <h2 id="rules-heading" className="font-display text-2xl font-semibold text-[#111D29]">
          Правила пользования библиотекой
        </h2>

        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          {LIBRARY_RULES.map((section) => (
            <article
              key={section.number}
              className="a11y-surface rounded-lg border border-[#DCE3DE] bg-white p-6"
            >
              <p className="font-mono-tabular text-xs font-medium text-[#14532D]">
                Раздел {section.number}
              </p>
              <h3 className="mt-1.5 font-display text-lg font-semibold text-[#111D29]">
                {section.title}
              </h3>
              <ul className="mt-4 list-disc space-y-2.5 pl-4 text-sm leading-relaxed text-[#4A5B69]">
                {section.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      {/* Режим работы и обратная связь */}
      <section aria-labelledby="about-feedback-heading" className="border-t border-[#DCE3DE] pt-10">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <h2
              id="about-feedback-heading"
              className="font-display text-2xl font-semibold text-[#111D29]"
            >
              Режим работы и форма обращения
            </h2>
            <p className="text-sm leading-relaxed text-[#4A5B69]">
              Задайте вопрос по библиотечному фонду, продлению учебников или направьте заявку на
              закупку необходимой литературы для вашей специальности.
            </p>
            <dl className="a11y-surface space-y-3 rounded-lg border border-[#DCE3DE] bg-white p-5 text-sm">
              <div>
                <dt className="text-xs text-[#4A5B69]">График работы</dt>
                <dd className="mt-0.5 font-medium text-[#111D29]">
                  {LIBRARY_CONTACTS.scheduleWeekdays}
                </dd>
                <dd className="text-xs text-[#4A5B69]">
                  {LIBRARY_CONTACTS.scheduleBreak} · {LIBRARY_CONTACTS.scheduleWeekend}
                </dd>
              </div>
              <div className="border-t border-[#EDF1EE] pt-3">
                <dt className="text-xs text-[#4A5B69]">Расположение</dt>
                <dd className="mt-0.5 font-medium text-[#111D29]">{LIBRARY_CONTACTS.address}</dd>
              </div>
              <div className="border-t border-[#EDF1EE] pt-3">
                <dt className="text-xs text-[#4A5B69]">Заведующая библиотекой</dt>
                <dd className="mt-0.5 font-medium text-[#111D29]">
                  {LIBRARY_CONTACTS.headLibrarian}
                </dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-7">
            <FeedbackForm onSubmitFeedback={onSubmitFeedback} idPrefix="about-fb" />
          </div>
        </div>
      </section>
    </div>
  );
}
