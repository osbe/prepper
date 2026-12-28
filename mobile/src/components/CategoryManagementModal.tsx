import React, { useState } from 'react';
import {
  X,
  Check,
  Utensils,
  Zap,
  HeartPulse,
  Tent,
  Flame,
  Wrench,
  Hammer,
  Sprout,
  Dog,
  Droplet,
  Package,
  Boxes
} from 'lucide-react';

interface CategoryManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCategoryCreated?: (name: string, color: string, icon: string) => void;
}

export const CategoryManagementModal: React.FC<CategoryManagementModalProps> = ({
  isOpen,
  onClose,
  onCategoryCreated
}) => {
  const [categoryName, setCategoryName] = useState('');
  const [selectedColor, setSelectedColor] = useState('#4ade80');
  const [selectedIconIndex, setSelectedIconIndex] = useState(0);
  const [isSuccess, setIsSuccess] = useState(false);

  if (!isOpen) return null;

  const availableIcons = [
    { id: 'Utensils', icon: Utensils, label: 'Mat' },
    { id: 'Droplet', icon: Droplet, label: 'Vatten' },
    { id: 'HeartPulse', icon: HeartPulse, label: 'Medicin' },
    { id: 'Tent', icon: Tent, label: 'Skydd' },
    { id: 'Zap', icon: Zap, label: 'El/Kraft' },
    { id: 'Flame', icon: Flame, label: 'Bränsle' },
    { id: 'Wrench', icon: Wrench, label: 'Verktyg' },
    { id: 'Hammer', icon: Hammer, label: 'Bygg' },
    { id: 'Sprout', icon: Sprout, label: 'Odling' },
    { id: 'Dog', icon: Dog, label: 'Husdjur' },
    { id: 'Package', icon: Package, label: 'Konserver' },
    { id: 'Boxes', icon: Boxes, label: 'Förråd' }
  ];

  const colorSwatches = [
    '#38bdf8', // Cyan
    '#4ade80', // Green
    '#fbbf24', // Yellow
    '#f97316', // Orange
    '#f87171', // Red
    '#c084fc', // Purple
    '#ec4899', // Pink
    '#3b82f6'  // Blue
  ];

  const handleCreate = () => {
    if (!categoryName.trim()) return;
    setIsSuccess(true);
    setTimeout(() => {
      if (onCategoryCreated) {
        onCategoryCreated(
          categoryName.trim(),
          selectedColor,
          availableIcons[selectedIconIndex].id
        );
      }
      setIsSuccess(false);
      setCategoryName('');
      onClose();
    }, 1000);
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
          padding: '24px',
          background: '#0d1117',
          border: '1px solid rgba(74, 222, 128, 0.3)',
          boxShadow: '0 0 30px rgba(74, 222, 128, 0.2)'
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
            Ny kategori
          </h3>
          <button
            className="btn btn-secondary btn-sm"
            onClick={onClose}
            style={{ padding: '6px', borderRadius: '50%' }}
          >
            <X size={18} />
          </button>
        </div>

        {isSuccess ? (
          /* 4.5 Success State */
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '30px 10px',
              textAlign: 'center'
            }}
          >
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                background: 'rgba(74, 222, 128, 0.2)',
                border: '2px solid #4ade80',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#4ade80',
                marginBottom: '16px',
                boxShadow: '0 0 20px rgba(74, 222, 128, 0.4)'
              }}
            >
              <Check size={36} />
            </div>
            <h4 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#ffffff', margin: '0 0 6px 0' }}>
              Kategori skapad!
            </h4>
            <p style={{ fontSize: '0.85rem', color: '#94a3b8', margin: 0 }}>
              "{categoryName}" har lagts till i dina kategorier.
            </p>
          </div>
        ) : (
          <div>
            {/* 4.3 Icon Picker Grid */}
            <div style={{ marginBottom: '18px' }}>
              <label
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: '#94a3b8',
                  display: 'block',
                  marginBottom: '8px'
                }}
              >
                Välj ikon:
              </label>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(6, 1fr)',
                  gap: '8px'
                }}
              >
                {availableIcons.map((item, idx) => {
                  const Icon = item.icon;
                  const isSelected = selectedIconIndex === idx;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedIconIndex(idx)}
                      style={{
                        padding: '10px',
                        borderRadius: '12px',
                        background: isSelected
                          ? 'rgba(74, 222, 128, 0.2)'
                          : 'rgba(255, 255, 255, 0.05)',
                        border: `1px solid ${
                          isSelected ? '#4ade80' : 'rgba(255, 255, 255, 0.08)'
                        }`,
                        color: isSelected ? '#4ade80' : '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer'
                      }}
                    >
                      <Icon size={20} />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4.4 Name & Color Palette Swatches */}
            <div style={{ marginBottom: '18px' }}>
              <label
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: '#94a3b8',
                  display: 'block',
                  marginBottom: '6px'
                }}
              >
                Kategorinamn:
              </label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. Friluftsliv, Sanitet, Belysning"
                value={categoryName}
                onChange={e => setCategoryName(e.target.value)}
                style={{
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '12px',
                  padding: '12px',
                  color: '#ffffff',
                  fontSize: '0.9rem'
                }}
              />
            </div>

            <div style={{ marginBottom: '24px' }}>
              <label
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: '#94a3b8',
                  display: 'block',
                  marginBottom: '8px'
                }}
              >
                Välj färg:
              </label>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {colorSwatches.map(color => {
                  const isSelected = selectedColor === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      style={{
                        width: '34px',
                        height: '34px',
                        borderRadius: '50%',
                        background: color,
                        border: isSelected ? '3px solid #ffffff' : 'none',
                        boxShadow: isSelected ? `0 0 12px ${color}` : 'none',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      {isSelected && <Check size={16} color="#000000" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              onClick={handleCreate}
              style={{
                width: '100%',
                padding: '14px',
                borderRadius: '16px',
                background: 'linear-gradient(135deg, #4ade80, #16a34a)',
                color: '#000000',
                fontWeight: 900,
                fontSize: '1rem',
                border: 'none',
                boxShadow: '0 4px 18px rgba(74, 222, 128, 0.35)'
              }}
            >
              Skapa Kategori
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
