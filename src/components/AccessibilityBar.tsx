/**
 * Панель управления «Версия для слабовидящих» в соответствии с ГОСТ Р 52872-2019.
 * Позволяет изменять размер шрифта, цветовую схему контрастности,
 * межбуквенный интервал и видимость изображений.
 */

import { EyeOff, Image as ImageIcon, ImageOff, RotateCcw } from 'lucide-react';
import { AccessibilitySettings } from '../types/library';

interface AccessibilityBarProps {
  settings: AccessibilitySettings;
  onChange: (next: AccessibilitySettings) => void;
  onDisable: () => void;
}

export function AccessibilityBar({ settings, onChange, onDisable }: AccessibilityBarProps) {
  if (!settings.active) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Настройки версии для слабовидящих"
      className="a11y-surface border-b-2 border-[#111D29] bg-[#F0F4F1] text-[#111D29]"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-5">
          {/* Размер шрифта */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold whitespace-nowrap">Шрифт:</span>
            <div className="flex items-center gap-1" role="group" aria-label="Размер шрифта">
              {(
                [
                  { id: 'normal', label: 'А', aria: 'Обычный шрифт 100%' },
                  { id: 'large', label: 'А+', aria: 'Увеличенный шрифт 120%' },
                  { id: 'xlarge', label: 'А++', aria: 'Крупный шрифт 138%' },
                ] as const
              ).map((size) => (
                <button
                  key={size.id}
                  type="button"
                  aria-label={size.aria}
                  aria-pressed={settings.fontSize === size.id}
                  onClick={() => onChange({ ...settings, fontSize: size.id })}
                  className={`min-h-9 min-w-9 rounded px-2.5 py-1 text-sm font-bold whitespace-nowrap transition-colors ${
                    settings.fontSize === size.id
                      ? 'bg-[#111D29] text-white'
                      : 'border border-[#111D29]/40 bg-white text-[#111D29] hover:bg-[#E2E8E4]'
                  }`}
                >
                  {size.label}
                </button>
              ))}
            </div>
          </div>

          {/* Цветовая схема */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold whitespace-nowrap">Цвет сайта:</span>
            <div className="flex items-center gap-1" role="group" aria-label="Цветовая схема">
              {(
                [
                  { id: 'bw', label: 'Ч/Б', title: 'Черным по белому' },
                  { id: 'wb', label: 'Б/Ч', title: 'Белым по черному' },
                  { id: 'blue', label: 'Синяя', title: 'Темно-синим по голубому (ГОСТ)' },
                ] as const
              ).map((scheme) => (
                <button
                  key={scheme.id}
                  type="button"
                  title={scheme.title}
                  aria-pressed={settings.theme === scheme.id}
                  onClick={() => onChange({ ...settings, theme: scheme.id })}
                  className={`min-h-9 rounded px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                    settings.theme === scheme.id
                      ? 'bg-[#111D29] text-white'
                      : 'border border-[#111D29]/40 bg-white text-[#111D29] hover:bg-[#E2E8E4]'
                  }`}
                >
                  {scheme.label}
                </button>
              ))}
            </div>
          </div>

          {/* Изображения и интервал */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-pressed={settings.hideImages}
              onClick={() => onChange({ ...settings, hideImages: !settings.hideImages })}
              className="inline-flex min-h-9 items-center gap-1.5 rounded border border-[#111D29]/40 bg-white px-3 py-1 text-xs font-semibold whitespace-nowrap text-[#111D29]"
            >
              {settings.hideImages ? (
                <>
                  <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Показать фото</span>
                </>
              ) : (
                <>
                  <ImageOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Скрыть фото</span>
                </>
              )}
            </button>

            <button
              type="button"
              aria-pressed={settings.wideSpacing}
              onClick={() => onChange({ ...settings, wideSpacing: !settings.wideSpacing })}
              className="inline-flex min-h-9 items-center gap-1.5 rounded border border-[#111D29]/40 bg-white px-3 py-1 text-xs font-semibold whitespace-nowrap text-[#111D29]"
            >
              <span>Интервал: {settings.wideSpacing ? 'Увеличенный' : 'Обычный'}</span>
            </button>
          </div>
        </div>

        {/* Возврат к обычной версии */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onChange({
                active: true,
                fontSize: 'normal',
                theme: 'bw',
                hideImages: false,
                wideSpacing: false,
              })
            }
            className="inline-flex min-h-9 items-center gap-1.5 rounded border border-[#111D29]/40 bg-white px-3 py-1 text-xs font-semibold whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Сбросить</span>
          </button>

          <button
            type="button"
            data-primary="true"
            onClick={onDisable}
            className="inline-flex min-h-9 items-center gap-1.5 rounded bg-[#14532D] px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap text-white"
          >
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Обычная версия</span>
          </button>
        </div>
      </div>
    </div>
  );
}
