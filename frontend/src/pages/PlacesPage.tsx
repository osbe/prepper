import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Place } from '../types'
import { useAllStock, useProducts } from '../hooks/useProducts'
import { useMoveStock } from '../hooks/useStock'
import { usePlaces, useSavePlace } from '../hooks/usePlaces'
import { useCanWrite } from '../context/useAuth'
import { sameName } from '../offline/applyPlaceOps'
import { useItemActions } from '../hooks/useItemActions'
import { byDate } from '../components/supplies/supplies'
import { placeLabel } from '../components/places/placeLabel'
import PlacePicker from '../components/places/PlacePicker'
import PlaceSheet from '../components/places/PlaceSheet'
import ItemList from '../components/stock/ItemList'
import ItemRow from '../components/stock/ItemRow'
import BottomSheet from '../components/ui/BottomSheet'
import Toast from '../components/ui/Toast'
import { chipClass } from '../components/ui/formClasses'
import { EditIcon } from '../components/ui/icons'

/** Every place followed by the boxes in it. */
function inOrder(places: Place[]): Place[] {
  const sorted = [...places].sort((a, b) => a.name.localeCompare(b.name, 'sv', { numeric: true }))
  return sorted
    .filter((p) => !p.inside)
    .flatMap((p) => [p, ...sorted.filter((box) => box.inside && sameName(box.inside, p.name))])
}

export default function PlacesPage() {
  const { t } = useTranslation()
  const canWrite = useCanWrite()
  const { data: needs = [] } = useProducts()
  const { data: places = [], isLoading: placesLoading, isError: placesError } = usePlaces()
  const { entries, isLoading: stockLoading, isError: stockError } = useAllStock()
  const move = useMoveStock()
  const savePlace = useSavePlace()
  const actions = useItemActions(needs)

  const [selected, setSelected] = useState<Set<number> | null>(null)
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

  const moveSelected = (location: string) => {
    const chosen = entries.filter((e) => selected?.has(e.id))
    const back = chosen.map((entry) => ({ entry, location: entry.location }))
    move.mutate(chosen.map((entry) => ({ entry, location })), {
      onSuccess: () => {
        setSelected(null)
        setMoved({
          message: t('places.moved_items', { count: chosen.length, place: placeLabel(places, location) }),
          undo: () => move.mutate(back),
        })
      },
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

  const toggle = (ids: number[], isOn: boolean) => {
    const next = new Set(selected)
    ids.forEach((id) => (isOn ? next.add(id) : next.delete(id)))
    setSelected(next)
  }

  const error = move.error ?? savePlace.error
  const groups = [...inOrder(places), null]

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-4">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{t('places.title')}</h1>
        {canWrite && entries.length > 0 && (
          <button className={chipClass(selected !== null)} onClick={() => setSelected(selected ? null : new Set())}>
            {t(selected ? 'common.cancel' : 'places.move_items')}
          </button>
        )}
      </div>
      {error && <p role="alert" className="text-red-600 dark:text-red-400 text-sm mb-4">{error.message}</p>}
      {selected && <p className="text-gray-600 dark:text-gray-300 mb-4">{t('places.select_hint')}</p>}

      <div className="space-y-6">
        {groups.map((place) => {
          const items = itemsAt(place)
          if (!place && items.length === 0) return null
          const allSelected = items.length > 0 && items.every((e) => selected?.has(e.id))
          return (
            <section key={place?.id ?? 'none'} aria-label={place?.name ?? t('places.none')} className={place?.inside ? 'ml-4' : ''}>
              <div className="flex items-center gap-2 min-h-11 mb-1">
                <div className="flex-1 min-w-0">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{place?.name ?? t('places.none')}</h2>
                  {place?.inside && (
                    <p className="text-sm text-gray-500 dark:text-gray-400">{t('places.box_in', { place: place.inside })}</p>
                  )}
                </div>
                {selected && items.length > 0 && (
                  <button className={chipClass(allSelected)} aria-pressed={allSelected} onClick={() => toggle(items.map((e) => e.id), !allSelected)}>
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
              {items.length === 0 && <p className="text-sm text-gray-500 dark:text-gray-400">{t('places.empty')}</p>}
              {selected ? (
                <ul className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl divide-y divide-gray-200 dark:divide-gray-700 px-4 empty:hidden">
                  {items.map((entry) => (
                    <li key={entry.id}>
                      <label className="flex items-center gap-4">
                        <input
                          type="checkbox" className="w-6 h-6 shrink-0 accent-green-700" checked={selected.has(entry.id)}
                          onChange={(e) => toggle([entry.id], e.target.checked)}
                        />
                        <ItemRow entry={entry} need={needs.find((n) => n.id === entry.productId)} />
                      </label>
                    </li>
                  ))}
                </ul>
              ) : (
                <ItemList entries={items} needs={needs} actions={actions} />
              )}
            </section>
          )
        })}
      </div>

      {entries.length === 0 && places.length === 0 && (
        <p className="text-gray-500 dark:text-gray-400">{t('places.nothing_yet')}</p>
      )}

      {selected && selected.size > 0 && (
        <div className="sticky bottom-20 sm:bottom-4 z-30 mt-6 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-lg p-4 max-h-[50vh] overflow-y-auto">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-3">{t('places.move_selected', { count: selected.size })}</h2>
          <PlacePicker value={null} onChange={moveSelected} />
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
          isEmpty={itemsAt(editing).length === 0 && !places.some((p) => p.inside && sameName(p.inside, editing.name))}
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
