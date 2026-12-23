import type { CurrencyCode, FuelLog, ServiceIntervalConfig, ServiceLog, UnitSystem } from '@/src/types/vehicle';

export const KM_PER_MILE = 1.609344;
export const LITERS_PER_GALLON_US = 3.785411784;
export const KPA_PER_PSI = 6.894757293;
export const MPG_L100KM_FACTOR = 235.214583; // L/100km * mpg_US = 235.214583

export function getCurrencySymbol(currency: CurrencyCode): string {
  switch (currency) {
    case 'USD':
      return '$';
    case 'GBP':
      return '£';
    case 'CZK':
      return 'Kč';
    case 'EUR':
    default:
      return '€';
  }
}

export function formatCurrency(amount: number, currency: CurrencyCode, decimals = 0): string {
  const symbol = getCurrencySymbol(currency);
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = decimals > 0 ? safe.toFixed(decimals) : Math.round(safe).toLocaleString();
  if (currency === 'CZK') {
    return `${formatted} ${symbol}`;
  }
  return `${symbol}${formatted}`;
}

export function getUnitLabels(units: UnitSystem) {
  const isImperial = units === 'imperial';
  return {
    distUnit: isImperial ? 'mi' : 'km',
    volUnit: isImperial ? 'gal' : 'L',
    effUnit: isImperial ? 'mpg' : 'L/100km',
    speedUnit: isImperial ? 'mph' : 'km/h',
    tempUnit: isImperial ? '°F' : '°C',
    pressureUnit: isImperial ? 'psi' : 'bar',
    tirePressureUnit: isImperial ? 'psi' : 'bar',
  };
}

// --- Distance (Canonical km) ---
export function kmToDisplay(km: number, units: UnitSystem): number {
  if (!Number.isFinite(km)) return 0;
  return units === 'imperial' ? km / KM_PER_MILE : km;
}

export function displayToKm(value: number, units: UnitSystem): number {
  if (!Number.isFinite(value)) return 0;
  return units === 'imperial' ? value * KM_PER_MILE : value;
}

export function formatDistance(km: number, units: UnitSystem, decimals = 0): string {
  const val = kmToDisplay(km, units);
  return decimals > 0
    ? val.toFixed(decimals)
    : Math.round(val).toLocaleString();
}

// --- Volume (Canonical L) ---
export function litersToDisplay(liters: number, units: UnitSystem): number {
  if (!Number.isFinite(liters)) return 0;
  return units === 'imperial' ? liters / LITERS_PER_GALLON_US : liters;
}

export function displayToLiters(value: number, units: UnitSystem): number {
  if (!Number.isFinite(value)) return 0;
  return units === 'imperial' ? value * LITERS_PER_GALLON_US : value;
}

export function pricePerLiterToDisplay(pricePerLiter: number, units: UnitSystem): number {
  if (!Number.isFinite(pricePerLiter)) return 0;
  return units === 'imperial' ? pricePerLiter * LITERS_PER_GALLON_US : pricePerLiter;
}

export function displayPricePerUnitToPerLiter(pricePerUnit: number, units: UnitSystem): number {
  if (!Number.isFinite(pricePerUnit)) return 0;
  return units === 'imperial' ? pricePerUnit / LITERS_PER_GALLON_US : pricePerUnit;
}

// --- Efficiency (Canonical L/100km) ---
export function efficiencyToDisplay(lPer100km: number, units: UnitSystem): number {
  if (!Number.isFinite(lPer100km) || lPer100km <= 0) return 0;
  if (units === 'imperial') {
    return MPG_L100KM_FACTOR / lPer100km;
  }
  return lPer100km;
}

export function formatEfficiency(lPer100km: number, units: UnitSystem): string {
  const val = efficiencyToDisplay(lPer100km, units);
  return val > 0 ? val.toFixed(1) : '-';
}

// --- Temperature (Canonical °C) ---
export function celsiusToDisplay(celsius: number, units: UnitSystem): number {
  if (!Number.isFinite(celsius)) return 0;
  return units === 'imperial' ? (celsius * 9) / 5 + 32 : celsius;
}

// --- Pressure (Canonical kPa) ---
export function kpaToDisplayPressure(kpa: number, units: UnitSystem): number {
  if (!Number.isFinite(kpa)) return 0;
  return units === 'imperial' ? kpa / KPA_PER_PSI : kpa / 100; // bar for metric, psi for imperial
}

export function displayPressureToKpa(val: number, units: UnitSystem): number {
  if (!Number.isFinite(val)) return 0;
  return units === 'imperial' ? val * KPA_PER_PSI : val * 100;
}

// --- Fuel Efficiency Calculation (Canonical L/100km) ---
// Uses full-tank intervals (including any partial fill-ups in between two full tanks).
export function calculateCanonicalEfficiency(logs: FuelLog[], fallbackMileageKm?: number): number {
  if (!logs || logs.length === 0) return 0;

  const sorted = [...logs]
    .filter((l) => Number.isFinite(l.mileage) && Number.isFinite(l.volume) && l.volume > 0)
    .sort((a, b) => a.mileage - b.mileage);

  if (sorted.length === 0) return 0;

  // Treat undefined isFullTank as true for backward compatibility with existing logs
  const fullIndices: number[] = [];
  sorted.forEach((log, idx) => {
    if (log.isFullTank !== false) {
      fullIndices.push(idx);
    }
  });

  if (fullIndices.length >= 2) {
    const firstFullIdx = fullIndices[0];
    const lastFullIdx = fullIndices[fullIndices.length - 1];
    const distanceKm = sorted[lastFullIdx].mileage - sorted[firstFullIdx].mileage;
    if (distanceKm > 0) {
      let totalLiters = 0;
      for (let i = firstFullIdx + 1; i <= lastFullIdx; i++) {
        totalLiters += sorted[i].volume;
      }
      if (totalLiters > 0) {
        return (totalLiters / distanceKm) * 100;
      }
    }
  }

  // Fallback when fewer than 2 full-tank logs exist
  if (sorted.length >= 2) {
    const distanceKm = sorted[sorted.length - 1].mileage - sorted[0].mileage;
    if (distanceKm > 0) {
      let totalLiters = 0;
      for (let i = 1; i < sorted.length; i++) {
        totalLiters += sorted[i].volume;
      }
      if (totalLiters > 0) {
        return (totalLiters / distanceKm) * 100;
      }
    }
  }

  if (sorted.length === 1 && fallbackMileageKm && fallbackMileageKm > sorted[0].mileage) {
    const distanceKm = fallbackMileageKm - sorted[0].mileage;
    if (distanceKm > 0) {
      return (sorted[0].volume / distanceKm) * 100;
    }
  }

  return 0;
}

// Per-segment efficiency for charts (returns points sorted chronologically)
export interface FuelTrendPoint {
  date: string;
  label: string;
  lPer100km: number;
  pricePerLiter: number;
  cost: number;
  mileageKm: number;
}

export function computeFuelTrends(logs: FuelLog[]): FuelTrendPoint[] {
  if (!logs || logs.length === 0) return [];
  const sorted = [...logs]
    .filter((l) => Number.isFinite(l.mileage) && Number.isFinite(l.volume) && l.volume > 0)
    .sort((a, b) => a.mileage - b.mileage);

  const points: FuelTrendPoint[] = [];
  let lastFullIdx = -1;
  let accumulatedLiters = 0;

  for (let i = 0; i < sorted.length; i++) {
    const log = sorted[i];
    const isFull = log.isFullTank !== false;
    const pricePerLiter =
      Number.isFinite(log.pricePerUnit) && log.pricePerUnit > 0
        ? log.pricePerUnit
        : log.cost / log.volume;

    let segmentEff = 0;
    if (lastFullIdx >= 0) {
      accumulatedLiters += log.volume;
      if (isFull) {
        const dist = log.mileage - sorted[lastFullIdx].mileage;
        if (dist > 0) {
          segmentEff = (accumulatedLiters / dist) * 100;
        }
        lastFullIdx = i;
        accumulatedLiters = 0;
      }
    } else if (isFull) {
      lastFullIdx = i;
      accumulatedLiters = 0;
    }

    const shortLabel = log.date?.length >= 10 ? log.date.slice(5, 10) : log.date || '';
    points.push({
      date: log.date,
      label: shortLabel,
      lPer100km: segmentEff,
      pricePerLiter,
      cost: log.cost,
      mileageKm: log.mileage,
    });
  }

  return points;
}

// --- Service Interval Evaluation ---
export type MaintenanceUrgency = 'ok' | 'due_soon' | 'overdue';

export interface ServiceIntervalStatus {
  key: string;
  label: string;
  intervalKm: number | null;
  intervalMonths: number | null;
  lastMileageKm: number;
  lastDate: string | null;
  kmRemaining: number | null;
  daysRemaining: number | null;
  progress: number; // 0..1
  urgency: MaintenanceUrgency;
  nextDueDate: string | null;
}

export function normalizeIntervalConfig(
  stored: ServiceIntervalConfig | number | undefined,
  defaultKm?: number,
  defaultMonths?: number,
): ServiceIntervalConfig {
  if (typeof stored === 'object' && stored !== null) {
    return {
      km: typeof stored.km === 'number' && stored.km > 0 ? stored.km : null,
      months: typeof stored.months === 'number' && stored.months > 0 ? stored.months : null,
    };
  }
  if (typeof stored === 'number' && stored > 0) {
    return { km: stored, months: defaultMonths ?? null };
  }
  return {
    km: defaultKm && defaultKm > 0 ? defaultKm : null,
    months: defaultMonths && defaultMonths > 0 ? defaultMonths : null,
  };
}

export function evaluateServiceInterval(
  key: string,
  label: string,
  config: ServiceIntervalConfig,
  currentMileageKm: number,
  serviceStatus: Record<string, number>,
  logs: ServiceLog[],
): ServiceIntervalStatus {
  const matchingLogs = (logs || [])
    .filter((l) => l.type === key || l.type.toLowerCase() === label.toLowerCase())
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const latestLog = matchingLogs[0];
  const lastMileageKm = Math.max(serviceStatus?.[key] || 0, latestLog?.mileage || 0);
  const lastDate = latestLog?.date || null;

  let kmRemaining: number | null = null;
  let kmProgress = 0;
  if (config.km && config.km > 0) {
    const driven = Math.max(currentMileageKm - lastMileageKm, 0);
    kmRemaining = config.km - driven;
    kmProgress = Math.min(Math.max(driven / config.km, 0), 1);
  }

  let daysRemaining: number | null = null;
  let timeProgress = 0;
  let nextDueDate: string | null = null;
  if (config.months && config.months > 0 && lastDate) {
    const start = new Date(lastDate);
    if (!isNaN(start.getTime())) {
      const due = new Date(start);
      due.setMonth(due.getMonth() + config.months);
      nextDueDate = due.toISOString().split('T')[0];
      const totalMs = Math.max(due.getTime() - start.getTime(), 1);
      const elapsedMs = Date.now() - start.getTime();
      daysRemaining = Math.ceil((due.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
      timeProgress = Math.min(Math.max(elapsedMs / totalMs, 0), 1);
    }
  }

  const progress = Math.max(kmProgress, timeProgress);
  let urgency: MaintenanceUrgency = 'ok';
  if ((kmRemaining !== null && kmRemaining <= 0) || (daysRemaining !== null && daysRemaining <= 0)) {
    urgency = 'overdue';
  } else if (
    (kmRemaining !== null && config.km && kmRemaining <= Math.max(config.km * 0.12, 1000)) ||
    (daysRemaining !== null && daysRemaining <= 30)
  ) {
    urgency = 'due_soon';
  }

  return {
    key,
    label,
    intervalKm: config.km,
    intervalMonths: config.months,
    lastMileageKm,
    lastDate,
    kmRemaining,
    daysRemaining,
    progress,
    urgency,
    nextDueDate,
  };
}
