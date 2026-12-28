import React, { useState, useEffect } from 'react';
import { X, Plus, Minus, Check } from 'lucide-react';
import type { Product } from '../types/inventory';

interface QuantityKeypadModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
  onSaveQuantity: (product: Product, newQuantity: number) => Promise<void>;
}

export const QuantityKeypadModal: React.FC<QuantityKeypadModalProps> = ({
  isOpen,
  onClose,
  product,
  onSaveQuantity
}) => {
  const [qty, setQty] = useState<number>(1);

  useEffect(() => {
    if (product) {
      setQty(product.targetQuantity || product.currentStock || 1);
    }
  }, [product]);

  if (!isOpen || !product) return null;

  const handleKeyPress = (num: number) => {
    setQty(prev => {
      const str = String(prev) + String(num);
      const val = parseInt(str, 10);
      return isNaN(val) ? 0 : Math.min(9999, val);
    });
  };

  const handleClear = () => {
    setQty(0);
  };

  const handleSave = async () => {
    await onSaveQuantity(product, qty);
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-card"
        onClick={e => e.stopPropagation()}
        style={{
          maxWidth: '380px',
          width: '90%',
          borderRadius: '24px',
          padding: '24px',
          background: '#0d1117',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          backdropFilter: 'blur(20px)'
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '16px'
          }}
        >
          <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, color: '#ffffff' }}>
            Ändra antal
          </h3>
          <button
            className="btn btn-secondary btn-sm"
            onClick={onClose}
            style={{ padding: '6px', borderRadius: '50%' }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Big Quantity Stepper Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '16px',
            background: 'rgba(20, 26, 35, 0.9)',
            borderRadius: '18px',
            padding: '16px',
            marginBottom: '16px',
            border: '1px solid rgba(255, 255, 255, 0.08)'
          }}
        >
          <button
            type="button"
            onClick={() => setQty(prev => Math.max(0, prev - 1))}
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '50%',
              background: 'rgba(255, 255, 255, 0.1)',
              border: 'none',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <Minus size={20} />
          </button>

          <div
            style={{
              fontSize: '2.5rem',
              fontWeight: 900,
              color: '#ffffff',
              minWidth: '80px',
              textAlign: 'center',
              lineHeight: 1
            }}
          >
            {qty}
          </div>

          <button
            type="button"
            onClick={() => setQty(prev => prev + 1)}
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '50%',
              background: '#4ade80',
              border: 'none',
              color: '#000000',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              boxShadow: '0 0 14px rgba(74, 222, 128, 0.4)'
            }}
          >
            <Plus size={22} />
          </button>
        </div>

        {/* Quick Increment Row (+1, +5, +10) */}
        <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
          {[1, 5, 10].map(inc => (
            <button
              key={inc}
              type="button"
              onClick={() => setQty(prev => prev + inc)}
              style={{
                flex: 1,
                padding: '8px',
                borderRadius: '12px',
                background: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.88rem',
                cursor: 'pointer'
              }}
            >
              +{inc}
            </button>
          ))}
          <button
            type="button"
            onClick={handleClear}
            style={{
              flex: 1,
              padding: '8px',
              borderRadius: '12px',
              background: 'rgba(239, 68, 68, 0.15)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: '#f87171',
              fontWeight: 700,
              fontSize: '0.85rem',
              cursor: 'pointer'
            }}
          >
            C
          </button>
        </div>

        {/* Numeric Keypad Grid (1-9, 0) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '8px',
            marginBottom: '20px'
          }}
        >
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
            <button
              key={num}
              type="button"
              onClick={() => handleKeyPress(num)}
              style={{
                padding: '14px',
                borderRadius: '14px',
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: '1.1rem',
                cursor: 'pointer'
              }}
            >
              {num}
            </button>
          ))}

          <div />
          <button
            type="button"
            onClick={() => handleKeyPress(0)}
            style={{
              padding: '14px',
              borderRadius: '14px',
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              color: '#ffffff',
              fontWeight: 800,
              fontSize: '1.1rem',
              cursor: 'pointer'
            }}
          >
            0
          </button>
          <div />
        </div>

        {/* Primary Save Button */}
        <button
          type="button"
          className="btn btn-primary"
          onClick={handleSave}
          style={{
            width: '100%',
            padding: '14px',
            borderRadius: '16px',
            background: 'linear-gradient(135deg, #4ade80, #16a34a)',
            color: '#000000',
            fontWeight: 900,
            fontSize: '1rem',
            border: 'none',
            boxShadow: '0 4px 18px rgba(74, 222, 128, 0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px'
          }}
        >
          <Check size={20} /> Spara
        </button>
      </div>
    </div>
  );
};
