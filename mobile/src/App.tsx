import { useState, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, DEFAULT_SERVER_URL, setStoredSetting } from './db/database';
import type {
  CurrentUser,
  Product,
  ProductRequest,
  StockEntry,
  StockEntryRequest
} from './types/inventory';
import { prepperApi, type ApiConfig } from './api/prepperApi';
import {
  subscribeSyncStatus,
  createProductOffline,
  updateProductOffline,
  deleteProductOffline,
  createStockEntryOffline,
  updateStockEntryOffline,
  deleteStockEntryOffline,
  consumeStockOffline,
  triggerSync,
  checkServerHealth,
  setServerReachable,
  isNetworkError,
  type SyncStatusState
} from './services/syncService';

import { Navbar } from './components/Navbar';
import { StatsHeader } from './components/StatsHeader';
import { ProductCard } from './components/ProductCard';
import { ProductModal } from './components/ProductModal';
import { StockModal } from './components/StockModal';
import { ConsumeModal } from './components/ConsumeModal';
import { RestockModal } from './components/RestockModal';
import { SyncModal } from './components/SyncModal';
import { SettingsModal } from './components/SettingsModal';
import { BottomNav } from './components/BottomNav';
import { UrgentAlertBanner } from './components/UrgentAlertBanner';
import { ShoppingListModal } from './components/ShoppingListModal';
import { LocationManagementModal } from './components/LocationManagementModal';
import { ReadinessHeader } from './components/ReadinessHeader';
import { CategoryGrid } from './components/CategoryGrid';
import { BeredMetricsRow } from './components/BeredMetricsRow';
import { AddMethodModal } from './components/AddMethodModal';
import { BarcodeScannerModal } from './components/BarcodeScannerModal';
import { OverviewModal } from './components/OverviewModal';
import { ItemOptionsDrawer } from './components/ItemOptionsDrawer';
import { QuantityKeypadModal } from './components/QuantityKeypadModal';
import { CategoryManagementModal } from './components/CategoryManagementModal';
import { isSubLocationOf, getAllDistinctLocations } from './utils/locationUtils';
import { Search, Plus, PackageX, RefreshCw, ShoppingBag, MapPin, X as XIcon } from 'lucide-react';
import { amountOf } from './types/inventory';

export function App() {
  const products = useLiveQuery(() => db.products.toArray(), []) || [];
  const stockEntries = useLiveQuery(() => db.stockEntries.toArray(), []) || [];
  const settingsArray = useLiveQuery(() => db.settings.toArray(), []) || [];

  const [selectedLocationFilter, setSelectedLocationFilter] = useState<string>('');
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

  const [isAddMethodModalOpen, setIsAddMethodModalOpen] = useState(false);
  const [isBarcodeScannerModalOpen, setIsBarcodeScannerModalOpen] = useState(false);
  const [isOverviewModalOpen, setIsOverviewModalOpen] = useState(false);
  const [isItemOptionsDrawerOpen, setIsItemOptionsDrawerOpen] = useState(false);
  const [isQuantityKeypadModalOpen, setIsQuantityKeypadModalOpen] = useState(false);
  const [isCategoryManagementModalOpen, setIsCategoryManagementModalOpen] = useState(false);
  const [selectedItemForOptions, setSelectedItemForOptions] = useState<Product | null>(null);

  const [apiConfig, setApiConfig] = useState<ApiConfig>({
    baseUrl: DEFAULT_SERVER_URL,
    username: 'admin',
    password: 'admin'
  });

  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [canWrite, setCanWrite] = useState<boolean>(true);

  const [syncState, setSyncState] = useState<SyncStatusState>({
    isOnline: navigator.onLine,
    isSyncing: false,
    pendingCount: 0,
    errorCount: 0,
    isServerReachable: navigator.onLine
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [activeFilter, setActiveFilter] = useState<string>('all');

  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState<Product | null>(null);

  const [isStockModalOpen, setIsStockModalOpen] = useState(false);
  const [stockProduct, setStockProduct] = useState<Product | null>(null);
  const [stockToEdit, setStockToEdit] = useState<StockEntry | null>(null);

  const [isConsumeModalOpen, setIsConsumeModalOpen] = useState(false);
  const [consumeProduct, setConsumeProduct] = useState<Product | null>(null);
  const [consumeTargetEntry, setConsumeTargetEntry] = useState<StockEntry | null>(null);

  const [isRestockModalOpen, setIsRestockModalOpen] = useState(false);
  const [restockProduct, setRestockProduct] = useState<Product | null>(null);

  const [isShoppingListModalOpen, setIsShoppingListModalOpen] = useState(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);

  useEffect(() => {
    return subscribeSyncStatus(state => {
      setSyncState(state);
    });
  }, []);

  useEffect(() => {
    if (settingsArray.length > 0) {
      const urlSetting = settingsArray.find(s => s.key === 'serverUrl')?.value || DEFAULT_SERVER_URL;
      const userSetting = settingsArray.find(s => s.key === 'username')?.value || 'admin';
      const passSetting = settingsArray.find(s => s.key === 'password')?.value || 'admin';

      setApiConfig(prev => {
        if (
          prev.baseUrl === urlSetting &&
          prev.username === userSetting &&
          prev.password === passSetting
        ) {
          return prev;
        }
        return {
          baseUrl: urlSetting,
          username: userSetting,
          password: passSetting
        };
      });
    }
  }, [settingsArray]);

  useEffect(() => {
    let active = true;

    async function checkAuthAndSync() {
      if (!navigator.onLine) {
        setCanWrite(true);
        return;
      }
      const healthy = await checkServerHealth(apiConfig);
      if (!active) return;

      if (healthy) {
        try {
          const user = await prepperApi.getMe(apiConfig);
          if (active) {
            setCurrentUser(user);
            setCanWrite(user.canWrite);
          }
        } catch (err) {
          if (active) {
            if (isNetworkError(err)) {
              setServerReachable(false);
            }
            setCanWrite(true);
          }
        }
        if (active) {
          triggerSync(apiConfig);
        }
      } else {
        if (active) {
          setCanWrite(true);
        }
      }
    }

    checkAuthAndSync();

    // Health check polling every 15 seconds to auto-detect backend startup/shutdown
    const interval = setInterval(() => {
      if (active) {
        checkServerHealth(apiConfig);
      }
    }, 15000);

    const handleOnline = () => {
      if (active) {
        checkServerHealth(apiConfig).then(healthy => {
          if (healthy) {
            triggerSync(apiConfig);
          }
        });
      }
    };

    const handleFocus = () => {
      if (active) {
        checkServerHealth(apiConfig);
      }
    };

    const handleOffline = () => {
      if (active) {
        setServerReachable(false);
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('offline', handleOffline);

    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('offline', handleOffline);
    };
  }, [apiConfig.baseUrl, apiConfig.username, apiConfig.password]);

  const handleSaveConfig = async (newConfig: ApiConfig) => {
    setApiConfig(newConfig);
    await setStoredSetting('serverUrl', newConfig.baseUrl);
    await setStoredSetting('username', newConfig.username);
    await setStoredSetting('password', newConfig.password);
    checkServerHealth(newConfig).then(healthy => {
      if (healthy) {
        triggerSync(newConfig, true);
      }
    });
  };

  const handleSaveProduct = async (request: ProductRequest, existingId?: number | string) => {
    if (existingId) {
      await updateProductOffline(existingId, request, apiConfig);
    } else {
      await createProductOffline(request, apiConfig);
    }
  };

  const handleDeleteProduct = async (id: number | string) => {
    if (confirm('Are you sure you want to delete this product and all its stock batches?')) {
      await deleteProductOffline(id, apiConfig);
    }
  };

  const handleSaveStockEntry = async (request: StockEntryRequest, stockId?: number | string) => {
    if (stockId) {
      await updateStockEntryOffline(stockId, request, apiConfig);
    } else if (stockProduct) {
      await createStockEntryOffline(stockProduct.id, request, apiConfig);
    }
  };

  const handleDeleteStockEntry = async (entry: StockEntry) => {
    if (confirm('Delete this stock batch?')) {
      await deleteStockEntryOffline(entry.id, apiConfig);
    }
  };

  const handleConfirmConsume = async (product: Product, amount: number, targetEntry?: StockEntry) => {
    if (targetEntry) {
      await consumeStockOffline(targetEntry.id, amount, apiConfig);
    } else {
      const pEntries = stockEntries
        .filter(s => String(s.productId) === String(product.id))
        .sort((a, b) => (a.expiryDate || '').localeCompare(b.expiryDate || ''));

      let remainingToConsume = amount;
      for (const entry of pEntries) {
        if (remainingToConsume <= 0) break;
        const draw = Math.min(amountOf(entry), remainingToConsume);
        await consumeStockOffline(entry.id, draw, apiConfig);
        remainingToConsume -= draw;
      }
    }
  };

  const handleConfirmRestock = async (product: Product, request: StockEntryRequest) => {
    await createStockEntryOffline(product.id, request, apiConfig);
  };

  const filteredProducts = products.filter(product => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = product.name.toLowerCase().includes(q);
      const matchCategory = product.category.toLowerCase().includes(q);
      const matchNotes = (product.notes || '').toLowerCase().includes(q);
      if (!matchName && !matchCategory && !matchNotes) return false;
    }

    if (selectedCategory !== 'ALL' && product.category !== selectedCategory) {
      return false;
    }

    const pStockEntries = stockEntries.filter(s => String(s.productId) === String(product.id));

    if (selectedLocationFilter) {
      const hasMatchingLocation = pStockEntries.some(
        s => s.location && isSubLocationOf(s.location, selectedLocationFilter)
      );
      if (!hasMatchingLocation) return false;
    }

    const currentStock = product.currentStock ?? pStockEntries.reduce((acc, s) => acc + amountOf(s), 0);

    if (activeFilter === 'low') {
      if (product.targetQuantity <= 0) return false;
      return currentStock < product.targetQuantity / 4;
    }

    if (activeFilter === 'expiring') {
      return pStockEntries.some(s => s.expiryStatus === 'APPROACHING');
    }

    if (activeFilter === 'expired') {
      return pStockEntries.some(s => s.expiryStatus === 'EXPIRED');
    }

    return true;
  });

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar
        syncState={syncState}
        onOpenSync={() => setIsSyncModalOpen(true)}
        onOpenSettings={() => setIsSettingsModalOpen(true)}
        onOpenLocations={() => setIsLocationModalOpen(true)}
        onOpenOverview={() => setIsOverviewModalOpen(true)}
        locationCount={getAllDistinctLocations(stockEntries).length}
        selectedLocationFilter={selectedLocationFilter}
        canWrite={canWrite}
      />

      <main className="main-content">
        <ReadinessHeader products={products} stockEntries={stockEntries} />

        <BeredMetricsRow
          products={products}
          stockEntries={stockEntries}
          activeFilter={activeFilter}
          onSelectFilter={setActiveFilter}
        />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#ffffff', letterSpacing: '0.04em' }}>
            KATEGORIER
          </span>
          {canWrite && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setIsCategoryManagementModalOpen(true)}
              style={{ fontSize: '0.72rem', padding: '2px 8px', borderRadius: '12px', color: '#4ade80' }}
            >
              + Ny kategori
            </button>
          )}
        </div>

        <CategoryGrid
          products={products}
          stockEntries={stockEntries}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
        />

        <StatsHeader
          products={products}
          stockEntries={stockEntries}
          activeFilter={activeFilter}
          onSelectFilter={setActiveFilter}
        />

        <UrgentAlertBanner
          products={products}
          stockEntries={stockEntries}
          onSelectFilter={setActiveFilter}
          onOpenShoppingList={() => setIsShoppingListModalOpen(true)}
        />

        {selectedLocationFilter && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'rgba(6, 182, 212, 0.12)',
              border: '1px solid var(--accent-cyan)',
              color: 'var(--accent-cyan)',
              padding: '8px 14px',
              borderRadius: '10px',
              fontSize: '0.84rem',
              fontWeight: 600,
              marginBottom: '14px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <MapPin size={16} color="var(--accent-cyan)" />
              <span>
                Filtering by Location: <strong>{selectedLocationFilter}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedLocationFilter('')}
              style={{
                background: 'rgba(6, 182, 212, 0.2)',
                border: '1px solid var(--accent-cyan)',
                color: 'var(--accent-cyan)',
                borderRadius: '6px',
                padding: '2px 8px',
                cursor: 'pointer',
                fontSize: '0.75rem',
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}
              title="Clear Location Filter"
            >
              <XIcon size={12} /> Clear Filter
            </button>
          </div>
        )}

        {/* Search & Actions Control Bar */}
        <div className="filter-bar">
          <div className="search-input-group">
            <Search size={18} className="search-icon" />
            <input
              type="text"
              placeholder="Search products, notes, or categories..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--color-text-muted)',
                  cursor: 'pointer'
                }}
              >
                <XIcon size={14} />
              </button>
            )}
          </div>

          <select
            className="category-select"
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
          >
            <option value="ALL">All Categories</option>
            <option value="WATER">💧 Water</option>
            <option value="PRESERVED_FOOD">🥫 Preserved Food</option>
            <option value="DRY_GOODS">🌾 Dry Goods</option>
            <option value="FREEZE_DRIED">🧊 Freeze Dried</option>
            <option value="MEDICINE">🩹 Medicine</option>
            <option value="FUEL">⛽ Fuel</option>
            <option value="STAPLES">📦 Staples</option>
            <option value="OTHER">📁 Other</option>
          </select>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setIsShoppingListModalOpen(true)}
              title="View restock plan and shopping checklist"
              style={{ background: 'rgba(16, 185, 129, 0.15)', color: 'var(--accent-emerald)', borderColor: 'rgba(16, 185, 129, 0.3)' }}
            >
              <ShoppingBag size={16} />
              <span className="btn-label-desktop">Shopping List</span>
            </button>

            <button
              className="btn btn-secondary btn-sm"
              onClick={() => triggerSync(apiConfig, true)}
              title="Force refresh inventory from server"
              style={{ padding: '8px 10px' }}
            >
              <RefreshCw size={16} className={syncState.isSyncing ? 'spin' : ''} />
            </button>

            {canWrite && (
              <button
                className="btn btn-primary"
                onClick={() => {
                  setProductToEdit(null);
                  setIsProductModalOpen(true);
                }}
              >
                <Plus size={18} />
                <span>Add Product</span>
              </button>
            )}
          </div>
        </div>

        {/* Active Filter Indicators & Reset Row */}
        {(searchQuery || selectedCategory !== 'ALL' || activeFilter !== 'all' || selectedLocationFilter) && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'rgba(15, 23, 42, 0.6)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '10px',
              padding: '6px 12px',
              marginBottom: '16px',
              fontSize: '0.78rem',
              color: 'var(--color-text-muted)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 600, color: 'var(--color-text-main)' }}>Active Filters:</span>
              {activeFilter !== 'all' && (
                <span className="badge" style={{ background: 'rgba(59, 130, 246, 0.2)', color: '#60a5fa' }}>
                  Tab: {activeFilter.toUpperCase()}
                </span>
              )}
              {selectedCategory !== 'ALL' && (
                <span className="badge" style={{ background: 'rgba(6, 182, 212, 0.2)', color: 'var(--accent-cyan)' }}>
                  Category: {selectedCategory}
                </span>
              )}
              {selectedLocationFilter && (
                <span className="badge" style={{ background: 'rgba(168, 85, 247, 0.2)', color: '#c084fc' }}>
                  Location: {selectedLocationFilter}
                </span>
              )}
              {searchQuery && (
                <span className="badge" style={{ background: 'rgba(245, 158, 11, 0.2)', color: 'var(--accent-amber)' }}>
                  Query: "{searchQuery}"
                </span>
              )}
            </div>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('ALL');
                setActiveFilter('all');
                setSelectedLocationFilter('');
              }}
              style={{ fontSize: '0.72rem', padding: '3px 8px', color: 'var(--accent-red)' }}
            >
              Reset Filters
            </button>
          </div>
        )}

        {filteredProducts.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '48px 16px',
              background: 'var(--bg-card)',
              border: '1px dashed var(--border-subtle)',
              borderRadius: 'var(--radius-xl)',
              color: 'var(--color-text-muted)'
            }}
          >
            <PackageX size={48} color="var(--color-text-dim)" style={{ marginBottom: '12px' }} />
            <h3 style={{ fontSize: '1.2rem', color: 'var(--color-text-main)', marginBottom: '6px' }}>
              No inventory products found
            </h3>
            <p style={{ fontSize: '0.88rem', maxWidth: '400px', margin: '0 auto 16px auto' }}>
              {searchQuery || selectedCategory !== 'ALL' || activeFilter !== 'all'
                ? 'Try adjusting your search query or category filters.'
                : 'Your offline prepper inventory vault is currently empty. Click below or open Settings to seed sample data!'}
            </p>
            {canWrite && (
              <button
                className="btn btn-primary"
                onClick={() => {
                  setProductToEdit(null);
                  setIsProductModalOpen(true);
                }}
              >
                <Plus size={18} /> Add First Product
              </button>
            )}
          </div>
        ) : (
          <div className="products-grid">
            {filteredProducts.map(product => {
              const pStockEntries = stockEntries.filter(
                s => String(s.productId) === String(product.id)
              );
              return (
                <ProductCard
                  key={product.id}
                  product={product}
                  stockEntries={pStockEntries}
                  canWrite={canWrite}
                  onEditProduct={prod => {
                    setSelectedItemForOptions(prod);
                    setIsItemOptionsDrawerOpen(true);
                  }}
                  onDeleteProduct={handleDeleteProduct}
                  onQuickConsume={(prod, entry) => {
                    setConsumeProduct(prod);
                    setConsumeTargetEntry(entry || null);
                    setIsConsumeModalOpen(true);
                  }}
                  onQuickRestock={prod => {
                    setRestockProduct(prod);
                    setIsRestockModalOpen(true);
                  }}
                  onAddStockEntry={prod => {
                    setStockProduct(prod);
                    setStockToEdit(null);
                    setIsStockModalOpen(true);
                  }}
                  onEditStockEntry={entry => {
                    const prod = products.find(p => String(p.id) === String(entry.productId));
                    setStockProduct(prod || null);
                    setStockToEdit(entry);
                    setIsStockModalOpen(true);
                  }}
                  onDeleteStockEntry={handleDeleteStockEntry}
                />
              );
            })}
          </div>
        )}
        {/* Sketch Quote Footer */}
        <div
          style={{
            textAlign: 'center',
            margin: '28px 0 14px 0',
            fontSize: '0.82rem',
            fontStyle: 'italic',
            color: '#64748b',
            letterSpacing: '0.02em'
          }}
        >
          "A calm today is a safer tomorrow."
        </div>
      </main>

      <BottomNav
        activeTab={activeFilter}
        onSelectTab={setActiveFilter}
        onOpenLocations={() => setIsLocationModalOpen(true)}
        onOpenShoppingList={() => setIsShoppingListModalOpen(true)}
        onAddProduct={() => setIsAddMethodModalOpen(true)}
        syncState={syncState}
        onOpenSync={() => setIsSyncModalOpen(true)}
        canWrite={canWrite}
      />

      <ProductModal
        isOpen={isProductModalOpen}
        onClose={() => setIsProductModalOpen(false)}
        onSave={handleSaveProduct}
        productToEdit={productToEdit}
      />

      <StockModal
        isOpen={isStockModalOpen}
        onClose={() => setIsStockModalOpen(false)}
        onSave={handleSaveStockEntry}
        product={stockProduct}
        stockToEdit={stockToEdit}
        stockEntries={stockEntries}
      />

      <ConsumeModal
        isOpen={isConsumeModalOpen}
        onClose={() => setIsConsumeModalOpen(false)}
        onConfirmConsume={handleConfirmConsume}
        product={consumeProduct}
        targetEntry={consumeTargetEntry}
        stockEntries={stockEntries}
      />

      <RestockModal
        isOpen={isRestockModalOpen}
        onClose={() => setIsRestockModalOpen(false)}
        onConfirmRestock={handleConfirmRestock}
        product={restockProduct}
        stockEntries={stockEntries}
      />

      <LocationManagementModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        stockEntries={stockEntries}
        products={products}
        apiConfig={apiConfig}
        canWrite={canWrite}
        selectedLocationFilter={selectedLocationFilter}
        onSelectLocationFilter={setSelectedLocationFilter}
        onRefreshState={() => triggerSync(apiConfig, true)}
      />

      <ShoppingListModal
        isOpen={isShoppingListModalOpen}
        onClose={() => setIsShoppingListModalOpen(false)}
        products={products}
        stockEntries={stockEntries}
        onQuickRestock={(prod: Product) => {
          setRestockProduct(prod);
          setIsRestockModalOpen(true);
        }}
      />

      <SyncModal
        isOpen={isSyncModalOpen}
        onClose={() => setIsSyncModalOpen(false)}
        syncState={syncState}
        apiConfig={apiConfig}
      />

      <SettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        apiConfig={apiConfig}
        onSaveConfig={handleSaveConfig}
        currentUser={currentUser}
        onRefreshState={() => triggerSync(apiConfig, true)}
      />

      <AddMethodModal
        isOpen={isAddMethodModalOpen}
        onClose={() => setIsAddMethodModalOpen(false)}
        onSelectScanBarcode={() => setIsBarcodeScannerModalOpen(true)}
        onSelectSearchItem={() => {
          setProductToEdit(null);
          setIsProductModalOpen(true);
        }}
        onSelectAddManual={() => {
          setProductToEdit(null);
          setIsProductModalOpen(true);
        }}
      />

      <BarcodeScannerModal
        isOpen={isBarcodeScannerModalOpen}
        onClose={() => setIsBarcodeScannerModalOpen(false)}
        onBarcodeScanned={(name, cat, unit) => {
          setProductToEdit({
            id: '',
            name,
            category: cat as any,
            unit: unit as any,
            targetQuantity: 10
          });
          setIsProductModalOpen(true);
        }}
      />

      <OverviewModal
        isOpen={isOverviewModalOpen}
        onClose={() => setIsOverviewModalOpen(false)}
        products={products}
        stockEntries={stockEntries}
      />

      <ItemOptionsDrawer
        isOpen={isItemOptionsDrawerOpen}
        onClose={() => setIsItemOptionsDrawerOpen(false)}
        product={selectedItemForOptions}
        onSelectEdit={() => {
          if (selectedItemForOptions) {
            setProductToEdit(selectedItemForOptions);
            setIsProductModalOpen(true);
          }
        }}
        onSelectMove={() => setIsLocationModalOpen(true)}
        onSelectAdjustQty={() => setIsQuantityKeypadModalOpen(true)}
        onSelectDuplicate={() => {
          if (selectedItemForOptions) {
            handleSaveProduct({
              name: `${selectedItemForOptions.name} (Kopia)`,
              category: selectedItemForOptions.category,
              unit: selectedItemForOptions.unit,
              targetQuantity: selectedItemForOptions.targetQuantity,
              notes: selectedItemForOptions.notes
            });
          }
        }}
        onSelectDelete={() => {
          if (selectedItemForOptions) {
            handleDeleteProduct(selectedItemForOptions.id);
          }
        }}
      />

      <QuantityKeypadModal
        isOpen={isQuantityKeypadModalOpen}
        onClose={() => setIsQuantityKeypadModalOpen(false)}
        product={selectedItemForOptions}
        onSaveQuantity={async (prod, newQty) => {
          await updateProductOffline(
            prod.id,
            {
              name: prod.name,
              category: prod.category,
              unit: prod.unit,
              targetQuantity: newQty,
              notes: prod.notes
            },
            apiConfig
          );
        }}
      />

      <CategoryManagementModal
        isOpen={isCategoryManagementModalOpen}
        onClose={() => setIsCategoryManagementModalOpen(false)}
      />
    </div>
  );
}
export default App;
