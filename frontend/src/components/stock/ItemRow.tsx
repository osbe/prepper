import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Place, Product, StockEntry } from '../../types'
import { NO_EXPIRY_DATE } from '../../types'
import { useFormatDate } from '../../i18n/useFormatDate'
import { placeLabel } from '../places/placeLabel'
import { formatPackages } from './amounts'

interface Props {
  entry: StockEntry
  need: Product | undefined
  /** Leave out where the place is already said */
  places?: Place[]
  isPending?: boolean
  /** Shows what to do with something past its date */
  showAdvice?: boolean
  children?: ReactNode
}

export default function ItemRow({ entry, need, places, isPending = false, showAdvice = false, children }: Props) {
  const { t } = useTranslation()
  const formatDate = useFormatDate()
  const hasDate = entry.expiryDate && entry.expiryDate !== NO_EXPIRY_DATE
  const dateColor =
    entry.expiryStatus === 'EXPIRED' ? 'text-red-600 dark:text-red-400'
    : entry.expiryStatus === 'APPROACHING' ? 'text-yellow-700 dark:text-yellow-400'
    : 'text-gray-500 dark:text-gray-400'

  return (
    <div className="flex items-center gap-2 py-3">
      <div className="flex-1 min-w-0">
        <p className="font-medium text-gray-900 dark:text-white break-words">
          {entry.subType ?? need?.name}
          {isPending && (
            <span className="ml-2 px-1.5 py-0.5 rounded text-xs font-medium bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400">
              {t('stock_entry.pending_badge')}
            </span>
          )}
        </p>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {need && formatPackages(entry, need.unit, (unit) => t(`units.${unit}`))}
          {places && entry.location && ` · ${placeLabel(places, entry.location)}`}
        </p>
        <p className={`text-sm ${dateColor}`}>
          {hasDate ? t('dashboard.expires', { date: formatDate(entry.expiryDate!) }) : t('item_form.no_date')}
        </p>
        {showAdvice && entry.expiryStatus && need && (
          <p className={`text-xs mt-1 ${dateColor}`}>{t(`action.${need.category}.${entry.expiryStatus}`)}</p>
        )}
      </div>
      {children}
    </div>
  )
}
