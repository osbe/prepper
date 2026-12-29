import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Area, Product, ProductPayload, Tracking, Unit } from '../../types'
import { AREAS, UNITS } from '../../types'
import { errorClass, inputClass, labelClass, submitClass } from '../ui/formClasses'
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
  const isAmount = tracking === 'AMOUNT'

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit({
      name: name.trim(),
      area,
      tracking,
      category: initial?.category ?? (isAmount && area === 'FOOD' ? 'PRESERVED_FOOD' : 'OTHER'),
      unit,
      targetQuantity: isAmount ? Number(target) : 0,
      followsHousehold: isAmount && follows,
      notes: initial?.notes ?? null,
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
        <select className={inputClass} value={area} onChange={(e) => setArea(e.target.value as Area)}>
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
          <FollowsHousehold checked={follows} onChange={setFollows} />
        </>
      )}
      <button type="submit" disabled={isLoading} className={submitClass}>
        {isLoading ? t('common.saving') : t('common.save')}
      </button>
    </form>
  )
}

export function FollowsHousehold({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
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
