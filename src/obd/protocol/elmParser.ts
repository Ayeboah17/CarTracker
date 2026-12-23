import type { ObdDtcRecord } from '@/src/types/vehicle';
import type { CanBusType } from '@/src/obd/types';

// Common OBD-II DTC quick descriptions for offline readability
export const COMMON_DTC_DESCRIPTIONS: Record<string, string> = {
  P0100: 'Mass or Volume Air Flow Circuit Malfunction',
  P0101: 'Mass or Volume Air Flow Circuit Range/Performance',
  P0102: 'Mass or Volume Air Flow Circuit Low Input',
  P0113: 'Intake Air Temperature Sensor 1 Circuit High',
  P0115: 'Engine Coolant Temperature Circuit Malfunction',
  P0118: 'Engine Coolant Temperature Sensor 1 Circuit High',
  P0128: 'Coolant Thermostat (Coolant Temp Below Thermostat Regulating Temp)',
  P0130: 'O2 Sensor Circuit (Bank 1 Sensor 1)',
  P0171: 'System Too Lean (Bank 1)',
  P0172: 'System Too Rich (Bank 1)',
  P0174: 'System Too Lean (Bank 2)',
  P0234: 'Turbocharger / Supercharger Overboost Condition',
  P0299: 'Turbocharger / Supercharger Underboost',
  P0300: 'Random / Multiple Cylinder Misfire Detected',
  P0301: 'Cylinder 1 Misfire Detected',
  P0302: 'Cylinder 2 Misfire Detected',
  P0303: 'Cylinder 3 Misfire Detected',
  P0304: 'Cylinder 4 Misfire Detected',
  P0335: 'Crankshaft Position Sensor A Circuit',
  P0340: 'Camshaft Position Sensor A Circuit',
  P0401: 'Exhaust Gas Recirculation (EGR) Flow Insufficient',
  P0420: 'Catalyst System Efficiency Below Threshold (Bank 1)',
  P0430: 'Catalyst System Efficiency Below Threshold (Bank 2)',
  P0442: 'Evaporative Emission System Leak Detected (Small Leak)',
  P0455: 'Evaporative Emission System Leak Detected (Large Leak)',
  P0500: 'Vehicle Speed Sensor A',
  P0562: 'System Voltage Low',
  P0620: 'Generator Control Circuit',
  P0700: 'Transmission Control System (MIL Request)',
  P2002: 'Diesel Particulate Filter Efficiency Below Threshold',
  P2463: 'Diesel Particulate Filter Restriction - Soot Accumulation',
  U0100: 'Lost Communication with ECM/PCM',
  U0121: 'Lost Communication with ABS Control Module',
  U0140: 'Lost Communication with Body Control Module (BCM)',
  U0155: 'Lost Communication with Instrument Panel Cluster (IPC)',
  C0031: 'Right Front Wheel Speed Sensor',
  C0034: 'Left Front Wheel Speed Sensor',
  B10A2: 'Crash Input / Body Control Module Fault',
};

const DTC_PREFIX_MAP: Record<number, string> = {
  0: 'P',
  1: 'C',
  2: 'B',
  3: 'U',
};

/**
 * Strips ELM327 prompts, status lines, and whitespace into clean uppercase hex lines.
 */
export function cleanElmLines(raw: string): string[] {
  if (!raw) return [];
  return raw
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.replace(/>/g, '').trim().toUpperCase())
    .filter(
      (line) =>
        line.length > 0 &&
        line !== 'OK' &&
        !line.startsWith('SEARCHING') &&
        !line.startsWith('BUS INIT') &&
        line !== 'NO DATA' &&
        line !== 'STOPPED' &&
        line !== '?' &&
        !line.startsWith('UNABLE TO CONNECT') &&
        !line.startsWith('CAN ERROR'),
    );
}

/**
 * Reassembles ISO-TP multi-frame ELM327 output (e.g. `0: 49 02 01 ...`, `1: ...`)
 * or single-frame hex lines into a contiguous byte array.
 */
export function extractHexBytes(raw: string, expectedPrefixHex?: string): number[] {
  const lines = cleanElmLines(raw);
  if (lines.length === 0) return [];

  const assembledHexParts: string[] = [];

  for (const line of lines) {
    // Skip ISO-TP length header line like `014` (3 hex chars alone)
    if (/^[0-9A-F]{3}$/.test(line)) continue;

    // Handle indexed frames like `0: 49 02 01 57 46 30`
    const frameMatch = line.match(/^[0-9A-F]:\s*([0-9A-F\s]+)$/);
    const hexBody = frameMatch ? frameMatch[1] : line;

    // Strip optional 3-char CAN ID header if headers were left on (e.g., `7E8 04 41 0C 1A F8`)
    const tokens = hexBody.split(/\s+/).filter(Boolean);
    let hexStr = '';
    if (tokens.length >= 2 && tokens[0].length === 3 && /^[0-9A-F]{3}$/.test(tokens[0])) {
      // Remove CAN header & PCI byte
      hexStr = tokens.slice(2).join('');
    } else {
      hexStr = hexBody.replace(/[^0-9A-F]/g, '');
    }

    if (hexStr.length >= 2) {
      assembledHexParts.push(hexStr);
    }
  }

  let fullHex = assembledHexParts.join('');
  if (expectedPrefixHex) {
    const prefix = expectedPrefixHex.replace(/\s+/g, '').toUpperCase();
    const idx = fullHex.indexOf(prefix);
    if (idx === -1) return [];
    fullHex = fullHex.slice(idx + prefix.length);
  }

  const bytes: number[] = [];
  for (let i = 0; i + 1 < fullHex.length; i += 2) {
    const val = parseInt(fullHex.slice(i, i + 2), 16);
    if (!isNaN(val)) bytes.push(val);
  }
  return bytes;
}

/**
 * Decodes a 2-byte OBD-II DTC (b1, b2) into e.g. 'P0300'. Returns null for '0000'.
 */
export function decodeDtcPair(b1: number, b2: number): string | null {
  if (b1 === 0 && b2 === 0) return null;
  const letterIdx = (b1 & 0xc0) >> 6;
  const secondDigit = (b1 & 0x30) >> 4;
  const thirdDigit = (b1 & 0x0f).toString(16).toUpperCase();
  const fourthFifth = b2.toString(16).toUpperCase().padStart(2, '0');
  const prefix = DTC_PREFIX_MAP[letterIdx] ?? 'P';
  return `${prefix}${secondDigit}${thirdDigit}${fourthFifth}`;
}

// UDS Service 0x19 0x02 status bit masks (ISO 14229-1)
// 0x01 = testFailed, 0x02 = testFailedThisOperationCycle, 0x04 = pendingDTC,
// 0x08 = confirmedDTC, 0x20 = testFailedSinceLastClear, 0x80 = warningIndicatorRequested
// IMPORTANT: Never use 0xFF because bits 0x10 & 0x40 (testNotCompleted*) return every DTC in the ECU table.
export const UDS_ACTIVE_FAULT_MASK = 0x8f;
export const UDS_WITH_HISTORY_MASK = 0xaf;

export function decodeUdsStatusFlags(statusByte: number): string[] {
  const flags: string[] = [];
  if ((statusByte & 0x01) !== 0) flags.push('Active');
  if ((statusByte & 0x08) !== 0) flags.push('Confirmed');
  if ((statusByte & 0x04) !== 0) flags.push('Pending');
  if ((statusByte & 0x80) !== 0) flags.push('MIL On');
  if ((statusByte & 0x02) !== 0 && (statusByte & 0x01) === 0) flags.push('This Cycle');
  if ((statusByte & 0x20) !== 0 && (statusByte & 0x0d) === 0) flags.push('History');
  return flags;
}

/**
 * Parses standard OBD-II Mode 03 (response 43), Mode 07 (response 47), or Mode 0A (response 4A) DTCs.
 */
export function parseStandardDtcs(
  raw: string,
  responseModeHex: '43' | '47' | '4A',
  status: 'stored' | 'pending' | 'permanent',
  meta?: { moduleId?: string; moduleName?: string; bus?: CanBusType },
): ObdDtcRecord[] {
  const lines = cleanElmLines(raw);
  const found = new Set<string>();

  const hasMultiFrame = lines.some((l) => /^[0-9A-F]:/.test(l));
  const parseChunk = (chunkText: string) => {
    const bytes = extractHexBytes(chunkText, responseModeHex);
    if (bytes.length < 2) return;
    // On CAN (ISO 15765-4), byte 0 after 43/47/4A is DTC count when count*2 === remaining length
    let startIdx = 0;
    if (bytes.length >= 3 && bytes[0] * 2 === bytes.length - 1) {
      startIdx = 1;
    } else if (bytes[0] === 0 && bytes.length === 1) {
      return;
    }
    for (let i = startIdx; i + 1 < bytes.length; i += 2) {
      const code = decodeDtcPair(bytes[i], bytes[i + 1]);
      if (code) found.add(code);
    }
  };

  if (hasMultiFrame) {
    parseChunk(raw);
  } else {
    // Parse line-by-line so multiple ECUs responding to broadcast `03` don't merge their `43` headers
    for (const line of lines) {
      parseChunk(line);
    }
  }

  const now = Date.now();
  return Array.from(found).map((code) => ({
    code,
    status,
    moduleId: meta?.moduleId,
    moduleName: meta?.moduleName,
    bus: meta?.bus,
    description: COMMON_DTC_DESCRIPTIONS[code] || 'Manufacturer / OBD-II Fault Code',
    detectedAt: now,
  }));
}

/**
 * Parses UDS Service 19 02 (ReadDTCInformation, response prefix 59 02 <availabilityMask>).
 * Each UDS DTC record is 4 bytes: [DTC_High, DTC_Mid, DTC_Low(FTB), StatusMask].
 * Strictly filters out DTCs whose status byte does not match `filterMask` (dropping testNotCompleted noise).
 */
export function parseUdsDtcs(
  raw: string,
  meta: { moduleId: string; moduleName: string; bus: CanBusType },
  filterMask: number = UDS_ACTIVE_FAULT_MASK,
): ObdDtcRecord[] {
  const lines = cleanElmLines(raw);
  if (lines.length === 0) return [];
  // Reject UDS Negative Response (0x7F 0x19 <NRC>)
  const joinedCompact = lines.join('').replace(/\s+/g, '');
  if (joinedCompact.includes('7F19') && !joinedCompact.includes('5902')) {
    return [];
  }

  const bytes = extractHexBytes(raw, '5902');
  if (bytes.length < 5) return []; // 1 availability mask + at least 4 bytes per DTC

  const now = Date.now();
  const seen = new Set<string>();
  const records: ObdDtcRecord[] = [];

  for (let i = 1; i + 3 < bytes.length; i += 4) {
    const code = decodeDtcPair(bytes[i], bytes[i + 1]);
    const ftbByte = bytes[i + 2];
    const statusMask = bytes[i + 3];

    if (!code) continue;
    // Drop non-fault entries (e.g. only testNotCompleted bits 0x10 / 0x40 set)
    if ((statusMask & filterMask) === 0) continue;

    const ftb = ftbByte.toString(16).toUpperCase().padStart(2, '0');
    const dedupKey = `${code}:${ftb}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    const dtcStatus: 'stored' | 'pending' | 'permanent' =
      (statusMask & 0x08) !== 0 || (statusMask & 0x01) !== 0
        ? 'stored'
        : (statusMask & 0x04) !== 0
          ? 'pending'
          : 'stored';

    records.push({
      code,
      status: dtcStatus,
      ftb,
      statusByte: statusMask,
      statusFlags: decodeUdsStatusFlags(statusMask),
      moduleId: meta.moduleId,
      moduleName: meta.moduleName,
      bus: meta.bus,
      description: COMMON_DTC_DESCRIPTIONS[code] || `${meta.moduleName} UDS Fault Code`,
      detectedAt: now,
    });
  }

  return records;
}

/**
 * Decodes Mode 09 PID 02 (response 49 02) ASCII VIN string.
 */
export function parseVinResponse(raw: string): string | null {
  const bytes = extractHexBytes(raw, '4902');
  if (bytes.length < 17) return null;

  // Byte 0 is usually message count `01`; skip non-printable prefix bytes
  const ascii = bytes
    .map((b) => (b >= 0x30 && b <= 0x5a ? String.fromCharCode(b) : ''))
    .join('')
    .replace(/[^A-HJ-NPR-Z0-9]/g, '');

  const match = ascii.match(/[A-HJ-NPR-Z0-9]{17}/);
  return match ? match[0] : null;
}

/**
 * Parses Mode 01 standard PIDs from raw ELM327 hex response.
 */
export function parseStandardPid(pidHex: string, raw: string): number | null {
  const cleanPid = pidHex.toUpperCase().padStart(2, '0');
  const bytes = extractHexBytes(raw, `41${cleanPid}`);
  if (bytes.length === 0) return null;

  const A = bytes[0];
  const B = bytes[1] ?? 0;
  const C = bytes[2] ?? 0;
  const D = bytes[3] ?? 0;

  switch (cleanPid) {
    case '04': // Calculated engine load (%)
      return (A * 100) / 255;
    case '05': // Engine coolant temp (°C)
      return A - 40;
    case '06': // Short term fuel trim Bank 1 (%)
    case '07': // Long term fuel trim Bank 1 (%)
      return ((A - 128) * 100) / 128;
    case '0B': // Intake manifold absolute pressure (kPa)
      return A;
    case '0C': // Engine RPM
      return bytes.length >= 2 ? (A * 256 + B) / 4 : null;
    case '0D': // Vehicle speed (km/h)
      return A;
    case '0E': // Timing advance (deg before TDC)
      return A / 2 - 64;
    case '0F': // Intake air temp (°C)
      return A - 40;
    case '10': // MAF air flow rate (g/s)
      return bytes.length >= 2 ? (A * 256 + B) / 100 : null;
    case '11': // Throttle position (%)
      return (A * 100) / 255;
    case '2F': // Fuel tank level input (%)
      return (A * 100) / 255;
    case '33': // Absolute barometric pressure (kPa)
      return A;
    case '42': // Control module voltage (V)
      return bytes.length >= 2 ? (A * 256 + B) / 1000 : null;
    case '5E': // Engine fuel rate (L/h)
      return bytes.length >= 2 ? (A * 256 + B) / 20 : null;
    case 'A6': // Standard OBD-II Odometer (km, 0.1 km resolution)
      return bytes.length >= 4
        ? ((A * 16777216 + B * 65536 + C * 256 + D) / 10)
        : null;
    default:
      return null;
  }
}

/**
 * Parses battery voltage string from `ATRV` (e.g. `12.6V`).
 */
export function parseAtrvVoltage(raw: string): number | null {
  const match = raw.match(/(\d{1,2}\.\d{1,2})\s*V?/i);
  if (!match) return null;
  const v = parseFloat(match[1]);
  return Number.isFinite(v) ? v : null;
}
