import React from 'react';
import { X, Edit2, ArrowRightLeft, Copy, Trash2, Hash } from 'lucide-react';
import type { Product, StockEntry } from '../types/inventory';

interface ItemOptionsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
  targetEntry?: StockEntry | null;
  onSelectEdit: () => void;
  onSelectMove: () => void;
  onSelectAdjustQty: () => void;
  onSelectDuplicate: () => void;
  onSelectDelete: () => void;
}

export const ItemOptionsDrawer: React.FC<ItemOptionsDrawerProps> = ({
  isOpen,
  onClose,
  product,
  onSelectEdit,
  onSelectMove,
  onSelectAdjustQty,
  onSelectDuplicate,
  onSelectDelete
}) => {
  if (!isOpen || !product) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-card"
        onClick={e => e.stopPropagation()}
        style={{
          maxWidth: '400px',
          width: '90%',
          borderRadius: '24px',
          padding: '24px',
          background: 'rgba(20, 26, 35, 0.95)',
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
          <div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, color: '#ffffff' }}>
              {product.name}
            </h3>
            <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Välj åtgärd</span>
          </div>
          <button
            className="btn btn-secondary btn-sm"
            onClick={onClose}
            style={{ padding: '6px', borderRadius: '50%' }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {/* 1. Quick Adjust Quantity */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onSelectAdjustQty();
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '12px 16px',
              borderRadius: '14px',
              background: 'rgba(74, 222, 128, 0.12)',
              border: '1px solid rgba(74, 222, 128, 0.3)',
              color: '#ffffff',
              fontSize: '0.9rem',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <Hash size={18} color="#4ade80" />
            <span>Ändra antal</span>
          </button>

          {/* 2. Edit */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onSelectEdit();
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '12px 16px',
              borderRadius: '14px',
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              color: '#ffffff',
              fontSize: '0.9rem',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <Edit2 size={18} color="#38bdf8" />
            <span>Redigera detaljer</span>
          </button>

          {/* 3. Move Location */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onSelectMove();
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '12px 16px',
              borderRadius: '14px',
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              color: '#ffffff',
              fontSize: '0.9rem',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <ArrowRightLeft size={18} color="#fbbf24" />
            <span>Flytta vara</span>
          </button>

          {/* 4. Duplicate */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onSelectDuplicate();
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '12px 16px',
              borderRadius: '14px',
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              color: '#ffffff',
              fontSize: '0.9rem',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <Copy size={18} color="#c084fc" />
            <span>Kopiera</span>
          </button>

          {/* 5. Delete (Red tint) */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onSelectDelete();
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '12px 16px',
              borderRadius: '14px',
              background: 'rgba(239, 68, 68, 0.15)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              color: '#f87171',
              fontSize: '0.9rem',
              fontWeight: 700,
              cursor: 'pointer',
              marginTop: '4px'
            }}
          >
            <Trash2 size={18} color="#f87171" />
            <span>Ta bort vara</span>
          </button>
        </div>
      </div>
    </div>
  );
};
