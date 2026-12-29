import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { StockEntry, StockEntryPayload } from '../types'
import { useAddStockEntry, useAllStock, useProducts } from '../hooks/useProducts'
import { useDeleteStock, useKnownItems } from '../hooks/useStock'
import { usePlaces } from '../hooks/usePlaces'
import ItemForm from '../components/stock/ItemForm'
import ItemRow from '../components/stock/ItemRow'

export default function AddPage() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const { data: products = [], isLoading } = useProducts()
  const { data: known } = useKnownItems()
  const { data: places = [] } = usePlaces()
  const { entries } = useAllStock()
  const addStock = useAddStockEntry()
  const remove = useDeleteStock()

  // The place and what it counts as stay for the next item, since one stands at the same shelf
  const [defaults, setDefaults] = useState({ needId: Number(params.get('need')) || undefined, location: null as string | null })
  const [saved, setSaved] = useState<StockEntry[]>([])
  const [formKey, setFormKey] = useState(0)
  const [savedName, setSavedName] = useState('')

  if (isLoading) return <p className="text-gray-500 dark:text-gray-400 text-sm">{t('common.loading')}</p>

  const needs = products
    .filter((p) => p.tracking !== 'CHECK' && (p.answer !== 'NOT_NEEDED' || p.id === defaults.needId))
    .sort((a, b) => a.name.localeCompare(b.name, 'sv'))
  const added = saved
    .map((entry) => ({ entry, current: entries.find((e) => e.id === entry.id) }))
    // One added offline gets a new ID when it is sent. It should not look lost, so show it as it was saved.
    .filter(({ entry, current }) => current || entry.id < 0)
    .reverse()

  const save = (item: StockEntryPayload & { productId: number }) =>
    addStock.mutate(item, {
      onSuccess: (entry) => {
        setSaved((all) => [...all, entry])
        setFormKey((key) => key + 1)
        setDefaults({ needId: item.productId, location: item.location ?? null })
        setSavedName(item.subType ?? '')
        window.scrollTo({ top: 0 })
      },
    })

  return (
    <div className="max-w-lg mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">{t('add.title')}</h1>
      <p role="status" className="text-green-700 dark:text-green-400 font-medium empty:hidden mb-4">
        {savedName && t('add.saved', { name: savedName })}
      </p>
      {needs.length === 0 ? (
        <p className="text-gray-600 dark:text-gray-300">
          {t('add.no_needs')} <Link to="/" className="text-green-700 dark:text-green-400 underline">{t('not_found.cta')}</Link>
        </p>
      ) : (
        <ItemForm
          key={formKey}
          needs={needs}
          known={known}
          defaults={defaults}
          submitLabel={t('add.save')}
          onSubmit={save}
          isLoading={addStock.isPending}
          error={addStock.error ? addStock.error.message : null}
        />
      )}
      {added.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">{t('add.added')}</h2>
          <ul className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl divide-y divide-gray-200 dark:divide-gray-700 px-4">
            {added.map(({ entry, current }) => (
              <li key={entry.id}>
                <ItemRow entry={current ?? entry} need={products.find((p) => p.id === entry.productId)} places={places}>
                  {current && (
                    <button
                      onClick={() => remove.mutate(entry.id, {
                        onSuccess: () => {
                          setSaved((all) => all.filter((e) => e.id !== entry.id))
                          setSavedName('')
                        },
                      })}
                      disabled={remove.isPending}
                      className="min-h-11 px-2 text-sm text-gray-600 dark:text-gray-300"
                    >
                      {t('common.delete')}
                    </button>
                  )}
                </ItemRow>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
