import React, { useState } from 'react';
import { X, Settings, CheckCircle2, AlertCircle, RefreshCw, Key, Globe, Database } from 'lucide-react';
import { prepperApi, type ApiConfig } from '../api/prepperApi';
import type { CurrentUser } from '../types/inventory';
import { createProductOffline, createStockEntryOffline } from '../services/syncService';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  apiConfig: ApiConfig;
  onSaveConfig: (newConfig: ApiConfig) => void;
  currentUser?: CurrentUser | null;
  onRefreshState: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  apiConfig,
  onSaveConfig,
  onRefreshState
}) => {
  const [baseUrl, setBaseUrl] = useState(apiConfig.baseUrl || 'http://localhost:8080');
  const [username, setUsername] = useState(apiConfig.username || 'admin');
  const [password, setPassword] = useState(apiConfig.password || 'admin');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  if (!isOpen) return null;

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const config: ApiConfig = { baseUrl, username, password };
      const me = await prepperApi.getMe(config);
      setTestResult({
        success: true,
        message: `Authenticated as '${me.username}'. Roles: ${me.roles.join(', ')} (Can Write: ${me.canWrite})`
      });
    } catch (err: any) {
      setTestResult({
        success: false,
        message: err.message || 'Connection failed'
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveConfig({
      baseUrl: baseUrl.trim().replace(/\/+$/, ''),
      username: username.trim(),
      password
    });
    onClose();
  };

  const handleSeedSampleData = async () => {
    if (!confirm('Add emergency prepper sample inventory (Water, Freeze Dried Food, First Aid, Fuel)?')) {
      return;
    }

    const waterProd = await createProductOffline({
      name: 'Drinking Water (Bottled)',
      category: 'WATER',
      unit: 'LITERS',
      targetQuantity: 100,
      notes: 'Store in dark cool basement shelf'
    });

    const exp1 = new Date();
    exp1.setMonth(exp1.getMonth() + 18);
    await createStockEntryOffline(waterProd.id, {
      quantity: 60,
      subType: '1.5L Bottles',
      expiryDate: exp1.toISOString().split('T')[0],
      location: 'Basement Storage A'
    });

    const mreProd = await createProductOffline({
      name: 'Emergency MRE Rations',
      category: 'FREEZE_DRIED',
      unit: 'CANS',
      targetQuantity: 30,
      notes: '25-year shelf life freeze-dried meals'
    });

    const exp2 = new Date();
    exp2.setFullYear(exp2.getFullYear() + 10);
    await createStockEntryOffline(mreProd.id, {
      quantity: 25,
      subType: 'Mountain House Bucket',
      expiryDate: exp2.toISOString().split('T')[0],
      location: 'Pantry Shelf B'
    });

    const medProd = await createProductOffline({
      name: 'First Aid & Bandages',
      category: 'MEDICINE',
      unit: 'PIECES',
      targetQuantity: 15,
      notes: 'Sterile gauze, antiseptics & burn cream'
    });

    const exp3 = new Date();
    exp3.setDate(exp3.getDate() + 15);
    await createStockEntryOffline(medProd.id, {
      quantity: 12,
      subType: 'Trauma Kit Alpha',
      expiryDate: exp3.toISOString().split('T')[0],
      location: 'Medical Cabinet'
    });

    const fuelProd = await createProductOffline({
      name: 'Propane Canisters',
      category: 'FUEL',
      unit: 'KG',
      targetQuantity: 40,
      notes: 'For portable emergency camp stove'
    });

    const exp4 = new Date();
    exp4.setDate(exp4.getDate() - 5);
    await createStockEntryOffline(fuelProd.id, {
      quantity: 5,
      subType: '450g Coleman Canister',
      expiryDate: exp4.toISOString().split('T')[0],
      location: 'Shed'
    });

    onRefreshState();
    alert('Sample prepper inventory loaded successfully!');
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Settings size={22} color="var(--primary-blue)" />
            <div>
              <h2 className="modal-title">App Settings & Server Config</h2>
              <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                K8s Backend Connection & Credentials
              </span>
            </div>
          </div>
          <button className="close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="form-group">
            <label className="form-label">
              <Globe size={14} style={{ display: 'inline', marginRight: '4px' }} /> Backend Service Base URL
            </label>
            <input
              type="url"
              className="form-control"
              placeholder="http://localhost:8080 or https://prepper.example.com"
              value={baseUrl}
              onChange={e => setBaseUrl(e.target.value)}
              required
            />
            <span style={{ fontSize: '0.75rem', color: 'var(--color-text-dim)' }}>
              Target cluster endpoint hosting prepper-backend.
            </span>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">
                <Key size={14} style={{ display: 'inline', marginRight: '4px' }} /> Username
              </label>
              <input
                type="text"
                className="form-control"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="admin or user"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <input
                type="password"
                className="form-control"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
          </div>

          {testResult && (
            <div
              style={{
                background: testResult.success ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                border: `1px solid ${testResult.success ? 'rgba(16, 185, 129, 0.4)' : 'rgba(239, 68, 68, 0.4)'}`,
                color: testResult.success ? 'var(--accent-emerald)' : 'var(--accent-red)',
                borderRadius: 'var(--radius-md)',
                padding: '10px 14px',
                fontSize: '0.82rem',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              {testResult.success ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
              <span>{testResult.message}</span>
            </div>
          )}

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleTestConnection}
              disabled={testing}
            >
              <RefreshCw size={14} className={testing ? 'spin' : ''} />
              {testing ? 'Testing...' : 'Test Connection (/me)'}
            </button>
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border-subtle)', margin: '6px 0' }} />

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>Sample Inventory Data</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                Populate local database with prepper items
              </div>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleSeedSampleData}
            >
              <Database size={14} /> Seed Demo Data
            </button>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
