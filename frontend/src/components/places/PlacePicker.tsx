import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlaces, useSavePlace } from '../../hooks/usePlaces'
import { chipClass, errorClass, inputClass, labelClass } from '../ui/formClasses'
import { findPlace, placeLabel } from './placeLabel'

interface Props {
  value: string | null
  onChange: (name: string) => void
  /** Offers only places that a box can stand in */
  forBox?: boolean
  exclude?: string
}

/** Chooses a place, or adds a new one without leaving what one is doing. Not a form: it is used inside forms. */
export default function PlacePicker({ value, onChange, forBox = false, exclude }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const { data: places = [] } = usePlaces()
  const savePlace = useSavePlace()
  const [isAdding, setIsAdding] = useState(false)
  const [name, setName] = useState('')
  const [inside, setInside] = useState('')
  const [error, setError] = useState<string | null>(null)

  const options = places.filter((p) => p.name !== exclude && !(forBox && p.inside))
  const canHoldBoxes = places.filter((p) => !p.inside)

  const add = async () => {
    const trimmed = name.trim()
    if (!trimmed) return setError(t('places.name_missing'))
    if (findPlace(places, trimmed)) return setError(t('places.name_taken', { name: trimmed }))
    try {
      await savePlace.mutateAsync({ name: trimmed, inside: inside || null })
    } catch (e: unknown) {
      return setError(e instanceof Error ? e.message : t('errors.something_went_wrong'))
    }
    setIsAdding(false)
    setName('')
    setInside('')
    onChange(trimmed)
  }

  if (isAdding) {
    return (
      <div className="rounded-xl border border-gray-300 dark:border-gray-600 p-4 space-y-3">
        {error && <p role="alert" className={errorClass}>{error}</p>}
        <label className={labelClass}>
          {t(forBox ? 'places.new_place_name' : 'places.new_name')}
          <input
            className={inputClass} value={name} maxLength={255} autoFocus autoComplete="off"
            placeholder={forBox ? '' : t('places.new_placeholder')}
            onChange={(e) => { setName(e.target.value); setError(null) }}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return
              e.preventDefault()
              void add()
            }}
          />
        </label>
        {!forBox && canHoldBoxes.length > 0 && (
          <label className={labelClass} htmlFor={`${id}-inside`}>
            {t('places.is_box')}
            <select id={`${id}-inside`} className={inputClass} value={inside} onChange={(e) => setInside(e.target.value)}>
              <option value="">{t('places.not_a_box')}</option>
              {canHoldBoxes.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
            </select>
          </label>
        )}
        <div className="flex gap-2">
          <button type="button" disabled={savePlace.isPending} onClick={() => void add()} className={chipClass(true)}>
            {t('places.add')}
          </button>
          <button type="button" onClick={() => { setIsAdding(false); setError(null) }} className={chipClass(false)}>
            {t('common.cancel')}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div role="group" aria-label={t('places.place')} className="flex flex-wrap gap-2">
      {options.map((p) => (
        <button
          key={p.id} type="button" aria-pressed={value === p.name}
          onClick={() => onChange(p.name)} className={chipClass(value === p.name)}
        >
          {placeLabel(places, p.name)}
        </button>
      ))}
      <button
        type="button" onClick={() => setIsAdding(true)}
        className="min-h-11 px-4 rounded-full text-sm font-medium border border-dashed border-gray-400 dark:border-gray-500 text-gray-700 dark:text-gray-200"
      >
        + {t(forBox ? 'places.new_place' : 'places.new')}
      </button>
    </div>
  )
}
