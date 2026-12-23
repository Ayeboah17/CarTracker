import type { FuelType, ObdTelemetrySample, ObdTripSummary } from '@/src/types/vehicle';

interface FuelConstants {
  stoichAfr: number; // Air-Fuel Ratio (mass air / mass fuel)
  densityGPerL: number; // Fuel density in grams per liter
}

const FUEL_CONSTANTS: Record<FuelType, FuelConstants> = {
  gasoline: { stoichAfr: 14.7, densityGPerL: 745 },
  hybrid: { stoichAfr: 14.7, densityGPerL: 745 },
  diesel: { stoichAfr: 16.5, densityGPerL: 832 },
  lpg: { stoichAfr: 15.5, densityGPerL: 550 },
  electric: { stoichAfr: 14.7, densityGPerL: 745 },
};

/**
 * Estimates instantaneous fuel flow rate in Liters per hour (L/h).
 * Priority:
 *  1. Direct ECU Engine Fuel Rate (PID 01 5E)
 *  2. MAF (PID 01 10) adjusted by fuel type AFR & fuel trims
 *  3. Speed-Density fallback (MAP + IAT + RPM + engine displacement)
 */
export function estimateFuelRateLh(
  sample: Pick<
    ObdTelemetrySample,
    'fuelRateLh' | 'mafGs' | 'mapKpa' | 'intakeTempC' | 'rpm' | 'stftPct' | 'ltftPct' | 'engineLoadPct'
  >,
  fuelType: FuelType = 'gasoline',
  displacementL = 1.6,
): number | null {
  if (fuelType === 'electric') return 0;

  // 1. Direct ECU fuel rate
  if (typeof sample.fuelRateLh === 'number' && sample.fuelRateLh >= 0) {
    return sample.fuelRateLh;
  }

  const { stoichAfr, densityGPerL } = FUEL_CONSTANTS[fuelType] || FUEL_CONSTANTS.gasoline;

  // 2. MAF sensor
  if (typeof sample.mafGs === 'number' && sample.mafGs > 0) {
    // Apply fuel trim correction factor when available
    const trimPct = (sample.stftPct ?? 0) + (sample.ltftPct ?? 0);
    const trimFactor = Math.max(0.7, Math.min(1.3, 1 + trimPct / 100));
    const fuelGramsPerSec = (sample.mafGs / stoichAfr) * trimFactor;
    return (fuelGramsPerSec * 3600) / densityGPerL;
  }

  // 3. Speed-Density fallback (Ideal gas law approximation)
  if (
    typeof sample.mapKpa === 'number' &&
    typeof sample.rpm === 'number' &&
    sample.rpm > 0
  ) {
    const iatK = (sample.intakeTempC ?? 25) + 273.15;
    const ve = 0.85; // Volumetric efficiency estimate
    const molarMassAir = 28.97; // g/mol
    const gasConstantR = 8.314; // J/(mol*K)
    const imap = (sample.rpm * sample.mapKpa) / iatK;
    const estMafGs = ((imap / 120) * ve * displacementL * molarMassAir) / gasConstantR;
    if (estMafGs > 0) {
      const fuelGramsPerSec = estMafGs / stoichAfr;
      return (fuelGramsPerSec * 3600) / densityGPerL;
    }
  }

  return null;
}

/**
 * Computes instantaneous consumption in L/100km when moving (> 3 km/h).
 */
export function computeInstantLPer100km(
  fuelRateLh: number | null,
  speedKmh?: number,
): number | undefined {
  if (fuelRateLh === null || !Number.isFinite(fuelRateLh)) return undefined;
  if (typeof speedKmh !== 'number' || speedKmh < 3) return undefined;
  const val = (fuelRateLh / speedKmh) * 100;
  return Math.min(Math.max(val, 0), 99.9);
}

/**
 * Computes complete trip summary from recorded timestamped telemetry samples.
 */
export function computeTripSummary(
  samples: ObdTelemetrySample[],
  options?: { fuelType?: FuelType; displacementL?: number; latestPricePerLiter?: number },
): ObdTripSummary {
  if (!samples || samples.length === 0) {
    return {
      distanceKm: 0,
      fuelUsedL: 0,
      avgConsumptionLPer100km: 0,
      maxSpeedKmh: 0,
      avgSpeedKmh: 0,
      maxRpm: 0,
      durationSec: 0,
    };
  }

  const fuelType = options?.fuelType || 'gasoline';
  const displacementL = options?.displacementL || 1.6;

  let distanceKm = 0;
  let fuelUsedL = 0;
  let maxSpeedKmh = 0;
  let maxRpm = 0;
  let maxCoolantTempC: number | undefined;
  let minBatteryVoltage: number | undefined;

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    if (typeof s.speedKmh === 'number' && s.speedKmh > maxSpeedKmh) {
      maxSpeedKmh = s.speedKmh;
    }
    if (typeof s.rpm === 'number' && s.rpm > maxRpm) {
      maxRpm = s.rpm;
    }
    if (
      typeof s.coolantTempC === 'number' &&
      (maxCoolantTempC === undefined || s.coolantTempC > maxCoolantTempC)
    ) {
      maxCoolantTempC = s.coolantTempC;
    }
    if (
      typeof s.batteryVoltage === 'number' &&
      s.batteryVoltage > 5 &&
      (minBatteryVoltage === undefined || s.batteryVoltage < minBatteryVoltage)
    ) {
      minBatteryVoltage = s.batteryVoltage;
    }

    if (i > 0) {
      const dtSec = Math.min(Math.max((s.timestamp - samples[i - 1].timestamp) / 1000, 0), 15);
      const dtHours = dtSec / 3600;
      const avgSpeed = ((samples[i - 1].speedKmh ?? 0) + (s.speedKmh ?? 0)) / 2;
      distanceKm += avgSpeed * dtHours;

      const ratePrev = estimateFuelRateLh(samples[i - 1], fuelType, displacementL);
      const rateCurr = estimateFuelRateLh(s, fuelType, displacementL);
      if (ratePrev !== null && rateCurr !== null) {
        fuelUsedL += ((ratePrev + rateCurr) / 2) * dtHours;
      } else if (rateCurr !== null) {
        fuelUsedL += rateCurr * dtHours;
      }
    }
  }

  const durationSec = Math.max(
    Math.round((samples[samples.length - 1].timestamp - samples[0].timestamp) / 1000),
    0,
  );
  const avgSpeedKmh = durationSec > 0 ? distanceKm / (durationSec / 3600) : 0;
  const avgConsumptionLPer100km = distanceKm > 0.05 ? (fuelUsedL / distanceKm) * 100 : 0;
  const estimatedCost =
    options?.latestPricePerLiter && options.latestPricePerLiter > 0
      ? fuelUsedL * options.latestPricePerLiter
      : undefined;

  return {
    distanceKm: Math.round(distanceKm * 100) / 100,
    fuelUsedL: Math.round(fuelUsedL * 1000) / 1000,
    avgConsumptionLPer100km: Math.round(avgConsumptionLPer100km * 10) / 10,
    maxSpeedKmh: Math.round(maxSpeedKmh),
    avgSpeedKmh: Math.round(avgSpeedKmh),
    maxRpm: Math.round(maxRpm),
    maxCoolantTempC: maxCoolantTempC !== undefined ? Math.round(maxCoolantTempC) : undefined,
    minBatteryVoltage:
      minBatteryVoltage !== undefined ? Math.round(minBatteryVoltage * 100) / 100 : undefined,
    durationSec,
    estimatedCost:
      estimatedCost !== undefined ? Math.round(estimatedCost * 100) / 100 : undefined,
  };
}
