import React, { useState, useEffect } from 'react';
import { X, Save, Package } from 'lucide-react';
import type { Category, Product, ProductRequest, Unit } from '../types/inventory';

interface ProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (request: ProductRequest, existingId?: number | string) => Promise<void>;
  productToEdit?: Product | null;
}

const CATEGORIES: Category[] = [
  'WATER',
  'PRESERVED_FOOD',
  'DRY_GOODS',
  'FREEZE_DRIED',
  'MEDICINE',
  'FUEL',
  'STAPLES',
  'OTHER'
];

const UNITS: Unit[] = ['LITERS', 'KG', 'CANS', 'PIECES', 'GRAMS'];

export const ProductModal: React.FC<ProductModalProps> = ({
  isOpen,
  onClose,
  onSave,
  productToEdit
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Category>('WATER');
  const [unit, setUnit] = useState<Unit>('PIECES');
  const [targetQuantity, setTargetQuantity] = useState<number>(10);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (productToEdit) {
      setName(productToEdit.name || '');
      setCategory(productToEdit.category || 'WATER');
      setUnit(productToEdit.unit || 'PIECES');
      setTargetQuantity(productToEdit.targetQuantity ?? 0);
      setNotes(productToEdit.notes || '');
    } else {
      setName('');
      setCategory('WATER');
      setUnit('PIECES');
      setTargetQuantity(10);
      setNotes('');
    }
    setError(null);
  }, [productToEdit, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim() || name.length > 255) {
      setError('Product name is required (1-255 characters).');
      return;
    }
    if (targetQuantity < 0) {
      setError('Target quantity must be greater than or equal to 0.');
      return;
    }
    if (notes && notes.length > 255) {
      setError('Notes must be 255 characters or fewer.');
      return;
    }

    setSubmitting(true);
    try {
      await onSave(
        {
          name: name.trim(),
          category,
          unit,
          targetQuantity: Number(targetQuantity),
          notes: notes.trim() || undefined
        },
        productToEdit?.id
      );
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save product');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Package size={22} color="var(--primary-blue)" />
            <h2 className="modal-title">{productToEdit ? 'Edit Product' : 'Add New Product'}</h2>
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
          <div className="form-group">
            <label className="form-label">Product Name *</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. Purified Drinking Water, Rice, First Aid Kit"
              value={name}
              onChange={e => setName(e.target.value)}
              required
              maxLength={255}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Category *</label>
              <select
                className="form-control"
                value={category}
                onChange={e => setCategory(e.target.value as Category)}
              >
                {CATEGORIES.map(cat => (
                  <option key={cat} value={cat}>
                    {cat.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Unit *</label>
              <select
                className="form-control"
                value={unit}
                onChange={e => setUnit(e.target.value as Unit)}
              >
                {UNITS.map(u => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Target Quantity (Stock Goal) *</label>
            <input
              type="number"
              step="any"
              min="0"
              className="form-control"
              value={targetQuantity}
              onChange={e => setTargetQuantity(parseFloat(e.target.value) || 0)}
              required
            />
            <span style={{ fontSize: '0.75rem', color: 'var(--color-text-dim)' }}>
              Set to 0 to opt out of low-stock alerts.
            </span>
          </div>

          <div className="form-group">
            <label className="form-label">Notes (Short Description)</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. 5-year shelf life, store in cool basement"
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
              <Save size={16} /> {submitting ? 'Saving...' : 'Save Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
