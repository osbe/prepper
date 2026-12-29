import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { StockEntry } from '../types'
import { useAllStock, useProducts } from '../hooks/useProducts'
import { useChangeCount } from '../hooks/useStock'
import { useCheckStock } from '../hooks/useCheckStock'
import { useHousehold } from '../hooks/useHousehold'
import { useItemActions } from '../hooks/useItemActions'
import { usePlaces } from '../hooks/usePlaces'
import { useCanWrite } from '../context/useAuth'
import { sameName } from '../offline/applyPlaceOps'
import { DEFAULT_CHECK_EVERY_MONTHS, isCheckedThisRound, nextCheck } from '../components/check/check'
import CheckRow from '../components/check/CheckRow'
import ReminderSettings from '../components/check/ReminderSettings'
import { placesInOrder } from '../components/places/placeLabel'
import { byDate } from '../components/supplies/supplies'
import { chipClass } from '../components/ui/formClasses'

/** A round through the house, place by place, to see that everything is still there. */
export default function CheckPage() {
  const { t, i18n } = useTranslation()
  const canWrite = useCanWrite()
  const { data: needs = [], isLoading: needsLoading } = useProducts()
  const { data: places = [], isLoading: placesLoading } = usePlaces()
  const { entries, isLoading: stockLoading, isError } = useAllStock()
  const { data: household } = useHousehold()
  const check = useCheckStock()
  const changeCount = useChangeCount()
  const actions = useItemActions(needs)
  // Finished places fold away, unless one opens them
  const [opened, setOpened] = useState<string[]>([])

  if (needsLoading || placesLoading || stockLoading) {
    return <p className="text-gray-500 dark:text-gray-400 text-sm">{t('common.loading')}</p>
  }
  if (isError) {
    return <p role="alert" className="text-red-600 dark:text-red-400 text-sm">{t('supplies.loading_error')}</p>
  }

  const checkOne = async (entry: StockEntry, change: number) => {
    // An error is shown below, and leaves the item unchecked
    if (change !== 0) await changeCount.mutateAsync({ entry, change })
    check.mutate([entry])
  }

  const known = (entry: StockEntry) => places.some((p) => entry.location && sameName(p.name, entry.location))
  const groups = [
    ...placesInOrder(places).map((place) => ({
      key: place.name,
      title: place.name,
      inside: place.inside,
      items: entries.filter((e) => e.location && sameName(e.location, place.name)),
    })),
    { key: '', title: t('places.none'), inside: null, items: entries.filter((e) => !known(e)) },
  ].filter((group) => group.items.length > 0)

  const done = entries.filter((e) => isCheckedThisRound(e)).length
  const isAllDone = entries.length > 0 && done === entries.length
  const next = nextCheck(entries, household?.checkEveryMonths ?? DEFAULT_CHECK_EVERY_MONTHS)
  const isBusy = check.isPending || changeCount.isPending || actions.isPending
  const error = check.error ?? changeCount.error

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{t('check.title')}</h1>
        {entries.length === 0 ? (
          <p className="text-gray-500 dark:text-gray-400 mt-2">{t('places.nothing_yet')}</p>
        ) : (
          <>
            <p role="status" className="text-gray-500 dark:text-gray-400 mt-1 mb-3">
              {isAllDone && next
                ? t('check.all_done', {
                  month: new Intl.DateTimeFormat(i18n.language === 'sv' ? 'sv-SE' : 'en-GB', { month: 'long', year: 'numeric' }).format(next),
                })
                : t('check.progress', { done, count: entries.length })}
            </p>
            <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
              <div className="h-2 rounded-full bg-green-600" style={{ width: `${(done / entries.length) * 100}%` }} />
            </div>
          </>
        )}
        {error && <p role="alert" className="text-red-600 dark:text-red-400 text-sm mt-3">{error.message}</p>}
      </section>

      {groups.length > 0 && (
        <div className="space-y-6">
          {groups.map(({ key, title, inside, items }) => {
            const left = items.filter((e) => !isCheckedThisRound(e))
            const isOpen = left.length > 0 || opened.includes(key)
            return (
              <section key={key} aria-label={title}>
                <div className="flex items-center gap-2 min-h-11 mb-1">
                  <div className="flex-1 min-w-0">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{title}</h2>
                    {inside && <p className="text-sm text-gray-500 dark:text-gray-400">{t('places.box_in', { place: inside })}</p>}
                  </div>
                  {left.length === 0 ? (
                    <button
                      aria-expanded={isOpen}
                      onClick={() => setOpened(isOpen ? opened.filter((k) => k !== key) : [...opened, key])}
                      className="min-h-11 px-2 text-sm font-medium text-green-700 dark:text-green-400"
                    >
                      ✓ {t('check.place_done')}
                    </button>
                  ) : canWrite && left.length > 1 && (
                    <button className={chipClass(false)} disabled={isBusy} onClick={() => check.mutate(left)}>
                      {t('check.all_here')}
                    </button>
                  )}
                </div>
                {isOpen && (
                  <ul className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl divide-y divide-gray-200 dark:divide-gray-700 pl-4 pr-2">
                    {[...items].sort(byDate).map((entry) => (
                      <CheckRow
                        key={entry.id} entry={entry} need={needs.find((n) => n.id === entry.productId)}
                        isChecked={isCheckedThisRound(entry)} canWrite={canWrite} isBusy={isBusy}
                        onCheck={(change) => void checkOne(entry, change).catch(() => {})}
                        onGone={() => actions.take(entry, entry.count ?? 1)}
                        onEdit={() => actions.edit(entry)}
                      />
                    ))}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      )}

      <ReminderSettings />
      {actions.overlay}
    </div>
  )
}
