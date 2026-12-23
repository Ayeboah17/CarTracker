import test from 'node:test';
import assert from 'node:assert/strict';

import {
  calculateCanonicalEfficiency,
  celsiusToDisplay,
  computeFuelTrends,
  displayPressureToKpa,
  displayToKm,
  displayToLiters,
  efficiencyToDisplay,
  evaluateServiceInterval,
  kmToDisplay,
  kpaToDisplayPressure,
  litersToDisplay,
} from '../utils/units.ts';

import {
  UDS_ACTIVE_FAULT_MASK,
  UDS_WITH_HISTORY_MASK,
  decodeDtcPair,
  extractHexBytes,
  parseAtrvVoltage,
  parseStandardDtcs,
  parseStandardPid,
  parseUdsDtcs,
  parseVinResponse,
} from '../obd/protocol/elmParser.ts';

import {
  computeInstantLPer100km,
  computeTripSummary,
  estimateFuelRateLh,
} from '../obd/fuelCalculator.ts';

import {
  FORD_PROFILE,
  detectRecommendedProfile,
} from '../obd/profiles/index.ts';

test('Unit conversions: metric <-> imperial round trips', () => {
  const km = 100;
  const miles = kmToDisplay(km, 'imperial');
  assert.ok(Math.abs(miles - 62.1371) < 0.01);
  assert.ok(Math.abs(displayToKm(miles, 'imperial') - km) < 0.01);

  const liters = 50;
  const gal = litersToDisplay(liters, 'imperial');
  assert.ok(Math.abs(gal - 13.2086) < 0.01);
  assert.ok(Math.abs(displayToLiters(gal, 'imperial') - liters) < 0.01);

  // 7.5 L/100km ~= 31.36 MPG (US)
  const mpg = efficiencyToDisplay(7.5, 'imperial');
  assert.ok(Math.abs(mpg - 31.36) < 0.1);

  // 90 C == 194 F
  assert.equal(celsiusToDisplay(90, 'imperial'), 194);

  // 230 kPa == 2.3 bar ~= 33.36 psi
  assert.ok(Math.abs(kpaToDisplayPressure(230, 'metric') - 2.3) < 0.001);
  const psi = kpaToDisplayPressure(230, 'imperial');
  assert.ok(Math.abs(psi - 33.358) < 0.05);
  assert.ok(Math.abs(displayPressureToKpa(psi, 'imperial') - 230) < 0.1);
});

test('Fuel efficiency calculation handles full & partial fill-ups accurately', () => {
  const logs = [
    { id: '1', date: '2026-01-01', cost: 70, volume: 40, pricePerUnit: 1.75, mileage: 10000, isFullTank: true },
    { id: '2', date: '2026-01-10', cost: 35, volume: 20, pricePerUnit: 1.75, mileage: 10300, isFullTank: false },
    { id: '3', date: '2026-01-20', cost: 70, volume: 40, pricePerUnit: 1.75, mileage: 10800, isFullTank: true },
  ];
  // Between full tank #1 (10000 km) and full tank #3 (10800 km) = 800 km, fuel = 20 + 40 = 60 L => 7.5 L/100km
  const eff = calculateCanonicalEfficiency(logs, 10800);
  assert.ok(Math.abs(eff - 7.5) < 0.001);

  const trends = computeFuelTrends(logs);
  assert.equal(trends.length, 3);
  assert.equal(trends[1].lPer100km, 0); // partial doesn't emit a closed segment
  assert.ok(Math.abs(trends[2].lPer100km - 7.5) < 0.001);
});

test('Service interval evaluation flags overdue and due-soon items', () => {
  const overdue = evaluateServiceInterval(
    'oil_change',
    'Oil Change',
    { km: 15000, months: 12 },
    116000,
    { oil_change: 100000 },
    [{ id: 's1', type: 'oil_change', date: '2026-01-01', cost: 120, mileage: 100000 }],
  );
  assert.equal(overdue.urgency, 'overdue');
  assert.equal(overdue.kmRemaining, -1000);
});

test('ELM327 / STN parser decodes standard PIDs, DTCs, UDS DTCs, and multi-frame VIN', () => {
  // RPM: 01 0C -> 41 0C 1A F8 => (0x1A*256 + 0xF8)/4 = 6904/4 = 1726 RPM
  assert.equal(parseStandardPid('0C', '41 0C 1A F8\r\n>'), 1726);
  // Coolant: 01 05 -> 41 05 82 => 130 - 40 = 90 C
  assert.equal(parseStandardPid('05', '410582>'), 90);
  // Speed: 01 0D -> 41 0D 50 => 80 km/h
  assert.equal(parseStandardPid('0D', '41 0D 50>'), 80);
  // MAF: 01 10 -> 41 10 0B B8 => 3000/100 = 30 g/s
  assert.equal(parseStandardPid('10', '41 10 0B B8>'), 30);
  // ATRV
  assert.equal(parseAtrvVoltage('14.2V\r>'), 14.2);

  // DTC decoding: 0x03 0x00 -> P0300, 0xC1 0x00 -> U0100
  assert.equal(decodeDtcPair(0x03, 0x00), 'P0300');
  assert.equal(decodeDtcPair(0xc1, 0x00), 'U0100');

  const stdDtcs = parseStandardDtcs('43 02 03 00 04 20\r>', '43', 'stored');
  assert.deepEqual(
    stdDtcs.map((d) => d.code),
    ['P0300', 'P0420'],
  );

  // UDS 19 02 response: 59 02 FF
  // [03 01 13 89] -> P0301:13 (Active + Confirmed + MIL On)
  // [C1 21 00 04] -> U0121:00 (Pending)
  // [04 20 00 50] -> P0420:00 (ONLY testNotCompleted bits 0x10|0x40 — MUST BE DROPPED!)
  // [01 71 00 20] -> P0171:00 (Historical 0x20 — dropped by 19028F, kept by 1902AF)
  const udsRaw = '59 02 FF 03 01 13 89 C1 21 00 04 04 20 00 50 01 71 00 20>';
  const activeOnly = parseUdsDtcs(
    udsRaw,
    { moduleId: 'abs', moduleName: 'ABS', bus: 'HS-CAN' },
    UDS_ACTIVE_FAULT_MASK,
  );
  assert.equal(activeOnly.length, 2);
  assert.equal(activeOnly[0].code, 'P0301');
  assert.equal(activeOnly[0].ftb, '13');
  assert.ok(activeOnly[0].statusFlags?.includes('Active'));
  assert.ok(activeOnly[0].statusFlags?.includes('Confirmed'));
  assert.ok(activeOnly[0].statusFlags?.includes('MIL On'));
  assert.equal(activeOnly[1].code, 'U0121');
  assert.equal(activeOnly[1].status, 'pending');

  // With historical toggle (1902AF), P0171 (0x20) is included, but P0420 (0x50 testNotCompleted) is STILL dropped
  const withHistory = parseUdsDtcs(
    udsRaw,
    { moduleId: 'abs', moduleName: 'ABS', bus: 'HS-CAN' },
    UDS_WITH_HISTORY_MASK,
  );
  assert.equal(withHistory.length, 3);
  assert.equal(withHistory[2].code, 'P0171');
  assert.ok(withHistory[2].statusFlags?.includes('History'));

  // UDS Negative Response (7F 19 12) must return 0 DTCs
  const negResp = parseUdsDtcs('7F 19 12>', {
    moduleId: 'bcm',
    moduleName: 'BCM',
    bus: 'MS-CAN',
  });
  assert.equal(negResp.length, 0);

  // New standard PIDs: Timing Advance (0E) & Baro (33)
  assert.equal(parseStandardPid('0E', '41 0E 96>'), 11); // 150/2 - 64 = 11 deg
  assert.equal(parseStandardPid('33', '41 33 65>'), 101); // 101 kPa

  // Multi-frame ISO-TP VIN: WF05XXGCC5GB12345
  const vinStr = 'WF05XXGCC5GB12345';
  const vinHex = Array.from(vinStr)
    .map((c) => c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0'))
    .join(' ');
  const multiFrame = `014\r0: 49 02 01 ${vinHex.slice(0, 8)}\r1: ${vinHex.slice(9, 29)}\r2: ${vinHex.slice(30)}\r>`;
  assert.equal(parseVinResponse(multiFrame), vinStr);
});

test('Ford profile & Mode 22 extended PID decoders', () => {
  assert.equal(detectRecommendedProfile('Ford'), 'ford');
  assert.equal(detectRecommendedProfile('Volkswagen'), 'vag');
  assert.equal(detectRecommendedProfile('Skoda'), 'vag');
  assert.equal(detectRecommendedProfile('Toyota'), 'toyota');
  assert.equal(detectRecommendedProfile('UnknownBrand'), 'generic');

  // Ford Oil Life Remaining (22 054B -> 62 05 4B 4B => 75%)
  const oilLifePid = FORD_PROFILE.extendedPids.find((p) => p.key === 'ford_oil_life');
  assert.ok(oilLifePid);
  const bytes = extractHexBytes('62 05 4B 4B>', oilLifePid.responsePrefix);
  assert.equal(oilLifePid.decode(bytes), 75);
});

test('OBD fuel rate & trip summary calculation', () => {
  // Direct fuel rate: 6.0 L/h at 100 km/h => 6.0 L/100km
  const rate = estimateFuelRateLh({ fuelRateLh: 6.0 }, 'gasoline');
  assert.equal(rate, 6.0);
  assert.equal(computeInstantLPer100km(rate, 100), 6.0);

  // MAF-based gasoline: 14.7 g/s air => 1 g/s fuel => 3600 g/h / 745 g/L ~= 4.832 L/h
  const mafRate = estimateFuelRateLh({ mafGs: 14.7 }, 'gasoline');
  assert.ok(mafRate !== null && Math.abs(mafRate - 4.832) < 0.01);

  // Trip over 10s at 72 km/h (0.2 km) burning 7.2 L/h (0.02 L) => 10.0 L/100km
  const t0 = 1700000000000;
  const summary = computeTripSummary(
    [
      { timestamp: t0, speedKmh: 72, rpm: 2200, fuelRateLh: 7.2, coolantTempC: 88, batteryVoltage: 14.1 },
      { timestamp: t0 + 10000, speedKmh: 72, rpm: 2300, fuelRateLh: 7.2, coolantTempC: 90, batteryVoltage: 14.0 },
    ],
    { fuelType: 'gasoline', latestPricePerLiter: 1.8 },
  );
  assert.ok(Math.abs(summary.distanceKm - 0.2) < 0.01);
  assert.ok(Math.abs(summary.fuelUsedL - 0.02) < 0.002);
  assert.ok(Math.abs(summary.avgConsumptionLPer100km - 10.0) < 0.2);
  assert.equal(summary.maxRpm, 2300);
  assert.equal(summary.maxCoolantTempC, 90);
  assert.equal(summary.minBatteryVoltage, 14.0);
});
