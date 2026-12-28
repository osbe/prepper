import Dexie, { type Table } from 'dexie';
import type { Product, StockEntry, SyncAction } from '../types/inventory';

export interface SettingItem {
  key: string;
  value: any;
}

export class PrepperDatabase extends Dexie {
  products!: Table<Product, number | string>;
  stockEntries!: Table<StockEntry, number | string>;
  syncQueue!: Table<SyncAction, number>;
  settings!: Table<SettingItem, string>;

  constructor() {
    super('PrepperVaultDB');

    this.version(1).stores({
      products: 'id, name, category, unit',
      stockEntries: 'id, productId, expiryDate, expiryStatus, location',
      syncQueue: '++id, timestamp, status, type',
      settings: 'key'
    });
  }
}

export const db = new PrepperDatabase();

// Default Settings helper
export const DEFAULT_SERVER_URL = 'http://127.0.0.1:8080';

export async function getStoredSetting<T>(key: string, defaultValue: T): Promise<T> {
  try {
    const item = await db.settings.get(key);
    return item ? (item.value as T) : defaultValue;
  } catch (e) {
    console.error(`Error reading setting ${key}:`, e);
    return defaultValue;
  }
}

export async function setStoredSetting<T>(key: string, value: T): Promise<void> {
  await db.settings.put({ key, value });
}
