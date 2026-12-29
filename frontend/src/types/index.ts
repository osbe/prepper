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
  /** Missing in data that version 0.32 or older has saved on the device */
  checkEveryMonths?: number
  /** Missing in data that version 0.36 or older has saved on the device */
  kcalPerPersonDay?: number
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
  /** Usual energy of 100 g, or 100 ml for LITERS. Missing if nobody has said */
  kcalPer100?: number | null
  /** Where something with tracking CHECK is kept. An amount has a place on each stock entry instead */
  location?: string | null
}

export interface StockEntry {
  id: number
  productId: number
  /** Amount in one package */
  quantity: number
  /** Number of packages. Missing in data that version 0.30 or older has saved on the device */
  count?: number
  /** Only here: the count that the server last gave, before the queued changes */
  serverCount?: number
  subType: string | null
  purchasedDate: string | null
  expiryDate: string | null
  location: string | null
  notes: string | null
  expiryStatus: 'APPROACHING' | 'EXPIRED' | null
  /** When someone last saw that it is still there */
  checkedOn?: string | null
  /** From the package. Missing means as usual for the product */
  kcalPer100?: number | null
}

export interface ProductPayload {
  name: string
  category: Category
  unit: Unit
  targetQuantity: number
  notes?: string | null
  kcalPer100?: number | null
  /** The server keeps these three as they are when an update leaves them out. */
  area?: Area
  tracking?: Tracking
  followsHousehold?: boolean
}

export const NO_EXPIRY_DATE = '9999-12-31'

export interface Place {
  id: number
  name: string
  /** For a box: the name of the place it stands in */
  inside?: string | null
}

/** Something the household has bought, maybe used up since */
export interface KnownItem {
  productId: number
  name: string
  quantity: number
  kcalPer100?: number | null
}

export interface StockEntryPayload {
  quantity: number
  count?: number
  /** Lets the server recognise a request that is sent again */
  operationId?: string
  subType?: string | null
  purchasedDate?: string | null
  expiryDate?: string | null
  location?: string | null
  notes?: string | null
  kcalPer100?: number | null
}
