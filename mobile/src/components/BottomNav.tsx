import React from 'react';
import { Home, Layers, Plus, ShoppingBag, RefreshCw } from 'lucide-react';
import type { SyncStatusState } from '../services/syncService';

interface BottomNavProps {
  activeTab: string;
  onSelectTab: (tab: string) => void;
  onOpenLocations: () => void;
  onOpenShoppingList: () => void;
  onAddProduct: () => void;
  syncState: SyncStatusState;
  onOpenSync: () => void;
  canWrite: boolean;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  onOpenLocations,
  onOpenShoppingList,
  onAddProduct,
  syncState,
  onOpenSync,
  canWrite
}) => {
  return (
    <nav className="bottom-nav">
      {/* Home / Overview Tab */}
      <button
        className={`nav-item ${activeTab === 'all' ? 'active' : ''}`}
        onClick={() => onSelectTab('all')}
        title="Home Vault Overview"
      >
        <Home size={20} />
        <span>Home</span>
      </button>

      {/* Locations Tab */}
      <button
        className="nav-item"
        onClick={onOpenLocations}
        title="Location Hierarchy"
      >
        <Layers size={20} color="var(--accent-cyan)" />
        <span>Locations</span>
      </button>

      {/* Center Floating Plus Button */}
      {canWrite && (
        <button
          className="btn btn-primary"
          style={{
            width: '50px',
            height: '50px',
            borderRadius: '50%',
            padding: 0,
            boxShadow: '0 4px 18px rgba(74, 222, 128, 0.4)',
            transform: 'translateY(-12px)',
            background: 'linear-gradient(135deg, #4ade80, #16a34a)',
            border: 'none'
          }}
          onClick={onAddProduct}
          title="Add New Item"
        >
          <Plus size={26} color="#000000" />
        </button>
      )}

      {/* Shopping List Tab */}
      <button
        className="nav-item"
        onClick={onOpenShoppingList}
        title="Shopping List & Restock Plan"
      >
        <ShoppingBag size={20} color="var(--accent-emerald)" />
        <span>Plan</span>
      </button>

      {/* Sync Status Tab */}
      <button
        className="nav-item"
        onClick={onOpenSync}
        style={{ position: 'relative' }}
        title="Sync Queue & Connection"
      >
        <RefreshCw size={20} className={syncState.isSyncing ? 'spin' : ''} />
        <span>Sync</span>

        {syncState.pendingCount > 0 && (
          <span
            style={{
              position: 'absolute',
              top: '4px',
              right: '12px',
              background: '#f59e0b',
              color: '#000000',
              borderRadius: '50%',
              width: '16px',
              height: '16px',
              fontSize: '0.65rem',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            {syncState.pendingCount}
          </span>
        )}
      </button>
    </nav>
  );
};
