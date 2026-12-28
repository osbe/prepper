import React, { useState } from 'react';
import { MapPin, Plus, ChevronRight, CornerDownRight } from 'lucide-react';
import {
  parseLocationPath,
  formatLocationPath,
  LOCATION_SEPARATOR,
  getAllDistinctLocations
} from '../utils/locationUtils';
import type { StockEntry } from '../types/inventory';

interface LocationPickerProps {
  value: string;
  onChange: (value: string) => void;
  stockEntries: StockEntry[];
  presetLocations?: string[];
}

export const LocationPicker: React.FC<LocationPickerProps> = ({
  value,
  onChange,
  stockEntries,
  presetLocations = []
}) => {
  const [isBuildingPath, setIsBuildingPath] = useState(false);
  const [newSubSegment, setNewSubSegment] = useState('');

  const distinctLocations = getAllDistinctLocations(stockEntries, presetLocations);
  const currentSegments = parseLocationPath(value);

  const handleSelectPreset = (presetPath: string) => {
    onChange(presetPath);
  };

  const handleAddSubSegment = () => {
    if (!newSubSegment.trim()) return;
    const updated = [...currentSegments, newSubSegment.trim()];
    onChange(formatLocationPath(updated));
    setNewSubSegment('');
    setIsBuildingPath(false);
  };

  const handleRemoveSegment = (index: number) => {
    const updated = currentSegments.slice(0, index);
    onChange(formatLocationPath(updated));
  };

  return (
    <div className="location-picker">
      {/* Primary Input */}
      <div style={{ position: 'relative' }}>
        <input
          type="text"
          className="form-control"
          placeholder="e.g. Basement Storage A / Shelf 2 / Box 3"
          value={value}
          onChange={e => onChange(e.target.value)}
          style={{
            paddingLeft: '34px',
            fontFamily: 'monospace',
            fontSize: '0.88rem'
          }}
        />
        <MapPin
          size={16}
          color="var(--accent-cyan)"
          style={{
            position: 'absolute',
            left: '10px',
            top: '50%',
            transform: 'translateY(-50%)'
          }}
        />
      </div>

      {/* Interactive Breadcrumb Hierarchy Bar */}
      {currentSegments.length > 0 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '6px',
            marginTop: '8px',
            background: 'rgba(6, 182, 212, 0.08)',
            padding: '6px 10px',
            borderRadius: '8px',
            border: '1px solid rgba(6, 182, 212, 0.2)'
          }}
        >
          <span style={{ fontSize: '0.72rem', color: 'var(--accent-cyan)', fontWeight: 700 }}>
            Hierarchy:
          </span>

          {currentSegments.map((segment, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && <ChevronRight size={14} color="var(--color-text-muted)" />}
              <span
                style={{
                  fontSize: '0.78rem',
                  padding: '2px 8px',
                  background: 'var(--bg-card)',
                  borderRadius: '12px',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--color-text-main)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  cursor: 'pointer'
                }}
                title="Click to trim hierarchy to this level"
                onClick={() => handleRemoveSegment(idx + 1)}
              >
                {idx === 0 ? '🏠' : idx === 1 ? '📁' : '📦'} {segment}
              </span>
            </React.Fragment>
          ))}

          {!isBuildingPath && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setIsBuildingPath(true)}
              style={{
                fontSize: '0.72rem',
                padding: '2px 8px',
                borderRadius: '12px',
                marginLeft: 'auto',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px'
              }}
            >
              <Plus size={12} /> Sub-location
            </button>
          )}
        </div>
      )}

      {/* Add Sub-location input inline */}
      {isBuildingPath && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            marginTop: '8px',
            padding: '8px',
            background: 'var(--bg-input)',
            borderRadius: '8px',
            border: '1px dashed var(--accent-cyan)'
          }}
        >
          <CornerDownRight size={14} color="var(--accent-cyan)" />
          <input
            type="text"
            className="form-control form-control-sm"
            placeholder={
              currentSegments.length === 1
                ? 'e.g. Shelf 2, Rack B'
                : 'e.g. Box 4, Ammo Can A'
            }
            value={newSubSegment}
            onChange={e => setNewSubSegment(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddSubSegment();
              }
            }}
            autoFocus
            style={{ flex: 1, fontSize: '0.8rem' }}
          />
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleAddSubSegment}
            style={{ fontSize: '0.75rem', padding: '4px 10px' }}
          >
            Add
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setIsBuildingPath(false)}
            style={{ fontSize: '0.75rem', padding: '4px 8px' }}
          >
            Cancel
          </button>
        </div>
      )}

      {/* Preset / Existing Location Suggestion Chips */}
      {distinctLocations.length > 0 && (
        <div style={{ marginTop: '10px' }}>
          <div
            style={{
              fontSize: '0.72rem',
              color: 'var(--color-text-muted)',
              marginBottom: '6px',
              fontWeight: 600
            }}
          >
            Quick Select Existing Locations:
          </div>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '6px',
              maxHeight: '110px',
              overflowY: 'auto'
            }}
          >
            {distinctLocations.map(loc => {
              const isSelected = value === loc;
              return (
                <button
                  key={loc}
                  type="button"
                  onClick={() => handleSelectPreset(loc)}
                  style={{
                    padding: '4px 9px',
                    borderRadius: '12px',
                    fontSize: '0.75rem',
                    background: isSelected
                      ? 'rgba(6, 182, 212, 0.25)'
                      : 'var(--bg-input)',
                    border: `1px solid ${
                      isSelected ? 'var(--accent-cyan)' : 'var(--border-subtle)'
                    }`,
                    color: isSelected
                      ? 'var(--accent-cyan)'
                      : 'var(--color-text-muted)',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <MapPin size={11} />
                  <span>{loc.replace(new RegExp(LOCATION_SEPARATOR, 'g'), ' › ')}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
