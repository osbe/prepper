import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Product, StockEntry } from '../types'
import { FOOD_CATEGORIES } from '../types'
import { useAllStock, useProducts } from '../hooks/useProducts'
import { usePlaces } from '../hooks/usePlaces'
import { useItemActions } from '../hooks/useItemActions'
import { groupByArea, needStatus } from '../components/checklist/checklist'
import { formatNumber } from '../components/stock/amounts'
import { byDate, groupByDate, searchItems } from '../components/supplies/supplies'
import ItemList from '../components/stock/ItemList'
import ProgressBar from '../components/ui/ProgressBar'
import { chipClass, inputClass } from '../components/ui/formClasses'

/** Everything in store in one list, by date or by what it counts towards. */
export default function SuppliesPage() {
  const { t } = useTranslation()
  // In the address, so that both are still there when one comes back from a need
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const isByNeed = params.get('by') === 'need'
  const { data: products = [], isLoading: needsLoading, isError: needsError } = useProducts()
  const { data: places = [] } = usePlaces()
  const { entries, isLoading, isError } = useAllStock()
  const needs = products.filter((p) => p.tracking !== 'CHECK')
  const actions = useItemActions(needs)

  if (needsLoading || isLoading) {
    return <p className="text-gray-500 dark:text-gray-400 text-sm">{t('common.loading')}</p>
  }
  if (isError || (needsError && products.length === 0)) {
    return <p role="alert" className="text-red-600 dark:text-red-400 text-sm">{t('supplies.loading_error')}</p>
  }

  const setParam = (name: string, value: string) =>
    setParams((old) => {
      const next = new URLSearchParams(old)
      if (value) next.set(name, value)
      else next.delete(name)
      return next
    }, { replace: true })

  // Only food has kinds that say more than the need itself
  const kindOf = (need: Product) => (FOOD_CATEGORIES.includes(need.category) ? t(`categories.${need.category}`) : '')
  const found = searchItems(entries, query, needs, places, kindOf)
  const isSearching = query.trim() !== ''
  const list = (items: StockEntry[]) => (
    <ItemList entries={items} needs={needs} places={places} actions={actions} />
  )

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">{t('supplies.title')}</h1>

      <input
        type="search" className={`${inputClass} !mt-0`} value={query} aria-label={t('supplies.search')}
        placeholder={t('supplies.search_placeholder')} autoComplete="off" onChange={(e) => setParam('q', e.target.value)}
      />
      <div role="group" aria-label={t('supplies.order')} className="flex gap-2 mt-3">
        <button aria-pressed={!isByNeed} className={chipClass(!isByNeed)} onClick={() => setParam('by', '')}>
          {t('supplies.by_date')}
        </button>
        <button aria-pressed={isByNeed} className={chipClass(isByNeed)} onClick={() => setParam('by', 'need')}>
          {t('supplies.by_need')}
        </button>
      </div>
      <p role="status" className="text-sm text-gray-500 dark:text-gray-400 mt-3 empty:hidden">
        {isSearching && t('supplies.found', { count: found.length })}
      </p>

      {entries.length === 0 && !isByNeed && <p className="text-gray-500 dark:text-gray-400 mt-6">{t('places.nothing_yet')}</p>}

      <div className="space-y-6 mt-6">
        {isByNeed
          ? groupByArea(needs).flatMap(({ needs: inArea }) => inArea).map((need) => {
            const items = found.filter((e) => e.productId === need.id).sort(byDate)
            const isNeeded = needStatus(need) !== 'not_needed'
            if (items.length === 0 && (isSearching || !isNeeded)) return null
            return (
              <Section key={need.id} label={need.name} heading={
                <Link to={`/supplies/${need.id}`} className="block py-1">
                  <span className="flex items-baseline justify-between gap-3 mb-2">
                    <span className="text-lg font-semibold text-gray-900 dark:text-white">{need.name} ›</span>
                    <span className="text-sm font-normal text-gray-500 dark:text-gray-400 shrink-0">
                      {isNeeded
                        ? t('checklist.amount', {
                          current: formatNumber(need.currentStock), target: formatNumber(need.targetQuantity),
                          unit: t(`units.${need.unit}`),
                        })
                        : t('answers.NOT_NEEDED')}
                    </span>
                  </span>
                  {isNeeded && <ProgressBar current={need.currentStock} target={need.targetQuantity} />}
                </Link>
              }>
                {list(items)}
              </Section>
            )
          })
          : groupByDate(found).map(({ key, entries: items }) => {
            const label =
              key === 'expired' || key === 'soon' ? t(`supplies.${key}`)
              : key === 'no_date' ? t('item_form.no_date')
              : key
            return (
              <Section key={key} label={label} heading={
                <span className={`text-lg font-semibold ${
                  key === 'expired' ? 'text-red-600 dark:text-red-400'
                  : key === 'soon' ? 'text-yellow-700 dark:text-yellow-400'
                  : 'text-gray-900 dark:text-white'
                }`}>
                  {label}
                </span>
              }>
                {list(items)}
              </Section>
            )
          })}
      </div>
      {actions.overlay}
    </div>
  )
}

function Section({ label, heading, children }: { label: string; heading: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={label}>
      <h2 className="mb-2">{heading}</h2>
      {children}
    </section>
  )
}
