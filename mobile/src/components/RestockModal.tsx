import React, { useState, useEffect } from 'react';
import { X, Plus, Minus, Calendar, MapPin } from 'lucide-react';
import type { Product, StockEntry, StockEntryRequest } from '../types/inventory';
import { COMMON_STORAGE_LOCATIONS, EXPIRY_PRESETS, getPresetExpiryDate } from '../utils/expiryUtils';
import { LocationPicker } from './LocationPicker';

interface RestockModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmRestock: (product: Product, request: StockEntryRequest) => Promise<void>;
  product: Product | null;
  stockEntries?: StockEntry[];
}

export const RestockModal: React.FC<RestockModalProps> = ({
  isOpen,
  onClose,
  onConfirmRestock,
  product,
  stockEntries = []
}) => {
  const [quantity, setQuantity] = useState<number>(5);
  const [expiryDate, setExpiryDate] = useState('');
  const [location, setLocation] = useState('');
  const [subType, setSubType] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuantity(5);
      setExpiryDate(getPresetExpiryDate(0, 1)); // Default 1 year from now
      setLocation('');
      setSubType('');
      setNotes('');
      setError(null);
    }
  }, [isOpen, product]);

  if (!isOpen || !product) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (quantity <= 0) {
      setError('Quantity must be greater than 0.');
      return;
    }
    if (!expiryDate) {
      setError('Expiry date is required.');
      return;
    }

    setSubmitting(true);
    try {
      await onConfirmRestock(product, {
        quantity: Number(quantity),
        expiryDate,
        location: location.trim() || undefined,
        subType: subType.trim() || undefined,
        notes: notes.trim() || undefined,
        purchasedDate: new Date().toISOString().split('T')[0]
      });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to restock');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: '560px' }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Plus size={22} color="var(--accent-emerald)" />
            <div>
              <h2 className="modal-title">Restock Product</h2>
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

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Quantity Input with Stepper & Quick Chips */}
          <div className="form-group">
            <label className="form-label">
              Quantity to Add ({product.unit.toLowerCase()}) *
            </label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '8px 12px' }}
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
              >
                <Minus size={16} />
              </button>
              <input
                type="number"
                step="any"
                min="0.01"
                className="form-control"
                style={{ textAlign: 'center', fontSize: '1.2rem', fontWeight: 700 }}
                value={quantity}
                onChange={e => setQuantity(parseFloat(e.target.value) || 0)}
                required
              />
              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '8px 12px' }}
                onClick={() => setQuantity(quantity + 1)}
              >
                <Plus size={16} />
              </button>
            </div>

            {/* Quick Quantity Presets */}
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px' }}>
              {[1, 5, 10, 24].map(val => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setQuantity(val)}
                  style={{
                    background: quantity === val ? 'rgba(16, 185, 129, 0.25)' : 'var(--bg-input)',
                    border: `1px solid ${quantity === val ? 'var(--accent-emerald)' : 'var(--border-subtle)'}`,
                    color: quantity === val ? 'var(--accent-emerald)' : 'var(--color-text-muted)',
                    borderRadius: '6px',
                    padding: '4px 10px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  {val === 24 ? '+24 (Case)' : `+${val}`}
                </button>
              ))}
            </div>
          </div>

          {/* Expiry Date Section with Presets */}
          <div className="form-group">
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Calendar size={14} color="var(--accent-amber)" /> Expiry Date (YYYY-MM-DD) *
            </label>
            <input
              type="date"
              className="form-control"
              value={expiryDate}
              onChange={e => setExpiryDate(e.target.value)}
              required
            />

            {/* Expiry Presets */}
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px' }}>
              {EXPIRY_PRESETS.map(preset => {
                const targetDateStr = getPresetExpiryDate(preset.months, preset.years);
                const isSelected = expiryDate === targetDateStr;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setExpiryDate(targetDateStr)}
                    style={{
                      background: isSelected ? 'rgba(245, 158, 11, 0.25)' : 'var(--bg-input)',
                      border: `1px solid ${isSelected ? 'var(--accent-amber)' : 'var(--border-subtle)'}`,
                      color: isSelected ? 'var(--accent-amber)' : 'var(--color-text-muted)',
                      borderRadius: '6px',
                      padding: '4px 10px',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <MapPin size={14} color="var(--accent-cyan)" /> Storage Location (Hierarchical)
            </label>
            <LocationPicker
              value={location}
              onChange={setLocation}
              stockEntries={stockEntries}
              presetLocations={COMMON_STORAGE_LOCATIONS}
            />
          </div>

          <div className="form-group" style={{ marginTop: '10px' }}>
            <label className="form-label">Variant / Sub-type</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. 1L Bottle, Brand X"
              value={subType}
              onChange={e => setSubType(e.target.value)}
              maxLength={255}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-success" disabled={submitting}>
              <Plus size={16} /> {submitting ? 'Restocking...' : 'Add Stock Batch'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
