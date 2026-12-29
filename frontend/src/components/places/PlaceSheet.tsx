import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Place } from '../../types'
import { useBackendStatus } from '../../context/useBackendStatus'
import { useDeletePlace, useRenamePlace } from '../../hooks/usePlaces'
import BottomSheet from '../ui/BottomSheet'
import { errorClass, inputClass, labelClass, secondaryClass, submitClass } from '../ui/formClasses'

/** Renames or deletes a place. Both need the server. */
export default function PlaceSheet({ place, isEmpty, onClose }: { place: Place; isEmpty: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  // A place added offline has no ID to refer to yet
  const isOffline = useBackendStatus() || place.id < 0
  const rename = useRenamePlace()
  const remove = useDeletePlace()
  const [name, setName] = useState(place.name)
  const error = rename.error ?? remove.error

  return (
    <BottomSheet title={place.name} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          rename.mutate({ id: place.id, name: name.trim() }, { onSuccess: onClose })
        }}
      >
        {error && <p role="alert" className={errorClass}>{error.message}</p>}
        <label className={labelClass}>
          {t('places.name')}
          <input className={inputClass} value={name} required pattern=".*\S.*" maxLength={255} onChange={(e) => setName(e.target.value)} />
        </label>
        <button type="submit" disabled={isOffline || rename.isPending} className={submitClass}>{t('common.save')}</button>
      </form>
      {isEmpty ? (
        <button
          className={`${secondaryClass} mt-3 text-red-700 dark:text-red-400 disabled:opacity-50`}
          disabled={isOffline || remove.isPending} onClick={() => remove.mutate(place.id, { onSuccess: onClose })}
        >
          {t('common.delete')}
        </button>
      ) : (
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-3">{t('places.delete_hint')}</p>
      )}
      {isOffline && <p className="text-sm text-gray-500 dark:text-gray-400 mt-3">{t('checklist.needs_server')}</p>}
    </BottomSheet>
  )
}
