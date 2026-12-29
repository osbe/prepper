import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Product, ProductPayload } from '../../types'
import { useAnswerProduct, useCreateProduct, useDeleteProduct, useUpdateProduct } from '../../hooks/useProducts'
import BottomSheet from '../ui/BottomSheet'
import ConfirmDialog from '../ui/ConfirmDialog'
import { secondaryClass } from '../ui/formClasses'
import NeedForm from './NeedForm'

interface Props {
  need?: Product
  onClose: () => void
  /** Called instead of onClose when the need is gone */
  onDeleted?: () => void
}

/** Adds a need, or edits the given one. */
export default function NeedSheet({ need, onClose, onDeleted = onClose }: Props) {
  const { t } = useTranslation()
  const create = useCreateProduct()
  const update = useUpdateProduct(need?.id ?? 0)
  const remove = useDeleteProduct()
  const answer = useAnswerProduct()
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = async (change: Promise<unknown>, onDone = onClose) => {
    setError(null)
    try {
      await change
      onDone()
    } catch (e: unknown) {
      setIsDeleting(false)
      setError(e instanceof Error ? e.message : t('errors.something_went_wrong'))
    }
  }

  if (need && isDeleting) {
    return (
      <ConfirmDialog
        title={t('common.delete')}
        message={t(need.tracking === 'CHECK' ? 'checklist.delete_confirm' : 'checklist.delete_amount_confirm', { name: need.name })}
        confirmLabel={t('common.delete')}
        danger
        onConfirm={() => void run(remove.mutateAsync(need.id), onDeleted)}
        onCancel={() => setIsDeleting(false)}
      />
    )
  }

  const save = (payload: ProductPayload) =>
    void run(need ? update.mutateAsync(payload) : create.mutateAsync(payload))
  const isNotNeeded = need?.answer === 'NOT_NEEDED'

  return (
    <BottomSheet title={need ? t('checklist.edit_need') : t('checklist.add_need')} onClose={onClose}>
      <NeedForm initial={need} onSubmit={save} isLoading={create.isPending || update.isPending} error={error} />
      {need && (
        <div className="mt-3 space-y-3">
          {need.tracking !== 'CHECK' && (
            <button
              className={secondaryClass}
              onClick={() => void run(answer.mutateAsync({ id: need.id, answer: isNotNeeded ? null : 'NOT_NEEDED' }))}
            >
              {isNotNeeded ? t('checklist.needed_again') : t('answers.NOT_NEEDED')}
            </button>
          )}
          <button className={`${secondaryClass} text-red-700 dark:text-red-400`} onClick={() => setIsDeleting(true)}>
            {t('common.delete')}
          </button>
        </div>
      )}
    </BottomSheet>
  )
}
