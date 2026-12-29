import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BASE_PATH } from '../../api/client'
import type { Invite } from '../../api/people'
import { useFormatDate } from '../../i18n/useFormatDate'
import { localDate } from '../../localDate'
import { inputClass, labelClass, secondaryClass, submitClass } from '../ui/formClasses'

/** After the # it is not sent to any server, so it does not end up in logs. */
const linkFor = (invite: Invite) => `${window.location.origin}${BASE_PATH}invite#${invite.token}`

/** The only time the link can be seen. */
export default function InviteLink({ invite, onClose }: { invite: Invite; onClose: () => void }) {
  const { t } = useTranslation()
  const formatDate = useFormatDate()
  const [isCopied, setIsCopied] = useState(false)
  const link = linkFor(invite)

  const copy = () => navigator.clipboard.writeText(link).then(() => setIsCopied(true))
  // Rejects when the person closes the share menu
  const share = () => navigator.share({ title: t('people.share_text'), url: link }).catch(() => {})

  return (
    <div className="space-y-4">
      <p className="text-gray-700 dark:text-gray-200">
        {t('people.link_hint', { name: invite.username, date: formatDate(localDate(new Date(invite.expiresAt))) })}
      </p>
      <label className={labelClass}>
        {t('people.link')}
        <input className={inputClass} readOnly value={link} onFocus={(e) => e.target.select()} />
      </label>
      {'share' in navigator && (
        <button className={submitClass} onClick={() => void share()}>{t('people.share')}</button>
      )}
      {navigator.clipboard && (
        <button className={'share' in navigator ? secondaryClass : submitClass} onClick={() => void copy()}>
          <span role="status">{t(isCopied ? 'people.copied' : 'people.copy')}</span>
        </button>
      )}
      <button className={secondaryClass} onClick={onClose}>{t('people.done')}</button>
    </div>
  )
}
