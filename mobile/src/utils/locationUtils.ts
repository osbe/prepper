import type { StockEntry } from '../types/inventory';
import { amountOf } from '../types/inventory';

export const LOCATION_SEPARATOR = ' / ';

export interface LocationTreeNode {
  id: string; // fullPath
  name: string; // segment name e.g. "Box 3"
  fullPath: string; // full path e.g. "Basement / Shelf 2 / Box 3"
  depth: number; // 0 for root, 1 for shelf, etc.
  parentPath: string | null;
  children: LocationTreeNode[];
  itemCount: number; // count of stock entries in this location & sub-locations
  directItemCount: number; // count of stock entries placed directly at this exact location
  totalQuantity: number; // sum of stock entry quantities
  expiringCount: number; // count of approaching or expired stock entries
  expiredCount: number;
  stockEntries: StockEntry[]; // stock entries directly at this node
}

/**
 * Normalizes a location path string by trimming whitespace around segments.
 */
export function normalizeLocation(path: string): string {
  if (!path) return '';
  return path
    .split('/')
    .map(segment => segment.trim())
    .filter(Boolean)
    .join(LOCATION_SEPARATOR);
}

/**
 * Splits a location string into path segments.
 * e.g. "Basement Storage A / Shelf 2 / Box 3" -> ["Basement Storage A", "Shelf 2", "Box 3"]
 */
export function parseLocationPath(path: string): string[] {
  if (!path) return [];
  return path
    .split('/')
    .map(s => s.trim())
    .filter(Boolean);
}

/**
 * Joins path segments into a normalized location string.
 */
export function formatLocationPath(segments: string[]): string {
  return segments.map(s => s.trim()).filter(Boolean).join(LOCATION_SEPARATOR);
}

/**
 * Gets the parent path of a location string.
 * e.g. "Basement / Shelf 2 / Box 3" -> "Basement / Shelf 2"
 */
export function getParentPath(path: string): string | null {
  const segments = parseLocationPath(path);
  if (segments.length <= 1) return null;
  return formatLocationPath(segments.slice(0, -1));
}

/**
 * Checks if a child location path is equal to or contained within a parent location path.
 * e.g. "Basement / Shelf 2 / Box 3" is sub-location of "Basement"
 */
export function isSubLocationOf(childPath: string, parentPath: string): boolean {
  const normChild = normalizeLocation(childPath);
  const normParent = normalizeLocation(parentPath);
  if (!normParent) return true;
  if (!normChild) return false;

  return normChild === normParent || normChild.startsWith(normParent + LOCATION_SEPARATOR);
}

/**
 * Builds a hierarchical location tree from an array of stock entries and optional preset locations.
 */
export function buildLocationTree(
  stockEntries: StockEntry[],
  presetLocations: string[] = []
): LocationTreeNode[] {
  const nodeMap = new Map<string, LocationTreeNode>();

  function getOrCreateNode(fullPath: string): LocationTreeNode {
    const normPath = normalizeLocation(fullPath);
    if (nodeMap.has(normPath)) {
      return nodeMap.get(normPath)!;
    }

    const segments = parseLocationPath(normPath);
    const name = segments[segments.length - 1] || normPath;
    const depth = segments.length - 1;
    const parentPath = getParentPath(normPath);

    const node: LocationTreeNode = {
      id: normPath,
      name,
      fullPath: normPath,
      depth,
      parentPath,
      children: [],
      itemCount: 0,
      directItemCount: 0,
      totalQuantity: 0,
      expiringCount: 0,
      expiredCount: 0,
      stockEntries: []
    };

    nodeMap.set(normPath, node);

    // If there is a parent, make sure parent node exists and register as child
    if (parentPath) {
      const parentNode = getOrCreateNode(parentPath);
      if (!parentNode.children.some(c => c.id === normPath)) {
        parentNode.children.push(node);
      }
    }

    return node;
  }

  // 1. Ensure nodes exist for preset locations
  for (const preset of presetLocations) {
    if (preset && preset.trim()) {
      getOrCreateNode(preset);
    }
  }

  // 2. Add stock entries to nodes
  for (const entry of stockEntries) {
    if (entry.location && entry.location.trim()) {
      const normLoc = normalizeLocation(entry.location);
      const node = getOrCreateNode(normLoc);
      node.stockEntries.push(entry);
    }
  }

  // 3. Aggregate metrics up the tree (bottom-up or recursive pass)
  function calculateMetrics(node: LocationTreeNode): {
    itemCount: number;
    totalQuantity: number;
    expiringCount: number;
    expiredCount: number;
  } {
    let itemCount = node.stockEntries.length;
    let directItemCount = node.stockEntries.length;
    let totalQuantity = node.stockEntries.reduce((sum, e) => sum + amountOf(e), 0);
    let expiringCount = node.stockEntries.filter(e => e.expiryStatus === 'APPROACHING').length;
    let expiredCount = node.stockEntries.filter(e => e.expiryStatus === 'EXPIRED').length;

    node.directItemCount = directItemCount;

    for (const child of node.children) {
      const childMetrics = calculateMetrics(child);
      itemCount += childMetrics.itemCount;
      totalQuantity += childMetrics.totalQuantity;
      expiringCount += childMetrics.expiringCount;
      expiredCount += childMetrics.expiredCount;
    }

    node.itemCount = itemCount;
    node.totalQuantity = totalQuantity;
    node.expiringCount = expiringCount;
    node.expiredCount = expiredCount;

    // Sort children alphabetically
    node.children.sort((a, b) => a.name.localeCompare(b.name));

    return { itemCount, totalQuantity, expiringCount, expiredCount };
  }

  // Find root nodes (depth === 0)
  const rootNodes: LocationTreeNode[] = [];
  for (const node of nodeMap.values()) {
    if (node.depth === 0) {
      rootNodes.push(node);
    }
  }

  for (const root of rootNodes) {
    calculateMetrics(root);
  }

  return rootNodes.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Returns all distinct location paths present in stock entries or presets.
 */
export function getAllDistinctLocations(
  stockEntries: StockEntry[],
  presets: string[] = []
): string[] {
  const set = new Set<string>();
  for (const preset of presets) {
    if (preset && preset.trim()) set.add(normalizeLocation(preset));
  }
  for (const entry of stockEntries) {
    if (entry.location && entry.location.trim()) {
      set.add(normalizeLocation(entry.location));
    }
  }
  return Array.from(set).sort();
}
