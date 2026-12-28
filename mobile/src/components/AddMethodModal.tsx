import React from 'react';
import { X, Barcode, Search, Plus } from 'lucide-react';

interface AddMethodModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectScanBarcode: () => void;
  onSelectSearchItem: () => void;
  onSelectAddManual: () => void;
}

export const AddMethodModal: React.FC<AddMethodModalProps> = ({
  isOpen,
  onClose,
  onSelectScanBarcode,
  onSelectSearchItem,
  onSelectAddManual
}) => {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-card"
        onClick={e => e.stopPropagation()}
        style={{
          maxWidth: '420px',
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
            marginBottom: '20px'
          }}
        >
          <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: '#ffffff' }}>
            Lägg till vara
          </h3>
          <button
            className="btn btn-secondary btn-sm"
            onClick={onClose}
            style={{ padding: '6px', borderRadius: '50%' }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* Method 1: Scan Barcode */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onSelectScanBarcode();
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
              padding: '16px',
              borderRadius: '16px',
              background: 'rgba(74, 222, 128, 0.12)',
              border: '1px solid rgba(74, 222, 128, 0.3)',
              color: '#ffffff',
              cursor: 'pointer',
              textAlign: 'left',
              transition: 'all 0.2s ease'
            }}
          >
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: '#4ade80',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#000000',
                flexShrink: 0
              }}
            >
              <Barcode size={22} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>Skanna streckkod</div>
              <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                Rikta kameran mot varans streckkod
              </div>
            </div>
          </button>

          {/* Method 2: Search Item Catalog */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onSelectSearchItem();
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
              padding: '16px',
              borderRadius: '16px',
              background: 'rgba(56, 189, 248, 0.1)',
              border: '1px solid rgba(56, 189, 248, 0.25)',
              color: '#ffffff',
              cursor: 'pointer',
              textAlign: 'left',
              transition: 'all 0.2s ease'
            }}
          >
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: '#38bdf8',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#000000',
                flexShrink: 0
              }}
            >
              <Search size={20} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>Sök vara</div>
              <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                Sök i databasen över beredskapsvaror
              </div>
            </div>
          </button>

          {/* Method 3: Add Manually */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onSelectAddManual();
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
              padding: '16px',
              borderRadius: '16px',
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              color: '#ffffff',
              cursor: 'pointer',
              textAlign: 'left',
              transition: 'all 0.2s ease'
            }}
          >
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: 'rgba(255, 255, 255, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                flexShrink: 0
              }}
            >
              <Plus size={22} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>Lägg till manuellt</div>
              <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                Fyll i alla uppgifter från grunden
              </div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
