import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type { StockEntry, Product } from '../../types'
import { NO_EXPIRY_DATE } from '../../types'
import { useFormatDate } from '../../i18n/useFormatDate'
import { groupStockEntries } from '../stock/groupStockEntries'
import { formatNumber } from '../stock/unitStep'

function StockAlertRow({
  entry,
  count,
  products,
  color,
}: {
  entry: StockEntry
  count: number
  products: Product[]
  color: 'red' | 'yellow'
}) {
  const { t } = useTranslation()
  const formatDate = useFormatDate()
  const product = products.find((p) => p.id === entry.productId)
  const groupName = product?.name ?? t('dashboard.product_fallback', { id: entry.productId })
  const unit = product ? t(`units.${product.unit}`) : ''
  const borderColor = color === 'red' ? 'border-red-500' : 'border-yellow-500'
  const actionColor = color === 'red' ? 'text-red-600 dark:text-red-400' : 'text-yellow-600 dark:text-yellow-400'
  const href = product?.category === 'WATER' ? '/water' : `/food/${entry.productId}`

  return (
    <Link
      to={href}
      className={`block border-l-4 ${borderColor} bg-white dark:bg-gray-800 rounded-r-lg px-4 py-3`}
    >
      <p className="font-medium text-gray-900 dark:text-white">
        {entry.subType ?? groupName}
      </p>
      <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
        {entry.subType && `${groupName} · `}
        {count > 1 && `${count} × `}{formatNumber(entry.quantity)} {unit}{entry.expiryDate && entry.expiryDate !== NO_EXPIRY_DATE && ` · ${t('dashboard.expires', { date: formatDate(entry.expiryDate) })}`}
        {entry.location && ` · ${entry.location}`}
      </p>
      {entry.expiryStatus && product && (
        <p className={`text-xs mt-1 ${actionColor}`}>
          {t(`action.${product.category}.${entry.expiryStatus}`)}
        </p>
      )}
    </Link>
  )
}

interface Props {
  id: string
  heading: string
  entries: StockEntry[]
  products: Product[]
  color: 'red' | 'yellow'
}

export default function ExpirySection({ id, heading, entries, products, color }: Props) {
  if (entries.length === 0) return null
  return (
    <section id={id} className="scroll-mt-4">
      <h2 className={`font-semibold mb-3 ${color === 'red' ? 'text-red-600 dark:text-red-400' : 'text-yellow-700 dark:text-yellow-400'}`}>
        {heading}
      </h2>
      <div className="space-y-2">
        {groupStockEntries(entries).map(({ representative, count }) => (
          <StockAlertRow key={representative.id} entry={representative} count={count} products={products} color={color} />
        ))}
      </div>
    </section>
  )
}
