import client from './client'
import type { KnownItem, StockEntry, StockEntryPayload } from '../types'

export const getExpiredStock = () =>
  client.get<StockEntry[]>('/stock/expired').then((r) => r.data)

export const getExpiringStock = (days = 30) =>
  client.get<StockEntry[]>('/stock/expiring', { params: { days } }).then((r) => r.data)

export const getKnownItems = () =>
  client.get<KnownItem[]>('/stock/known').then((r) => r.data)

export const changeStockEntryCount = (id: number, change: number, operationId: string) =>
  client.post(`/stock/${id}/count-changes`, { change, operationId })

export const checkStockEntry = (id: number, checkedOn: string) =>
  client.put<StockEntry>(`/stock/${id}/check`, { checkedOn }).then((r) => r.data)

export const moveStockEntry = (id: number, location: string | null) =>
  client.put<StockEntry>(`/stock/${id}/place`, { location }).then((r) => r.data)

/** Only for changes that version 0.30 or older has queued */
export const patchStockEntry = (id: number, quantity: number) =>
  client.patch<StockEntry>(`/stock/${id}`, { quantity }).then((r) => r.data)

export const putStockEntry = (id: number, payload: StockEntryPayload) =>
  client.put<StockEntry>(`/stock/${id}`, payload).then((r) => r.data)

export const deleteStockEntry = (id: number) =>
  client.delete(`/stock/${id}`)
