import React from 'react';
import { Package, AlertCircle, Clock } from 'lucide-react';
import type { Product, StockEntry } from '../types/inventory';
import { getExpiryDetails } from '../utils/expiryUtils';

interface BeredMetricsRowProps {
  products: Product[];
  stockEntries: StockEntry[];
  activeFilter: string;
  onSelectFilter: (filter: string) => void;
}

export const BeredMetricsRow: React.FC<BeredMetricsRowProps> = ({
  products,
  stockEntries,
  activeFilter,
  onSelectFilter
}) => {
  const totalItemsCount = products.length;

  const lowStockCount = products.filter(p => {
    if (p.targetQuantity <= 0) return false;
    const current = p.currentStock || 0;
    return current < p.targetQuantity / 4;
  }).length;

  const expiringCount = stockEntries.filter(s => {
    if (s.expiryStatus === 'APPROACHING' || s.expiryStatus === 'EXPIRED') return true;
    if (s.expiryDate) {
      const status = getExpiryDetails(s.expiryDate).status;
      return status === 'APPROACHING' || status === 'EXPIRED';
    }
    return false;
  }).length;

  const cards = [
    {
      id: 'all',
      count: totalItemsCount,
      label: 'Varor totalt',
      sublabel: 'I ditt förråd',
      icon: Package,
      color: '#ffffff',
      accentColor: 'rgba(255, 255, 255, 0.15)'
    },
    {
      id: 'low',
      count: lowStockCount,
      label: 'Kritiska',
      sublabel: 'Behöver fyllas på',
      icon: AlertCircle,
      color: '#f87171',
      accentColor: 'rgba(239, 68, 68, 0.2)'
    },
    {
      id: 'expiring',
      count: expiringCount,
      label: 'Utgår snart',
      sublabel: 'Inom 30 dagar',
      icon: Clock,
      color: '#fbbf24',
      accentColor: 'rgba(245, 158, 11, 0.2)'
    }
  ];

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: '10px',
        marginBottom: '20px'
      }}
    >
      {cards.map(card => {
        const Icon = card.icon;
        const isActive = activeFilter === card.id;

        return (
          <button
            key={card.id}
            type="button"
            onClick={() => onSelectFilter(card.id)}
            style={{
              background: isActive
                ? 'rgba(255, 255, 255, 0.1)'
                : 'rgba(20, 26, 35, 0.8)',
              border: `1px solid ${
                isActive ? card.color : 'rgba(255, 255, 255, 0.08)'
              }`,
              borderRadius: '18px',
              padding: '14px 10px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              boxShadow: isActive ? `0 0 16px ${card.accentColor}` : 'none',
              backdropFilter: 'blur(10px)'
            }}
          >
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '10px',
                background: card.accentColor,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: card.color
              }}
            >
              <Icon size={18} />
            </div>

            <div
              style={{
                fontSize: '1.4rem',
                fontWeight: 900,
                color: card.color,
                lineHeight: 1
              }}
            >
              {card.count}
            </div>

            <div
              style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                color: 'var(--color-text-muted)',
                textAlign: 'center'
              }}
            >
              {card.label}
            </div>
          </button>
        );
      })}
    </div>
  );
};
