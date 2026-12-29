import { NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useCanWrite } from '../../context/useAuth'
import { AddIcon, CrisisIcon, HomeIcon, PlacesIcon, SuppliesIcon } from '../ui/icons'

const tabClass = ({ isActive }: { isActive: boolean }): string =>
  `flex flex-col items-center justify-center gap-0.5 flex-1 py-2 text-xs font-medium transition-colors ${
    isActive ? 'text-green-600 dark:text-green-400' : 'text-gray-500 dark:text-gray-400 active:text-gray-700 dark:active:text-gray-200'
  }`

export default function BottomTabBar() {
  const { t } = useTranslation()
  const canWrite = useCanWrite()

  return (
    <nav className="print:hidden sm:hidden fixed bottom-0 left-0 right-0 z-40 flex bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700 pb-[env(safe-area-inset-bottom)]">
      <NavLink to="/" end className={tabClass}>
        <HomeIcon />
        <span>{t('nav.dashboard')}</span>
      </NavLink>
      <NavLink to="/supplies" className={tabClass}>
        <SuppliesIcon />
        <span>{t('nav.supplies')}</span>
      </NavLink>
      {canWrite && (
        <NavLink to="/add" className={tabClass}>
          <AddIcon />
          <span>{t('nav.add')}</span>
        </NavLink>
      )}
      <NavLink to="/places" className={tabClass}>
        <PlacesIcon />
        <span>{t('nav.places')}</span>
      </NavLink>
      <NavLink to="/crisis" className={tabClass}>
        <CrisisIcon />
        <span>{t('nav.crisis')}</span>
      </NavLink>
    </nav>
  )
}
