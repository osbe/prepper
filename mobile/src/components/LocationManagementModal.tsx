import React, { useState } from 'react';
import {
  X,
  Plus,
  Edit2,
  ChevronRight,
  ChevronDown,
  Layers,
  Box,
  AlertTriangle,
  Folder,
  Home,
  Check,
  ArrowRightLeft,
  Filter
} from 'lucide-react';
import type { StockEntry, Product } from '../types/inventory';
import {
  buildLocationTree,
  type LocationTreeNode,
  LOCATION_SEPARATOR,
  parseLocationPath,
  formatLocationPath
} from '../utils/locationUtils';
import { bulkUpdateLocationOffline } from '../services/syncService';
import type { ApiConfig } from '../api/prepperApi';
import { amountOf } from '../types/inventory';

interface LocationManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  stockEntries: StockEntry[];
  products: Product[];
  apiConfig: ApiConfig;
  canWrite: boolean;
  selectedLocationFilter: string;
  onSelectLocationFilter: (locationPath: string) => void;
  onRefreshState: () => void;
}

export const LocationManagementModal: React.FC<LocationManagementModalProps> = ({
  isOpen,
  onClose,
  stockEntries,
  products,
  apiConfig,
  canWrite,
  selectedLocationFilter,
  onSelectLocationFilter,
  onRefreshState
}) => {
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({});
  const [editingNodePath, setEditingNodePath] = useState<string | null>(null);
  const [editNameValue, setEditNameValue] = useState('');
  const [addingSubToPath, setAddingSubToPath] = useState<string | null>(null);
  const [newSubName, setNewSubName] = useState('');
  const [movingNodePath, setMovingNodePath] = useState<string | null>(null);
  const [targetParentPath, setTargetParentPath] = useState<string>('');
  const [selectedPreviewNodePath, setSelectedPreviewNodePath] = useState<string | null>(null);

  if (!isOpen) return null;

  const locationTree = buildLocationTree(stockEntries);

  const toggleExpand = (nodeId: string) => {
    setExpandedNodes(prev => ({ ...prev, [nodeId]: !prev[nodeId] }));
  };

  const handleStartRename = (node: LocationTreeNode) => {
    setEditingNodePath(node.fullPath);
    setEditNameValue(node.name);
  };

  const handleSaveRename = async (node: LocationTreeNode) => {
    if (!editNameValue.trim() || editNameValue.trim() === node.name) {
      setEditingNodePath(null);
      return;
    }

    const segments = parseLocationPath(node.fullPath);
    segments[segments.length - 1] = editNameValue.trim();
    const newFullPath = formatLocationPath(segments);

    const count = await bulkUpdateLocationOffline(node.fullPath, newFullPath, apiConfig);
    setEditingNodePath(null);
    onRefreshState();
    if (count > 0) {
      alert(`Updated location across ${count} stock item(s).`);
    }
  };

  const handleAddSubLocation = async (parentFullPath: string) => {
    if (!newSubName.trim()) return;
    const newFullPath = `${parentFullPath}${LOCATION_SEPARATOR}${newSubName.trim()}`;
    setAddingSubToPath(null);
    setNewSubName('');
    // Expand parent
    setExpandedNodes(prev => ({ ...prev, [parentFullPath]: true }));
    // If user wants to filter by this new location directly:
    onSelectLocationFilter(newFullPath);
  };

  const handleMoveLocation = async (sourcePath: string) => {
    const sourceSegments = parseLocationPath(sourcePath);
    const sourceName = sourceSegments[sourceSegments.length - 1];

    let newFullPath = '';
    if (!targetParentPath) {
      newFullPath = sourceName; // move to root
    } else {
      newFullPath = `${targetParentPath}${LOCATION_SEPARATOR}${sourceName}`;
    }

    if (newFullPath === sourcePath) {
      setMovingNodePath(null);
      return;
    }

    const count = await bulkUpdateLocationOffline(sourcePath, newFullPath, apiConfig);
    setMovingNodePath(null);
    setTargetParentPath('');
    onRefreshState();
    alert(`Moved location hierarchy for ${count} item(s).`);
  };

  const productMap = new Map(products.map(p => [String(p.id), p]));

  // Count total stats
  let totalUniqueLocations = 0;
  let totalItemsInLocations = 0;
  let totalExpiringInLocations = 0;

  const countStats = (nodes: LocationTreeNode[]) => {
    for (const node of nodes) {
      totalUniqueLocations++;
      totalItemsInLocations += node.directItemCount;
      totalExpiringInLocations += node.stockEntries.filter(
        e => e.expiryStatus === 'APPROACHING' || e.expiryStatus === 'EXPIRED'
      ).length;
      countStats(node.children);
    }
  };
  countStats(locationTree);

  // Render recursive tree node
  const renderTreeNode = (node: LocationTreeNode) => {
    const isExpanded = expandedNodes[node.id] !== false; // default open
    const hasChildren = node.children.length > 0;
    const isEditing = editingNodePath === node.fullPath;
    const isAddingSub = addingSubToPath === node.fullPath;
    const isMoving = movingNodePath === node.fullPath;
    const isSelectedForFilter = selectedLocationFilter === node.fullPath;
    const isPreviewed = selectedPreviewNodePath === node.fullPath;

    const getNodeIcon = (depth: number) => {
      if (depth === 0) return <Home size={16} color="var(--accent-cyan)" />;
      if (depth === 1) return <Folder size={15} color="#3b82f6" />;
      return <Box size={14} color="#a855f7" />;
    };

    return (
      <div key={node.id} style={{ marginLeft: `${node.depth * 16}px`, marginBottom: '6px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 12px',
            background: isSelectedForFilter
              ? 'rgba(6, 182, 212, 0.18)'
              : isPreviewed
              ? 'rgba(59, 130, 246, 0.12)'
              : 'var(--bg-input)',
            borderRadius: '8px',
            border: `1px solid ${
              isSelectedForFilter
                ? 'var(--accent-cyan)'
                : isPreviewed
                ? '#3b82f6'
                : 'var(--border-subtle)'
            }`,
            gap: '8px'
          }}
        >
          {/* Expand/Collapse Toggle */}
          <button
            type="button"
            onClick={() => toggleExpand(node.id)}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--color-text-muted)',
              cursor: 'pointer',
              padding: '2px',
              visibility: hasChildren ? 'visible' : 'hidden'
            }}
          >
            {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </button>

          {/* Node Icon & Label */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              flex: 1,
              cursor: 'pointer',
              overflow: 'hidden'
            }}
            onClick={() => setSelectedPreviewNodePath(node.fullPath)}
          >
            {getNodeIcon(node.depth)}

            {isEditing ? (
              <div
                style={{ display: 'flex', alignItems: 'center', gap: '4px' }}
                onClick={e => e.stopPropagation()}
              >
                <input
                  type="text"
                  className="form-control form-control-sm"
                  value={editNameValue}
                  onChange={e => setEditNameValue(e.target.value)}
                  autoFocus
                  style={{ fontSize: '0.82rem', padding: '2px 6px', width: '140px' }}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => handleSaveRename(node)}
                  style={{ padding: '3px 8px' }}
                >
                  <Check size={12} />
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setEditingNodePath(null)}
                  style={{ padding: '3px 6px' }}
                >
                  <X size={12} />
                </button>
              </div>
            ) : (
              <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                <span
                  style={{
                    fontWeight: 600,
                    fontSize: '0.88rem',
                    color: 'var(--color-text-main)'
                  }}
                >
                  {node.name}
                </span>

                {node.depth > 0 && (
                  <span
                    style={{
                      fontSize: '0.7rem',
                      color: 'var(--color-text-muted)',
                      marginLeft: '6px'
                    }}
                  >
                    ({node.fullPath})
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Metrics & Badges */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {/* Total items badge */}
            <span
              style={{
                fontSize: '0.72rem',
                padding: '2px 7px',
                borderRadius: '10px',
                background: 'rgba(255, 255, 255, 0.08)',
                color: 'var(--color-text-muted)',
                fontWeight: 600
              }}
              title={`${node.itemCount} total stock item(s) in this hierarchy`}
            >
              {node.itemCount} item{node.itemCount !== 1 ? 's' : ''}
            </span>

            {/* Expiring warning badge */}
            {node.expiringCount > 0 && (
              <span
                style={{
                  fontSize: '0.7rem',
                  padding: '2px 6px',
                  borderRadius: '10px',
                  background: 'rgba(245, 158, 11, 0.2)',
                  color: 'var(--accent-amber)',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '3px'
                }}
                title={`${node.expiringCount} item(s) expiring/expired in this location`}
              >
                <AlertTriangle size={10} /> {node.expiringCount}
              </span>
            )}

            {/* Filter by this Location button */}
            <button
              type="button"
              className={`btn ${isSelectedForFilter ? 'btn-primary' : 'btn-secondary'} btn-sm`}
              style={{ padding: '3px 7px', fontSize: '0.72rem' }}
              onClick={e => {
                e.stopPropagation();
                if (isSelectedForFilter) {
                  onSelectLocationFilter('');
                } else {
                  onSelectLocationFilter(node.fullPath);
                  onClose();
                }
              }}
              title={isSelectedForFilter ? 'Clear filter' : 'Filter inventory view by this location'}
            >
              <Filter size={11} />
              {isSelectedForFilter ? 'Filtered' : 'Filter'}
            </button>

            {/* Admin Actions */}
            {canWrite && (
              <>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ padding: '3px 6px' }}
                  onClick={e => {
                    e.stopPropagation();
                    setAddingSubToPath(node.fullPath);
                  }}
                  title="Add sub-location (shelf/bin)"
                >
                  <Plus size={12} />
                </button>

                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ padding: '3px 6px' }}
                  onClick={e => {
                    e.stopPropagation();
                    handleStartRename(node);
                  }}
                  title="Rename location"
                >
                  <Edit2 size={12} />
                </button>

                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ padding: '3px 6px' }}
                  onClick={e => {
                    e.stopPropagation();
                    setMovingNodePath(node.fullPath);
                  }}
                  title="Move/Merge location hierarchy"
                >
                  <ArrowRightLeft size={12} />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Inline Add Sub-Location Input */}
        {isAddingSub && (
          <div
            style={{
              marginLeft: '24px',
              marginTop: '6px',
              padding: '8px',
              background: 'var(--bg-card)',
              borderRadius: '6px',
              border: '1px dashed var(--accent-cyan)',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)', fontWeight: 600 }}>
              + Sub-location under "{node.name}":
            </span>
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder="e.g. Shelf 2 or Bin Alpha"
              value={newSubName}
              onChange={e => setNewSubName(e.target.value)}
              autoFocus
              onKeyDown={e => {
                if (e.key === 'Enter') handleAddSubLocation(node.fullPath);
              }}
              style={{ flex: 1, fontSize: '0.8rem' }}
            />
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => handleAddSubLocation(node.fullPath)}
              style={{ padding: '3px 8px', fontSize: '0.75rem' }}
            >
              Add
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setAddingSubToPath(null)}
              style={{ padding: '3px 6px', fontSize: '0.75rem' }}
            >
              Cancel
            </button>
          </div>
        )}

        {/* Inline Move Location Selector */}
        {isMoving && (
          <div
            style={{
              marginLeft: '24px',
              marginTop: '6px',
              padding: '8px 12px',
              background: 'rgba(245, 158, 11, 0.1)',
              borderRadius: '6px',
              border: '1px solid var(--accent-amber)',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px'
            }}
          >
            <div style={{ fontSize: '0.78rem', color: 'var(--accent-amber)', fontWeight: 700 }}>
              Move "{node.fullPath}" under a new parent location:
            </div>
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="Parent Path e.g. Basement Storage A (Leave blank for Root)"
                value={targetParentPath}
                onChange={e => setTargetParentPath(e.target.value)}
                style={{ flex: 1, fontSize: '0.8rem' }}
              />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => handleMoveLocation(node.fullPath)}
                style={{ padding: '4px 10px', fontSize: '0.75rem' }}
              >
                Apply Move
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setMovingNodePath(null)}
                style={{ padding: '4px 8px', fontSize: '0.75rem' }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Child Sub-locations */}
        {hasChildren && isExpanded && (
          <div style={{ marginTop: '4px' }}>
            {node.children.map(child => renderTreeNode(child))}
          </div>
        )}
      </div>
    );
  };

  // Preview contents of selected node
  const previewNode = selectedPreviewNodePath
    ? (function findNode(nodes: LocationTreeNode[]): LocationTreeNode | null {
        for (const n of nodes) {
          if (n.fullPath === selectedPreviewNodePath) return n;
          const found = findNode(n.children);
          if (found) return found;
        }
        return null;
      })(locationTree)
    : null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-card"
        onClick={e => e.stopPropagation()}
        style={{ maxWidth: '640px', width: '92%' }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '16px',
            borderBottom: '1px solid var(--border-subtle)',
            paddingBottom: '12px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                background: 'rgba(6, 182, 212, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--accent-cyan)'
              }}
            >
              <Layers size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 700, margin: 0 }}>
                Location Hierarchy & Storage
              </h2>
              <p
                style={{
                  fontSize: '0.78rem',
                  color: 'var(--color-text-muted)',
                  margin: 0
                }}
              >
                Organize rooms, shelves, and containers in your prepper vault
              </p>
            </div>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={onClose} style={{ padding: '6px' }}>
            <X size={18} />
          </button>
        </div>

        {/* Overview Stat Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '10px',
            marginBottom: '16px'
          }}
        >
          <div
            style={{
              background: 'var(--bg-input)',
              padding: '10px',
              borderRadius: '8px',
              border: '1px solid var(--border-subtle)'
            }}
          >
            <div style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>
              Locations
            </div>
            <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--accent-cyan)' }}>
              {totalUniqueLocations}
            </div>
          </div>

          <div
            style={{
              background: 'var(--bg-input)',
              padding: '10px',
              borderRadius: '8px',
              border: '1px solid var(--border-subtle)'
            }}
          >
            <div style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>
              Located Batches
            </div>
            <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#3b82f6' }}>
              {totalItemsInLocations}
            </div>
          </div>

          <div
            style={{
              background: 'var(--bg-input)',
              padding: '10px',
              borderRadius: '8px',
              border: '1px solid var(--border-subtle)'
            }}
          >
            <div style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>
              Expiring Alert
            </div>
            <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--accent-amber)' }}>
              {totalExpiringInLocations}
            </div>
          </div>
        </div>

        {/* Main Location Tree */}
        <div style={{ maxHeight: '280px', overflowY: 'auto', paddingRight: '4px' }}>
          {locationTree.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '30px',
                color: 'var(--color-text-muted)',
                fontSize: '0.85rem'
              }}
            >
              No storage locations added yet. Add a stock entry with a location string like
              <br />
              <code style={{ color: 'var(--accent-cyan)' }}>
                Basement Storage A / Shelf 2 / Box 3
              </code>
            </div>
          ) : (
            locationTree.map(rootNode => renderTreeNode(rootNode))
          )}
        </div>

        {/* Selected Node Content Drawer / Preview */}
        {previewNode && (
          <div
            style={{
              marginTop: '16px',
              padding: '12px',
              background: 'rgba(59, 130, 246, 0.08)',
              borderRadius: '8px',
              border: '1px solid rgba(59, 130, 246, 0.2)'
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '8px'
              }}
            >
              <div style={{ fontWeight: 700, fontSize: '0.85rem', color: '#60a5fa' }}>
                Items Stored in "{previewNode.fullPath}"
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedPreviewNodePath(null)}
                style={{ padding: '2px 6px', fontSize: '0.7rem' }}
              >
                Close Preview
              </button>
            </div>

            {previewNode.stockEntries.length === 0 ? (
              <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                No stock entries directly in this node (check sub-locations).
              </div>
            ) : (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  maxHeight: '120px',
                  overflowY: 'auto'
                }}
              >
                {previewNode.stockEntries.map(entry => {
                  const product = productMap.get(String(entry.productId));
                  return (
                    <div
                      key={entry.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        background: 'var(--bg-card)',
                        padding: '6px 10px',
                        borderRadius: '6px',
                        fontSize: '0.8rem'
                      }}
                    >
                      <div>
                        <strong>{product?.name || `Product #${entry.productId}`}</strong>
                        {entry.subType && (
                          <span style={{ color: 'var(--color-text-muted)', marginLeft: '6px' }}>
                            ({entry.subType})
                          </span>
                        )}
                      </div>
                      <div style={{ fontWeight: 700, color: 'var(--accent-cyan)' }}>
                        {amountOf(entry)} {product?.unit || ''}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Footer Actions */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: '16px',
            paddingTop: '12px',
            borderTop: '1px solid var(--border-subtle)'
          }}
        >
          {selectedLocationFilter && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onSelectLocationFilter('')}
              style={{ color: 'var(--accent-red)' }}
            >
              Clear Active Location Filter
            </button>
          )}

          <button
            type="button"
            className="btn btn-primary"
            onClick={onClose}
            style={{ marginLeft: 'auto' }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
