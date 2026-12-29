import { useEffect } from 'react'
import { Outlet } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import Navbar from './Navbar'
import BottomTabBar from './BottomTabBar'
import Toast from '../ui/Toast'
import { makeProductsQueryFn, makeProductStockQueryFn } from '../../hooks/useProducts'
import { makeHouseholdQueryFn } from '../../hooks/useHousehold'
import { makePlacesQueryFn } from '../../hooks/usePlaces'
import { useAuth } from '../../context/useAuth'
import { useSync } from '../../context/useSync'
import { refreshPush } from '../../push/push'
import { saveQueryCache } from '../../offline/queryPersister'
import type { Product } from '../../types'

export default function Layout() {
  const { t, i18n } = useTranslation()
  const qc = useQueryClient()
  const username = useAuth().user?.username
  const {
    setPrefetching, conflicts, clearConflicts, rejectedCount, clearRejected, isForbidden, clearForbidden, pendingCount,
  } = useSync()

  useEffect(() => {
    setPrefetching(true)
    void qc.prefetchQuery({ queryKey: ['household'], queryFn: makeHouseholdQueryFn(qc) })
    void qc.prefetchQuery({ queryKey: ['places'], queryFn: makePlacesQueryFn(qc) })
    qc.prefetchQuery({
      queryKey: ['products', null],
      queryFn: makeProductsQueryFn(undefined, qc),
    }).then(() => {
      const products = qc.getQueryData<Product[]>(['products', null]) ?? []
      return Promise.all(
        products.map((p) =>
          qc.prefetchQuery({
            queryKey: ['products', p.id, 'stock'],
            queryFn: makeProductStockQueryFn(p.id, qc),
          })
        )
      )
    }).finally(() => {
      setPrefetching(false)
      saveQueryCache()
    })
  }, [qc, setPrefetching])

  useEffect(() => {
    if (username === undefined) return
    refreshPush(i18n.language).catch((e: unknown) => console.warn('[push] could not refresh', e))
  }, [i18n.language, username])

  // Persist the query cache whenever the app is backgrounded (e.g. user switches apps
  // on mobile). TanStack Query background refetches keep the in-memory cache fresh but
  // do not trigger saveQueryCache(), so without this the Dexie snapshot can be stale.
  useEffect(() => {
    const save = () => {
      if (document.visibilityState === 'hidden') void saveQueryCache()
    }
    document.addEventListener('visibilitychange', save)
    return () => document.removeEventListener('visibilitychange', save)
  }, [])

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100">
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 py-6 pb-20 sm:pb-6 print:p-0">
        <Outlet />
      </main>
      <BottomTabBar />
      {conflicts.length > 0 && (
        <Toast
          message={t('sync.conflict', { count: conflicts.length })}
          actionLabel={t('common.confirm')}
          onAction={clearConflicts}
          onDismiss={clearConflicts}
          duration={8000}
        />
      )}
      {rejectedCount > 0 && (
        <Toast
          message={t('sync.rejected', { count: rejectedCount })}
          actionLabel={t('common.confirm')}
          onAction={clearRejected}
          onDismiss={clearRejected}
          duration={30_000}
        />
      )}
      {isForbidden && (
        <Toast
          message={t('sync.forbidden', { count: pendingCount })}
          actionLabel={t('common.confirm')}
          onAction={clearForbidden}
          onDismiss={clearForbidden}
          duration={30_000}
        />
      )}
    </div>
  )
}
