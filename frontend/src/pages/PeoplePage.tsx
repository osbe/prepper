import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Person } from '../api/people'
import { useAuth } from '../context/useAuth'
import { useBackendStatus } from '../context/useBackendStatus'
import { usePeople } from '../hooks/usePeople'
import AddPersonSheet from '../components/people/AddPersonSheet'
import LastBackup from '../components/people/LastBackup'
import PersonSheet from '../components/people/PersonSheet'
import { chipClass } from '../components/ui/formClasses'

export default function PeoplePage() {
  const { t } = useTranslation()
  const isOffline = useBackendStatus()
  const { user } = useAuth()
  const { data: people = [], isLoading, isError } = usePeople()
  const [isAdding, setIsAdding] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const editing = people.find((p) => p.id === editingId)

  const isMe = (person: Person) => person.username === user?.username
  const note = (person: Person) => {
    if (person.isBuiltIn) return t('people.built_in')
    return person.hasPassword ? t(`people.${person.access}`) : `${t(`people.${person.access}`)} · ${t('people.no_password')}`
  }

  return (
    <div className="max-w-xl">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{t('people.title')}</h1>
        <button className={chipClass(true)} disabled={isOffline} onClick={() => setIsAdding(true)}>{t('people.add')}</button>
      </div>
      {isLoading && <p className="text-gray-500 dark:text-gray-400 text-sm">{t('common.loading')}</p>}
      {isOffline && <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">{t('checklist.needs_server')}</p>}
      {isError && !isOffline && <p role="alert" className="text-red-600 dark:text-red-400 text-sm">{t('people.loading_error')}</p>}

      <ul className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl divide-y divide-gray-200 dark:divide-gray-700 empty:hidden">
        {people.map((person) => (
          <li key={person.id} className="flex items-center gap-3 px-4 py-3">
            <div className="flex-1 min-w-0">
              <p className="font-medium text-gray-900 dark:text-white break-words">
                {person.username}{isMe(person) && ` (${t('people.you')})`}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">{note(person)}</p>
              {isMe(person) && !person.isBuiltIn && (
                <p className="text-sm text-gray-500 dark:text-gray-400">{t('people.own_hint')}</p>
              )}
            </div>
            {!person.isBuiltIn && !isMe(person) && (
              <button
                className={chipClass(false)} disabled={isOffline} onClick={() => setEditingId(person.id)}
                aria-label={t('checklist.edit_need_label', { name: person.username })}
              >
                {t('common.edit')}
              </button>
            )}
          </li>
        ))}
      </ul>
      <LastBackup />

      {isAdding && <AddPersonSheet onClose={() => setIsAdding(false)} />}
      {editing && <PersonSheet person={editing} onClose={() => setEditingId(null)} />}
    </div>
  )
}
