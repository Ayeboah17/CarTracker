import type { ObdProfileId } from '@/src/types/vehicle';
import type { ManufacturerObdProfile } from '@/src/obd/types';

export const FORD_PROFILE: ManufacturerObdProfile = {
  id: 'ford',
  name: 'Ford / Lincoln / Mazda (vLinker FS)',
  makes: ['ford', 'lincoln', 'mazda', 'mercury'],
  recommendedAdapters: [
    'vLinker FS USB (STN2120 — Full HS-CAN & Auto MS-CAN)',
    'vLinker FS BT (Bluetooth Classic — Auto MS-CAN)',
    'vLinker FD+ BLE (iOS & Android BLE — Auto MS-CAN)',
    'OBDLink EX / MX+',
  ],
  notes:
    'Supports automatic STN2120 HS-CAN (500 kbps) and MS-CAN (125 kbps) switching with vLinker FS — no manual toggle switch required. Scans PCM, TCM, ABS, BCM, IPC, APIM, RCM, and HVAC modules.',
  buses: {
    'HS-CAN': { stnCommand: 'STP33', elmFallback: 'ATSP6' },
    'MS-CAN': { stnCommand: 'STP53' },
  },
  modules: [
    {
      id: 'pcm',
      name: 'Powertrain Control Module (PCM)',
      shortName: 'PCM',
      txHeader: '7E0',
      rxFilter: '7E8',
      bus: 'HS-CAN',
      usesUdsDtc: true,
    },
    {
      id: 'tcm',
      name: 'Transmission Control Module (TCM)',
      shortName: 'TCM',
      txHeader: '7E1',
      rxFilter: '7E9',
      bus: 'HS-CAN',
      usesUdsDtc: true,
    },
    {
      id: 'abs',
      name: 'Anti-Lock Braking System (ABS)',
      shortName: 'ABS',
      txHeader: '760',
      rxFilter: '768',
      bus: 'HS-CAN',
      usesUdsDtc: true,
    },
    {
      id: 'rcm',
      name: 'Restraint Control Module (Airbag / RCM)',
      shortName: 'RCM',
      txHeader: '737',
      rxFilter: '73F',
      bus: 'HS-CAN',
      usesUdsDtc: true,
    },
    {
      id: 'bcm',
      name: 'Body Control Module (BCM / GEM)',
      shortName: 'BCM',
      txHeader: '726',
      rxFilter: '72E',
      bus: 'HS-CAN',
      fallbackBus: 'MS-CAN',
      usesUdsDtc: true,
    },
    {
      id: 'ipc',
      name: 'Instrument Panel Cluster (IPC)',
      shortName: 'IPC',
      txHeader: '720',
      rxFilter: '728',
      bus: 'HS-CAN',
      fallbackBus: 'MS-CAN',
      usesUdsDtc: true,
    },
    {
      id: 'apim',
      name: 'SYNC / Accessory Protocol Module (APIM)',
      shortName: 'APIM',
      txHeader: '7D0',
      rxFilter: '7D8',
      bus: 'HS-CAN',
      usesUdsDtc: true,
    },
    {
      id: 'hvac',
      name: 'Climate Control Module (HVAC)',
      shortName: 'HVAC',
      txHeader: '733',
      rxFilter: '73B',
      bus: 'MS-CAN',
      usesUdsDtc: true,
    },
    {
      id: 'ddm',
      name: 'Driver Door Module (DDM)',
      shortName: 'DDM',
      txHeader: '740',
      rxFilter: '748',
      bus: 'MS-CAN',
      usesUdsDtc: true,
    },
  ],
  extendedPids: [
    {
      key: 'ford_oil_life',
      label: 'Oil Life Remaining',
      unit: '%',
      moduleId: 'pcm',
      txHeader: '7E0',
      rxFilter: '7E8',
      bus: 'HS-CAN',
      command: '22054B',
      responsePrefix: '62054B',
      decode: (bytes) => (bytes.length >= 1 ? Math.min(Math.max(bytes[0], 0), 100) : null),
    },
    {
      key: 'ford_batt_soc',
      label: 'Battery State of Charge',
      unit: '%',
      moduleId: 'bcm',
      txHeader: '726',
      rxFilter: '72E',
      bus: 'HS-CAN',
      command: '224028',
      responsePrefix: '624028',
      decode: (bytes) => (bytes.length >= 1 ? Math.min(Math.max(bytes[0], 0), 100) : null),
    },
    {
      key: 'ford_trans_temp',
      label: 'Trans Fluid Temp',
      unit: '°C',
      moduleId: 'pcm',
      txHeader: '7E0',
      rxFilter: '7E8',
      bus: 'HS-CAN',
      command: '221E1C',
      responsePrefix: '621E1C',
      decode: (bytes) =>
        bytes.length >= 2 ? Math.round(((bytes[0] * 256 + bytes[1]) / 16) * 10) / 10 : null,
    },
    {
      key: 'ford_dpf_soot',
      label: 'DPF Soot Load',
      unit: '%',
      moduleId: 'pcm',
      txHeader: '7E0',
      rxFilter: '7E8',
      bus: 'HS-CAN',
      command: '22042C',
      responsePrefix: '62042C',
      dieselOnly: true,
      decode: (bytes) =>
        bytes.length >= 2
          ? Math.round(((bytes[0] * 256 + bytes[1]) / 655.35) * 10) / 10
          : bytes.length === 1
            ? bytes[0]
            : null,
    },
  ],
  odometerPid: {
    key: 'ford_ipc_odometer',
    label: 'IPC Odometer',
    unit: 'km',
    moduleId: 'ipc',
    txHeader: '720',
    rxFilter: '728',
    bus: 'HS-CAN',
    command: '22404C',
    responsePrefix: '62404C',
    decode: (bytes) =>
      bytes.length >= 3 ? bytes[0] * 65536 + bytes[1] * 256 + bytes[2] : null,
  },
};

export const VAG_PROFILE: ManufacturerObdProfile = {
  id: 'vag',
  name: 'VAG (VW / Audi / Skoda / SEAT)',
  makes: ['volkswagen', 'vw', 'audi', 'skoda', 'škoda', 'seat', 'cupra', 'porsche'],
  recommendedAdapters: ['vLinker MC+ BLE', 'vLinker FS USB/BT', 'OBDLink MX+'],
  notes: 'Uses ISO 15765-4 CAN / UDS module addressing for Engine (01), Gearbox (02), ABS (03), and Instruments (17).',
  buses: {
    'HS-CAN': { stnCommand: 'STP33', elmFallback: 'ATSP6' },
  },
  modules: [
    {
      id: 'engine',
      name: 'Engine Electronics (01)',
      shortName: 'ECU',
      txHeader: '7E0',
      rxFilter: '7E8',
      bus: 'HS-CAN',
      usesUdsDtc: true,
    },
    {
      id: 'tcu',
      name: 'Auto Transmission / DSG (02)',
      shortName: 'DSG',
      txHeader: '7E1',
      rxFilter: '7E9',
      bus: 'HS-CAN',
      usesUdsDtc: true,
    },
    {
      id: 'abs',
      name: 'ABS / ESP Brakes (03)',
      shortName: 'ABS',
      txHeader: '713',
      rxFilter: '77D',
      bus: 'HS-CAN',
      usesUdsDtc: true,
    },
    {
      id: 'cluster',
      name: 'Instrument Cluster (17)',
      shortName: 'IPC',
      txHeader: '714',
      rxFilter: '77E',
      bus: 'HS-CAN',
      usesUdsDtc: true,
    },
  ],
  extendedPids: [
    {
      key: 'vag_oil_temp',
      label: 'Engine Oil Temp',
      unit: '°C',
      moduleId: 'engine',
      txHeader: '7E0',
      rxFilter: '7E8',
      bus: 'HS-CAN',
      command: '22202F',
      responsePrefix: '62202F',
      decode: (bytes) => (bytes.length >= 1 ? bytes[0] - 60 : null),
    },
  ],
};

export const BMW_PROFILE: ManufacturerObdProfile = {
  id: 'bmw',
  name: 'BMW / MINI',
  makes: ['bmw', 'mini'],
  recommendedAdapters: ['vLinker BM+ BLE', 'vLinker MC+ BLE', 'OBDLink CX/MX+'],
  notes: 'Supports standard OBD-II + UDS CAN module scanning on DME/DDE, EGS, and DSC.',
  buses: {
    'HS-CAN': { stnCommand: 'STP33', elmFallback: 'ATSP6' },
  },
  modules: [
    {
      id: 'dme',
      name: 'Digital Motor Electronics (DME/DDE)',
      shortName: 'DME',
      txHeader: '7E0',
      rxFilter: '7E8',
      bus: 'HS-CAN',
      usesUdsDtc: true,
    },
    {
      id: 'egs',
      name: 'Electronic Transmission Control (EGS)',
      shortName: 'EGS',
      txHeader: '7E1',
      rxFilter: '7E9',
      bus: 'HS-CAN',
      usesUdsDtc: true,
    },
  ],
  extendedPids: [],
};

export const TOYOTA_PROFILE: ManufacturerObdProfile = {
  id: 'toyota',
  name: 'Toyota / Lexus',
  makes: ['toyota', 'lexus', 'scion'],
  recommendedAdapters: ['vLinker MC+ BLE', 'OBDLink MX+/LX', 'ELM327 v1.5+'],
  notes: 'Supports CAN Engine, Hybrid/HV Battery ECU (7E2), and Transmission diagnostics.',
  buses: {
    'HS-CAN': { stnCommand: 'STP33', elmFallback: 'ATSP6' },
  },
  modules: [
    {
      id: 'ecm',
      name: 'Engine Control Module (ECM)',
      shortName: 'ECM',
      txHeader: '7E0',
      rxFilter: '7E8',
      bus: 'HS-CAN',
      usesUdsDtc: true,
    },
    {
      id: 'hv',
      name: 'Hybrid Vehicle ECU (HV)',
      shortName: 'HV',
      txHeader: '7E2',
      rxFilter: '7EA',
      bus: 'HS-CAN',
      usesUdsDtc: true,
    },
  ],
  extendedPids: [
    {
      key: 'toyota_hv_soc',
      label: 'Hybrid Battery SoC',
      unit: '%',
      moduleId: 'hv',
      txHeader: '7E2',
      rxFilter: '7EA',
      bus: 'HS-CAN',
      command: '2101',
      responsePrefix: '6101',
      decode: (bytes) => (bytes.length >= 1 ? Math.round((bytes[0] * 100) / 255) : null),
    },
  ],
};

export const GM_PROFILE: ManufacturerObdProfile = {
  id: 'gm',
  name: 'GM / Opel / Vauxhall / Chevrolet',
  makes: ['chevrolet', 'gmc', 'cadillac', 'buick', 'opel', 'vauxhall'],
  recommendedAdapters: ['vLinker MC+ BLE (SW-CAN)', 'OBDLink MX+ (SW-CAN)', 'vLinker FS USB/BT'],
  notes: 'Supports HS-CAN powertrain modules and STN SW-CAN (GMLAN 33.3 kbps) where supported by adapter.',
  buses: {
    'HS-CAN': { stnCommand: 'STP33', elmFallback: 'ATSP6' },
    'SW-CAN': { stnCommand: 'STP61' },
  },
  modules: [
    {
      id: 'ecm',
      name: 'Engine Control Module (ECM)',
      shortName: 'ECM',
      txHeader: '7E0',
      rxFilter: '7E8',
      bus: 'HS-CAN',
      usesUdsDtc: true,
    },
    {
      id: 'tcm',
      name: 'Transmission Control Module (TCM)',
      shortName: 'TCM',
      txHeader: '7E2',
      rxFilter: '7EA',
      bus: 'HS-CAN',
      usesUdsDtc: true,
    },
  ],
  extendedPids: [],
};

export const GENERIC_PROFILE: ManufacturerObdProfile = {
  id: 'generic',
  name: 'Generic OBD-II (All Vehicles)',
  makes: [],
  recommendedAdapters: ['Any ELM327 v1.5+ / vLinker / OBDLink (USB, BT, or BLE)'],
  notes: 'Uses standard SAE J1979 / ISO 15031 OBD-II commands compatible with all 1996+ petrol and 2004+ diesel vehicles.',
  buses: {
    AUTO: { stnCommand: 'ATSP0', elmFallback: 'ATSP0' },
  },
  modules: [],
  extendedPids: [],
};

export const OBD_PROFILES: Record<ObdProfileId, ManufacturerObdProfile> = {
  ford: FORD_PROFILE,
  vag: VAG_PROFILE,
  bmw: BMW_PROFILE,
  toyota: TOYOTA_PROFILE,
  gm: GM_PROFILE,
  generic: GENERIC_PROFILE,
};

export const OBD_PROFILE_LIST: ManufacturerObdProfile[] = [
  FORD_PROFILE,
  VAG_PROFILE,
  BMW_PROFILE,
  TOYOTA_PROFILE,
  GM_PROFILE,
  GENERIC_PROFILE,
];

export interface StandardPidOption {
  pid: string; // e.g. '0C'
  label: string;
  unit: string;
  defaultSelected: boolean;
}

export const STANDARD_OBD_PIDS: StandardPidOption[] = [
  { pid: '0C', label: 'RPM', unit: 'rpm', defaultSelected: true },
  { pid: '0D', label: 'Speed', unit: 'km/h', defaultSelected: true },
  { pid: '05', label: 'Coolant Temp', unit: '°C', defaultSelected: true },
  { pid: '42', label: 'Battery Voltage', unit: 'V', defaultSelected: true },
  { pid: '04', label: 'Engine Load', unit: '%', defaultSelected: true },
  { pid: '11', label: 'Throttle', unit: '%', defaultSelected: true },
  { pid: '10', label: 'MAF Air Flow', unit: 'g/s', defaultSelected: true },
  { pid: '5E', label: 'Fuel Rate', unit: 'L/h', defaultSelected: true },
  { pid: '2F', label: 'Fuel Level', unit: '%', defaultSelected: true },
  { pid: '0B', label: 'Intake MAP', unit: 'kPa', defaultSelected: false },
  { pid: '0F', label: 'Intake Air Temp', unit: '°C', defaultSelected: false },
  { pid: '06', label: 'Short Term Fuel Trim', unit: '%', defaultSelected: false },
  { pid: '07', label: 'Long Term Fuel Trim', unit: '%', defaultSelected: false },
  { pid: '0E', label: 'Timing Advance', unit: '°', defaultSelected: false },
  { pid: '33', label: 'Barometric Pressure', unit: 'kPa', defaultSelected: false },
];

export const DEFAULT_SELECTED_OBD_PIDS: string[] = STANDARD_OBD_PIDS.filter(
  (p) => p.defaultSelected,
).map((p) => p.pid);

export function detectRecommendedProfile(make?: string): ObdProfileId {
  if (!make) return 'generic';
  const normalized = make.trim().toLowerCase();
  for (const profile of OBD_PROFILE_LIST) {
    if (profile.makes.some((m) => normalized.includes(m))) {
      return profile.id;
    }
  }
  return 'generic';
}
