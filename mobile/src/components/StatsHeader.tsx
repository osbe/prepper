import React from 'react';
import { Package, AlertCircle, Clock, AlertTriangle } from 'lucide-react';
import type { Product, StockEntry } from '../types/inventory';

interface StatsHeaderProps {
  products: Product[];
  stockEntries: StockEntry[];
  activeFilter: string;
  onSelectFilter: (filter: string) => void;
}

export const StatsHeader: React.FC<StatsHeaderProps> = ({
  products,
  stockEntries,
  activeFilter,
  onSelectFilter
}) => {
  const totalProducts = products.length;

  const lowStockProducts = products.filter(p => {
    if (p.targetQuantity <= 0) return false;
    const current = p.currentStock || 0;
    return current < p.targetQuantity / 4;
  });

  const expiredEntries = stockEntries.filter(s => s.expiryStatus === 'EXPIRED');
  const expiringEntries = stockEntries.filter(s => s.expiryStatus === 'APPROACHING');

  const filterItems = [
    {
      id: 'all',
      label: 'All Products',
      count: totalProducts,
      icon: Package,
      color: 'var(--primary-blue)',
      badgeBg: 'rgba(59, 130, 246, 0.15)',
      badgeColor: '#60a5fa'
    },
    {
      id: 'low',
      label: 'Low Stock',
      count: lowStockProducts.length,
      icon: AlertCircle,
      color: 'var(--accent-red)',
      badgeBg: 'rgba(239, 68, 68, 0.18)',
      badgeColor: '#f87171',
      isCritical: lowStockProducts.length > 0
    },
    {
      id: 'expiring',
      label: 'Expiring',
      count: expiringEntries.length,
      icon: Clock,
      color: 'var(--accent-amber)',
      badgeBg: 'rgba(245, 158, 11, 0.18)',
      badgeColor: '#fbbf24',
      isWarning: expiringEntries.length > 0
    },
    {
      id: 'expired',
      label: 'Expired',
      count: expiredEntries.length,
      icon: AlertTriangle,
      color: 'var(--accent-red)',
      badgeBg: 'rgba(239, 68, 68, 0.25)',
      badgeColor: '#ef4444',
      isCritical: expiredEntries.length > 0
    }
  ];

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        overflowX: 'auto',
        paddingBottom: '4px',
        marginBottom: '16px',
        scrollbarWidth: 'none'
      }}
    >
      {filterItems.map(item => {
        const Icon = item.icon;
        const isActive = activeFilter === item.id;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectFilter(item.id)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 14px',
              borderRadius: '24px',
              background: isActive
                ? 'linear-gradient(135deg, rgba(30, 41, 59, 0.9), rgba(15, 23, 42, 0.95))'
                : 'rgba(15, 23, 42, 0.5)',
              border: `1px solid ${
                isActive
                  ? item.color
                  : 'var(--border-subtle)'
              }`,
              color: isActive ? '#ffffff' : 'var(--color-text-muted)',
              cursor: 'pointer',
              fontSize: '0.82rem',
              fontWeight: isActive ? 700 : 500,
              whiteSpace: 'nowrap',
              transition: 'all 0.2s ease',
              boxShadow: isActive ? `0 0 14px ${item.color}33` : 'none',
              backdropFilter: 'blur(8px)'
            }}
          >
            <Icon size={15} color={isActive ? item.color : 'var(--color-text-dim)'} />
            <span>{item.label}</span>
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 800,
                padding: '1px 7px',
                borderRadius: '12px',
                background: isActive ? item.color : item.badgeBg,
                color: isActive ? '#ffffff' : item.badgeColor
              }}
            >
              {item.count}
            </span>
          </button>
        );
      })}
    </div>
  );
};
