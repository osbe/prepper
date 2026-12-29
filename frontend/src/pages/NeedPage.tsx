import { useState, useEffect } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useProduct, useProductStock } from '../hooks/useProducts'
import { usePlaces } from '../hooks/usePlaces'
import { usePendingOps } from '../hooks/usePendingOps'
import { useSync } from '../context/useSync'
import { useCanWrite } from '../context/useAuth'
import { useItemActions } from '../hooks/useItemActions'
import { FOOD_CATEGORIES } from '../types'
import NeedSheet from '../components/checklist/NeedSheet'
import { areaOf, needStatus } from '../components/checklist/checklist'
import { formatNumber } from '../components/stock/amounts'
import ItemList from '../components/stock/ItemList'
import ProgressBar from '../components/ui/ProgressBar'
import { EditIcon } from '../components/ui/icons'

/** One need and the items that count towards it. */
export default function NeedPage() {
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const productId = Number(id)
  const { key } = useLocation()
  const navigate = useNavigate()

  const { resolvedProductIds } = useSync()

  // When a temp-ID product is synced, redirect to the real URL
  useEffect(() => {
    if (productId < 0) {
      const realId = resolvedProductIds.get(productId)
      if (realId !== undefined) navigate(`/supplies/${realId}`, { replace: true })
    }
  }, [productId, resolvedProductIds, navigate])

  const { data: product, isLoading: pLoading, isError: pError } = useProduct(productId)
  const { data: stock = [], isLoading: sLoading } = useProductStock(productId)

  const { data: places = [] } = usePlaces()
  const canWrite = useCanWrite()
  const actions = useItemActions(product ? [product] : [])
  const [isEditing, setIsEditing] = useState(false)
  const { pendingEntryIds, discard } = usePendingOps(productId)

  if (pLoading) return <p className="text-gray-500 dark:text-gray-400 text-sm">{t('common.loading')}</p>
  if (pError || !product) {
    return (
      <div className="text-center py-16">
        <p className="text-red-600 dark:text-red-400">{t(pError ? 'errors.something_went_wrong' : 'errors.not_found')}</p>
        <Link to="/supplies" className="text-green-700 dark:text-green-400 underline mt-2 block">{t('supplies.title')}</Link>
      </div>
    )
  }

  // The first page of a visit has nothing to go back to
  const goBack = () => (key === 'default' ? navigate('/supplies?by=need') : navigate(-1))
  const isNeeded = needStatus(product) !== 'not_needed'
  const unit = t(`units.${product.unit}`)

  return (
    <div className={canWrite ? 'pb-20' : ''}>
      <button
        onClick={goBack}
        className="min-h-11 mb-2 text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white text-sm"
      >
        {t('common.back')}
      </button>

      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4 sm:p-6 mb-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">{product.name}</h1>
            <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
              {t(FOOD_CATEGORIES.includes(product.category) ? `categories.${product.category}` : `areas.${areaOf(product)}`)} · {isNeeded ? t('products.target', { qty: formatNumber(product.targetQuantity), unit }) : t('answers.NOT_NEEDED')}
            </p>
            {product.notes && (
              <p className="text-gray-600 dark:text-gray-300 text-sm mt-2">{product.notes}</p>
            )}
          </div>
          {canWrite && (
            <button
              onClick={() => setIsEditing(true)} aria-label={t('checklist.edit_need_label', { name: product.name })}
              className="w-11 h-11 -mt-2 -mr-2 shrink-0 flex items-center justify-center text-gray-400 hover:text-gray-900 dark:hover:text-white"
            >
              <EditIcon />
            </button>
          )}
        </div>

        <div className="mt-4 flex items-center gap-3">
          <div className="flex-1">
            {isNeeded && <ProgressBar current={product.currentStock} target={product.targetQuantity} />}
          </div>
          <span className="text-sm text-gray-600 dark:text-gray-300 shrink-0">
            {isNeeded
              ? t('checklist.amount', { current: formatNumber(product.currentStock), target: formatNumber(product.targetQuantity), unit })
              : `${formatNumber(product.currentStock)} ${unit}`}
          </span>
        </div>
      </div>

      <div className="mb-4">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{t('products.stock_batches_title')}</h2>
      </div>

      {sLoading && <p className="text-gray-500 dark:text-gray-400 text-sm">{t('products.loading_stock')}</p>}

      {!sLoading && stock.length === 0 && (
        <p className="text-gray-400 dark:text-gray-500 text-sm">{t('products.no_stock')}</p>
      )}

      <ItemList
        entries={stock} needs={[product]} actions={actions} places={places} showAdvice
        pendingEntryIds={pendingEntryIds} onDiscard={(id) => void discard(id)}
      />

      {actions.overlay}
      {isEditing && (
        <NeedSheet need={product} onClose={() => setIsEditing(false)} onDeleted={() => navigate('/supplies?by=need', { replace: true })} />
      )}

      {canWrite && (
        <Link
          to={`/add?need=${productId}`}
          aria-label={t('add.title')}
          className="fixed bottom-20 sm:bottom-6 right-6 z-40 w-14 h-14 rounded-full bg-green-700 hover:bg-green-800 text-white text-3xl shadow-lg flex items-center justify-center"
        >
          +
        </Link>
      )}
    </div>
  )
}
