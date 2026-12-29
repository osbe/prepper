import { useTranslation } from 'react-i18next'
import { ACCESS_LEVELS, type Access } from '../../api/people'
import { labelClass } from '../ui/formClasses'

interface Props {
  value: Access
  onChange: (access: Access) => void
  disabled?: boolean
}

export default function AccessPicker({ value, onChange, disabled }: Props) {
  const { t } = useTranslation()
  return (
    <fieldset disabled={disabled}>
      <legend className={labelClass}>{t('people.access')}</legend>
      {ACCESS_LEVELS.map((access) => (
        <label key={access} className="flex items-center gap-3 min-h-11 text-gray-900 dark:text-white">
          <input
            type="radio" name="access" className="w-5 h-5 shrink-0 accent-green-700"
            checked={value === access} onChange={() => onChange(access)}
          />
          {t(`people.${access}`)}
        </label>
      ))}
    </fieldset>
  )
}
