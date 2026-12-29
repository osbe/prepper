import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Person } from '../../api/people'
import { useInvitePerson, useRemovePerson, useSetAccess } from '../../hooks/usePeople'
import BottomSheet from '../ui/BottomSheet'
import ConfirmDialog from '../ui/ConfirmDialog'
import { errorClass, secondaryClass } from '../ui/formClasses'
import AccessPicker from './AccessPicker'
import InviteLink from './InviteLink'

export default function PersonSheet({ person, onClose }: { person: Person; onClose: () => void }) {
  const { t } = useTranslation()
  const setAccess = useSetAccess()
  const invite = useInvitePerson()
  const remove = useRemovePerson()
  const [isRemoving, setIsRemoving] = useState(false)
  const error = setAccess.error ?? invite.error ?? remove.error
  const name = person.username

  if (invite.data) {
    return (
      <BottomSheet title={t('people.link_title', { name })} onClose={onClose}>
        <InviteLink invite={invite.data} onClose={onClose} />
      </BottomSheet>
    )
  }
  if (isRemoving) {
    return (
      <ConfirmDialog
        title={t('people.remove', { name })} message={t('people.remove_confirm', { name })}
        confirmLabel={t('common.delete')} danger onCancel={() => setIsRemoving(false)}
        onConfirm={() => remove.mutate(person.id, { onSuccess: onClose, onError: () => setIsRemoving(false) })}
      />
    )
  }
  return (
    <BottomSheet title={name} onClose={onClose}>
      <div className="space-y-4">
        {error && <p role="alert" className={errorClass}>{error.message}</p>}
        <AccessPicker
          value={setAccess.isPending ? setAccess.variables.access : person.access} disabled={setAccess.isPending}
          onChange={(access) => setAccess.mutate({ id: person.id, access })}
        />
        <div>
          <button className={secondaryClass} disabled={invite.isPending} onClick={() => invite.mutate(person.id)}>
            {t('people.new_link')}
          </button>
          {person.hasPassword && (
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{t('people.new_link_hint')}</p>
          )}
        </div>
        <button className={`${secondaryClass} text-red-700 dark:text-red-400`} onClick={() => setIsRemoving(true)}>
          {t('people.remove', { name })}
        </button>
      </div>
    </BottomSheet>
  )
}
