import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { NO_EXPIRY_DATE } from '../types'
import { useCanWrite } from '../context/useAuth'
import { useBackendStatus } from '../context/useBackendStatus'
import { useAllStock, useProducts } from '../hooks/useProducts'
import { useHousehold } from '../hooks/useHousehold'
import { usePlaces } from '../hooks/usePlaces'
import { useFormatDate } from '../i18n/useFormatDate'
import { localDate } from '../localDate'
import { countWithoutPlace, crisisSections, type CrisisSection } from '../components/crisis/crisis'
import { wholeOrHalf } from '../components/energy/foodEnergy'
import { placeLabel } from '../components/places/placeLabel'
import { formatNumber, formatPackages } from '../components/stock/amounts'
import { chipClass } from '../components/ui/formClasses'

/** What there is, where, and how long it lasts. For someone who has never used the app, on a phone or on paper. */
export default function CrisisPage() {
  const { t } = useTranslation()
  const formatDate = useFormatDate()
  const canWrite = useCanWrite()
  const isOffline = useBackendStatus()
  const { data: needs = [], isLoading: needsLoading, isError: needsError } = useProducts()
  const { entries, isLoading: stockLoading, isError: stockError } = useAllStock()
  const { data: places = [], isLoading: placesLoading } = usePlaces()
  const { data: household = null, isLoading: householdLoading } = useHousehold()

  if (needsLoading || stockLoading || placesLoading || householdLoading) {
    return <p className="text-gray-500 dark:text-gray-400 text-sm">{t('common.loading')}</p>
  }
  if ((needsError && needs.length === 0) || stockError) {
    return <p role="alert" className="text-red-600 dark:text-red-400 text-sm">{t('supplies.loading_error')}</p>
  }

  const sections = crisisSections(needs, entries, household)
  const withoutPlace = countWithoutPlace(sections)

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{t('crisis.title')}</h1>
      <p className="hidden print:block">
        {t('crisis.printed', {
          people: household ? t('checklist.people', { count: household.people }) : t('nav.brand'),
          date: formatDate(localDate()),
        })}
      </p>
      <div className="print:hidden">
        <p className="text-gray-600 dark:text-gray-300 mt-1 mb-4">{t('crisis.intro')}</p>
        <button className={chipClass(true)} onClick={() => window.print()}>{t('crisis.print')}</button>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">{t('crisis.print_hint')}</p>
        {canWrite && !isOffline && withoutPlace > 0 && (
          <Link to="/places" className="flex items-center min-h-11 mt-2 font-medium text-green-700 dark:text-green-400">
            {t('crisis.no_place', { count: withoutPlace })} ›
          </Link>
        )}
      </div>

      <div className="mt-6 space-y-8 print:mt-4 print:space-y-4">
        {sections.map((section) => (
          <section key={section.area} aria-label={t(`areas.${section.area}`)}>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white border-b-2 border-gray-900 dark:border-white pb-1 break-after-avoid">
              {t(`areas.${section.area}`)}
            </h2>
            <SupplyText section={section} />
            <ul className="divide-y divide-gray-200 dark:divide-gray-700 print:divide-gray-400">
              {section.things.map((thing) => (
                <Row key={`thing-${thing.id}`} name={thing.name} place={thing.location && placeLabel(places, thing.location)} />
              ))}
              {section.items.map((item) => {
                const need = needs.find((n) => n.id === item.productId)!
                const hasDate = item.expiryDate && item.expiryDate !== NO_EXPIRY_DATE
                return (
                  <Row
                    key={`item-${item.id}`} name={item.subType ?? need.name}
                    place={item.location && placeLabel(places, item.location)}
                    detail={[
                      formatPackages(item, need.unit, (unit) => t(`units.${unit}`)),
                      hasDate && t('dashboard.expires', { date: formatDate(item.expiryDate!) }),
                    ].filter(Boolean).join(' · ')}
                  />
                )
              })}
            </ul>
            {[section.things, section.items, section.missing, section.unanswered].every((list) => list.length === 0) && (
              <p className="pt-2 text-gray-600 dark:text-gray-300">{t('crisis.nothing')}</p>
            )}
            <Names label={t('crisis.missing')} names={section.missing.map((n) => n.name)} />
            <Names label={t('crisis.unanswered')} names={section.unanswered.map((n) => n.name)} />
          </section>
        ))}
      </div>
    </div>
  )
}

function SupplyText({ section: { water, food, items } }: { section: CrisisSection }) {
  const { t } = useTranslation()
  if (items.length === 0) return null
  if (food) {
    return (
      <Lasts days={food.days === null ? null : wholeOrHalf(food.days)}>
        {food.days !== null && t('crisis.food_basis', { kcal: food.kcalPerPersonDay })}
        {food.uncounted.length > 0 && ` ${t('energy.uncounted', { count: food.uncounted.length })}`}
        {` ${t('crisis.eat_first')}`}
      </Lasts>
    )
  }
  if (!water) return null
  return (
    // Rounded down: better to be surprised by a day more than by a day less
    <Lasts days={Math.floor(water.days + 1e-9)}>
      {t('crisis.water_basis', { liters: formatNumber(water.perPersonDay) })}
      {water.old > 0 && ` ${t('crisis.water_old', { liters: formatNumber(water.old) })}`}
    </Lasts>
  )
}

function Lasts({ days, children }: { days: number | null; children: React.ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="pt-2">
      {days !== null && (
        <p className="text-lg font-semibold text-gray-900 dark:text-white">
          {days < 1 ? t('crisis.lasts_less') : t('crisis.lasts', { count: days })}
        </p>
      )}
      <p className="text-sm text-gray-600 dark:text-gray-300">{children}</p>
    </div>
  )
}

function Row({ name, place, detail }: { name: string; place: string | null | undefined; detail?: string }) {
  const { t } = useTranslation()
  return (
    <li className="flex items-baseline justify-between gap-4 py-2.5 print:py-1 break-inside-avoid">
      {/* One line on paper, to save pages */}
      <div className="min-w-0 print:flex print:flex-wrap print:items-baseline print:gap-x-3">
        <p className="font-medium text-gray-900 dark:text-white break-words">{name}</p>
        {detail && <p className="text-sm text-gray-600 dark:text-gray-300">{detail}</p>}
      </div>
      <p className={`max-w-[45%] text-right break-words ${
        place ? 'font-bold text-gray-900 dark:text-white' : 'text-sm text-gray-500 dark:text-gray-400'
      }`}>
        {place ?? t('crisis.place_unknown')}
      </p>
    </li>
  )
}

function Names({ label, names }: { label: string; names: string[] }) {
  if (names.length === 0) return null
  return (
    <p className="pt-2 text-sm text-gray-600 dark:text-gray-300">
      <span className="font-semibold">{label}:</span> {names.join(', ')}
    </p>
  )
}
