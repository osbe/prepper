import { useTranslation } from 'react-i18next'
import type { Product, StockEntry } from '../../types'
import { useDeleteStock, useUpdateStock } from '../../hooks/useStock'
import BottomSheet from '../ui/BottomSheet'
import { secondaryClass } from '../ui/formClasses'
import ItemForm from './ItemForm'

export default function EditItem({ entry, needs, onClose }: { entry: StockEntry; needs: Product[]; onClose: () => void }) {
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
