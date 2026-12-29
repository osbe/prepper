import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { getBackup } from '../../api/backup'
import { useFormatDate } from '../../i18n/useFormatDate'
import { localDate } from '../../localDate'

export default function LastBackup() {
  const { t } = useTranslation()
  const formatDate = useFormatDate()
  const { data: backup } = useQuery({ queryKey: ['backup'], queryFn: getBackup })
  if (!backup) return null

  return (
    <div className="mt-4 text-sm text-gray-500 dark:text-gray-400">
      <p>
        {backup.finishedAt
          ? t('people.backup', { date: formatDate(localDate(new Date(backup.finishedAt))) })
          : t('people.backup_unknown')}
      </p>
      {backup.isLate && <p role="alert" className="text-red-600 dark:text-red-400">{t('people.backup_late')}</p>}
    </div>
  )
}
