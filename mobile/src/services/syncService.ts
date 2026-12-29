import { db, getStoredSetting, DEFAULT_SERVER_URL } from '../db/database';
import { prepperApi, type ApiConfig, ApiError } from '../api/prepperApi';
import type {
  Product,
  ProductRequest,
  StockEntry,
  StockEntryRequest,
  SyncAction
} from '../types/inventory';
import { normalizeLocation, LOCATION_SEPARATOR } from '../utils/locationUtils';
import { amountOf } from '../types/inventory';

export interface SyncStatusState {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  lastSyncedAt?: string;
  errorCount: number;
  lastError?: string;
  isServerReachable: boolean;
}

type SyncListener = (status: SyncStatusState) => void;
const listeners: Set<SyncListener> = new Set();

let isSyncInProgress = false;
let isServerReachable = typeof navigator !== 'undefined' ? navigator.onLine : true;

export function setServerReachable(reachable: boolean): void {
  if (isServerReachable !== reachable) {
    isServerReachable = reachable;
    notifyListeners();
  }
}

export function isNetworkError(err: any): boolean {
  if (!err) return false;
  if (err instanceof TypeError) return true;
  if (err.name === 'TypeError' || err.name === 'AbortError') return true;
  if (
    typeof err.message === 'string' &&
    (err.message.toLowerCase().includes('failed to fetch') ||
      err.message.toLowerCase().includes('networkerror') ||
      err.message.toLowerCase().includes('network error') ||
      err.message.toLowerCase().includes('econnrefused') ||
      err.message.toLowerCase().includes('load failed'))
  ) {
    return true;
  }
  if (err instanceof ApiError && (err.status >= 502 || err.status === 0)) {
    return true;
  }
  return false;
}

export async function checkServerHealth(config: ApiConfig): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    setServerReachable(false);
    return false;
  }
  const healthy = await prepperApi.checkHealth(config.baseUrl);
  setServerReachable(healthy);
  return healthy;
}

export function subscribeSyncStatus(listener: SyncListener): () => void {
  listeners.add(listener);
  notifyListeners();
  return () => listeners.delete(listener);
}

async function getSyncState(): Promise<SyncStatusState> {
  const pendingCount = await db.syncQueue
    .where('status')
    .anyOf('pending', 'syncing')
    .count();
  const errorCount = await db.syncQueue.where('status').equals('error').count();
  const lastErrorAction = await db.syncQueue.where('status').equals('error').first();
  const lastSyncedAt = await getStoredSetting<string | undefined>('lastSyncedAt', undefined);
  const isOnline = (typeof navigator !== 'undefined' ? navigator.onLine : true) && isServerReachable;

  return {
    isOnline,
    isSyncing: isSyncInProgress,
    pendingCount,
    lastSyncedAt,
    errorCount,
    lastError: lastErrorAction?.errorMessage,
    isServerReachable
  };
}

let lastNotifiedStateJson = '';

async function notifyListeners() {
  const state = await getSyncState();
  const json = JSON.stringify(state);
  if (json === lastNotifiedStateJson) return;
  lastNotifiedStateJson = json;
  listeners.forEach(l => l(state));
}

if (typeof window !== 'undefined') {
  window.addEventListener('offline', () => {
    setServerReachable(false);
  });
}

// Recalculate local currentStock for a product
export async function recalculateLocalStock(productId: number | string): Promise<number> {
  const entries = await db.stockEntries.where('productId').equals(productId).toArray();
  const sum = entries.reduce((acc, entry) => acc + amountOf(entry), 0);
  const product = await db.products.get(productId);
  if (product) {
    product.currentStock = sum;
    await db.products.put(product);
  }
  return sum;
}

// -------------------------------------------------------------
// Offline-First Mutations (Instant DB update + SyncQueue enqueue)
// -------------------------------------------------------------

export async function createProductOffline(request: ProductRequest, apiConfig?: ApiConfig): Promise<Product> {
  const tempId = `temp_p_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const product: Product = {
    id: tempId,
    name: request.name,
    category: request.category,
    unit: request.unit,
    targetQuantity: request.targetQuantity,
    currentStock: 0,
    notes: request.notes,
    isTemp: true
  };

  await db.products.put(product);

  await db.syncQueue.add({
    tempId,
    timestamp: Date.now(),
    type: 'CREATE_PRODUCT',
    payload: request,
    status: 'pending',
    retryCount: 0
  });

  notifyListeners();
  if (apiConfig) triggerSync(apiConfig);
  return product;
}

export async function updateProductOffline(id: number | string, request: ProductRequest, apiConfig?: ApiConfig): Promise<void> {
  const existing = await db.products.get(id);
  if (!existing) return;

  const updated: Product = {
    ...existing,
    name: request.name,
    category: request.category,
    unit: request.unit,
    targetQuantity: request.targetQuantity,
    notes: request.notes
  };

  await db.products.put(updated);

  await db.syncQueue.add({
    productId: id,
    timestamp: Date.now(),
    type: 'UPDATE_PRODUCT',
    payload: request,
    status: 'pending',
    retryCount: 0
  });

  notifyListeners();
  if (apiConfig) triggerSync(apiConfig);
}

export async function deleteProductOffline(id: number | string, apiConfig?: ApiConfig): Promise<void> {
  await db.products.delete(id);
  await db.stockEntries.where('productId').equals(id).delete();

  if (String(id).startsWith('temp_')) {
    const pending = await db.syncQueue.toArray();
    for (const action of pending) {
      if (action.tempId === id || String(action.productId) === String(id)) {
        if (action.id) await db.syncQueue.delete(action.id);
      }
    }
  } else {
    await db.syncQueue.add({
      productId: id,
      timestamp: Date.now(),
      type: 'DELETE_PRODUCT',
      payload: { id },
      status: 'pending',
      retryCount: 0
    });
  }

  notifyListeners();
  if (apiConfig) triggerSync(apiConfig);
}

export async function createStockEntryOffline(
  productId: number | string,
  request: StockEntryRequest,
  apiConfig?: ApiConfig
): Promise<StockEntry> {
  const tempId = `temp_s_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

  let expiryStatus: 'EXPIRED' | 'APPROACHING' | null = null;
  if (request.expiryDate) {
    const todayStr = new Date().toISOString().split('T')[0];
    const expDate = request.expiryDate;
    if (expDate < todayStr) {
      expiryStatus = 'EXPIRED';
    } else {
      const thirtyDaysLater = new Date();
      thirtyDaysLater.setDate(thirtyDaysLater.getDate() + 30);
      const thirtyDaysStr = thirtyDaysLater.toISOString().split('T')[0];
      if (expDate <= thirtyDaysStr) {
        expiryStatus = 'APPROACHING';
      }
    }
  }

  const stockEntry: StockEntry = {
    id: tempId,
    productId,
    quantity: request.quantity,
    subType: request.subType,
    purchasedDate: request.purchasedDate,
    expiryDate: request.expiryDate,
    location: request.location,
    notes: request.notes,
    expiryStatus,
    isTemp: true
  };

  await db.stockEntries.put(stockEntry);
  await recalculateLocalStock(productId);

  await db.syncQueue.add({
    tempId,
    productId,
    timestamp: Date.now(),
    type: 'CREATE_STOCK',
    payload: request,
    status: 'pending',
    retryCount: 0
  });

  notifyListeners();
  if (apiConfig) triggerSync(apiConfig);
  return stockEntry;
}

export async function updateStockEntryOffline(
  stockId: number | string,
  request: StockEntryRequest,
  apiConfig?: ApiConfig
): Promise<void> {
  const existing = await db.stockEntries.get(stockId);
  if (!existing) return;

  const updated: StockEntry = {
    ...existing,
    quantity: request.quantity,
    count: request.count ?? existing.count,
    subType: request.subType,
    purchasedDate: request.purchasedDate,
    expiryDate: request.expiryDate,
    location: request.location,
    notes: request.notes
  };

  await db.stockEntries.put(updated);
  await recalculateLocalStock(existing.productId);

  await db.syncQueue.add({
    stockId,
    productId: existing.productId,
    timestamp: Date.now(),
    type: 'UPDATE_STOCK',
    payload: request,
    status: 'pending',
    retryCount: 0
  });

  notifyListeners();
  if (apiConfig) triggerSync(apiConfig);
}

export async function bulkUpdateLocationOffline(
  oldLocationPath: string,
  newLocationPath: string,
  apiConfig?: ApiConfig
): Promise<number> {
  const normOld = normalizeLocation(oldLocationPath);
  const normNew = normalizeLocation(newLocationPath);

  if (!normOld || normOld === normNew) return 0;

  const allEntries = await db.stockEntries.toArray();
  const sep = LOCATION_SEPARATOR;
  let updatedCount = 0;

  for (const entry of allEntries) {
    if (!entry.location) continue;
    const normLoc = normalizeLocation(entry.location);

    if (normLoc === normOld || normLoc.startsWith(normOld + sep)) {
      const suffix = normLoc === normOld ? '' : normLoc.slice(normOld.length);
      const updatedLoc = normNew ? (normNew + suffix) : suffix.trim().replace(/^ \/ /, '');

      const request: StockEntryRequest = {
        quantity: entry.quantity,
        subType: entry.subType,
        purchasedDate: entry.purchasedDate,
        expiryDate: entry.expiryDate,
        location: updatedLoc || undefined,
        notes: entry.notes
      };

      entry.location = updatedLoc || undefined;
      await db.stockEntries.put(entry);

      await db.syncQueue.add({
        stockId: entry.id,
        productId: entry.productId,
        timestamp: Date.now(),
        type: 'UPDATE_STOCK',
        payload: request,
        status: 'pending',
        retryCount: 0
      });

      updatedCount++;
    }
  }

  if (updatedCount > 0) {
    notifyListeners();
    if (apiConfig) triggerSync(apiConfig);
  }

  return updatedCount;
}

export async function patchStockQuantityOffline(
  stockId: number | string,
  newQuantity: number,
  apiConfig?: ApiConfig
): Promise<void> {
  const entry = await db.stockEntries.get(stockId);
  if (!entry) return;

  if (newQuantity <= 0) {
    await deleteStockEntryOffline(stockId, apiConfig);
    return;
  }

  entry.quantity = newQuantity;
  await db.stockEntries.put(entry);
  await recalculateLocalStock(entry.productId);

  await db.syncQueue.add({
    stockId,
    productId: entry.productId,
    timestamp: Date.now(),
    type: 'PATCH_STOCK',
    payload: { quantity: newQuantity },
    status: 'pending',
    retryCount: 0
  });

  notifyListeners();
  if (apiConfig) triggerSync(apiConfig);
}

export async function deleteStockEntryOffline(stockId: number | string, apiConfig?: ApiConfig): Promise<void> {
  const entry = await db.stockEntries.get(stockId);
  const productId = entry?.productId;

  await db.stockEntries.delete(stockId);
  if (productId) {
    await recalculateLocalStock(productId);
  }

  if (String(stockId).startsWith('temp_')) {
    const pending = await db.syncQueue.toArray();
    for (const action of pending) {
      if (action.tempId === stockId || String(action.stockId) === String(stockId)) {
        if (action.id) await db.syncQueue.delete(action.id);
      }
    }
  } else {
    await db.syncQueue.add({
      stockId,
      productId,
      timestamp: Date.now(),
      type: 'DELETE_STOCK',
      payload: { id: stockId },
      status: 'pending',
      retryCount: 0
    });
  }

  notifyListeners();
  if (apiConfig) triggerSync(apiConfig);
}

export async function consumeStockOffline(
  stockId: number | string,
  amountToConsume: number,
  apiConfig?: ApiConfig
): Promise<void> {
  const entry = await db.stockEntries.get(stockId);
  if (!entry) return;

  const newQty = Math.max(0, amountOf(entry) - amountToConsume);
  if (newQty === 0) {
    await deleteStockEntryOffline(stockId, apiConfig);
  } else if ((entry.count ?? 1) > 1) {
    // This app takes amounts, not packages, so what is left becomes one entry with the whole amount
    const { subType, purchasedDate, expiryDate, location, notes } = entry;
    await updateStockEntryOffline(
      stockId,
      { quantity: newQty, count: 1, subType, purchasedDate, expiryDate, location, notes },
      apiConfig
    );
  } else {
    await patchStockQuantityOffline(stockId, newQty, apiConfig);
  }
}

// -------------------------------------------------------------
// Full Sync Queue Flush & Refresh Engine
// -------------------------------------------------------------

export async function triggerSync(config: ApiConfig, _forceRefresh: boolean = false): Promise<void> {
  if (isSyncInProgress) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    setServerReachable(false);
    return;
  }

  isSyncInProgress = true;
  notifyListeners();

  try {
    const syncingItems = await db.syncQueue.where('status').equals('syncing').toArray();
    for (const item of syncingItems) {
      item.status = 'pending';
      await db.syncQueue.put(item);
    }

    const healthy = await prepperApi.checkHealth(config.baseUrl);
    setServerReachable(healthy);

    if (!healthy) {
      console.warn('Server health check failed, skipping sync flush.');
      isSyncInProgress = false;
      notifyListeners();
      return;
    }

    const pendingActions = await db.syncQueue
      .where('status')
      .anyOf('pending', 'error')
      .sortBy('timestamp');

    for (const actionRef of pendingActions) {
      if (!actionRef.id) continue;
      const action = await db.syncQueue.get(actionRef.id);
      if (!action) continue;

      try {
        action.status = 'syncing';
        await db.syncQueue.put(action);

        await processSingleAction(action, config);

        if (action.id) {
          await db.syncQueue.delete(action.id);
        }
      } catch (err: any) {
        console.error('Error processing sync action:', action, err);

        if (isNetworkError(err)) {
          setServerReachable(false);
          action.status = 'pending';
          await db.syncQueue.put(action);
          break;
        }

        if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
          action.status = 'error';
          action.errorMessage = err.message || 'Validation/Authorization Error';
          await db.syncQueue.put(action);
          if (err.status === 401 || err.status === 403) break;
        } else {
          action.status = 'error';
          action.errorMessage = err.message || 'Sync operation failed';
          action.retryCount = (action.retryCount || 0) + 1;
          await db.syncQueue.put(action);
        }
      }
    }

    try {
      await fetchAndCacheRemoteState(config);
      setServerReachable(true);
      const nowStr = new Date().toLocaleTimeString();
      await db.settings.put({ key: 'lastSyncedAt', value: nowStr });
    } catch (err) {
      console.error('Failed sync execution:', err);
      if (isNetworkError(err)) {
        setServerReachable(false);
      }
    }
  } catch (err) {
    console.error('Failed sync execution:', err);
    if (isNetworkError(err)) {
      setServerReachable(false);
    }
  } finally {
    isSyncInProgress = false;
    notifyListeners();
  }
}

async function processSingleAction(action: SyncAction, config: ApiConfig): Promise<void> {
  switch (action.type) {
    case 'CREATE_PRODUCT': {
      const created = await prepperApi.createProduct(config, action.payload);
      if (action.tempId) {
        await replaceTempProductId(action.tempId, created.id, created);
      }
      break;
    }
    case 'UPDATE_PRODUCT': {
      if (action.productId && !String(action.productId).startsWith('temp_')) {
        await prepperApi.updateProduct(config, action.productId, action.payload);
      } else {
        throw new Error(`Cannot update temporary product ${action.productId} before creation on server`);
      }
      break;
    }
    case 'DELETE_PRODUCT': {
      if (action.productId && !String(action.productId).startsWith('temp_')) {
        await prepperApi.deleteProduct(config, action.productId);
      } else {
        throw new Error(`Cannot delete temporary product ${action.productId} before creation on server`);
      }
      break;
    }
    case 'CREATE_STOCK': {
      let productId = action.productId!;
      if (String(productId).startsWith('temp_')) {
        const prod = await db.products.get(productId);
        if (prod && !prod.isTemp) {
          productId = prod.id;
        } else if (!prod) {
          return;
        } else {
          throw new Error(`Cannot create stock for unresolved temporary product ${productId}`);
        }
      }
      const createdStock = await prepperApi.createStockEntry(config, productId, action.payload);
      if (action.tempId) {
        await replaceTempStockId(action.tempId, createdStock.id, createdStock);
      }
      break;
    }
    case 'UPDATE_STOCK': {
      if (action.stockId && !String(action.stockId).startsWith('temp_')) {
        await prepperApi.updateStockEntry(config, action.stockId, action.payload);
      } else {
        throw new Error(`Cannot update temporary stock entry ${action.stockId} before creation on server`);
      }
      break;
    }
    case 'PATCH_STOCK': {
      if (action.stockId && !String(action.stockId).startsWith('temp_')) {
        await prepperApi.patchStockEntry(config, action.stockId, action.payload);
      } else {
        throw new Error(`Cannot patch temporary stock entry ${action.stockId} before creation on server`);
      }
      break;
    }
    case 'DELETE_STOCK': {
      if (action.stockId && !String(action.stockId).startsWith('temp_')) {
        await prepperApi.deleteStockEntry(config, action.stockId);
      } else {
        throw new Error(`Cannot delete temporary stock entry ${action.stockId} before creation on server`);
      }
      break;
    }
    default:
      console.warn('Unknown sync action type:', action.type);
  }
}

async function replaceTempProductId(tempId: string, realId: number | string, updatedProduct: Product): Promise<void> {
  await db.products.delete(tempId);
  await db.products.put({ ...updatedProduct, isTemp: false });

  const stockEntries = await db.stockEntries.where('productId').equals(tempId).toArray();
  for (const entry of stockEntries) {
    entry.productId = realId;
    await db.stockEntries.put(entry);
  }

  const queueItems = await db.syncQueue.toArray();
  for (const item of queueItems) {
    if (String(item.productId) === String(tempId)) {
      item.productId = realId;
      await db.syncQueue.put(item);
    }
  }
}

async function replaceTempStockId(tempId: string, realId: number | string, updatedStock: StockEntry): Promise<void> {
  await db.stockEntries.delete(tempId);
  await db.stockEntries.put({ ...updatedStock, isTemp: false });

  const queueItems = await db.syncQueue.toArray();
  for (const item of queueItems) {
    if (String(item.stockId) === String(tempId)) {
      item.stockId = realId;
      await db.syncQueue.put(item);
    }
  }
}

export async function fetchAndCacheRemoteState(config: ApiConfig): Promise<void> {
  try {
    const remoteProducts = await prepperApi.getProducts(config);

    const tempProducts = await db.products.filter(p => !!p.isTemp).toArray();
    await db.products.clear();
    await db.products.bulkPut([...remoteProducts, ...tempProducts]);

    const allRemoteStock: StockEntry[] = [];
    for (const prod of remoteProducts) {
      try {
        const stocks = await prepperApi.getProductStock(config, prod.id);
        allRemoteStock.push(...stocks);
      } catch (err) {
        console.warn(`Could not fetch stock for product ${prod.id}:`, err);
      }
    }

    const tempStock = await db.stockEntries.filter(s => !!s.isTemp).toArray();
    await db.stockEntries.clear();
    await db.stockEntries.bulkPut([...allRemoteStock, ...tempStock]);

    const pendingActions = await db.syncQueue
      .where('status')
      .anyOf('pending', 'error', 'syncing')
      .sortBy('timestamp');

    for (const action of pendingActions) {
      try {
        if (action.type === 'UPDATE_PRODUCT' && action.productId) {
          const p = await db.products.get(action.productId);
          if (p) {
            await db.products.put({ ...p, ...action.payload });
          }
        } else if (action.type === 'DELETE_PRODUCT' && action.productId) {
          await db.products.delete(action.productId);
          await db.stockEntries.where('productId').equals(action.productId).delete();
        } else if (action.type === 'UPDATE_STOCK' && action.stockId) {
          const s = await db.stockEntries.get(action.stockId);
          if (s) {
            await db.stockEntries.put({ ...s, ...action.payload });
          }
        } else if (action.type === 'PATCH_STOCK' && action.stockId) {
          const s = await db.stockEntries.get(action.stockId);
          if (s) {
            await db.stockEntries.put({ ...s, quantity: action.payload.quantity });
          }
        } else if (action.type === 'DELETE_STOCK' && action.stockId) {
          await db.stockEntries.delete(action.stockId);
        }
      } catch (e) {
        console.warn('Error re-applying pending queue action to local cache:', e);
      }
    }

    for (const prod of remoteProducts) {
      await recalculateLocalStock(prod.id);
    }
  } catch (err) {
    console.error('Failed to fetch remote state from server:', err);
    throw err;
  }
}

export async function discardQueueAction(actionId: number): Promise<void> {
  const action = await db.syncQueue.get(actionId);
  if (!action) return;

  await db.syncQueue.delete(actionId);

  try {
    if (action.type === 'CREATE_PRODUCT' && action.tempId) {
      await db.products.delete(action.tempId);
      await db.stockEntries.where('productId').equals(action.tempId).delete();
      const queueItems = await db.syncQueue.toArray();
      for (const item of queueItems) {
        if (item.tempId === action.tempId || String(item.productId) === String(action.tempId)) {
          if (item.id) await db.syncQueue.delete(item.id);
        }
      }
    } else if (action.type === 'CREATE_STOCK' && action.tempId) {
      await db.stockEntries.delete(action.tempId);
      if (action.productId) {
        await recalculateLocalStock(action.productId);
      }
      const queueItems = await db.syncQueue.toArray();
      for (const item of queueItems) {
        if (item.tempId === action.tempId || String(item.stockId) === String(action.tempId)) {
          if (item.id) await db.syncQueue.delete(item.id);
        }
      }
    } else {
      const storedUrl = await getStoredSetting('serverUrl', DEFAULT_SERVER_URL);
      const storedUser = await getStoredSetting('username', 'admin');
      const storedPass = await getStoredSetting('password', 'admin');

      const isOnline = (typeof navigator !== 'undefined' ? navigator.onLine : true) && isServerReachable;
      if (isOnline) {
        try {
          await fetchAndCacheRemoteState({ baseUrl: storedUrl, username: storedUser, password: storedPass });
        } catch (e) {
          console.warn('Could not refresh remote state during action discard:', e);
        }
      }
    }
  } catch (err) {
    console.error('Error rolling back local state for discarded action:', err);
  } finally {
    notifyListeners();
  }
}

export async function clearErrorQueue(): Promise<void> {
  const errorActions = await db.syncQueue.where('status').equals('error').toArray();
  for (const action of errorActions) {
    if (action.id) {
      await discardQueueAction(action.id);
    }
  }
  notifyListeners();
}
