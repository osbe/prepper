import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cellClass, chipClass, inputClass, labelClass } from '../ui/formClasses'
import { EMPTY_DATE, type BestBeforeValue } from './bestBeforeDate'

interface Props {
  value: BestBeforeValue
  onChange: (value: BestBeforeValue) => void
}

export default function BestBefore({ value, onChange }: Props) {
  const { t, i18n } = useTranslation()
  const thisYear = new Date().getFullYear()
  const years = Array.from({ length: 6 }, (_, i) => String(thisYear + i))
  const [isOtherYear, setIsOtherYear] = useState(value.year !== '' && !years.includes(value.year))
  const monthName = (month: number, style: 'short' | 'long') =>
    new Intl.DateTimeFormat(i18n.language === 'sv' ? 'sv-SE' : 'en-GB', { month: style })
      .format(new Date(2000, month - 1, 1)).replace('.', '')
  const set = (change: Partial<BestBeforeValue>) => onChange({ ...value, ...change })

  return (
    <fieldset>
      <legend className={`${labelClass} mb-1`}>{t('item_form.best_before')}</legend>
      {!value.noDate && (
        <div className="space-y-2 mb-2">
          {isOtherYear ? (
            <input
              className={inputClass} type="number" inputMode="numeric" min="2000" max="2099" aria-label={t('item_form.year')}
              value={value.year} onChange={(e) => set({ year: e.target.value })}
            />
          ) : (
            <div role="group" aria-label={t('item_form.year')} className="grid grid-cols-6 gap-1.5">
              {years.map((year) => (
                <button
                  key={year} type="button" aria-pressed={value.year === year}
                  onClick={() => set({ year })} className={cellClass(value.year === year)}
                >
                  {year}
                </button>
              ))}
            </div>
          )}
          <div role="group" aria-label={t('item_form.month')} className="grid grid-cols-6 gap-1.5">
            {Array.from({ length: 12 }, (_, i) => String(i + 1)).map((month) => (
              <button
                key={month} type="button" aria-pressed={value.month === month} aria-label={monthName(Number(month), 'long')}
                onClick={() => set({ month })} className={cellClass(value.month === month)}
              >
                {monthName(Number(month), 'short')}
              </button>
            ))}
          </div>
          {value.month && (
            <label className="flex items-center gap-3 text-sm text-gray-500 dark:text-gray-400">
              <span className="flex-1">{t('item_form.day')}</span>
              <input
                className={`${inputClass} !w-20 !mt-0`} type="number" inputMode="numeric" min="1" max="31"
                value={value.day} onChange={(e) => set({ day: e.target.value })}
              />
            </label>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button" aria-pressed={value.noDate} className={chipClass(value.noDate)}
          onClick={() => onChange({ ...EMPTY_DATE, noDate: !value.noDate })}
        >
          {t('item_form.no_date')}
        </button>
        {!value.noDate && (
          <button
            type="button" aria-pressed={isOtherYear} className={chipClass(isOtherYear)}
            onClick={() => { setIsOtherYear(!isOtherYear); set({ year: '' }) }}
          >
            {t('item_form.other_year')}
          </button>
        )}
      </div>
    </fieldset>
  )
}
