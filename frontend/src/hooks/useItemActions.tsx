import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Product, StockEntry } from '../types'
import EditItem from '../components/stock/EditItem'
import Toast from '../components/ui/Toast'
import { useTakeOne } from './useTakeOne'

export interface ItemActions {
  /** One package, unless told otherwise */
  take: (entry: StockEntry, packages?: number) => void
  edit: (entry: StockEntry) => void
  isPending: boolean
  /** The edit form, the undo message and errors. Render it once, outside the lists: they may disappear when emptied. */
  overlay: ReactNode
}

/** Taking from and editing items, shared by all lists on a page. */
export function useItemActions(needs: Product[]): ItemActions {
  const { t } = useTranslation()
  const { take, undo, taken, clearTaken, isPending, error } = useTakeOne()
  const [editing, setEditing] = useState<StockEntry | null>(null)

  return {
    take,
    edit: setEditing,
    isPending,
    overlay: (
      <>
        {error && <p role="alert" className="text-red-600 dark:text-red-400 text-sm my-2">{error.message}</p>}
        {editing && (
          <EditItem entry={editing} needs={needs.filter((n) => n.id === editing.productId)} onClose={() => setEditing(null)} />
        )}
        {taken && (
          <Toast
            key={`${taken.entry.id}-${taken.entry.count}`}
            message={t(taken.isGone ? 'stock_entry.all_gone' : 'stock_entry.took_one', {
              name: taken.entry.subType ?? needs.find((n) => n.id === taken.entry.productId)?.name ?? '',
            })}
            actionLabel={t('common.undo')}
            onAction={undo}
            onDismiss={clearTaken}
          />
        )}
      </>
    ),
  }
}
