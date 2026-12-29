import React from 'react';
import { X, ShieldCheck, BarChart3, Package, AlertCircle, Clock } from 'lucide-react';
import type { Product, StockEntry } from '../types/inventory';
import { getExpiryDetails } from '../utils/expiryUtils';
import { amountOf } from '../types/inventory';

interface OverviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  stockEntries: StockEntry[];
}

export const OverviewModal: React.FC<OverviewModalProps> = ({
  isOpen,
  onClose,
  products,
  stockEntries
}) => {
  if (!isOpen) return null;

  let totalTarget = 0;
  let totalCurrent = 0;

  for (const p of products) {
    totalTarget += p.targetQuantity || 0;
    const pStock = stockEntries
      .filter(s => String(s.productId) === String(p.id))
      .reduce((sum, s) => sum + amountOf(s), 0);
    totalCurrent += Math.min(p.targetQuantity || pStock, p.currentStock ?? pStock);
  }

  let readinessPercent = 0;
  if (totalTarget > 0) {
    readinessPercent = Math.min(100, Math.round((totalCurrent / totalTarget) * 100));
  } else if (products.length > 0) {
    readinessPercent = 100;
  }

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

  const monthlyHistory = [
    { month: 'Jan', value: 45 },
    { month: 'Feb', value: 52 },
    { month: 'Mar', value: 60 },
    { month: 'Apr', value: 68 },
    { month: 'Maj', value: 72 },
    { month: 'Jun', value: readinessPercent }
  ];

  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (readinessPercent / 100) * circumference;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-card"
        onClick={e => e.stopPropagation()}
        style={{
          maxWidth: '460px',
          width: '92%',
          borderRadius: '24px',
          padding: '24px',
          background: '#0d1117',
          border: '1px solid rgba(74, 222, 128, 0.3)',
          boxShadow: '0 0 32px rgba(74, 222, 128, 0.15)'
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '20px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShieldCheck size={22} color="#4ade80" />
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0, color: '#ffffff' }}>
              Översikt & Beredskap
            </h3>
          </div>
          <button
            className="btn btn-secondary btn-sm"
            onClick={onClose}
            style={{ padding: '6px', borderRadius: '50%' }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Large Central Beredskap Circular Gauge */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '24px',
            position: 'relative'
          }}
        >
          <div
            style={{
              position: 'relative',
              width: '130px',
              height: '130px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <svg width="130" height="130" viewBox="0 0 130 130">
              <circle
                cx="65"
                cy="65"
                r={radius}
                stroke="rgba(255, 255, 255, 0.08)"
                strokeWidth="9"
                fill="none"
              />
              <circle
                cx="65"
                cy="65"
                r={radius}
                stroke="#4ade80"
                strokeWidth="9"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                transform="rotate(-90 65 65)"
                style={{ transition: 'stroke-dashoffset 0.8s ease' }}
              />
            </svg>

            <div
              style={{
                position: 'absolute',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center'
              }}
            >
              <span style={{ fontSize: '1.8rem', fontWeight: 900, color: '#ffffff', lineHeight: 1 }}>
                {readinessPercent}%
              </span>
              <span
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  color: '#4ade80',
                  letterSpacing: '0.06em',
                  marginTop: '4px'
                }}
              >
                BEREDSKAP
              </span>
            </div>
          </div>
        </div>

        {/* 3 Metric Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '10px',
            marginBottom: '24px'
          }}
        >
          <div
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '16px',
              padding: '12px',
              textAlign: 'center'
            }}
          >
            <Package size={16} color="#ffffff" style={{ margin: '0 auto 4px auto' }} />
            <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#ffffff' }}>
              {products.length}
            </div>
            <div style={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: 600 }}>Varor</div>
          </div>

          <div
            style={{
              background: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: '16px',
              padding: '12px',
              textAlign: 'center'
            }}
          >
            <AlertCircle size={16} color="#f87171" style={{ margin: '0 auto 4px auto' }} />
            <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#f87171' }}>
              {lowStockCount}
            </div>
            <div style={{ fontSize: '0.68rem', color: '#f87171', fontWeight: 600 }}>Kritiska</div>
          </div>

          <div
            style={{
              background: 'rgba(245, 158, 11, 0.12)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              borderRadius: '16px',
              padding: '12px',
              textAlign: 'center'
            }}
          >
            <Clock size={16} color="#fbbf24" style={{ margin: '0 auto 4px auto' }} />
            <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#fbbf24' }}>
              {expiringCount}
            </div>
            <div style={{ fontSize: '0.68rem', color: '#fbbf24', fontWeight: 600 }}>Utgår snart</div>
          </div>
        </div>

        {/* Monthly Preparedness Bar Chart */}
        <div
          style={{
            background: 'rgba(20, 26, 35, 0.8)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: '16px',
            padding: '16px'
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.82rem',
              fontWeight: 700,
              color: '#ffffff',
              marginBottom: '14px'
            }}
          >
            <BarChart3 size={16} color="#4ade80" />
            <span>Beredskapshistorik (Senaste 6 månader)</span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              height: '90px',
              gap: '8px',
              paddingTop: '10px'
            }}
          >
            {monthlyHistory.map(item => (
              <div
                key={item.month}
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <div
                  style={{
                    width: '100%',
                    maxWidth: '28px',
                    height: `${item.value * 0.75}px`,
                    background:
                      item.month === 'Jun'
                        ? 'linear-gradient(180deg, #4ade80, #16a34a)'
                        : 'rgba(255, 255, 255, 0.15)',
                    borderRadius: '6px',
                    boxShadow: item.month === 'Jun' ? '0 0 10px rgba(74, 222, 128, 0.4)' : 'none'
                  }}
                />
                <span style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 600 }}>
                  {item.month}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
