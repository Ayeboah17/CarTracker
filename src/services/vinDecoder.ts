import { callGemini } from '@/src/AI/callGemini';
import { FuelType } from '@/src/types/vehicle';

export interface DecodedVinResult {
  vin: string;
  year?: string;
  make?: string;
  model?: string;
  trim?: string;
  engine?: string;
  fuelType?: FuelType;
  displacementL?: number;
  bodyClass?: string;
  source: 'nhtsa' | 'nhtsa+ai' | 'ai';
}

const VIN_REGEX = /^[A-HJ-NPR-Z0-9]{17}$/;

export function normalizeVin(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 17);
}

export function isValidVinFormat(vin: string): boolean {
  return VIN_REGEX.test(normalizeVin(vin));
}

function mapFuelType(rawFuel?: string): FuelType | undefined {
  if (!rawFuel) return undefined;
  const f = rawFuel.toLowerCase();
  if (f.includes('electric') && !f.includes('hybrid')) return 'electric';
  if (f.includes('hybrid') || f.includes('plug-in')) return 'hybrid';
  if (f.includes('diesel')) return 'diesel';
  if (f.includes('lpg') || f.includes('propane') || f.includes('cng')) return 'lpg';
  if (f.includes('gas') || f.includes('petrol') || f.includes('flex')) return 'gasoline';
  return undefined;
}

function cleanNhtsaField(val?: string | null): string | undefined {
  if (!val) return undefined;
  const trimmed = val.trim();
  if (!trimmed || trimmed === 'Not Applicable' || trimmed === '0') return undefined;
  return trimmed;
}

export async function decodeVin(rawVin: string): Promise<DecodedVinResult | null> {
  const vin = normalizeVin(rawVin);
  if (!isValidVinFormat(vin)) {
    return null;
  }

  let nhtsaResult: Partial<DecodedVinResult> | null = null;

  // 1. Try free NHTSA vPIC API first
  try {
    const res = await fetch(
      `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValuesExtended/${encodeURIComponent(vin)}?format=json`,
    );
    if (res.ok) {
      const json = await res.json();
      const row = json?.Results?.[0];
      if (row) {
        const make = cleanNhtsaField(row.Make);
        const model = cleanNhtsaField(row.Model);
        const year = cleanNhtsaField(row.ModelYear);
        const trim = cleanNhtsaField(row.Trim) || cleanNhtsaField(row.Series);
        const dispRaw = cleanNhtsaField(row.DisplacementL);
        const displacementL = dispRaw ? parseFloat(dispRaw) : undefined;
        const cylinders = cleanNhtsaField(row.EngineCylinders);
        const turbo = cleanNhtsaField(row.Turbo);
        const engineModel = cleanNhtsaField(row.EngineModel);
        const fuelPrimary = cleanNhtsaField(row.FuelTypePrimary);

        const engineParts: string[] = [];
        if (displacementL && !isNaN(displacementL)) {
          engineParts.push(`${displacementL.toFixed(1)}L`);
        }
        if (cylinders) engineParts.push(`I${cylinders}`);
        if (turbo && turbo.toLowerCase() !== 'no') engineParts.push('Turbo');
        if (engineModel) engineParts.push(engineModel);
        else if (fuelPrimary) engineParts.push(fuelPrimary);

        nhtsaResult = {
          vin,
          year,
          make,
          model,
          trim,
          engine: engineParts.length > 0 ? engineParts.join(' ') : undefined,
          fuelType: mapFuelType(fuelPrimary),
          displacementL: displacementL && !isNaN(displacementL) ? displacementL : undefined,
          bodyClass: cleanNhtsaField(row.BodyClass),
        };
      }
    }
  } catch (e) {
    console.warn('NHTSA VIN lookup failed, falling back to Gemini:', e);
  }

  // If NHTSA gave us Make, Model, and Year, return directly
  if (nhtsaResult?.make && nhtsaResult?.model && nhtsaResult?.year) {
    return {
      ...(nhtsaResult as DecodedVinResult),
      source: 'nhtsa',
    };
  }

  // 2. Gemini fallback for EU/non-US VINs or incomplete NHTSA records
  try {
    const prompt = `Decode this 17-character vehicle VIN (including European/international WMI & VDS codes): "${vin}".
Partial NHTSA data (may be empty): ${JSON.stringify(nhtsaResult || {})}.
Return ONLY a JSON object with fields you can reliably determine from the VIN:
{
  "year": "YYYY or empty string",
  "make": "Brand name",
  "model": "Model name",
  "trim": "Trim if known or empty string",
  "engine": "Engine description if known or empty string",
  "fuelType": "gasoline | diesel | hybrid | lpg | electric",
  "displacementL": number or null
}`;

    const aiRes = await callGemini({ prompt, isJson: true, modelTier: 'fast' });
    if (aiRes) {
      const parsed = JSON.parse(aiRes) as Partial<DecodedVinResult>;
      return {
        vin,
        year: nhtsaResult?.year || parsed.year || undefined,
        make: nhtsaResult?.make || parsed.make || undefined,
        model: nhtsaResult?.model || parsed.model || undefined,
        trim: nhtsaResult?.trim || parsed.trim || undefined,
        engine: nhtsaResult?.engine || parsed.engine || undefined,
        fuelType: nhtsaResult?.fuelType || mapFuelType(parsed.fuelType),
        displacementL:
          nhtsaResult?.displacementL ||
          (typeof parsed.displacementL === 'number' ? parsed.displacementL : undefined),
        source: nhtsaResult?.make ? 'nhtsa+ai' : 'ai',
      };
    }
  } catch (e) {
    console.warn('Gemini VIN fallback failed:', e);
  }

  if (nhtsaResult?.make) {
    return {
      ...(nhtsaResult as DecodedVinResult),
      source: 'nhtsa',
    };
  }

  return null;
}
