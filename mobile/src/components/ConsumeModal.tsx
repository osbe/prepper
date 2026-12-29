import React, { useState, useEffect } from 'react';
import { X, Minus, AlertCircle, Calendar, MapPin } from 'lucide-react';
import type { Product, StockEntry } from '../types/inventory';
import { getExpiryDetails } from '../utils/expiryUtils';
import { amountOf } from '../types/inventory';

interface ConsumeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmConsume: (product: Product, amount: number, entry?: StockEntry) => Promise<void>;
  product: Product | null;
  targetEntry?: StockEntry | null;
  stockEntries?: StockEntry[];
}

export const ConsumeModal: React.FC<ConsumeModalProps> = ({
  isOpen,
  onClose,
  onConfirmConsume,
  product,
  targetEntry,
  stockEntries = []
}) => {
  const [amount, setAmount] = useState<number>(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setAmount(1);
    setError(null);
  }, [product, targetEntry, isOpen]);

  if (!isOpen || !product) return null;

  // Find the exact batch that will be drawn from first (FEFO sorting: oldest expiry date)
  const productBatches = stockEntries
    .filter(s => String(s.productId) === String(product.id))
    .sort((a, b) => (a.expiryDate || '').localeCompare(b.expiryDate || ''));

  const activeBatch = targetEntry || (productBatches.length > 0 ? productBatches[0] : null);

  const maxAvailable = targetEntry
    ? amountOf(targetEntry)
    : product.currentStock ?? productBatches.reduce((acc, s) => acc + amountOf(s), 0);

  const remainingAfter = Math.max(0, maxAvailable - amount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (amount <= 0) {
      setError('Consume amount must be greater than 0.');
      return;
    }
    if (amount > maxAvailable) {
      setError(`Cannot consume ${amount} ${product.unit.toLowerCase()}. Only ${maxAvailable} available.`);
      return;
    }

    setSubmitting(true);
    try {
      await onConfirmConsume(product, amount, targetEntry || undefined);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to consume stock');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: '540px' }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Minus size={22} color="var(--accent-red)" />
            <div>
              <h2 className="modal-title">Consume Stock</h2>
              <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                {product.name}
              </span>
            </div>
          </div>
          <button className="close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {error && (
          <div
            style={{
              background: 'rgba(239, 68, 68, 0.15)',
              border: '1px solid rgba(239, 68, 68, 0.4)',
              color: 'var(--accent-red)',
              borderRadius: 'var(--radius-md)',
              padding: '10px 14px',
              fontSize: '0.85rem'
            }}
          >
            {error}
          </div>
        )}

        {/* FEFO Batch Preview Card */}
        {activeBatch ? (
          <div
            style={{
              background: 'var(--bg-input)',
              border: '1px solid var(--border-glow)',
              borderRadius: 'var(--radius-md)',
              padding: '12px 14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--primary-blue)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                {targetEntry ? 'Selected Batch' : 'First Expired First Out (FEFO) Target Batch'}
              </span>
              {activeBatch.expiryDate && (
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '4px',
                    background: getExpiryDetails(activeBatch.expiryDate).status === 'EXPIRED'
                      ? 'rgba(239, 68, 68, 0.2)'
                      : getExpiryDetails(activeBatch.expiryDate).status === 'APPROACHING'
                      ? 'rgba(245, 158, 11, 0.2)'
                      : 'rgba(16, 185, 129, 0.15)',
                    color: getExpiryDetails(activeBatch.expiryDate).status === 'EXPIRED'
                      ? 'var(--accent-red)'
                      : getExpiryDetails(activeBatch.expiryDate).status === 'APPROACHING'
                      ? 'var(--accent-amber)'
                      : 'var(--accent-emerald)'
                  }}
                >
                  {getExpiryDetails(activeBatch.expiryDate).label}
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '2px' }}>
              <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--color-text-main)' }}>
                {amountOf(activeBatch)} {product.unit.toLowerCase()} available in batch
                {activeBatch.subType && (
                  <span style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--accent-cyan)', marginLeft: '6px' }}>
                    ({activeBatch.subType})
                  </span>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '14px', fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
              {activeBatch.location && (
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <MapPin size={12} color="var(--accent-cyan)" /> {activeBatch.location}
                </span>
              )}
              {activeBatch.expiryDate && (
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Calendar size={12} /> Exp: {activeBatch.expiryDate}
                </span>
              )}
            </div>
          </div>
        ) : (
          <div
            style={{
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px dashed rgba(239, 68, 68, 0.3)',
              borderRadius: 'var(--radius-md)',
              padding: '12px',
              textAlign: 'center',
              color: 'var(--accent-red)',
              fontSize: '0.85rem'
            }}
          >
            No stock batches recorded for this product.
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Quantity Controls & Quick Presets */}
          <div className="form-group">
            <label className="form-label">
              Amount to Consume ({product.unit.toLowerCase()})
            </label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setAmount(Math.max(1, amount - 1))}
              >
                -1
              </button>
              <input
                type="number"
                step="any"
                min="0.01"
                max={maxAvailable}
                className="form-control"
                style={{ textAlign: 'center', fontSize: '1.2rem', fontWeight: 'bold' }}
                value={amount}
                onChange={e => setAmount(parseFloat(e.target.value) || 0)}
                required
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setAmount(Math.min(maxAvailable, amount + 1))}
              >
                +1
              </button>
            </div>

            {/* Quick Action Presets: -1, -5, Consume Batch */}
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '8px', justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setAmount(1)}
                style={{ borderColor: amount === 1 ? 'var(--accent-red)' : undefined }}
              >
                Consume 1
              </button>
              {maxAvailable >= 5 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setAmount(5)}
                  style={{ borderColor: amount === 5 ? 'var(--accent-red)' : undefined }}
                >
                  Consume 5
                </button>
              )}
              {activeBatch && amountOf(activeBatch) > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setAmount(amountOf(activeBatch))}
                  style={{ borderColor: amount === amountOf(activeBatch) ? 'var(--accent-red)' : undefined }}
                >
                  Entire Batch ({amountOf(activeBatch)})
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setAmount(maxAvailable)}
                style={{ borderColor: amount === maxAvailable ? 'var(--accent-red)' : undefined }}
              >
                All Stock ({maxAvailable})
              </button>
            </div>
          </div>

          {/* Stock Level Impact Calculation */}
          <div
            style={{
              background: 'rgba(15, 23, 42, 0.6)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-md)',
              padding: '10px 14px',
              fontSize: '0.82rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <span style={{ color: 'var(--color-text-muted)' }}>Stock after consumption:</span>
            <span style={{ fontWeight: 700, color: remainingAfter <= 0 ? 'var(--accent-red)' : 'var(--color-text-main)' }}>
              {remainingAfter} {product.unit.toLowerCase()}
            </span>
          </div>

          <div
            style={{
              background: 'rgba(245, 158, 11, 0.1)',
              border: '1px solid rgba(245, 158, 11, 0.25)',
              borderRadius: 'var(--radius-md)',
              padding: '10px 14px',
              fontSize: '0.78rem',
              color: '#fbbf24',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>
              FEFO rules apply: Stock is drawn from oldest expiry batch first. Batches hitting zero will be automatically removed.
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ background: 'var(--accent-red)', border: 'none' }}
              disabled={submitting || maxAvailable <= 0}
            >
              <Minus size={16} /> {submitting ? 'Consuming...' : 'Confirm Consumption'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
