import React, { useState } from 'react';
import type { Product, StockEntry } from '../types/inventory';
import {
  ChevronDown,
  ChevronUp,
  Plus,
  Minus,
  Edit2,
  Trash2,
  Calendar,
  MapPin,
  AlertTriangle,
  Clock,
  Layers,
  AlertCircle
} from 'lucide-react';
import { getExpiryDetails } from '../utils/expiryUtils';
import { getCategoryInfo } from '../utils/categoryUtils';
import { amountOf } from '../types/inventory';

interface ProductCardProps {
  product: Product;
  stockEntries: StockEntry[];
  canWrite: boolean;
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (id: number | string) => void;
  onQuickConsume: (product: Product, entry?: StockEntry) => void;
  onQuickRestock: (product: Product) => void;
  onAddStockEntry: (product: Product) => void;
  onEditStockEntry: (entry: StockEntry) => void;
  onDeleteStockEntry: (entry: StockEntry) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  stockEntries,
  canWrite,
  onEditProduct,
  onDeleteProduct,
  onQuickConsume,
  onQuickRestock,
  onAddStockEntry,
  onEditStockEntry,
  onDeleteStockEntry
}) => {
  const [expanded, setExpanded] = useState(false);

  const currentStock = product.currentStock ?? stockEntries.reduce((acc, s) => acc + amountOf(s), 0);
  const targetQty = product.targetQuantity || 0;
  const categoryInfo = getCategoryInfo(product.category);
  const CategoryIcon = categoryInfo.icon;

  let fillPercentage = 0;
  if (targetQty > 0) {
    fillPercentage = Math.min(100, Math.round((currentStock / targetQty) * 100));
  } else if (currentStock > 0) {
    fillPercentage = 100;
  }

  const isLowStock = targetQty > 0 && currentStock < targetQty / 4;
  const isWarningStock = targetQty > 0 && !isLowStock && currentStock < targetQty / 2;

  const barColor = isLowStock
    ? '#f87171'
    : isWarningStock
    ? '#fbbf24'
    : '#4ade80';

  return (
    <div
      style={{
        background: 'rgba(22, 28, 36, 0.75)',
        border: `1px solid ${
          isLowStock
            ? 'rgba(239, 68, 68, 0.4)'
            : isWarningStock
            ? 'rgba(245, 158, 11, 0.3)'
            : 'rgba(255, 255, 255, 0.07)'
        }`,
        borderRadius: '16px',
        padding: '14px 16px',
        marginBottom: '10px',
        backdropFilter: 'blur(12px)',
        transition: 'all 0.2s ease',
        boxShadow: isLowStock
          ? '0 4px 14px rgba(239, 68, 68, 0.15)'
          : '0 4px 14px rgba(0, 0, 0, 0.2)'
      }}
    >
      {/* Sleek Row Container matching Sketch */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '14px',
          cursor: 'pointer',
          userSelect: 'none'
        }}
        onClick={() => setExpanded(!expanded)}
      >
        {/* Left Category Icon Avatar */}
        <div
          style={{
            width: '44px',
            height: '44px',
            borderRadius: '14px',
            background: categoryInfo.bg,
            border: `1px solid ${categoryInfo.border}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}
        >
          <CategoryIcon size={20} color={categoryInfo.color} />
        </div>

        {/* Center Name & Quantity Details */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h4
              style={{
                fontSize: '0.96rem',
                fontWeight: 700,
                color: '#ffffff',
                margin: 0,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              {product.name}
            </h4>

            {isLowStock && (
              <span
                style={{
                  fontSize: '0.65rem',
                  fontWeight: 800,
                  color: '#f87171',
                  background: 'rgba(239, 68, 68, 0.18)',
                  padding: '1px 6px',
                  borderRadius: '10px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px'
                }}
              >
                <AlertCircle size={10} color="#f87171" /> Low
              </span>
            )}
          </div>

          <div
            style={{
              fontSize: '0.8rem',
              color: '#94a3b8',
              marginTop: '3px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <span style={{ fontWeight: 600, color: '#f8fafc' }}>
              {currentStock} {product.unit.toLowerCase()}
            </span>
            {targetQty > 0 && (
              <span style={{ color: '#64748b' }}>
                / target {targetQty}
              </span>
            )}
          </div>
        </div>

        {/* Right Progress Bar Track & Chevron */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
          <div
            style={{
              width: '85px',
              height: '6px',
              background: 'rgba(255, 255, 255, 0.08)',
              borderRadius: '3px',
              overflow: 'hidden',
              position: 'relative'
            }}
            title={`Stock target fill: ${fillPercentage}%`}
          >
            <div
              style={{
                width: `${fillPercentage}%`,
                height: '100%',
                background: barColor,
                borderRadius: '3px',
                transition: 'width 0.5s ease',
                boxShadow: `0 0 8px ${barColor}66`
              }}
            />
          </div>

          <div
            style={{
              color: '#64748b',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </div>
        </div>
      </div>

      {/* Expanded Details & Batches Drawer */}
      {expanded && (
        <div
          style={{
            marginTop: '14px',
            paddingTop: '12px',
            borderTop: '1px solid rgba(255, 255, 255, 0.06)'
          }}
        >
          {product.notes && (
            <p
              style={{
                fontSize: '0.8rem',
                color: '#94a3b8',
                marginBottom: '10px',
                background: 'rgba(0, 0, 0, 0.2)',
                padding: '6px 10px',
                borderRadius: '8px'
              }}
            >
              📝 {product.notes}
            </p>
          )}

          {/* Stock Batches List Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '8px'
            }}
          >
            <span
              style={{
                fontSize: '0.75rem',
                fontWeight: 700,
                color: '#94a3b8',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <Layers size={13} color="var(--accent-cyan)" />
              {stockEntries.length} Stock Batch{stockEntries.length !== 1 ? 'es' : ''}
            </span>

            {canWrite && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onAddStockEntry(product)}
                style={{ fontSize: '0.72rem', padding: '3px 8px' }}
              >
                <Plus size={12} /> Add Batch
              </button>
            )}
          </div>

          {/* Batches List */}
          {stockEntries.length === 0 ? (
            <div
              style={{
                fontSize: '0.78rem',
                color: '#64748b',
                textAlign: 'center',
                padding: '12px',
                background: 'rgba(0, 0, 0, 0.2)',
                borderRadius: '8px'
              }}
            >
              No stock batches logged. Click + Add Batch to add expiry & location info.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {stockEntries.map(entry => {
                const expDetails = entry.expiryDate ? getExpiryDetails(entry.expiryDate) : null;
                return (
                  <div
                    key={entry.id}
                    style={{
                      background: 'rgba(15, 23, 42, 0.7)',
                      borderRadius: '10px',
                      padding: '8px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      border: '1px solid rgba(255, 255, 255, 0.05)'
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, color: '#ffffff', fontSize: '0.88rem' }}>
                          {amountOf(entry)} {product.unit.toLowerCase()}
                        </span>
                        {entry.subType && (
                          <span
                            style={{
                              fontSize: '0.72rem',
                              color: 'var(--accent-cyan)',
                              background: 'rgba(6, 182, 212, 0.15)',
                              padding: '1px 6px',
                              borderRadius: '4px'
                            }}
                          >
                            {entry.subType}
                          </span>
                        )}
                        {expDetails && (
                          <span
                            style={{
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              padding: '1px 6px',
                              borderRadius: '4px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px',
                              background:
                                expDetails.status === 'EXPIRED'
                                  ? 'rgba(239, 68, 68, 0.2)'
                                  : expDetails.status === 'APPROACHING'
                                  ? 'rgba(245, 158, 11, 0.2)'
                                  : 'rgba(16, 185, 129, 0.15)',
                              color:
                                expDetails.status === 'EXPIRED'
                                  ? '#f87171'
                                  : expDetails.status === 'APPROACHING'
                                  ? '#fbbf24'
                                  : '#4ade80'
                            }}
                          >
                            {expDetails.status === 'EXPIRED' ? (
                              <AlertTriangle size={10} />
                            ) : (
                              <Clock size={10} />
                            )}
                            {expDetails.label}
                          </span>
                        )}
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          gap: '10px',
                          fontSize: '0.75rem',
                          color: '#94a3b8',
                          marginTop: '3px'
                        }}
                      >
                        {entry.location && (
                          <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                            <MapPin size={11} color="var(--accent-cyan)" /> {entry.location}
                          </span>
                        )}
                        {entry.expiryDate && (
                          <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                            <Calendar size={11} /> Exp: {entry.expiryDate}
                          </span>
                        )}
                      </div>
                    </div>

                    {canWrite && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '3px 7px' }}
                          title="Consume batch"
                          onClick={() => onQuickConsume(product, entry)}
                        >
                          <Minus size={12} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '3px 5px' }}
                          title="Edit batch"
                          onClick={() => onEditStockEntry(entry)}
                        >
                          <Edit2 size={11} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          style={{ padding: '3px 5px' }}
                          title="Delete batch"
                          onClick={() => onDeleteStockEntry(entry)}
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Primary Quick Consume & Restock Bar */}
          {canWrite && (
            <div
              style={{
                display: 'flex',
                gap: '8px',
                marginTop: '10px',
                paddingTop: '10px',
                borderTop: '1px solid rgba(255, 255, 255, 0.05)'
              }}
            >
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ flex: 1 }}
                onClick={() => onQuickConsume(product)}
              >
                <Minus size={14} /> Consume
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ flex: 1 }}
                onClick={() => onQuickRestock(product)}
              >
                <Plus size={14} /> Restock
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ padding: '6px 8px' }}
                onClick={() => onEditProduct(product)}
                title="Edit Product"
              >
                <Edit2 size={14} />
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                style={{ padding: '6px 8px' }}
                onClick={() => onDeleteProduct(product.id)}
                title="Delete Product"
              >
                <Trash2 size={14} />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
