import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Product, StockEntry } from '../../types'
import ItemRow from '../stock/ItemRow'
import { chipClass, stepClass } from '../ui/formClasses'
import { EditIcon } from '../ui/icons'

interface Props {
  entry: StockEntry
  need: Product | undefined
  isChecked: boolean
  canWrite: boolean
  isBusy: boolean
  /** Still there. `change` is how many more or fewer there are than the app thought. */
  onCheck: (change: number) => void
  onGone: () => void
  onEdit: () => void
}

export default function CheckRow({ entry, need, isChecked, canWrite, isBusy, onCheck, onGone, onEdit }: Props) {
  const { t } = useTranslation()
  const [count, setCount] = useState<number | null>(null)
  const name = entry.subType ?? need?.name ?? ''
  const expected = entry.count ?? 1

  return (
    <li role="group" aria-label={name} className="py-1">
      <ItemRow entry={entry} need={need} showAdvice={!isChecked}>
        {isChecked && <span className="text-sm font-medium text-green-700 dark:text-green-400">✓ {t('check.checked')}</span>}
        {canWrite && (
          <button
            onClick={onEdit} aria-label={t('checklist.edit_need_label', { name })}
            className="w-11 h-11 shrink-0 flex items-center justify-center text-gray-400 hover:text-gray-900 dark:hover:text-white"
          >
            <EditIcon />
          </button>
        )}
      </ItemRow>
      {canWrite && !isChecked && count === null && (
        <div className="flex flex-wrap gap-2 pb-3">
          <button className={chipClass(true)} disabled={isBusy} onClick={() => onCheck(0)}>{t('check.still_here')}</button>
          <button className={chipClass(false)} disabled={isBusy} onClick={() => setCount(expected)}>{t('check.other_count')}</button>
          <button className={chipClass(false)} disabled={isBusy} onClick={onGone}>{t('check.gone')}</button>
        </div>
      )}
      {canWrite && !isChecked && count !== null && (
        <div className="flex items-center gap-2 pb-3">
          <button className={stepClass} aria-label={t('item_form.fewer')} disabled={count <= 1} onClick={() => setCount(count - 1)}>−</button>
          <output className="w-9 text-center text-xl font-semibold text-gray-900 dark:text-white">{count}</output>
          <button className={stepClass} aria-label={t('item_form.more')} onClick={() => setCount(count + 1)}>+</button>
          <button
            className={`${chipClass(true)} ml-2`} disabled={isBusy}
            onClick={() => { onCheck(count - expected); setCount(null) }}
          >
            {t('common.save')}
          </button>
        </div>
      )}
    </li>
  )
}
