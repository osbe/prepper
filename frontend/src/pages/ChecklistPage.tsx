import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Area, Household, Product } from '../types'
import { useAllStock, useProducts, useAnswerProduct, useMoveProducts } from '../hooks/useProducts'
import { useHousehold, useSaveHousehold } from '../hooks/useHousehold'
import { useExpiredStock, useExpiringStock } from '../hooks/useStock'
import { useBackendStatus } from '../context/useBackendStatus'
import { useCanWrite } from '../context/useAuth'
import { groupByArea, progress } from '../components/checklist/checklist'
import { DEFAULT_CHECK_EVERY_MONTHS, dueForCheck } from '../components/check/check'
import { starterNeeds } from '../components/checklist/starterNeeds'
import HouseholdForm from '../components/checklist/HouseholdForm'
import NeedRow from '../components/checklist/NeedRow'
import NeedSheet from '../components/checklist/NeedSheet'
import NextSteps from '../components/checklist/NextSteps'
import EnergySheet from '../components/energy/EnergySheet'
import { canHaveEnergy, foodSupply, wholeOrHalf } from '../components/energy/foodEnergy'
import ExpirySection from '../components/dashboard/ExpirySection'
import PlacePicker from '../components/places/PlacePicker'
import BottomSheet from '../components/ui/BottomSheet'
import { errorClass } from '../components/ui/formClasses'

const OPEN_AREAS_KEY = 'prepper-open-areas'

/** Open areas stay open when one comes back from looking at a need. */
function readOpenAreas(): Area[] {
  try {
    return JSON.parse(sessionStorage.getItem(OPEN_AREAS_KEY) ?? '[]') as Area[]
  } catch {
    return []
  }
}

const scrollTo = (id: string) =>
  requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }))

export default function ChecklistPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const canWrite = useCanWrite()
  const isOffline = useBackendStatus()
  const { data: household, isLoading: householdLoading, isError: householdError } = useHousehold()
  const { data: products = [], isLoading: productsLoading, isError: productsError } = useProducts()
  const { data: expired = [] } = useExpiredStock()
  const { data: expiring = [] } = useExpiringStock()
  const { entries: stock } = useAllStock()
  const saveHousehold = useSaveHousehold()
  const answer = useAnswerProduct()
  const move = useMoveProducts()

  const [openAreas, setOpenAreas] = useState(readOpenAreas)
  const [isEditingHousehold, setIsEditingHousehold] = useState(false)
  const [placing, setPlacing] = useState<Product | null>(null)
  const [isSettingEnergy, setIsSettingEnergy] = useState(false)
  const [sheet, setSheet] = useState<{ need?: Product } | null>(null)

  if (householdLoading || productsLoading) {
    return <p className="text-gray-500 dark:text-gray-400 text-sm">{t('common.loading')}</p>
  }
  if ((householdError && household === undefined) || (productsError && products.length === 0)) {
    return <p role="alert" className="text-red-600 dark:text-red-400 text-sm">{t('checklist.loading_error')}</p>
  }

  const setOpen = (areas: Area[]) => {
    setOpenAreas(areas)
    sessionStorage.setItem(OPEN_AREAS_KEY, JSON.stringify(areas))
  }
  const showArea = (area: Area) => {
    if (!openAreas.includes(area)) setOpen([...openAreas, area])
    scrollTo(`area-${area}`)
  }

  const submitHousehold = (value: Household) =>
    saveHousehold.mutate(
      { household: value, starterNeeds: household ? undefined : starterNeeds(t, value, products) },
      { onSuccess: () => setIsEditingHousehold(false) },
    )
  const householdForm = (
    <HouseholdForm
      initial={household ?? undefined}
      submitLabel={household ? t('common.save') : t('checklist.setup_button')}
      onSubmit={submitHousehold}
      isLoading={saveHousehold.isPending}
      error={saveHousehold.isError ? saveHousehold.error.message : null}
    />
  )

  const { done, total } = progress(products)
  const food = household ? foodSupply(products, stock, household) : null
  const foodDays = food?.days == null ? null : wholeOrHalf(food.days)
  const foodWithoutEnergy = products.filter((p) => canHaveEnergy(p) && p.kcalPer100 == null)
  const withoutEnergy = food?.uncounted.filter((e) => foodWithoutEnergy.some((n) => n.id === e.productId)) ?? []

  return (
    <div className="space-y-8">
      {household ? (
        <>
          <section>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              {t('checklist.title', { count: household.days })}
            </h1>
            <p className="text-gray-500 dark:text-gray-400 mt-1 mb-3">{t('checklist.progress', { done, total })}</p>
            <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
              <div className="h-2 rounded-full bg-green-600" style={{ width: `${total > 0 ? (done / total) * 100 : 0}%` }} />
            </div>
            <div className="flex items-center justify-between mt-2 text-gray-700 dark:text-gray-200">
              <span>
                {t('checklist.people', { count: household.people })}, {t('checklist.days', { count: household.days })}
              </span>
              {canWrite && (
                <button
                  onClick={() => { saveHousehold.reset(); setIsEditingHousehold(true) }}
                  className="min-h-11 px-3 text-green-700 dark:text-green-400 font-medium"
                >
                  {t('checklist.change')}
                </button>
              )}
            </div>
            {isOffline && (
              <p className="text-sm text-amber-700 dark:text-amber-400 mt-1">{t('dashboard.offline_notice')}</p>
            )}
          </section>

          <NextSteps
            products={products}
            expired={expired}
            onShowNeed={(need) => navigate(`/supplies/${need.id}`)}
            onShowExpired={() => scrollTo('expired')}
            dueCount={dueForCheck(stock, household.checkEveryMonths ?? DEFAULT_CHECK_EVERY_MONTHS).length}
            onCheck={() => navigate('/check')}
            onShowArea={showArea}
            withoutEnergy={canWrite ? withoutEnergy.length : 0}
            onEnergy={() => setIsSettingEnergy(true)}
          />

          <section>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">{t('nav.dashboard')}</h2>
            <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl divide-y divide-gray-200 dark:divide-gray-700">
              {groupByArea(products).map(({ area, needs }) => {
                const isOpen = openAreas.includes(area)
                const count = progress(needs)
                const isDone = count.done === count.total
                return (
                  <div key={area} id={`area-${area}`} className="scroll-mt-4">
                    <h3>
                      <button
                        onClick={() => setOpen(isOpen ? openAreas.filter((a) => a !== area) : [...openAreas, area])}
                        aria-expanded={isOpen}
                        className="w-full min-h-14 px-4 flex items-center gap-3 text-left font-medium text-gray-900 dark:text-white"
                      >
                        <span className="flex-1 py-2">
                          {t(`areas.${area}`)}
                          {area === 'FOOD' && foodDays !== null && (
                            <span className="block text-sm font-normal text-gray-500 dark:text-gray-400">
                              {foodDays < 1 ? t('crisis.lasts_less') : t('crisis.lasts', { count: foodDays })}
                            </span>
                          )}
                        </span>
                        <span className={`text-sm font-medium px-2.5 py-0.5 rounded-full ${
                          isDone
                            ? 'bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200'
                            : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
                        }`}>
                          {t('checklist.area_progress', { done: count.done, total: count.total })}
                        </span>
                        <span aria-hidden="true" className={`transition-transform ${isOpen ? 'rotate-90' : ''}`}>›</span>
                      </button>
                    </h3>
                    {isOpen && (
                      <ul className="pb-3">
                        {needs.map((need) => (
                          <NeedRow
                            key={need.id}
                            need={need}
                            canWrite={canWrite}
                            onAnswer={(value) => answer.mutate({ id: need.id, answer: value })}
                            onEdit={() => setSheet({ need })}
                            onPlace={() => { move.reset(); setPlacing(need) }}
                          />
                        ))}
                      </ul>
                    )}
                  </div>
                )
              })}
            </div>
            {answer.isError && (
              <p role="alert" className="text-red-600 dark:text-red-400 text-sm mt-2">{answer.error.message}</p>
            )}
            {canWrite && (
              <button
                onClick={() => setSheet({})}
                className="min-h-11 mt-2 px-1 text-green-700 dark:text-green-400 font-medium"
              >
                + {t('checklist.add_need')}
              </button>
            )}
          </section>
        </>
      ) : (
        <section>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{t('checklist.setup_title')}</h1>
          <p className="text-gray-600 dark:text-gray-300 mt-2 mb-4">
            {t(canWrite ? 'checklist.setup_intro' : 'checklist.setup_read_only')}
          </p>
          {canWrite && householdForm}
        </section>
      )}

      <ExpirySection
        id="expired" color="red" entries={expired} products={products}
        heading={t('dashboard.expired_heading', { count: expired.length })}
      />
      <ExpirySection
        id="expiring" color="yellow" entries={expiring} products={products}
        heading={t('dashboard.expiring_heading', { count: expiring.length })}
      />

      {isEditingHousehold && (
        <BottomSheet title={t('checklist.household')} onClose={() => setIsEditingHousehold(false)}>
          <p className="text-gray-600 dark:text-gray-300 mb-4">{t('checklist.household_intro')}</p>
          {householdForm}
        </BottomSheet>
      )}
      {placing && (
        <BottomSheet title={t('checklist.place_title', { name: placing.name })} onClose={() => setPlacing(null)}>
          {move.error && <p role="alert" className={`${errorClass} mb-4`}>{move.error.message}</p>}
          <PlacePicker
            value={placing.location ?? null}
            onChange={(location) => move.mutate([{ id: placing.id, location }], { onSuccess: () => setPlacing(null) })}
          />
        </BottomSheet>
      )}
      {isSettingEnergy && <EnergySheet needs={foodWithoutEnergy} onClose={() => setIsSettingEnergy(false)} />}
      {sheet && <NeedSheet need={sheet.need} onClose={() => setSheet(null)} />}
    </div>
  )
}
