/**
 * Вспомогательный модуль скачивания электронного талона на получение книги
 * в формате автономного печатного HTML-бланка (без использования window.open).
 */

import { Book, Reservation } from '../types/library';
import { buildPickupVoucherHtml, getPickupVoucherFilename } from './libraryLogic';

export function downloadReservationVoucher(
  reservation: Reservation,
  book?: Pick<Book, 'author' | 'publisher' | 'year' | 'pages' | 'isbn' | 'bbk' | 'shelfLocation'>
): string {
  const html = buildPickupVoucherHtml(reservation, book);
  const filename = getPickupVoucherFilename(reservation);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
