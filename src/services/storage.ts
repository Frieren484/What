/**
 * Модуль локального хранения данных (LocalStorage) для прототипа библиотеки БТМСХ.
 * Обеспечивает сохранение изменений каталога, заявок на бронирование, новостей и обращений
 * между перезагрузками браузера без необходимости развертывания внешнего сервера БД.
 */

import {
  BOOK_COVER_POOL,
  BOOK_COVERS_BY_CATEGORY,
  INITIAL_BOOKS,
  INITIAL_FEEDBACK,
  INITIAL_NEWS,
  INITIAL_READER_CARDS,
  INITIAL_RESERVATIONS,
  LIBRARY_IMAGES,
} from '../data/seedData';
import { AccessibilitySettings, Book, LibraryState, NewsItem } from '../types/library';
import { syncAutoOverdueFines } from '../utils/libraryLogic';

const STORAGE_KEY_DATA = 'btmsx_library_data_v7';
const STORAGE_KEY_A11Y = 'btmsx_library_a11y_v1';
const STORAGE_KEY_ADMIN_SESSION = 'btmsx_library_admin_auth_v1';
const STORAGE_KEY_MY_TICKETS = 'btmsx_library_my_tickets_v1';
const STORAGE_KEY_BOOKSHELF = 'btmsx_library_bookshelf_v1';

export const DEFAULT_A11Y_SETTINGS: AccessibilitySettings = {
  active: false,
  fontSize: 'normal',
  theme: 'bw',
  hideImages: false,
  wideSpacing: false,
};

const LEGACY_BOOK_NON_COVER_PREFIXES = [
  '/src/assets/images/btmsx_workshops_agro_',
  '/src/assets/images/exhibition_agromech_',
  '/src/assets/images/study_it_corner_',
  '/src/assets/images/library_archive_about_',
];

const LEGACY_NEWS_IMAGE_MAP: Array<[string, string]> = [
  ['/src/assets/images/exhibition_agromech_', LIBRARY_IMAGES.exhibitionAgro],
  ['/src/assets/images/study_it_corner_', LIBRARY_IMAGES.studyIt],
  ['/src/assets/images/library_archive_about_', LIBRARY_IMAGES.archiveShelves],
  ['/src/assets/images/btmsx_campus_historic_', LIBRARY_IMAGES.btmsxCampusHistoric],
  ['/src/assets/images/btmsx_workshops_agro_', LIBRARY_IMAGES.btmsxWorkshopsAgro],
  ['/src/assets/images/hero_library_hall_', LIBRARY_IMAGES.heroHall],
];

/**
 * Создает глубокую копию начального состояния каталога и модулей
 * с актуальным автоматическим расчётом просрочек возврата.
 */
export function getInitialLibraryState(): LibraryState {
  return syncAutoOverdueFines({
    books: INITIAL_BOOKS.map((book) => ({ ...book })),
    reservations: INITIAL_RESERVATIONS.map((res) => ({
      ...res,
      fines: res.fines ? res.fines.map((f) => ({ ...f })) : [],
    })),
    readerCards: INITIAL_READER_CARDS.map((card) => ({ ...card })),
    news: INITIAL_NEWS.map((item) => ({ ...item })),
    feedback: INITIAL_FEEDBACK.map((fb) => ({ ...fb })),
  });
}

function ensureBookCover(book: Book, index: number): Book {
  const hasValidCover =
    Boolean(book.coverUrl && book.coverUrl.trim().length > 0) &&
    !LEGACY_BOOK_NON_COVER_PREFIXES.some((prefix) => book.coverUrl?.startsWith(prefix));
  if (hasValidCover) {
    return book;
  }
  const seedMatch = INITIAL_BOOKS.find((item) => item.id === book.id);
  if (seedMatch?.coverUrl) {
    return { ...book, coverUrl: seedMatch.coverUrl };
  }
  const pool = BOOK_COVERS_BY_CATEGORY[book.category] ?? BOOK_COVER_POOL;
  const fallbackCover = pool[index % pool.length] ?? BOOK_COVER_POOL[0];
  return { ...book, coverUrl: fallbackCover };
}

function migrateNewsImage(item: NewsItem): NewsItem {
  if (!item.imageUrl) return item;
  const matched = LEGACY_NEWS_IMAGE_MAP.find(([prefix]) => item.imageUrl?.startsWith(prefix));
  if (!matched) return item;
  return { ...item, imageUrl: matched[1] };
}

/**
 * Загружает состояние библиотеки из LocalStorage или возвращает демонстрационные данные.
 * Автоматически подставляет актуальные обложки, фотографии БТМСХ и пересчитывает
 * автоматическую пеню за просрочку выданных книг на текущую дату.
 */
export function loadLibraryState(): LibraryState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_DATA);
    if (!raw) {
      return getInitialLibraryState();
    }
    const parsed = JSON.parse(raw) as Partial<LibraryState>;
    if (!Array.isArray(parsed.books) || !Array.isArray(parsed.news)) {
      return getInitialLibraryState();
    }
    return syncAutoOverdueFines({
      books: parsed.books.map((book, idx) => ensureBookCover(book, idx)),
      reservations: Array.isArray(parsed.reservations) ? parsed.reservations : [],
      readerCards: Array.isArray(parsed.readerCards)
        ? parsed.readerCards
        : INITIAL_READER_CARDS.map((card) => ({ ...card })),
      news: parsed.news.map(migrateNewsImage),
      feedback: Array.isArray(parsed.feedback) ? parsed.feedback : [],
    });
  } catch {
    return getInitialLibraryState();
  }
}

/**
 * Сохраняет текущее состояние библиотеки в LocalStorage.
 */
export function saveLibraryState(state: LibraryState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY_DATA, JSON.stringify(state));
  } catch {
    // Игнорируем ошибку переполнения квоты в режиме инкогнито
  }
}

/**
 * Сбрасывает локальную базу данных к исходным 10 книгам и демонстрационным записям.
 */
export function resetLibraryState(): LibraryState {
  const initial = getInitialLibraryState();
  saveLibraryState(initial);
  return initial;
}

export function loadAccessibilitySettings(): AccessibilitySettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_A11Y);
    if (!raw) return { ...DEFAULT_A11Y_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AccessibilitySettings>;
    return {
      active: Boolean(parsed.active),
      fontSize:
        parsed.fontSize === 'large' || parsed.fontSize === 'xlarge'
          ? parsed.fontSize
          : 'normal',
      theme:
        parsed.theme === 'wb' || parsed.theme === 'blue' ? parsed.theme : 'bw',
      hideImages: Boolean(parsed.hideImages),
      wideSpacing: Boolean(parsed.wideSpacing),
    };
  } catch {
    return { ...DEFAULT_A11Y_SETTINGS };
  }
}

export function saveAccessibilitySettings(settings: AccessibilitySettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY_A11Y, JSON.stringify(settings));
  } catch {
    // Безопасный фолбэк
  }
}

export function loadAdminSession(): boolean {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY_ADMIN_SESSION) === '1';
  } catch {
    return false;
  }
}

export function saveAdminSession(authenticated: boolean): void {
  try {
    if (authenticated) {
      window.sessionStorage.setItem(STORAGE_KEY_ADMIN_SESSION, '1');
    } else {
      window.sessionStorage.removeItem(STORAGE_KEY_ADMIN_SESSION);
    }
  } catch {
    // Безопасный фолбэк
  }
}

/**
 * Загружает список ID заявок, оформленных студентом в текущем браузере.
 */
export function loadDeviceTicketIds(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_MY_TICKETS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveDeviceTicketIds(ids: string[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY_MY_TICKETS, JSON.stringify(ids));
  } catch {
    // Безопасный фолбэк
  }
}

/**
 * Загружает список ID книг, сохраненных студентом на «Книжную полку» (Избранное).
 */
export function loadBookshelfIds(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_BOOKSHELF);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveBookshelfIds(ids: string[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY_BOOKSHELF, JSON.stringify(ids));
  } catch {
    // Безопасный фолбэк
  }
}
