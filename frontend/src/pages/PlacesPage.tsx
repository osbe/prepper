import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Place, Product, StockEntry } from '../types'
import { useAllStock, useMoveProducts, useProducts } from '../hooks/useProducts'
import { useMoveStock } from '../hooks/useStock'
import { usePlaces, useSavePlace } from '../hooks/usePlaces'
import { useCanWrite } from '../context/useAuth'
import { sameName } from '../offline/applyPlaceOps'
import { useItemActions } from '../hooks/useItemActions'
import { byDate } from '../components/supplies/supplies'
import { placeLabel, placesInOrder } from '../components/places/placeLabel'
import PlacePicker from '../components/places/PlacePicker'
import PlaceSheet from '../components/places/PlaceSheet'
import ItemList from '../components/stock/ItemList'
import ItemRow from '../components/stock/ItemRow'
import BottomSheet from '../components/ui/BottomSheet'
import Toast from '../components/ui/Toast'
import { chipClass } from '../components/ui/formClasses'
import { EditIcon } from '../components/ui/icons'

// Items and things have IDs of their own
const itemKey = (entry: StockEntry) => `item-${entry.id}`
const thingKey = (thing: Product) => `thing-${thing.id}`

export default function PlacesPage() {
  const { t } = useTranslation()
  const canWrite = useCanWrite()
  const { data: needs = [] } = useProducts()
  const { data: places = [], isLoading: placesLoading, isError: placesError } = usePlaces()
  const { entries, isLoading: stockLoading, isError: stockError } = useAllStock()
  const move = useMoveStock()
  const moveThings = useMoveProducts()
  const savePlace = useSavePlace()
  const actions = useItemActions(needs)

  const [selected, setSelected] = useState<Set<string> | null>(null)
  const [movingBox, setMovingBox] = useState<Place | null>(null)
  const [editing, setEditing] = useState<Place | null>(null)
  const [moved, setMoved] = useState<{ message: string; undo: () => void } | null>(null)

  if (placesLoading || stockLoading) {
    return <p className="text-gray-500 dark:text-gray-400 text-sm">{t('common.loading')}</p>
  }
  if (placesError || stockError) {
    return <p role="alert" className="text-red-600 dark:text-red-400 text-sm">{t('places.loading_error')}</p>
  }

  const itemsAt = (place: Place | null) =>
    entries
      .filter((e) => (place ? e.location !== null && sameName(e.location, place.name) : !e.location))
      .sort(byDate)

  /** What the household has and only ticks off, such as a radio */
  const things = needs.filter((n) => n.tracking === 'CHECK' && n.answer === 'HAVE')
  const thingsAt = (place: Place | null) =>
    things.filter((n) => (place ? !!n.location && sameName(n.location, place.name) : !n.location))
  const hasContents = entries.length > 0 || things.length > 0

  const moveSelected = async (location: string) => {
    const items = entries.filter((e) => selected?.has(itemKey(e)))
    const chosenThings = things.filter((n) => selected?.has(thingKey(n)))
    const moveAll = async (to: (from: string | null) => string | null) => {
      if (items.length > 0) await move.mutateAsync(items.map((entry) => ({ entry, location: to(entry.location) })))
      if (chosenThings.length > 0) {
        await moveThings.mutateAsync(chosenThings.map((n) => ({ id: n.id, location: to(n.location ?? null) })))
      }
    }
    try {
      await moveAll(() => location)
    } catch {
      return // The error is shown on the page
    }
    setSelected(null)
    setMoved({
      message: t('places.moved_items', { count: items.length + chosenThings.length, place: placeLabel(places, location) }),
      undo: () => void moveAll((from) => from).catch(() => {}),
    })
  }

  const moveBox = (box: Place, inside: string) => {
    const before = box.inside ?? null
    savePlace.mutate({ name: box.name, inside }, {
      onSuccess: () => {
        setMovingBox(null)
        setMoved({
          message: t('places.moved_box', { box: box.name, place: inside }),
          undo: () => savePlace.mutate({ name: box.name, inside: before }),
        })
      },
    })
  }

  const toggle = (keys: string[], isOn: boolean) => {
    const next = new Set(selected)
    keys.forEach((key) => (isOn ? next.add(key) : next.delete(key)))
    setSelected(next)
  }

  const error = move.error ?? moveThings.error ?? savePlace.error
  const groups = [...placesInOrder(places), null]

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-4">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{t('places.title')}</h1>
        {canWrite && hasContents && (
          <button className={chipClass(selected !== null)} onClick={() => setSelected(selected ? null : new Set())}>
            {t(selected ? 'common.cancel' : 'places.move_items')}
          </button>
        )}
      </div>
      {!selected && entries.length > 0 && (
        <Link to="/check" className="flex items-center min-h-11 mb-4 font-medium text-green-700 dark:text-green-400">
          {t('check.title')} ›
        </Link>
      )}
      {error && <p role="alert" className="text-red-600 dark:text-red-400 text-sm mb-4">{error.message}</p>}
      {selected && <p className="text-gray-600 dark:text-gray-300 mb-4">{t('places.select_hint')}</p>}

      <div className="space-y-6">
        {groups.map((place) => {
          const items = itemsAt(place)
          const thingsHere = thingsAt(place)
          const keys = [...items.map(itemKey), ...thingsHere.map(thingKey)]
          if (!place && keys.length === 0) return null
          const allSelected = keys.length > 0 && keys.every((key) => selected?.has(key))
          return (
            <section key={place?.id ?? 'none'} aria-label={place?.name ?? t('places.none')} className={place?.inside ? 'ml-4' : ''}>
              <div className="flex items-center gap-2 min-h-11 mb-1">
                <div className="flex-1 min-w-0">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{place?.name ?? t('places.none')}</h2>
                  {place?.inside && (
                    <p className="text-sm text-gray-500 dark:text-gray-400">{t('places.box_in', { place: place.inside })}</p>
                  )}
                </div>
                {selected && keys.length > 0 && (
                  <button className={chipClass(allSelected)} aria-pressed={allSelected} onClick={() => toggle(keys, !allSelected)}>
                    {t('places.select_all')}
                  </button>
                )}
                {canWrite && !selected && place && (
                  <>
                    {place.inside && (
                      <button className={chipClass(false)} onClick={() => setMovingBox(place)}>{t('places.move_box')}</button>
                    )}
                    <button
                      onClick={() => setEditing(place)} aria-label={t('checklist.edit_need_label', { name: place.name })}
                      className="w-11 h-11 shrink-0 flex items-center justify-center text-gray-400 hover:text-gray-900 dark:hover:text-white"
                    >
                      <EditIcon />
                    </button>
                  </>
                )}
              </div>
              {keys.length === 0 && <p className="text-sm text-gray-500 dark:text-gray-400">{t('places.empty')}</p>}
              {selected ? (
                <ul className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl divide-y divide-gray-200 dark:divide-gray-700 px-4 empty:hidden">
                  {items.map((entry) => (
                    <li key={entry.id}>
                      <label className="flex items-center gap-4">
                        <input
                          type="checkbox" className="w-6 h-6 shrink-0 accent-green-700" checked={selected.has(itemKey(entry))}
                          onChange={(e) => toggle([itemKey(entry)], e.target.checked)}
                        />
                        <ItemRow entry={entry} need={needs.find((n) => n.id === entry.productId)} />
                      </label>
                    </li>
                  ))}
                  {thingsHere.map((thing) => (
                    <li key={thingKey(thing)}>
                      <label className="flex items-center gap-4 min-h-14 font-medium text-gray-900 dark:text-white">
                        <input
                          type="checkbox" className="w-6 h-6 shrink-0 accent-green-700" checked={selected.has(thingKey(thing))}
                          onChange={(e) => toggle([thingKey(thing)], e.target.checked)}
                        />
                        {thing.name}
                      </label>
                    </li>
                  ))}
                </ul>
              ) : (
                <>
                  {items.length > 0 && <ItemList entries={items} needs={needs} actions={actions} />}
                  {thingsHere.length > 0 && (
                    <p className="mt-2 text-gray-700 dark:text-gray-200">{thingsHere.map((n) => n.name).join(', ')}</p>
                  )}
                </>
              )}
            </section>
          )
        })}
      </div>

      {!hasContents && places.length === 0 && (
        <p className="text-gray-500 dark:text-gray-400">{t('places.nothing_yet')}</p>
      )}

      {selected && selected.size > 0 && (
        <div className="sticky bottom-20 sm:bottom-4 z-30 mt-6 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-lg p-4 max-h-[50vh] overflow-y-auto">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-3">{t('places.move_selected', { count: selected.size })}</h2>
          <PlacePicker value={null} onChange={(location) => void moveSelected(location)} />
        </div>
      )}

      {movingBox && (
        <BottomSheet title={t('places.move_box_title', { box: movingBox.name })} onClose={() => setMovingBox(null)}>
          <p className="text-gray-600 dark:text-gray-300 mb-4">{t('places.contents_follow')}</p>
          <PlacePicker value={movingBox.inside ?? null} forBox exclude={movingBox.name} onChange={(inside) => moveBox(movingBox, inside)} />
        </BottomSheet>
      )}
      {editing && (
        <PlaceSheet
          place={editing}
          isEmpty={itemsAt(editing).length === 0 && thingsAt(editing).length === 0 && !places.some((p) => p.inside && sameName(p.inside, editing.name))}
          onClose={() => setEditing(null)}
        />
      )}
      {actions.overlay}
      {moved && (
        <Toast
          key={moved.message} message={moved.message} actionLabel={t('common.undo')}
          onAction={() => { moved.undo(); setMoved(null) }} onDismiss={() => setMoved(null)}
        />
      )}
    </div>
  )
}
