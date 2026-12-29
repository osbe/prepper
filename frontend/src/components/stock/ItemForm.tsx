import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { KnownItem, Product, StockEntry, StockEntryPayload } from '../../types'
import { localDate } from '../../localDate'
import { canHaveEnergy } from '../energy/foodEnergy'
import PlacePicker from '../places/PlacePicker'
import { chipClass, errorClass, inputClass, labelClass, stepClass, submitClass } from '../ui/formClasses'
import BestBefore from './BestBefore'
import { parseBestBefore, toDate } from './bestBeforeDate'
import { SIZE_UNITS, fromSize, sizeUnitFor, toSize } from './amounts'

const MAX_SUGGESTIONS = 6
const WATER_KEEPS_MONTHS = 6

/** Nobody can say how long tap water keeps. Half a year is a reminder to change it. */
function waterDate() {
  const today = new Date()
  return parseBestBefore(localDate(new Date(today.getFullYear(), today.getMonth() + WATER_KEEPS_MONTHS, 1)))
}

interface Props {
  /** What the item can count towards. With only one, there is nothing to choose. */
  needs: Product[]
  /** The item to edit */
  entry?: StockEntry
  /** What to start with when adding */
  defaults?: { needId?: number; location?: string | null }
  known?: KnownItem[]
  submitLabel: string
  onSubmit: (item: StockEntryPayload & { productId: number }) => void
  isLoading: boolean
  error: string | null
}

export default function ItemForm({ needs, entry, defaults, known = [], submitLabel, onSubmit, isLoading, error }: Props) {
  const { t } = useTranslation()
  const [needId, setNeedId] = useState(entry?.productId ?? defaults?.needId ?? (needs.length === 1 ? needs[0].id : 0))
  const need = needs.find((n) => n.id === needId)
  const unit = need?.unit ?? 'KG'
  const initialSize = entry ? sizeUnitFor(entry.quantity, unit) : SIZE_UNITS[unit][0]

  const [name, setName] = useState(entry?.subType ?? '')
  const [count, setCount] = useState(entry?.count ?? 1)
  const [sizeUnit, setSizeUnit] = useState(initialSize.unit)
  const [size, setSize] = useState(entry ? String(toSize(entry.quantity, initialSize.factor)) : '')
  const [kcal, setKcal] = useState(entry?.kcalPer100 == null ? '' : String(entry.kcalPer100))
  const [bestBefore, setBestBefore] = useState(() =>
    entry ? parseBestBefore(entry.expiryDate) : need?.category === 'WATER' ? waterDate() : parseBestBefore(null))
  const [location, setLocation] = useState(entry?.location ?? defaults?.location ?? null)
  const [dateMissing, setDateMissing] = useState(false)

  const hasEnergy = !!need && canHaveEnergy(need)

  const sizeUnits = SIZE_UNITS[unit]
  const { unit: shownUnit, factor } = sizeUnits.find((o) => o.unit === sizeUnit) ?? sizeUnits[0]

  const chooseNeed = (id: number) => {
    const chosen = needs.find((n) => n.id === id)
    setNeedId(id)
    if (chosen) setSizeUnit(SIZE_UNITS[chosen.unit][0].unit)
    if (chosen?.category === 'WATER' && !bestBefore.year) setBestBefore(waterDate())
  }

  const query = name.trim().toLowerCase()
  const suggestions = known
    .filter((k) => query !== '' && k.name.toLowerCase().includes(query) && needs.some((n) => n.id === k.productId))
    // Nothing to suggest once it has been chosen
    .filter((k) => !(k.name === name && k.productId === needId))
    .slice(0, MAX_SUGGESTIONS)

  const applySuggestion = (item: KnownItem) => {
    chooseNeed(item.productId)
    const chosen = sizeUnitFor(item.quantity, needs.find((n) => n.id === item.productId)!.unit)
    setName(item.name)
    setSizeUnit(chosen.unit)
    setSize(String(toSize(item.quantity, chosen.factor)))
    setKcal(item.kcalPer100 == null ? '' : String(item.kcalPer100))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const expiryDate = toDate(bestBefore)
    setDateMissing(expiryDate === null)
    if (expiryDate === null) return
    onSubmit({
      productId: needId,
      subType: name.trim(),
      // Left out when unchanged, so that it does not undo what someone else has taken meanwhile
      count: entry && count === (entry.count ?? 1) ? undefined : count,
      quantity: fromSize(Number(size), factor),
      expiryDate,
      purchasedDate: entry ? entry.purchasedDate : localDate(new Date()),
      location,
      notes: entry?.notes ?? null,
      kcalPer100: hasEnergy && kcal !== '' ? Number(kcal) : null,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label className={labelClass}>
          {t('item_form.name')}
          <input
            className={inputClass} value={name} required pattern=".*\S.*" maxLength={255} autoComplete="off"
            placeholder={t('item_form.name_placeholder')} onChange={(e) => setName(e.target.value)}
          />
        </label>
        {suggestions.length > 0 && (
          <div role="group" aria-label={t('item_form.suggestions')} className="flex flex-wrap gap-2 mt-2">
            {suggestions.map((item) => (
              <button
                key={`${item.productId}-${item.name}`} type="button" className={chipClass(false)}
                onClick={() => applySuggestion(item)}
              >
                {item.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {needs.length > 1 && (
        <label className={labelClass}>
          {t('item_form.need')}
          <select className={inputClass} value={needId || ''} required onChange={(e) => chooseNeed(Number(e.target.value))}>
            <option value="">{t('item_form.choose')}</option>
            {needs.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
          </select>
        </label>
      )}

      <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
        <div role="group" aria-label={t('item_form.count')}>
          <span className={labelClass}>{t('item_form.count')}</span>
          <div className="flex items-center gap-2 mt-1">
            <button type="button" className={stepClass} aria-label={t('item_form.fewer')} disabled={count <= 1} onClick={() => setCount(count - 1)}>−</button>
            <output className="w-9 text-center text-xl font-semibold text-gray-900 dark:text-white">{count}</output>
            <button type="button" className={stepClass} aria-label={t('item_form.more')} onClick={() => setCount(count + 1)}>+</button>
          </div>
        </div>
        <div className="flex-1 min-w-36 flex items-end gap-2">
          <label className={`${labelClass} flex-1`}>
            {t('item_form.size')}
            <input
              className={inputClass} type="number" inputMode="decimal" min="0.001" step="any" required
              value={size} onChange={(e) => setSize(e.target.value)}
            />
          </label>
          {sizeUnits.length > 1 ? (
            <select
              className={`${inputClass} !w-20`} aria-label={t('item_form.size_unit')} value={shownUnit}
              onChange={(e) => setSizeUnit(e.target.value as typeof shownUnit)}
            >
              {sizeUnits.map((o) => <option key={o.unit} value={o.unit}>{t(`units.${o.unit}`)}</option>)}
            </select>
          ) : (
            <span className="pb-2 text-gray-500 dark:text-gray-400">{t(`units.${shownUnit}`)}</span>
          )}
        </div>
      </div>

      <div>
        <BestBefore value={bestBefore} onChange={(value) => { setBestBefore(value); setDateMissing(false) }} />
        {need?.category === 'WATER' && !entry && (
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">{t('item_form.water_hint')}</p>
        )}
      </div>

      {hasEnergy && (
        <label className={labelClass}>
          {t(need.unit === 'LITERS' ? 'energy.item_label_ml' : 'energy.item_label_g')}
          <input
            className={inputClass} type="number" inputMode="numeric" min="0" max="900" step="1" value={kcal}
            placeholder={need.kcalPer100 == null ? '' : t('energy.usual', { kcal: need.kcalPer100 })}
            onChange={(e) => setKcal(e.target.value)}
          />
        </label>
      )}

      <div>
        <span className={`${labelClass} mb-1`}>{t('places.place')}</span>
        <PlacePicker value={location} onChange={(place) => setLocation(place === location ? null : place)} />
      </div>

      {dateMissing && <p role="alert" className={errorClass}>{t('item_form.date_missing')}</p>}
      {error && <p role="alert" className={errorClass}>{error}</p>}
      <button type="submit" disabled={isLoading} className={submitClass}>
        {isLoading ? t('common.saving') : submitLabel}
      </button>
    </form>
  )
}
