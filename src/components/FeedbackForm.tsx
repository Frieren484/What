/**
 * Модуль обратной связи библиотеки ГАПОУ СО «БТМСХ».
 * Поддерживает два сценария: «Вопрос библиотекарю» и «Заявка на закупку литературы».
 * Сохраняет обращения в LocalStorage с последующим просмотром в CMS-панели.
 */

import { FormEvent, useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { FeedbackType } from '../types/library';
import { FeedbackInput, validateFeedbackInput } from '../utils/libraryLogic';

interface FeedbackFormProps {
  onSubmitFeedback: (input: FeedbackInput) => void;
  idPrefix?: string;
}

export function FeedbackForm({ onSubmitFeedback, idPrefix = 'fb' }: FeedbackFormProps) {
  const [type, setType] = useState<FeedbackType>('question');
  const [senderName, setSenderName] = useState('');
  const [senderGroupOrRole, setSenderGroupOrRole] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const payload: FeedbackInput = {
      type,
      senderName,
      senderGroupOrRole,
      contactEmail,
      subject,
      message,
    };

    const result = validateFeedbackInput(payload);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }

    setErrors({});
    onSubmitFeedback(payload);
    setSubmitted(true);
    setSenderName('');
    setSenderGroupOrRole('');
    setContactEmail('');
    setSubject('');
    setMessage('');
  };

  if (submitted) {
    return (
      <div className="a11y-surface rounded-lg border border-[#14532D]/30 bg-[#F0F7F2] p-6">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#14532D]" aria-hidden="true" />
          <div>
            <h3 className="text-base font-semibold text-[#14532D]">Обращение зарегистрировано</h3>
            <p className="mt-1 text-sm leading-relaxed text-[#111D29]">
              Спасибо! Ваше сообщение передано сотрудникам библиотеки БТМСХ и доступно к
              обработке в панели администратора. Ответ поступит на указанный e-mail в течение
              1–2 рабочих дней.
            </p>
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="mt-4 min-h-10 rounded-md border border-[#14532D] bg-white px-4 py-2 text-xs font-semibold text-[#14532D] transition-colors hover:bg-[#E7F0EA]"
            >
              Отправить еще одно обращение
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="a11y-surface space-y-4 rounded-lg border border-[#DCE3DE] bg-white p-6"
    >
      {/* Переключатель типа обращения */}
      <div>
        <span className="block text-sm font-medium text-[#111D29]">Тип обращения</span>
        <div className="mt-2 inline-flex rounded-md bg-[#F0F4F1] p-1" role="group" aria-label="Тип обращения">
          <button
            type="button"
            aria-pressed={type === 'question'}
            onClick={() => setType('question')}
            className={`min-h-9 rounded px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
              type === 'question'
                ? 'bg-white text-[#14532D] shadow-xs'
                : 'text-[#4A5B69] hover:text-[#111D29]'
            }`}
          >
            Вопрос библиотекарю
          </button>
          <button
            type="button"
            aria-pressed={type === 'purchase_request'}
            onClick={() => setType('purchase_request')}
            className={`min-h-9 rounded px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
              type === 'purchase_request'
                ? 'bg-white text-[#14532D] shadow-xs'
                : 'text-[#4A5B69] hover:text-[#111D29]'
            }`}
          >
            Заявка на закупку книги
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor={`${idPrefix}-name`}
            className="block text-sm font-medium text-[#111D29]"
          >
            Ваше ФИО <span className="text-[#B45309]">*</span>
          </label>
          <input
            id={`${idPrefix}-name`}
            type="text"
            required
            value={senderName}
            onChange={(e) => setSenderName(e.target.value)}
            placeholder="Кузнецов Артем"
            className="mt-1.5 block w-full rounded-md border border-[#C6D1CA] bg-white px-3.5 py-2.5 text-sm text-[#111D29] placeholder:text-[#7B8B96] focus:border-[#14532D] focus:outline-none"
          />
          {errors.senderName && (
            <p role="alert" className="mt-1 text-xs font-medium text-[#991B1B]">
              {errors.senderName}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-group`}
            className="block text-sm font-medium text-[#111D29]"
          >
            Группа или должность <span className="text-[#B45309]">*</span>
          </label>
          <input
            id={`${idPrefix}-group`}
            type="text"
            required
            value={senderGroupOrRole}
            onChange={(e) => setSenderGroupOrRole(e.target.value)}
            placeholder="ИП-41 или Преподаватель"
            className="mt-1.5 block w-full rounded-md border border-[#C6D1CA] bg-white px-3.5 py-2.5 text-sm text-[#111D29] placeholder:text-[#7B8B96] focus:border-[#14532D] focus:outline-none"
          />
          {errors.senderGroupOrRole && (
            <p role="alert" className="mt-1 text-xs font-medium text-[#991B1B]">
              {errors.senderGroupOrRole}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor={`${idPrefix}-email`}
            className="block text-sm font-medium text-[#111D29]"
          >
            Электронная почта <span className="text-[#B45309]">*</span>
          </label>
          <input
            id={`${idPrefix}-email`}
            type="email"
            required
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            placeholder="student@btmsx-balashov.ru"
            className="mt-1.5 block w-full rounded-md border border-[#C6D1CA] bg-white px-3.5 py-2.5 text-sm text-[#111D29] placeholder:text-[#7B8B96] focus:border-[#14532D] focus:outline-none"
          />
          {errors.contactEmail && (
            <p role="alert" className="mt-1 text-xs font-medium text-[#991B1B]">
              {errors.contactEmail}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-subject`}
            className="block text-sm font-medium text-[#111D29]"
          >
            {type === 'purchase_request' ? 'Название нужной книги' : 'Тема вопроса'}{' '}
            <span className="text-[#B45309]">*</span>
          </label>
          <input
            id={`${idPrefix}-subject`}
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={
              type === 'purchase_request'
                ? 'Учебник по диагностике ДВС'
                : 'Как получить код доступа к ЭБС Лань?'
            }
            className="mt-1.5 block w-full rounded-md border border-[#C6D1CA] bg-white px-3.5 py-2.5 text-sm text-[#111D29] placeholder:text-[#7B8B96] focus:border-[#14532D] focus:outline-none"
          />
          {errors.subject && (
            <p role="alert" className="mt-1 text-xs font-medium text-[#991B1B]">
              {errors.subject}
            </p>
          )}
        </div>
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-message`}
          className="block text-sm font-medium text-[#111D29]"
        >
          {type === 'purchase_request'
            ? 'Автор, издательство, год и дисциплина'
            : 'Текст сообщения'}{' '}
          <span className="text-[#B45309]">*</span>
        </label>
        <textarea
          id={`${idPrefix}-message`}
          rows={3}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Опишите ваш вопрос или укажите библиографические данные нужного издания..."
          className="mt-1.5 block w-full rounded-md border border-[#C6D1CA] bg-white px-3.5 py-2.5 text-sm text-[#111D29] placeholder:text-[#7B8B96] focus:border-[#14532D] focus:outline-none"
        />
        {errors.message && (
          <p role="alert" className="mt-1 text-xs font-medium text-[#991B1B]">
            {errors.message}
          </p>
        )}
      </div>

      <div className="flex justify-end pt-1">
        <button
          type="submit"
          data-primary="true"
          className="inline-flex min-h-11 items-center gap-2 rounded-md bg-[#14532D] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F3F22]"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span>Отправить обращение</span>
        </button>
      </div>
    </form>
  );
}
