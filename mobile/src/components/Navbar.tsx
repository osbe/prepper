import React from 'react';
import { Mountain, Settings, Wifi, WifiOff, AlertTriangle, Layers, BarChart3, RefreshCw } from 'lucide-react';
import type { SyncStatusState } from '../services/syncService';

interface NavbarProps {
  syncState: SyncStatusState;
  onOpenSync: () => void;
  onOpenSettings: () => void;
  onOpenLocations: () => void;
  onOpenOverview: () => void;
  locationCount?: number;
  selectedLocationFilter?: string;
  canWrite: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  syncState,
  onOpenSync,
  onOpenSettings,
  onOpenLocations,
  onOpenOverview,
  locationCount = 0,
  selectedLocationFilter = ''
}) => {
  return (
    <header className="app-header">
      {/* Brand Logo + Title + Tagline */}
      <div className="brand-container">
        <div
          style={{
            width: '36px',
            height: '36px',
            borderRadius: '10px',
            background: 'linear-gradient(135deg, #4ade80, #16a34a)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#000000',
            boxShadow: '0 0 14px rgba(74, 222, 128, 0.4)'
          }}
        >
          <Mountain size={20} />
        </div>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <h1
              style={{
                fontFamily: 'var(--font-heading)',
                fontSize: '1.2rem',
                fontWeight: 900,
                color: '#ffffff',
                letterSpacing: '-0.02em',
                margin: 0
              }}
            >
              Bered.
            </h1>
          </div>
          <p
            style={{
              fontSize: '0.68rem',
              color: '#94a3b8',
              margin: 0,
              display: 'inline-block'
            }}
            className="btn-label-desktop"
          >
            Tryggare idag. Starkare imorgon.
          </p>
        </div>
      </div>

      {/* Top Header Actions / Navigation */}
      <div className="header-actions">
        {/* Overview / Analytics Button */}
        <button
          className="btn btn-secondary btn-sm"
          onClick={onOpenOverview}
          title="Visa beredskapsöversikt och grafer"
          style={{ padding: '6px 10px', display: 'flex', alignItems: 'center', gap: '5px' }}
        >
          <BarChart3 size={15} color="#4ade80" />
          <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>Översikt</span>
        </button>

        {/* Location Management Button */}
        <button
          className={`btn ${selectedLocationFilter ? 'btn-primary' : 'btn-secondary'} btn-sm`}
          onClick={onOpenLocations}
          title="Placeringar och förvaring"
          style={{ padding: '6px 10px', display: 'flex', alignItems: 'center', gap: '5px' }}
        >
          <Layers size={15} color={selectedLocationFilter ? '#ffffff' : '#38bdf8'} />
          <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>
            {selectedLocationFilter ? 'Placering' : 'Placering'}
          </span>
          {locationCount > 0 && (
            <span
              style={{
                fontSize: '0.68rem',
                background: selectedLocationFilter ? 'rgba(255, 255, 255, 0.25)' : 'rgba(56, 189, 248, 0.2)',
                padding: '1px 6px',
                borderRadius: '10px',
                fontWeight: 700
              }}
            >
              {locationCount}
            </span>
          )}
        </button>

        {/* Online / Offline Status Badge */}
        <button
          className={`status-badge ${syncState.isOnline ? 'online' : 'offline'}`}
          onClick={onOpenSync}
          title="Anslutningsstatus och synkkö"
        >
          <span className="status-dot" />
          {syncState.isOnline ? <Wifi size={13} /> : <WifiOff size={13} />}

          {syncState.isSyncing && (
            <RefreshCw size={12} style={{ animation: 'spin 1s linear infinite' }} />
          )}

          {syncState.pendingCount > 0 && (
            <span
              style={{
                background: '#fbbf24',
                color: '#000000',
                borderRadius: '10px',
                padding: '1px 5px',
                fontSize: '0.68rem',
                fontWeight: 800
              }}
            >
              {syncState.pendingCount}
            </span>
          )}

          {syncState.errorCount > 0 && <AlertTriangle size={13} color="#f87171" />}
        </button>

        {/* Settings button */}
        <button
          className="btn btn-secondary btn-sm"
          onClick={onOpenSettings}
          title="Inställningar"
          style={{ padding: '7px' }}
        >
          <Settings size={17} />
        </button>
      </div>
    </header>
  );
};
