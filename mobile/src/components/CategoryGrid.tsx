import React from 'react';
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
import type { Category, Product, StockEntry } from '../types/inventory';
import { CATEGORY_MAP } from '../utils/categoryUtils';
import { amountOf } from '../types/inventory';

interface CategoryGridProps {
  products: Product[];
  stockEntries: StockEntry[];
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
}

interface DomainCategoryTile {
  categoryKey: Category;
  label: string;
  icon: any;
  color: string;
  glow: string;
}

export const CategoryGrid: React.FC<CategoryGridProps> = ({
  products,
  stockEntries,
  selectedCategory,
  onSelectCategory
}) => {
  const domainTiles: DomainCategoryTile[] = [
    {
      categoryKey: 'WATER',
      label: 'WATER',
      icon: Droplet,
      color: CATEGORY_MAP.WATER.color,
      glow: 'rgba(6, 182, 212, 0.3)'
    },
    {
      categoryKey: 'PRESERVED_FOOD',
      label: 'CAN FOOD',
      icon: Package,
      color: CATEGORY_MAP.PRESERVED_FOOD.color,
      glow: 'rgba(245, 158, 11, 0.3)'
    },
    {
      categoryKey: 'DRY_GOODS',
      label: 'DRY GOODS',
      icon: Wheat,
      color: CATEGORY_MAP.DRY_GOODS.color,
      glow: 'rgba(234, 179, 8, 0.3)'
    },
    {
      categoryKey: 'FREEZE_DRIED',
      label: 'FREEZE DRIED',
      icon: Snowflake,
      color: CATEGORY_MAP.FREEZE_DRIED.color,
      glow: 'rgba(56, 189, 248, 0.3)'
    },
    {
      categoryKey: 'MEDICINE',
      label: 'MEDICINE',
      icon: HeartPulse,
      color: CATEGORY_MAP.MEDICINE.color,
      glow: 'rgba(244, 63, 94, 0.3)'
    },
    {
      categoryKey: 'FUEL',
      label: 'FUEL',
      icon: Flame,
      color: CATEGORY_MAP.FUEL.color,
      glow: 'rgba(249, 115, 22, 0.3)'
    },
    {
      categoryKey: 'STAPLES',
      label: 'STAPLES',
      icon: Boxes,
      color: CATEGORY_MAP.STAPLES.color,
      glow: 'rgba(168, 85, 247, 0.3)'
    },
    {
      categoryKey: 'OTHER',
      label: 'OTHER',
      icon: Folder,
      color: CATEGORY_MAP.OTHER.color,
      glow: 'rgba(148, 163, 184, 0.3)'
    }
  ];

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: '10px',
        marginBottom: '20px'
      }}
    >
      {domainTiles.map(tile => {
        const Icon = tile.icon;
        const matchingProducts = products.filter(
          p => p.category === tile.categoryKey
        );
        const isSelected = selectedCategory === tile.categoryKey;

        let tileCurrent = 0;
        let tileTarget = 0;
        for (const p of matchingProducts) {
          tileTarget += p.targetQuantity || 0;
          const pStock = stockEntries
            .filter(s => String(s.productId) === String(p.id))
            .reduce((sum, s) => sum + amountOf(s), 0);
          tileCurrent += Math.min(
            p.targetQuantity || pStock,
            p.currentStock ?? pStock
          );
        }

        let tilePercent = 0;
        if (tileTarget > 0) {
          tilePercent = Math.min(100, Math.round((tileCurrent / tileTarget) * 100));
        } else if (matchingProducts.length > 0) {
          tilePercent = 100;
        }

        return (
          <button
            key={tile.categoryKey}
            type="button"
            onClick={() => {
              if (isSelected) {
                onSelectCategory('ALL');
              } else {
                onSelectCategory(tile.categoryKey);
              }
            }}
            style={{
              background: isSelected
                ? 'rgba(255, 255, 255, 0.1)'
                : 'rgba(22, 28, 36, 0.75)',
              border: `1px solid ${
                isSelected ? tile.color : 'rgba(255, 255, 255, 0.08)'
              }`,
              borderRadius: '16px',
              padding: '12px 4px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              boxShadow: isSelected ? `0 0 16px ${tile.glow}` : 'none',
              backdropFilter: 'blur(8px)'
            }}
            title={`Filter by ${tile.label} (${matchingProducts.length} item(s))`}
          >
            {/* Icon Container with Circular Progress Arc */}
            <div
              style={{
                position: 'relative',
                width: '40px',
                height: '40px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <svg width="40" height="40" viewBox="0 0 40 40">
                <circle
                  cx="20"
                  cy="20"
                  r="17"
                  stroke="rgba(255, 255, 255, 0.08)"
                  strokeWidth="3"
                  fill="none"
                />
                <circle
                  cx="20"
                  cy="20"
                  r="17"
                  stroke={tile.color}
                  strokeWidth="3"
                  fill="none"
                  strokeDasharray={2 * Math.PI * 17}
                  strokeDashoffset={
                    2 * Math.PI * 17 - (tilePercent / 100) * (2 * Math.PI * 17)
                  }
                  strokeLinecap="round"
                  transform="rotate(-90 20 20)"
                  style={{ transition: 'stroke-dashoffset 0.6s ease' }}
                />
              </svg>

              <div
                style={{
                  position: 'absolute',
                  color: isSelected ? tile.color : '#ffffff'
                }}
              >
                <Icon size={17} />
              </div>
            </div>

            <span
              style={{
                fontSize: '0.64rem',
                fontWeight: 800,
                letterSpacing: '0.04em',
                color: isSelected ? '#ffffff' : 'var(--color-text-muted)',
                textAlign: 'center',
                lineHeight: 1.1
              }}
            >
              {tile.label}
            </span>
          </button>
        );
      })}
    </div>
  );
};
