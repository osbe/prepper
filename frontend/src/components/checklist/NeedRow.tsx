import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Answer, Product } from '../../types'
import { usePlaces } from '../../hooks/usePlaces'
import { placeLabel } from '../places/placeLabel'
import { formatNumber } from '../stock/amounts'
import ProgressBar from '../ui/ProgressBar'
import { EditIcon } from '../ui/icons'
import { needStatus } from './checklist'

const ANSWERS: Answer[] = ['HAVE', 'MISSING', 'NOT_NEEDED']

interface Props {
  need: Product
  canWrite: boolean
  onAnswer: (answer: Answer) => void
  onEdit: () => void
  onPlace: () => void
}

export default function NeedRow({ need, canWrite, onAnswer, onEdit, onPlace }: Props) {
  const { t } = useTranslation()
  const { data: places = [] } = usePlaces()

  const editButton = canWrite && (
    <button
      onClick={onEdit}
      aria-label={t('checklist.edit_need_label', { name: need.name })}
      className="w-11 h-11 shrink-0 flex items-center justify-center text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
    >
      <EditIcon />
    </button>
  )

  if (need.tracking === 'CHECK') {
    return (
      <li className="py-2">
        <div className="flex items-center gap-1 pl-4 pr-1 min-h-11">
          <p id={`need-${need.id}`} className="flex-1 min-w-0 text-gray-900 dark:text-white">{need.name}</p>
          {editButton}
        </div>
        {canWrite ? (
          <div role="group" aria-labelledby={`need-${need.id}`} className="flex flex-wrap gap-2 px-4 pb-1">
            {ANSWERS.map((answer) => (
              <button
                key={answer}
                onClick={() => onAnswer(answer)}
                aria-pressed={need.answer === answer}
                className={`min-h-11 px-4 rounded-full text-sm font-medium transition-colors ${
                  need.answer === answer
                    ? 'bg-green-700 text-white'
                    : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-600'
                }`}
              >
                {t(`answers.${answer}`)}
              </button>
            ))}
          </div>
        ) : (
          <p className="px-4 text-sm text-gray-500 dark:text-gray-400">
            {need.answer ? t(`answers.${need.answer}`) : t('checklist.unanswered')}
          </p>
        )}
        {need.answer === 'HAVE' && (canWrite ? (
          <button onClick={onPlace} className="min-h-11 px-4 text-sm font-medium text-green-700 dark:text-green-400">
            {need.location ? t('checklist.kept_in', { place: placeLabel(places, need.location) }) : t('checklist.set_place')}
          </button>
        ) : need.location && (
          <p className="px-4 text-sm text-gray-500 dark:text-gray-400">
            {t('checklist.kept_in', { place: placeLabel(places, need.location) })}
          </p>
        ))}
      </li>
    )
  }

  const isNeeded = needStatus(need) !== 'not_needed'
  return (
    <li className="flex items-center gap-1 pl-4 pr-1 py-2">
      <Link to={`/supplies/${need.id}`} className="block flex-1 min-w-0 py-2">
        <span className="flex items-baseline justify-between gap-3 mb-2">
          <span className="text-gray-900 dark:text-white">{need.name}</span>
          <span className="text-sm text-gray-500 dark:text-gray-400 shrink-0">
            {isNeeded
              ? t('checklist.amount', {
                  current: formatNumber(need.currentStock),
                  target: formatNumber(need.targetQuantity),
                  unit: t(`units.${need.unit}`),
                })
              : t('answers.NOT_NEEDED')}
          </span>
        </span>
        {isNeeded && <ProgressBar current={need.currentStock} target={need.targetQuantity} />}
      </Link>
      {editButton}
    </li>
  )
}
