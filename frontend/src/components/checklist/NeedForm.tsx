import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Area, Category, Product, ProductPayload, Tracking, Unit } from '../../types'
import { AREAS, FOOD_CATEGORIES, UNITS } from '../../types'
import { guessKcal } from '../energy/foodEnergy'
import { chipClass, errorClass, inputClass, labelClass, submitClass } from '../ui/formClasses'
import { useHousehold } from '../../hooks/useHousehold'
import { formatNumber } from '../stock/amounts'
import { areaOf } from './checklist'

interface Props {
  initial?: Product
  onSubmit: (payload: ProductPayload) => void
  isLoading: boolean
  error: string | null
}

export default function NeedForm({ initial, onSubmit, isLoading, error }: Props) {
  const { t } = useTranslation()
  const [name, setName] = useState(initial?.name ?? '')
  const [area, setArea] = useState<Area>(initial ? areaOf(initial) : 'OTHER')
  const [tracking, setTracking] = useState<Tracking>(initial?.tracking ?? (initial ? 'AMOUNT' : 'CHECK'))
  const [unit, setUnit] = useState<Unit>(initial?.unit ?? 'PIECES')
  const [target, setTarget] = useState(initial ? String(initial.targetQuantity) : '')
  const [follows, setFollows] = useState(initial?.followsHousehold ?? false)
  const [kind, setKind] = useState<Category>(
    initial && FOOD_CATEGORIES.includes(initial.category) ? initial.category : 'PRESERVED_FOOD')
  const [kcal, setKcal] = useState(initial?.kcalPer100 == null ? '' : String(initial.kcalPer100))
  const { data: household } = useHousehold()
  const isAmount = tracking === 'AMOUNT'
  const hasEnergy = isAmount && area === 'FOOD' && ['KG', 'GRAMS', 'LITERS'].includes(unit)
  const usualKcal = guessKcal(name)

  // The category decides which advice an old item gets
  const category = (): Category => {
    if (isAmount && area === 'FOOD') return kind
    if (isAmount && area === 'WATER') return 'WATER'
    const kept = initial?.category ?? 'OTHER'
    return kept === 'WATER' || FOOD_CATEGORIES.includes(kept) ? 'OTHER' : kept
  }
  const chooseArea = (value: Area) => {
    setArea(value)
    if (!initial && value === 'WATER') setUnit('LITERS')
    if (!initial && value === 'FOOD') setUnit('KG')
  }
  const perPersonDay = household && Number(target) / (household.people * household.days)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit({
      name: name.trim(),
      area,
      tracking,
      category: category(),
      unit,
      targetQuantity: isAmount ? Number(target) : 0,
      followsHousehold: isAmount && follows,
      notes: initial?.notes ?? null,
      kcalPer100: hasEnergy && kcal !== '' ? Number(kcal) : null,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <p role="alert" className={errorClass}>{error}</p>}
      <label className={labelClass}>
        {t('checklist.need_name_label')}
        <input
          className={inputClass} value={name} maxLength={255} required pattern=".*\S.*"
          placeholder={t('checklist.need_name_placeholder')} onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label className={labelClass}>
        {t('checklist.area_label')}
        <select className={inputClass} value={area} onChange={(e) => chooseArea(e.target.value as Area)}>
          {AREAS.map((a) => <option key={a} value={a}>{t(`areas.${a}`)}</option>)}
        </select>
      </label>
      {!initial && (
        <fieldset className="space-y-1">
          <legend className={labelClass}>{t('checklist.tracking_label')}</legend>
          {(['CHECK', 'AMOUNT'] as const).map((value) => (
            <label key={value} className="flex items-center gap-3 min-h-11 text-gray-900 dark:text-white">
              <input
                type="radio" name="tracking" className="w-5 h-5 accent-green-700"
                checked={tracking === value} onChange={() => setTracking(value)}
              />
              {t(`checklist.tracking_${value}`)}
            </label>
          ))}
        </fieldset>
      )}
      {isAmount && (
        <>
          {area === 'FOOD' && (
            <label className={labelClass}>
              {t('product_form.category_label')}
              <select className={inputClass} value={kind} onChange={(e) => setKind(e.target.value as Category)}>
                {FOOD_CATEGORIES.map((c) => <option key={c} value={c}>{t(`categories.${c}`)}</option>)}
              </select>
            </label>
          )}
          <div className="grid grid-cols-2 gap-4">
            <label className={labelClass}>
              {t('product_form.target_qty_label')}
              <input
                className={inputClass} type="number" inputMode="decimal" min="0" step="any" required
                value={target} onChange={(e) => setTarget(e.target.value)}
              />
            </label>
            <label className={labelClass}>
              {t('product_form.unit_label')}
              <select className={inputClass} value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>
                {UNITS.map((u) => <option key={u} value={u}>{t(`units.${u}`)}</option>)}
              </select>
            </label>
          </div>
          {area === 'WATER' && unit === 'LITERS' && !!perPersonDay && (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {t('checklist.liters_per_day', { liters: formatNumber(perPersonDay) })}
            </p>
          )}
          {hasEnergy && (
            <div>
              <label className={labelClass}>
                {t(unit === 'LITERS' ? 'energy.label_ml' : 'energy.label_g')}
                <input
                  className={inputClass} type="number" inputMode="numeric" min="0" max="900" step="1"
                  value={kcal} onChange={(e) => setKcal(e.target.value)}
                />
              </label>
              {kcal === '' && usualKcal !== null && (
                <button type="button" className={`${chipClass(false)} mt-2`} onClick={() => setKcal(String(usualKcal))}>
                  {t('energy.use_usual', { kcal: usualKcal })}
                </button>
              )}
            </div>
          )}
          <FollowsHousehold checked={follows} onChange={setFollows} />
        </>
      )}
      <button type="submit" disabled={isLoading} className={submitClass}>
        {isLoading ? t('common.saving') : t('common.save')}
      </button>
    </form>
  )
}

function FollowsHousehold({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  const { t } = useTranslation()
  return (
    <label className="flex items-center gap-3 min-h-11 text-gray-900 dark:text-white">
      <input
        type="checkbox" className="w-5 h-5 shrink-0 accent-green-700"
        checked={checked} onChange={(e) => onChange(e.target.checked)}
      />
      {t('checklist.follows_household')}
    </label>
  )
}
