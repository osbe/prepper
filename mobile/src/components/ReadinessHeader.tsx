import React from 'react';
import { Mountain, Compass } from 'lucide-react';
import type { Product, StockEntry } from '../types/inventory';
import { amountOf } from '../types/inventory';

interface ReadinessHeaderProps {
  products: Product[];
  stockEntries: StockEntry[];
}

export const ReadinessHeader: React.FC<ReadinessHeaderProps> = ({
  products,
  stockEntries
}) => {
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

  // SVG Ring properties
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (readinessPercent / 100) * circumference;

  return (
    <div
      style={{
        position: 'relative',
        borderRadius: '24px',
        padding: '24px',
        marginBottom: '20px',
        overflow: 'hidden',
        background: 'linear-gradient(135deg, rgba(22, 30, 42, 0.95), rgba(13, 18, 26, 0.98))',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        boxShadow: '0 12px 32px rgba(0, 0, 0, 0.4)'
      }}
    >
      {/* Background Graphic Accent */}
      <div
        style={{
          position: 'absolute',
          right: '-20px',
          top: '-20px',
          width: '200px',
          height: '200px',
          background: 'radial-gradient(circle, rgba(74, 222, 128, 0.12) 0%, rgba(0,0,0,0) 70%)',
          pointerEvents: 'none'
        }}
      />

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '16px',
          position: 'relative',
          zIndex: 1
        }}
      >
        {/* Left Column: Title & Subtitle */}
        <div style={{ flex: 1, minWidth: '220px' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.68rem',
              fontWeight: 800,
              letterSpacing: '0.1em',
              color: '#86efac',
              textTransform: 'uppercase',
              marginBottom: '10px'
            }}
          >
            <Mountain size={14} color="#86efac" />
            <span>BE PREPARED • LIVE FREER</span>
          </div>

          <h2
            style={{
              fontFamily: 'var(--font-heading)',
              fontSize: '1.75rem',
              fontWeight: 800,
              lineHeight: 1.2,
              color: '#ffffff',
              marginBottom: '6px',
              letterSpacing: '-0.02em'
            }}
          >
            Your readiness <br />
            <span
              style={{
                background: 'linear-gradient(135deg, #ffffff 40%, #94a3b8)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent'
              }}
            >
              today.
            </span>
          </h2>

          <p
            style={{
              fontSize: '0.82rem',
              color: '#94a3b8',
              margin: 0,
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <Compass size={13} color="#4ade80" />
            <span>Small steps. A more resilient tomorrow.</span>
          </p>
        </div>

        {/* Right Column: Circular Readiness Ring */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
            width: '100px',
            height: '100px'
          }}
        >
          <svg width="100" height="100" viewBox="0 0 100 100">
            {/* Background Circle Track */}
            <circle
              cx="50"
              cy="50"
              r={radius}
              stroke="rgba(255, 255, 255, 0.08)"
              strokeWidth="7"
              fill="none"
            />
            {/* Progress Arc */}
            <circle
              cx="50"
              cy="50"
              r={radius}
              stroke="url(#readinessGradient)"
              strokeWidth="7"
              fill="none"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              transform="rotate(-90 50 50)"
              style={{ transition: 'stroke-dashoffset 0.8s ease' }}
            />
            <defs>
              <linearGradient id="readinessGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#4ade80" />
                <stop offset="100%" stopColor="#06b6d4" />
              </linearGradient>
            </defs>
          </svg>

          <div
            style={{
              position: 'absolute',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <span
              style={{
                fontSize: '1.25rem',
                fontWeight: 900,
                color: '#ffffff',
                lineHeight: 1
              }}
            >
              {readinessPercent}%
            </span>
            <span
              style={{
                fontSize: '0.6rem',
                fontWeight: 800,
                color: '#4ade80',
                letterSpacing: '0.08em',
                marginTop: '2px'
              }}
            >
              READY
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
