/**
 * Модуль типов данных (TypeScript) для информационно-библиотечного портала БТМСХ.
 * Описывает основные сущности предметной области: книги, заявки на бронирование,
 * новости, обращения читателей, электронные ресурсы и настройки доступности.
 */

export type NavSection = 'home' | 'catalog' | 'resources' | 'about' | 'news' | 'admin';

export type BookCategory =
  | 'Механизация и ремонт'
  | 'Сельское хозяйство и агрономия'
  | 'ИТ и программирование'
  | 'Художественная литература'
  | 'Фантастика и приключения'
  | 'История и мемуары'
  | 'Научно-популярная литература'
  | 'Детективы и классика';

export type BookStatus = 'available' | 'borrowed';

export type CatalogSortOption = 'default' | 'year_desc' | 'title_asc' | 'available_first';

export interface Book {
  id: string;
  title: string;
  author: string;
  category: BookCategory;
  specialty: string;
  year: number;
  publisher: string;
  isbn: string;
  pages: number;
  bbk: string;
  shelfLocation: string;
  status: BookStatus;
  isNewArrival: boolean;
  description: string;
  copiesTotal: number;
  copiesAvailable: number;
  coverUrl?: string;
  language?: string;
  binding?: string;
  ageRating?: string;
  format?: string;
  edition?: string;
  /** Если true, книга снята с выдачи (скрыта из публичного каталога, но сохранена на складе и в заявках) */
  archived?: boolean;
}

export type ReservationStatus = 'new' | 'waiting' | 'approved' | 'returned' | 'rejected';

export type ReservationSource = 'online' | 'walk-in';

export type ReaderRole = 'student' | 'teacher' | 'staff' | 'guest';

export type ReaderDocumentType = 'student_id' | 'passport' | 'staff_id';

export type ReaderCardStatus = 'active' | 'blocked';

export type LoanType = 'home' | 'reading_room';

export type BookCondition = 'excellent' | 'good' | 'worn';

export interface ReaderCard {
  id: string;
  /** Уникальный номер читательского формуляра (например, ЧБ-2026-001) */
  cardNumber: string;
  fullName: string;
  role: ReaderRole;
  /** Учебная группа (для студентов), кафедра / отдел / организация */
  groupOrDepartment: string;
  /** Предъявленный документ при оформлении формуляра */
  documentType: ReaderDocumentType;
  /** Серия и номер документа (хранится только в служебной базе библиотекаря) */
  documentNumber: string;
  phone: string;
  email?: string;
  address?: string;
  registeredAt: string;
  status: ReaderCardStatus;
  blockedReason?: string;
  notes?: string;
}

export type PenaltyReasonId =
  | 'lost-ticket'
  | 'overdue-book'
  | 'no-show'
  | 'damaged-book'
  | 'lost-book'
  | 'third-party';

export interface ReservationFine {
  id: string;
  reasonId: PenaltyReasonId;
  reasonLabel: string;
  amountRub: number;
  daysOverdue?: number;
  note?: string;
  issuedAt: string;
  paid: boolean;
  /** Признак автоматического расчёта системой (для просрочки возврата книги) */
  autoCalculated?: boolean;
}

export interface Reservation {
  id: string;
  ticketCode: string;
  bookId: string;
  bookTitle: string;
  studentName: string;
  studentGroup: string;
  contactInfo?: string;
  comment?: string;
  createdAt: string;
  /** Способ оформления: онлайн-бронь ('online') или очная выдача без брони ('walk-in') */
  source?: ReservationSource;
  /** Ссылка на цифровой формуляр читателя (видит только библиотекарь в CMS) */
  readerCardId?: string;
  readerCardNumber?: string;
  readerRole?: ReaderRole;
  /** Режим выдачи: на дом (абонемент) или в читальном зале без выноса */
  loanType?: LoanType;
  /** Инвентарный номер конкретного выданного экземпляра */
  inventoryNumber?: string;
  /** Состояние экземпляра, зафиксированное при выдаче */
  bookConditionOnIssue?: BookCondition;
  /** Количество оформленных продлений срока возврата */
  extensionsCount?: number;
  /** Дата фактической выдачи книги на руки (ISO YYYY-MM-DD) */
  issuedAt?: string;
  /** Крайняя дата сдачи выданной книги (ISO YYYY-MM-DD) */
  dueDate?: string;
  /** Дата фактического возврата книги в фонд (ISO YYYY-MM-DD) */
  returnedAt?: string;
  /** Если true, автоматическая пеня за просрочку была списана библиотекарем */
  overdueWaived?: boolean;
  status: ReservationStatus;
  /** Начисленные штрафы по данной заявке (включая авторасчёт просрочки) */
  fines?: ReservationFine[];
}

export type NewsCategory = 'Выставки' | 'Поступления' | 'Мероприятия';

export interface NewsItem {
  id: string;
  title: string;
  category: NewsCategory;
  date: string;
  summary: string;
  content: string;
  imageUrl?: string;
  imageAlt?: string;
  isFeatured?: boolean;
}

export type FeedbackType = 'question' | 'purchase_request';

export interface FeedbackMessage {
  id: string;
  type: FeedbackType;
  senderName: string;
  senderGroupOrRole: string;
  contactEmail: string;
  subject: string;
  message: string;
  createdAt: string;
  resolved: boolean;
}

export interface EbsPortal {
  id: string;
  name: string;
  url: string;
  accessNote: string;
  description: string;
  disciplines: string;
}

export interface GostStandard {
  id: string;
  code: string;
  title: string;
  scope: string;
  citationExample: string;
  keyRules: string[];
}

export interface AccessibilitySettings {
  active: boolean;
  fontSize: 'normal' | 'large' | 'xlarge';
  theme: 'bw' | 'wb' | 'blue';
  hideImages: boolean;
  wideSpacing: boolean;
}

export interface LibraryState {
  books: Book[];
  reservations: Reservation[];
  readerCards: ReaderCard[];
  news: NewsItem[];
  feedback: FeedbackMessage[];
}
