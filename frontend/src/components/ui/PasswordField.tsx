import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { chipClass, inputClass, labelClass } from './formClasses'

interface Props {
  label: string
  value: string
  onChange: (value: string) => void
  /** A new password has rules, and browsers offer to make one up */
  isNew?: boolean
}

/** Can show what is typed, which is why nobody has to type a new password twice. */
export default function PasswordField({ label, value, onChange, isNew = false }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const [isShown, setIsShown] = useState(false)

  return (
    <div>
      <label htmlFor={id} className={labelClass}>{label}</label>
      <div className="flex items-center gap-2">
        <input
          id={id} className={inputClass} type={isShown ? 'text' : 'password'} required
          autoComplete={isNew ? 'new-password' : 'current-password'} autoCapitalize="none"
          minLength={isNew ? 10 : undefined} maxLength={isNew ? 72 : undefined}
          aria-describedby={isNew ? `${id}-hint` : undefined}
          value={value} onChange={(e) => onChange(e.target.value)}
        />
        <button type="button" className={`${chipClass(false)} mt-1`} onClick={() => setIsShown(!isShown)}>
          {t(isShown ? 'account.hide_password' : 'account.show_password')}
        </button>
      </div>
      {isNew && <p id={`${id}-hint`} className="mt-1 text-sm text-gray-500 dark:text-gray-400">{t('account.password_hint')}</p>}
    </div>
  )
}
