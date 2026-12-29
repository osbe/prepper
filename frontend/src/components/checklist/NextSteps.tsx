import { useTranslation } from 'react-i18next'
import type { Area, Product, StockEntry } from '../../types'
import { formatNumber } from '../stock/amounts'
import { areaOf, groupByArea, needStatus } from './checklist'

interface Props {
  products: Product[]
  expired: StockEntry[]
  onShowNeed: (need: Product) => void
  onShowExpired: () => void
  /** Items that nobody has looked at for too long */
  dueCount: number
  onCheck: () => void
  onShowArea: (area: Area) => void
  /** Food items whose energy is not known, but could be */
  withoutEnergy: number
  onEnergy: () => void
}

const MAX_NAMES = 3

export default function NextSteps({ products, expired, onShowNeed, onShowExpired, dueCount, onCheck, onShowArea, withoutEnergy, onEnergy }: Props) {
  const { t } = useTranslation()
  const names = (list: string[]) =>
    list.slice(0, MAX_NAMES).join(', ') + (list.length > MAX_NAMES ? '…' : '')

  // In the order of the checklist, so that the step leads to the first one
  const needs = groupByArea(products).flatMap((group) => group.needs)
  const water = needs.find((n) => n.category === 'WATER' && needStatus(n) === 'missing')
  const unanswered = needs.filter((n) => needStatus(n) === 'unanswered')
  const missing = needs.filter((n) => n !== water && needStatus(n) === 'missing')
  const expiredNames = [
    ...new Set(expired.map((e) => e.subType ?? products.find((p) => p.id === e.productId)?.name ?? '')),
  ].filter(Boolean)

  const steps = [
    water && {
      key: 'water',
      title: t('next.water'),
      detail: t('next.water_detail', {
        amount: formatNumber(water.targetQuantity - water.currentStock), unit: t(`units.${water.unit}`),
      }),
      onClick: () => onShowNeed(water),
    },
    expired.length > 0 && {
      key: 'expired',
      title: t('next.expired', { count: expired.length }),
      detail: names(expiredNames),
      onClick: onShowExpired,
    },
    dueCount > 0 && {
      key: 'check',
      title: t('check.title'),
      detail: t('next.check_detail', { count: dueCount }),
      onClick: onCheck,
    },
    withoutEnergy > 0 && {
      key: 'energy',
      title: t('energy.next'),
      detail: t('energy.next_detail'),
      onClick: onEnergy,
    },
    unanswered.length > 0 && {
      key: 'unanswered',
      title: t('next.unanswered'),
      detail: t('next.unanswered_detail', { count: unanswered.length }),
      onClick: () => onShowArea(areaOf(unanswered[0])),
    },
    missing.length > 0 && {
      key: 'missing',
      title: t('next.missing', { count: missing.length }),
      detail: names(missing.map((n) => n.name)),
      onClick: () => onShowArea(areaOf(missing[0])),
    },
  ].filter((step) => !!step)

  if (steps.length === 0) return null
  return (
    <section>
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">{t('next.title')}</h2>
      <ul className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl divide-y divide-gray-200 dark:divide-gray-700">
        {steps.map(({ key, title, detail, onClick }) => (
          <li key={key}>
            <button onClick={onClick} className="w-full px-4 py-3 flex items-center gap-3 text-left">
              <span className="flex-1 min-w-0">
                <span className="block font-medium text-gray-900 dark:text-white">{title}</span>
                <span className="block text-sm text-gray-500 dark:text-gray-400">{detail}</span>
              </span>
              <span aria-hidden="true" className="text-gray-400">›</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
