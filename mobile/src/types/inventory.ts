export type Category = 
  | 'WATER' 
  | 'PRESERVED_FOOD' 
  | 'DRY_GOODS' 
  | 'FREEZE_DRIED' 
  | 'MEDICINE' 
  | 'FUEL' 
  | 'STAPLES' 
  | 'OTHER';

export type Unit = 
  | 'LITERS' 
  | 'KG' 
  | 'CANS' 
  | 'PIECES' 
  | 'GRAMS';

export type Area =
  | 'WATER'
  | 'FOOD'
  | 'HEAT'
  | 'LIGHT'
  | 'INFORMATION'
  | 'HEALTH'
  | 'PAPERS'
  | 'OTHER';

export type Tracking = 'AMOUNT' | 'CHECK';

export type Answer = 'HAVE' | 'MISSING' | 'NOT_NEEDED';

export type ExpiryStatus = 'APPROACHING' | 'EXPIRED';

export interface CurrentUser {
  username: string;
  roles: string[];
  canWrite: boolean;
}

export interface ProductRequest {
  name: string;
  category: Category;
  unit: Unit;
  targetQuantity: number;
  notes?: string;
}

export interface Product {
  id: number | string; // Can be string for temp offline items e.g. "temp_123"
  name: string;
  category: Category;
  unit: Unit;
  targetQuantity: number;
  currentStock?: number;
  notes?: string;
  // Read only here: the checklist is in the web app, and a PUT without these keeps them
  area?: Area;
  tracking?: Tracking;
  answer?: Answer | null;
  followsHousehold?: boolean;
  location?: string;       // where a thing with tracking CHECK is kept
  isTemp?: boolean;
}

export interface StockEntryRequest {
  quantity: number;       // per package
  count?: number;         // left out: 1 on create, unchanged on update
  operationId?: string;   // lets the server recognise a repeated create
  subType?: string;
  purchasedDate?: string; // YYYY-MM-DD
  expiryDate: string;     // YYYY-MM-DD (required)
  location?: string;
  notes?: string;
}

export interface StockEntry {
  id: number | string; // Can be string for temp offline items
  productId: number | string;
  quantity: number;       // per package
  count?: number;         // number of packages
  subType?: string;
  purchasedDate?: string;
  expiryDate: string;
  location?: string;
  notes?: string;
  expiryStatus?: ExpiryStatus | null;
  checkedOn?: string;      // when someone last saw that it is still there
  isTemp?: boolean;
}

/** Everything in the entry, all packages together. */
export const amountOf = (entry: StockEntry) => (entry.quantity || 0) * (entry.count ?? 1);

export interface StockEntryPatch {
  quantity: number;
}

export type QueueActionType =
  | 'CREATE_PRODUCT'
  | 'UPDATE_PRODUCT'
  | 'DELETE_PRODUCT'
  | 'CREATE_STOCK'
  | 'UPDATE_STOCK'
  | 'PATCH_STOCK'
  | 'DELETE_STOCK'
  | 'RESTOCK_STOCK'
  | 'CONSUME_STOCK';

export interface SyncAction {
  id?: number; // Dexie auto-increment ID
  tempId?: string; // e.g. temp_171829182
  timestamp: number;
  type: QueueActionType;
  productId?: number | string;
  stockId?: number | string;
  payload: any;
  status: 'pending' | 'syncing' | 'error';
  errorMessage?: string;
  retryCount: number;
}

export interface AppSettings {
  serverUrl: string;
  username?: string;
  password?: string;
  autoSync: boolean;
  offlineMode: boolean; // Manual offline toggle for testing/force offline
  lastSyncedAt?: string;
}
