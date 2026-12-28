import type { Category } from '../types/inventory';
import {
  Droplet,
  Package,
  Wheat,
  Snowflake,
  HeartPulse,
  Flame,
  Boxes,
  Folder
} from 'lucide-react';

export interface CategoryInfo {
  label: string;
  icon: any;
  emoji: string;
  color: string;
  bg: string;
  border: string;
}

export const CATEGORY_MAP: Record<Category, CategoryInfo> = {
  WATER: {
    label: 'Water',
    icon: Droplet,
    emoji: '💧',
    color: '#06b6d4',
    bg: 'rgba(6, 182, 212, 0.15)',
    border: 'rgba(6, 182, 212, 0.35)'
  },
  PRESERVED_FOOD: {
    label: 'Preserved Food',
    icon: Package,
    emoji: '🥫',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.15)',
    border: 'rgba(245, 158, 11, 0.35)'
  },
  DRY_GOODS: {
    label: 'Dry Goods',
    icon: Wheat,
    emoji: '🌾',
    color: '#eab308',
    bg: 'rgba(234, 179, 8, 0.15)',
    border: 'rgba(234, 179, 8, 0.35)'
  },
  FREEZE_DRIED: {
    label: 'Freeze Dried',
    icon: Snowflake,
    emoji: '🧊',
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.15)',
    border: 'rgba(56, 189, 248, 0.35)'
  },
  MEDICINE: {
    label: 'Medicine',
    icon: HeartPulse,
    emoji: '🩹',
    color: '#f43f5e',
    bg: 'rgba(244, 63, 94, 0.15)',
    border: 'rgba(244, 63, 94, 0.35)'
  },
  FUEL: {
    label: 'Fuel',
    icon: Flame,
    emoji: '⛽',
    color: '#f97316',
    bg: 'rgba(249, 115, 22, 0.15)',
    border: 'rgba(249, 115, 22, 0.35)'
  },
  STAPLES: {
    label: 'Staples',
    icon: Boxes,
    emoji: '📦',
    color: '#a855f7',
    bg: 'rgba(168, 85, 247, 0.15)',
    border: 'rgba(168, 85, 247, 0.35)'
  },
  OTHER: {
    label: 'Other',
    icon: Folder,
    emoji: '📁',
    color: '#94a3b8',
    bg: 'rgba(148, 163, 184, 0.15)',
    border: 'rgba(148, 163, 184, 0.35)'
  }
};

export function getCategoryInfo(category: Category): CategoryInfo {
  return CATEGORY_MAP[category] || CATEGORY_MAP.OTHER;
}
