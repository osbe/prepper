/**
 * Utility functions for calculating relative expiry dates, human-readable labels,
 * date presets, and location suggestions for prepper inventory.
 */

export interface ExpiryDetails {
  days: number;
  label: string;
  shortLabel: string;
  status: 'EXPIRED' | 'APPROACHING' | 'HEALTHY';
}

/**
 * Calculates the exact days remaining until expiry date string (YYYY-MM-DD).
 */
export function getDaysUntilExpiry(expiryDateStr: string): number {
  if (!expiryDateStr) return 9999;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const parts = expiryDateStr.split('-');
  if (parts.length !== 3) return 9999;

  const expDate = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  expDate.setHours(0, 0, 0, 0);

  const diffTime = expDate.getTime() - today.getTime();
  return Math.floor(diffTime / (1000 * 60 * 60 * 24));
}

/**
 * Returns human-readable relative expiry information (e.g., "Expires in 14 days", "Expired 3 days ago").
 */
export function getExpiryDetails(expiryDateStr: string): ExpiryDetails {
  const days = getDaysUntilExpiry(expiryDateStr);

  if (days < 0) {
    const absDays = Math.abs(days);
    return {
      days,
      label: absDays === 1 ? 'Expired yesterday' : `Expired ${absDays} days ago`,
      shortLabel: `${absDays}d ago`,
      status: 'EXPIRED'
    };
  }

  if (days === 0) {
    return {
      days: 0,
      label: 'Expires TODAY!',
      shortLabel: 'TODAY',
      status: 'APPROACHING'
    };
  }

  if (days === 1) {
    return {
      days: 1,
      label: 'Expires tomorrow',
      shortLabel: '1d left',
      status: 'APPROACHING'
    };
  }

  if (days <= 30) {
    return {
      days,
      label: `Expires in ${days} days`,
      shortLabel: `${days}d left`,
      status: 'APPROACHING'
    };
  }

  if (days <= 365) {
    const months = Math.floor(days / 30);
    return {
      days,
      label: `Expires in ${months} month${months > 1 ? 's' : ''}`,
      shortLabel: `${months}m left`,
      status: 'HEALTHY'
    };
  }

  const years = (days / 365).toFixed(1);
  return {
    days,
    label: `Expires in ${years} year${Number(years) > 1 ? 's' : ''}`,
    shortLabel: `${years}y left`,
    status: 'HEALTHY'
  };
}

/**
 * Returns an ISO date string (YYYY-MM-DD) for a given offset from today.
 */
export function getPresetExpiryDate(monthsToAdd: number = 0, yearsToAdd: number = 0): string {
  const date = new Date();
  if (monthsToAdd) date.setMonth(date.getMonth() + monthsToAdd);
  if (yearsToAdd) date.setFullYear(date.getFullYear() + yearsToAdd);
  return date.toISOString().split('T')[0];
}

export const COMMON_STORAGE_LOCATIONS = [
  'Pantry',
  'Basement',
  'Emergency Vault',
  'Garage',
  'Deep Freezer',
  'Kitchen Cabinet',
  'Under-Bed Storage'
];

export const EXPIRY_PRESETS = [
  { label: '+3 Mos', months: 3, years: 0 },
  { label: '+6 Mos', months: 6, years: 0 },
  { label: '+1 Year', months: 0, years: 1 },
  { label: '+2 Years', months: 0, years: 2 },
  { label: '+5 Years', months: 0, years: 5 },
  { label: '+10 Years', months: 0, years: 10 }
];
