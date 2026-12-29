import React from 'react';
import { AlertTriangle, Clock, ShoppingBag } from 'lucide-react';
import type { Product, StockEntry } from '../types/inventory';
import { getExpiryDetails } from '../utils/expiryUtils';
import { amountOf } from '../types/inventory';

interface UrgentAlertBannerProps {
  products: Product[];
  stockEntries: StockEntry[];
  onSelectFilter: (filter: string) => void;
  onOpenShoppingList: () => void;
}

export const UrgentAlertBanner: React.FC<UrgentAlertBannerProps> = ({
  products,
  stockEntries,
  onOpenShoppingList
}) => {
  const expiredEntries = stockEntries.filter(s => {
    if (s.expiryStatus === 'EXPIRED') return true;
    if (s.expiryDate && getExpiryDetails(s.expiryDate).status === 'EXPIRED') return true;
    return false;
  });

  const expiringEntries = stockEntries.filter(s => {
    if (s.expiryStatus === 'EXPIRED') return false;
    if (s.expiryStatus === 'APPROACHING') return true;
    if (s.expiryDate) {
      const details = getExpiryDetails(s.expiryDate);
      return details.status === 'APPROACHING';
    }
    return false;
  });

  const criticalLowProducts = products.filter(p => {
    if (p.targetQuantity <= 0) return false;
    const pStock = stockEntries
      .filter(s => String(s.productId) === String(p.id))
      .reduce((acc, s) => acc + amountOf(s), 0);
    const current = p.currentStock ?? pStock;
    return current < p.targetQuantity / 4;
  });

  const totalUrgentIssues = expiredEntries.length + expiringEntries.length + criticalLowProducts.length;

  if (totalUrgentIssues === 0) {
    return null; // Clean slate!
  }

  const hasExpiredOrCritical = expiredEntries.length > 0 || criticalLowProducts.length > 0;

  return (
    <div
      style={{
        background: hasExpiredOrCritical
          ? 'rgba(239, 68, 68, 0.08)'
          : 'rgba(245, 158, 11, 0.08)',
        border: `1px solid ${hasExpiredOrCritical ? 'rgba(239, 68, 68, 0.25)' : 'rgba(245, 158, 11, 0.25)'}`,
        borderRadius: '12px',
        padding: '10px 14px',
        marginBottom: '16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        backdropFilter: 'blur(8px)'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', overflow: 'hidden' }}>
        {hasExpiredOrCritical ? (
          <AlertTriangle size={18} color="var(--accent-red)" style={{ flexShrink: 0 }} />
        ) : (
          <Clock size={18} color="var(--accent-amber)" style={{ flexShrink: 0 }} />
        )}

        <div style={{ fontSize: '0.82rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          <strong style={{ color: hasExpiredOrCritical ? '#f87171' : '#fbbf24', marginRight: '6px' }}>
            {hasExpiredOrCritical ? 'Vault Attention Needed:' : 'Upcoming Expiries:'}
          </strong>
          <span style={{ color: 'var(--color-text-muted)' }}>
            {[
              expiredEntries.length > 0 && `${expiredEntries.length} expired`,
              criticalLowProducts.length > 0 && `${criticalLowProducts.length} low stock`,
              expiringEntries.length > 0 && `${expiringEntries.length} expiring soon`
            ]
              .filter(Boolean)
              .join(' • ')}
          </span>
        </div>
      </div>

      <button
        type="button"
        className="btn btn-primary btn-sm"
        onClick={onOpenShoppingList}
        style={{
          padding: '4px 10px',
          fontSize: '0.75rem',
          borderRadius: '14px',
          background: 'linear-gradient(135deg, var(--accent-emerald), #059669)',
          border: 'none',
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          gap: '4px'
        }}
      >
        <ShoppingBag size={12} /> Restock Plan
      </button>
    </div>
  );
};
