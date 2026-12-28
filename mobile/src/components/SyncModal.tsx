import React, { useState, useEffect } from 'react';
import { X, RefreshCw, Trash2, Wifi, WifiOff, CheckCircle2, Clock } from 'lucide-react';
import { triggerSync, clearErrorQueue, discardQueueAction, type SyncStatusState } from '../services/syncService';
import { db } from '../db/database';
import type { SyncAction } from '../types/inventory';
import type { ApiConfig } from '../api/prepperApi';

interface SyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  syncState: SyncStatusState;
  apiConfig: ApiConfig;
}

export const SyncModal: React.FC<SyncModalProps> = ({
  isOpen,
  onClose,
  syncState,
  apiConfig
}) => {
  const [queuedActions, setQueuedActions] = useState<SyncAction[]>([]);
  const [loading, setLoading] = useState(false);

  const loadQueue = async () => {
    const actions = await db.syncQueue.orderBy('timestamp').toArray();
    setQueuedActions(actions);
  };

  useEffect(() => {
    if (isOpen) {
      loadQueue();
    }
  }, [isOpen, syncState]);

  if (!isOpen) return null;

  const handleSyncNow = async () => {
    setLoading(true);
    await triggerSync(apiConfig, true);
    await loadQueue();
    setLoading(false);
  };

  const handleClearErrors = async () => {
    if (confirm('Are you sure you want to clear all failed offline changes? Local inventory will be reverted.')) {
      await clearErrorQueue();
      await loadQueue();
    }
  };

  const handleDeleteItem = async (id?: number) => {
    if (!id) return;
    if (confirm('Are you sure you want to discard this queued offline change? Your local inventory will be reverted.')) {
      await discardQueueAction(id);
      await loadQueue();
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: '600px' }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <RefreshCw size={22} color="var(--primary-blue)" />
            <div>
              <h2 className="modal-title">Sync Manager & Queue</h2>
              <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                Offline-First Data Synchronization
              </span>
            </div>
          </div>
          <button className="close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {/* Connection Status Box */}
        <div
          style={{
            background: 'var(--bg-input)',
            borderRadius: 'var(--radius-md)',
            padding: '14px',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {syncState.isOnline ? (
              <div style={{ background: 'rgba(16,185,129,0.2)', padding: '8px', borderRadius: '50%' }}>
                <Wifi size={20} color="var(--accent-emerald)" />
              </div>
            ) : (
              <div style={{ background: 'rgba(245,158,11,0.2)', padding: '8px', borderRadius: '50%' }}>
                <WifiOff size={20} color="var(--accent-amber)" />
              </div>
            )}
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                {syncState.isOnline
                  ? 'Network Connected & Server Online'
                  : typeof navigator !== 'undefined' && !navigator.onLine
                  ? 'Offline (No Network Connection)'
                  : 'Offline Mode Active (Backend Unreachable)'}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                Server: {apiConfig.baseUrl} | Last Synced: {syncState.lastSyncedAt || 'Never'}
              </div>
            </div>
          </div>

          <button
            className="btn btn-primary btn-sm"
            onClick={handleSyncNow}
            disabled={loading || syncState.isSyncing}
          >
            <RefreshCw size={14} className={syncState.isSyncing ? 'spin' : ''} />
            {syncState.isSyncing ? 'Syncing...' : 'Sync Now'}
          </button>
        </div>

        {/* Queued Actions List */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--color-text-muted)' }}>
              PENDING OFFLINE MUTATIONS ({queuedActions.length})
            </span>

            {syncState.errorCount > 0 && (
              <button
                className="btn btn-danger btn-sm"
                onClick={handleClearErrors}
                style={{ padding: '4px 8px', fontSize: '0.75rem' }}
              >
                <Trash2 size={12} /> Clear Failed Items
              </button>
            )}
          </div>

          <div
            style={{
              maxHeight: '300px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px'
            }}
          >
            {queuedActions.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '24px',
                  background: 'rgba(0,0,0,0.2)',
                  borderRadius: 'var(--radius-md)',
                  color: 'var(--color-text-dim)',
                  fontSize: '0.85rem'
                }}
              >
                <CheckCircle2 size={24} color="var(--accent-emerald)" style={{ margin: '0 auto 8px auto' }} />
                All local inventory changes are fully synchronized with the K8s backend server!
              </div>
            ) : (
              queuedActions.map(action => (
                <div
                  key={action.id}
                  style={{
                    background: 'var(--bg-input)',
                    borderRadius: 'var(--radius-sm)',
                    padding: '10px 12px',
                    border: `1px solid ${action.status === 'error' ? 'rgba(239, 68, 68, 0.4)' : 'var(--border-subtle)'}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span
                        style={{
                          fontWeight: 700,
                          fontSize: '0.8rem',
                          color:
                            action.type.startsWith('CREATE')
                              ? 'var(--accent-emerald)'
                              : action.type.startsWith('DELETE')
                              ? 'var(--accent-red)'
                              : 'var(--primary-blue)'
                        }}
                      >
                        {action.type}
                      </span>
                      <span style={{ fontSize: '0.72rem', color: 'var(--color-text-dim)' }}>
                        <Clock size={10} style={{ display: 'inline', marginRight: '2px' }} />
                        {new Date(action.timestamp).toLocaleTimeString()}
                      </span>
                    </div>

                    {action.errorMessage && (
                      <div style={{ fontSize: '0.75rem', color: 'var(--accent-red)', marginTop: '2px' }}>
                        Error: {action.errorMessage}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span
                      style={{
                        fontSize: '0.72rem',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        fontWeight: 600,
                        background:
                          action.status === 'error'
                            ? 'rgba(239, 68, 68, 0.2)'
                            : action.status === 'syncing'
                            ? 'rgba(59, 130, 246, 0.2)'
                            : 'rgba(245, 158, 11, 0.2)',
                        color:
                          action.status === 'error'
                            ? 'var(--accent-red)'
                            : action.status === 'syncing'
                            ? 'var(--primary-blue)'
                            : 'var(--accent-amber)'
                      }}
                    >
                      {action.status.toUpperCase()}
                    </span>

                    <button
                      className="close-btn"
                      onClick={() => handleDeleteItem(action.id)}
                      title="Discard item"
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '10px' }}>
          <button className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
