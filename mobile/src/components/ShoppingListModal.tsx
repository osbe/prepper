import React, { useState } from 'react';
import { X, ShoppingBag, Copy, Check, Plus, AlertCircle } from 'lucide-react';
import type { Product, StockEntry } from '../types/inventory';
import { amountOf } from '../types/inventory';

interface ShoppingListModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  stockEntries: StockEntry[];
  onQuickRestock: (product: Product) => void;
}

export const ShoppingListModal: React.FC<ShoppingListModalProps> = ({
  isOpen,
  onClose,
  products,
  stockEntries,
  onQuickRestock
}) => {
  const [copied, setCopied] = useState(false);
  const [filterPriority, setFilterPriority] = useState<'ALL' | 'CRITICAL'>('ALL');

  if (!isOpen) return null;

  const shoppingItems = products
    .map(product => {
      const pStock = stockEntries
        .filter(s => String(s.productId) === String(product.id))
        .reduce((acc, s) => acc + amountOf(s), 0);
      const currentStock = product.currentStock ?? pStock;
      const targetQty = product.targetQuantity || 0;
      const deficit = Math.max(0, targetQty - currentStock);

      let priority: 'CRITICAL' | 'LOW' | 'DEFICIT' = 'DEFICIT';
      if (targetQty > 0) {
        if (currentStock < targetQty / 4) priority = 'CRITICAL';
        else if (currentStock < targetQty / 2) priority = 'LOW';
      }

      return {
        product,
        currentStock,
        targetQty,
        deficit,
        priority
      };
    })
    .filter(item => item.deficit > 0)
    .sort((a, b) => {
      const priorityOrder = { CRITICAL: 0, LOW: 1, DEFICIT: 2 };
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    });

  const filteredItems = shoppingItems.filter(item => {
    if (filterPriority === 'CRITICAL') return item.priority === 'CRITICAL';
    return true;
  });

  const handleCopyClipboard = () => {
    const lines = [
      '🛒 PREPPER RESTOCK & SHOPPING LIST',
      `Date: ${new Date().toLocaleDateString()}`,
      `Total Deficit Items: ${shoppingItems.length}`,
      '----------------------------------------'
    ];

    shoppingItems.forEach(item => {
      const p = item.product;
      lines.push(
        `[ ] ${p.name} (${p.category.replace('_', ' ')}) - Need: ${item.deficit} ${p.unit.toLowerCase()} (Current: ${item.currentStock}/${item.targetQty}) [${item.priority}]`
      );
    });

    navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: '640px' }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <ShoppingBag size={24} color="var(--accent-emerald)" />
            <div>
              <h2 className="modal-title">Restock & Shopping Plan</h2>
              <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                {shoppingItems.length} {shoppingItems.length === 1 ? 'item needs' : 'items need'} restocking
              </span>
            </div>
          </div>
          <button className="close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {/* Filter & Copy Controls */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              className={`btn btn-sm ${filterPriority === 'ALL' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setFilterPriority('ALL')}
            >
              All Deficits ({shoppingItems.length})
            </button>
            <button
              className={`btn btn-sm ${filterPriority === 'CRITICAL' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setFilterPriority('CRITICAL')}
              style={{
                borderColor: filterPriority === 'CRITICAL' ? 'var(--accent-red)' : undefined,
                background: filterPriority === 'CRITICAL' ? 'var(--accent-red)' : undefined
              }}
            >
              Critical Only ({shoppingItems.filter(i => i.priority === 'CRITICAL').length})
            </button>
          </div>

          <button className="btn btn-secondary btn-sm" onClick={handleCopyClipboard}>
            {copied ? <Check size={14} color="var(--accent-emerald)" /> : <Copy size={14} />}
            {copied ? 'Copied to Clipboard!' : 'Copy Checklist'}
          </button>
        </div>

        {/* Shopping Items List */}
        <div
          style={{
            maxHeight: '400px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            paddingRight: '4px'
          }}
        >
          {filteredItems.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--color-text-muted)' }}>
              <Check size={40} color="var(--accent-emerald)" style={{ marginBottom: '8px' }} />
              <p style={{ fontWeight: 600, color: 'var(--color-text-main)' }}>No deficit items!</p>
              <p style={{ fontSize: '0.85rem' }}>All product target quantities are currently met.</p>
            </div>
          ) : (
            filteredItems.map(item => {
              const p = item.product;
              return (
                <div
                  key={p.id}
                  style={{
                    background: 'var(--bg-input)',
                    borderRadius: 'var(--radius-md)',
                    padding: '12px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    borderLeft: `4px solid ${
                      item.priority === 'CRITICAL'
                        ? 'var(--accent-red)'
                        : item.priority === 'LOW'
                        ? 'var(--accent-amber)'
                        : 'var(--primary-blue)'
                    }`
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--color-text-main)' }}>
                        {p.name}
                      </span>
                      <span className={`category-tag ${p.category}`}>
                        {p.category.replace('_', ' ')}
                      </span>
                      {item.priority === 'CRITICAL' && (
                        <span
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            color: 'var(--accent-red)',
                            background: 'rgba(239, 68, 68, 0.15)',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px'
                          }}
                        >
                          <AlertCircle size={12} /> CRITICAL
                        </span>
                      )}
                    </div>

                    <div style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                      Deficit: <strong style={{ color: 'var(--accent-emerald)' }}>+{item.deficit} {p.unit.toLowerCase()}</strong>
                      {' • '}Current: {item.currentStock} / Target: {item.targetQty} {p.unit.toLowerCase()}
                    </div>
                  </div>

                  <button
                    className="btn btn-success btn-sm"
                    onClick={() => {
                      onClose();
                      onQuickRestock(p);
                    }}
                    title="Restock this product"
                  >
                    <Plus size={14} /> Restock
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
