import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Place, Product, StockEntry } from '../../types'
import { useCanWrite } from '../../context/useAuth'
import { useTakeOne } from '../../hooks/useTakeOne'
import { useDeleteStock, useUpdateStock } from '../../hooks/useStock'
import BottomSheet from '../ui/BottomSheet'
import Toast from '../ui/Toast'
import { secondaryClass } from '../ui/formClasses'
import { EditIcon } from '../ui/icons'
import ItemForm from './ItemForm'
import ItemRow from './ItemRow'

interface Props {
  entries: StockEntry[]
  needs: Product[]
  /** Leave out where the place is already said */
  places?: Place[]
  showAdvice?: boolean
  pendingEntryIds?: Set<number>
  onDiscard?: (entryId: number) => void
}

/** Items that one can take from and edit. */
export default function ItemList({ entries, needs, places, showAdvice, pendingEntryIds, onDiscard }: Props) {
  const { t } = useTranslation()
  const canWrite = useCanWrite()
  const { take, undo, taken, clearTaken, isPending, error } = useTakeOne()
  const [editing, setEditing] = useState<StockEntry | null>(null)
  const nameOf = (entry: StockEntry) => entry.subType ?? needs.find((n) => n.id === entry.productId)?.name ?? ''

  return (
    <>
      {error && <p role="alert" className="text-red-600 dark:text-red-400 text-sm mb-2">{error.message}</p>}
      <ul className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl divide-y divide-gray-200 dark:divide-gray-700 pl-4 pr-2 empty:hidden">
        {entries.map((entry) => {
          const isQueued = pendingEntryIds?.has(entry.id) ?? false
          return (
            <li key={entry.id}>
              <ItemRow
                entry={entry} need={needs.find((n) => n.id === entry.productId)} places={places}
                showAdvice={showAdvice} isPending={isQueued}
              >
                {isQueued && onDiscard && (
                  <button onClick={() => onDiscard(entry.id)} className="min-h-11 px-2 text-sm text-amber-700 dark:text-amber-400">
                    {t('stock_entry.discard_pending')}
                  </button>
                )}
                {canWrite && (
                  <>
                    <button
                      onClick={() => take(entry)} disabled={isPending}
                      aria-label={t('stock_entry.take_one_label', { name: nameOf(entry) })}
                      className="min-h-11 px-3 rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 disabled:opacity-50 text-sm font-medium text-gray-900 dark:text-white shrink-0"
                    >
                      {t('stock_entry.take_one')}
                    </button>
                    <button
                      onClick={() => setEditing(entry)}
                      aria-label={t('checklist.edit_need_label', { name: nameOf(entry) })}
                      className="w-11 h-11 shrink-0 flex items-center justify-center text-gray-400 hover:text-gray-900 dark:hover:text-white"
                    >
                      <EditIcon />
                    </button>
                  </>
                )}
              </ItemRow>
            </li>
          )
        })}
      </ul>
      {editing && (
        <EditItem entry={editing} needs={needs.filter((n) => n.id === editing.productId)} onClose={() => setEditing(null)} />
      )}
      {taken && (
        <Toast
          key={`${taken.id}-${taken.count}`}
          message={t('stock_entry.took_one', { name: nameOf(taken) })}
          actionLabel={t('common.undo')}
          onAction={undo}
          onDismiss={clearTaken}
        />
      )}
    </>
  )
}

function EditItem({ entry, needs, onClose }: { entry: StockEntry; needs: Product[]; onClose: () => void }) {
  const { t } = useTranslation()
  const update = useUpdateStock()
  const remove = useDeleteStock()
  const error = update.error ?? remove.error
  return (
    <BottomSheet title={t('item_form.edit_title')} onClose={onClose}>
      <ItemForm
        needs={needs}
        entry={entry}
        submitLabel={t('common.save')}
        onSubmit={(item) => update.mutate({ ...item, id: entry.id }, { onSuccess: onClose })}
        isLoading={update.isPending}
        error={error ? error.message : null}
      />
      <button
        className={`${secondaryClass} mt-3 text-red-700 dark:text-red-400`} disabled={remove.isPending}
        onClick={() => remove.mutate(entry.id, { onSuccess: onClose })}
      >
        {t((entry.count ?? 1) > 1 ? 'item_form.delete_all' : 'common.delete')}
      </button>
    </BottomSheet>
  )
}
