import React, { useState } from 'react';
import { X, Camera, CheckCircle2, Barcode } from 'lucide-react';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBarcodeScanned: (productName: string, category: string, unit: string) => void;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  isOpen,
  onClose,
  onBarcodeScanned
}) => {
  const [scannedCode, setScannedCode] = useState<string | null>(null);

  if (!isOpen) return null;

  const sampleBarcodes = [
    { code: '7318690494157', name: 'Krossade tomater', category: 'PRESERVED_FOOD', unit: 'CANS' },
    { code: '7310070001005', name: 'Havregryn (Oats)', category: 'DRY_GOODS', unit: 'KG' },
    { code: '7350001234567', name: 'Konserverad Fisk (Tuna)', category: 'PRESERVED_FOOD', unit: 'CANS' },
    { code: '7310500123456', name: 'Propangas 450g', category: 'FUEL', unit: 'KG' }
  ];

  const handleSimulateScan = (item: typeof sampleBarcodes[0]) => {
    setScannedCode(item.code);
    setTimeout(() => {
      onBarcodeScanned(item.name, item.category, item.unit);
      setScannedCode(null);
      onClose();
    }, 900);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-card"
        onClick={e => e.stopPropagation()}
        style={{
          maxWidth: '440px',
          width: '92%',
          borderRadius: '24px',
          padding: '20px',
          background: '#0d1117',
          border: '1px solid rgba(74, 222, 128, 0.3)',
          boxShadow: '0 0 30px rgba(74, 222, 128, 0.2)'
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '16px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Camera size={20} color="#4ade80" />
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0, color: '#ffffff' }}>
              Skanna streckkod
            </h3>
          </div>
          <button
            className="btn btn-secondary btn-sm"
            onClick={onClose}
            style={{ padding: '6px', borderRadius: '50%' }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Viewfinder Camera Box */}
        <div
          style={{
            position: 'relative',
            height: '240px',
            background: '#05070a',
            borderRadius: '18px',
            border: '2px solid rgba(255, 255, 255, 0.1)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '16px'
          }}
        >
          {/* Target Corner Viewfinder Frame */}
          <div
            style={{
              width: '200px',
              height: '110px',
              border: `2px dashed ${scannedCode ? '#4ade80' : 'rgba(74, 222, 128, 0.8)'}`,
              borderRadius: '12px',
              boxShadow: '0 0 20px rgba(74, 222, 128, 0.3)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              background: scannedCode ? 'rgba(74, 222, 128, 0.15)' : 'transparent',
              transition: 'all 0.3s ease'
            }}
          >
            <Barcode size={48} color={scannedCode ? '#4ade80' : 'rgba(255, 255, 255, 0.7)'} />
            <span
              style={{
                fontFamily: 'monospace',
                fontSize: '0.82rem',
                color: '#4ade80',
                marginTop: '6px',
                fontWeight: 700
              }}
            >
              {scannedCode || '7318690494157'}
            </span>
          </div>

          {/* Scan laser line animation */}
          {!scannedCode && (
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: '20%',
                right: '20%',
                height: '2px',
                background: '#4ade80',
                boxShadow: '0 0 10px #4ade80'
              }}
            />
          )}

          {scannedCode && (
            <div
              style={{
                position: 'absolute',
                bottom: '12px',
                background: 'rgba(74, 222, 128, 0.9)',
                color: '#000000',
                padding: '4px 12px',
                borderRadius: '12px',
                fontSize: '0.78rem',
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              <CheckCircle2 size={14} /> Streckkod Identifierad!
            </div>
          )}
        </div>

        {/* Simulator Barcode Tap Buttons */}
        <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginBottom: '8px', fontWeight: 600 }}>
          Klicka nedan för att simulera skanning:
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {sampleBarcodes.map(item => (
            <button
              key={item.code}
              type="button"
              onClick={() => handleSimulateScan(item)}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '8px 12px',
                borderRadius: '10px',
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                color: '#ffffff',
                fontSize: '0.8rem',
                cursor: 'pointer'
              }}
            >
              <span>{item.name}</span>
              <span style={{ fontFamily: 'monospace', color: '#4ade80', fontSize: '0.75rem' }}>
                [{item.code}]
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
