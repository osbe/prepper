export type Category =
  | 'WATER'
  | 'PRESERVED_FOOD'
  | 'DRY_GOODS'
  | 'FREEZE_DRIED'
  | 'STAPLES'
  | 'MEDICINE'
  | 'FUEL'
  | 'OTHER'

export type Unit = 'LITERS' | 'KG' | 'CANS' | 'PIECES' | 'GRAMS'


export const CATEGORIES: Category[] = [
  'WATER',
  'PRESERVED_FOOD',
  'DRY_GOODS',
  'FREEZE_DRIED',
  'STAPLES',
  'MEDICINE',
  'FUEL',
  'OTHER',
]

export const FOOD_CATEGORIES: Category[] = [
  'PRESERVED_FOOD',
  'DRY_GOODS',
  'FREEZE_DRIED',
  'STAPLES',
]

export const UNITS: Unit[] = ['LITERS', 'KG', 'CANS', 'PIECES', 'GRAMS']

export type Area = 'WATER' | 'FOOD' | 'HEAT' | 'LIGHT' | 'INFORMATION' | 'HEALTH' | 'PAPERS' | 'OTHER'

export const AREAS: Area[] = ['WATER', 'FOOD', 'HEAT', 'LIGHT', 'INFORMATION', 'HEALTH', 'PAPERS', 'OTHER']

/** AMOUNT is compared with a target. CHECK is something one has or lacks, such as a radio. */
export type Tracking = 'AMOUNT' | 'CHECK'

export type Answer = 'HAVE' | 'MISSING' | 'NOT_NEEDED'

export interface Household {
  people: number
  days: number
}

export interface Product {
  id: number
  name: string
  category: Category
  unit: Unit
  targetQuantity: number
  currentStock: number
  notes: string | null
  // Missing in data that version 0.29 or older has saved on the device
  area?: Area
  tracking?: Tracking
  answer?: Answer | null
  followsHousehold?: boolean
}

export interface StockEntry {
  id: number
  productId: number
  quantity: number
  subType: string | null
  purchasedDate: string | null
  expiryDate: string | null
  location: string | null
  notes: string | null
  expiryStatus: 'APPROACHING' | 'EXPIRED' | null
}

export interface ProductPayload {
  name: string
  category: Category
  unit: Unit
  targetQuantity: number
  notes?: string | null
  /** The server keeps these three as they are when an update leaves them out. */
  area?: Area
  tracking?: Tracking
  followsHousehold?: boolean
}

export const NO_EXPIRY_DATE = '9999-12-31'

export interface StockEntryPayload {
  quantity: number
  subType?: string | null
  purchasedDate?: string | null
  expiryDate?: string | null
  location?: string | null
  notes?: string | null
}
