import React, { useState, useEffect } from 'react';
import { X, Save, Layers, Clock, MapPin, Plus, Minus } from 'lucide-react';
import type { Product, StockEntry, StockEntryRequest } from '../types/inventory';
import { COMMON_STORAGE_LOCATIONS, EXPIRY_PRESETS, getPresetExpiryDate } from '../utils/expiryUtils';
import { LocationPicker } from './LocationPicker';

interface StockModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (request: StockEntryRequest, stockId?: number | string) => Promise<void>;
  product: Product | null;
  stockToEdit?: StockEntry | null;
  stockEntries?: StockEntry[];
}

export const StockModal: React.FC<StockModalProps> = ({
  isOpen,
  onClose,
  onSave,
  product,
  stockToEdit,
  stockEntries = []
}) => {
  const [quantity, setQuantity] = useState<number>(1);
  const [subType, setSubType] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [purchasedDate, setPurchasedDate] = useState('');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (stockToEdit) {
      setQuantity(stockToEdit.quantity ?? 1);
      setSubType(stockToEdit.subType || '');
      setExpiryDate(stockToEdit.expiryDate || '');
      setPurchasedDate(stockToEdit.purchasedDate || '');
      setLocation(stockToEdit.location || '');
      setNotes(stockToEdit.notes || '');
    } else {
      setQuantity(1);
      setSubType('');
      setExpiryDate(getPresetExpiryDate(0, 1)); // Default 1 year from now
      const today = new Date().toISOString().split('T')[0];
      setPurchasedDate(today);
      setLocation('');
      setNotes('');
    }
    setError(null);
  }, [stockToEdit, isOpen]);

  if (!isOpen || !product) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (quantity < 0) {
      setError('Quantity must be greater than or equal to 0.');
      return;
    }
    if (!expiryDate) {
      setError('Expiry date is required.');
      return;
    }
    if (subType.length > 255 || location.length > 255 || notes.length > 255) {
      setError('Text fields must be 255 characters or fewer.');
      return;
    }

    setSubmitting(true);
    try {
      await onSave(
        {
          quantity: Number(quantity),
          subType: subType.trim() || undefined,
          expiryDate,
          purchasedDate: purchasedDate || undefined,
          location: location.trim() || undefined,
          notes: notes.trim() || undefined
        },
        stockToEdit?.id
      );
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save stock batch');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: '580px' }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Layers size={22} color="var(--primary-blue)" />
            <div>
              <h2 className="modal-title">
                {stockToEdit ? 'Edit Stock Batch' : 'Add Stock Batch'}
              </h2>
              <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                for {product.name}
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
          {/* Quantity Section with Quick Steppers & Chips */}
          <div className="form-group">
            <label className="form-label">Quantity ({product.unit.toLowerCase()}) *</label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '8px 12px' }}
                onClick={() => setQuantity(Math.max(0, quantity - 1))}
              >
                <Minus size={16} />
              </button>
              <input
                type="number"
                step="any"
                min="0"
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
                    background: quantity === val ? 'rgba(59, 130, 246, 0.25)' : 'var(--bg-input)',
                    border: `1px solid ${quantity === val ? 'var(--primary-blue)' : 'var(--border-subtle)'}`,
                    color: quantity === val ? 'var(--primary-blue)' : 'var(--color-text-muted)',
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

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Sub-type / Variant</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. Spaghetti, Brand A"
                value={subType}
                onChange={e => setSubType(e.target.value)}
                maxLength={255}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Purchased Date</label>
              <input
                type="date"
                className="form-control"
                value={purchasedDate}
                onChange={e => setPurchasedDate(e.target.value)}
              />
            </div>
          </div>

          {/* Expiry Date Section with Presets */}
          <div className="form-group">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Clock size={14} color="var(--accent-amber)" /> Expiry Date (YYYY-MM-DD) *
              </label>
            </div>
            <input
              type="date"
              className="form-control"
              value={expiryDate}
              onChange={e => setExpiryDate(e.target.value)}
              required
            />

            {/* Expiry Date Quick Preset Buttons */}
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

          <div className="form-group">
            <label className="form-label">Notes</label>
            <input
              type="text"
              className="form-control"
              placeholder="Batch notes or invoice #"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              maxLength={255}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <Save size={16} /> {submitting ? 'Saving...' : 'Save Stock Batch'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
