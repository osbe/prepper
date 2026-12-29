import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ConflictError } from '../../api/client'
import type { Access } from '../../api/people'
import { useAddPerson } from '../../hooks/usePeople'
import BottomSheet from '../ui/BottomSheet'
import { errorClass, inputClass, labelClass, submitClass } from '../ui/formClasses'
import AccessPicker from './AccessPicker'
import InviteLink from './InviteLink'

export default function AddPersonSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const add = useAddPerson()
  const [name, setName] = useState('')
  const [access, setAccess] = useState<Access>('WRITE')

  if (add.data) {
    return (
      <BottomSheet title={t('people.link_title', { name: add.data.username })} onClose={onClose}>
        <InviteLink invite={add.data} onClose={onClose} />
      </BottomSheet>
    )
  }
  return (
    <BottomSheet title={t('people.add')} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          add.mutate({ name: name.trim(), access })
        }}
      >
        {add.error && (
          <p role="alert" className={errorClass}>
            {add.error instanceof ConflictError ? t('people.name_taken') : add.error.message}
          </p>
        )}
        <label className={labelClass}>
          {t('people.name')}
          {/* A colon cannot be part of a username in HTTP Basic */}
          <input
            className={inputClass} value={name} required autoFocus pattern="[^:]*[^:\s][^:]*" maxLength={50}
            autoComplete="off" onChange={(e) => setName(e.target.value)}
          />
          <span className="block mt-1">{t('people.name_hint')}</span>
        </label>
        <AccessPicker value={access} onChange={setAccess} />
        <button type="submit" disabled={add.isPending} className={submitClass}>{t('people.create')}</button>
      </form>
    </BottomSheet>
  )
}
