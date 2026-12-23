import { ObdProfileId, ObdTransportType } from '@/src/types/vehicle';

export interface ObdDeviceInfo {
  id: string;
  name: string;
  transport: ObdTransportType;
  address?: string;
  vendorId?: number;
  productId?: number;
  rssi?: number;
  isRecommended?: boolean;
}

export interface ObdTransport {
  readonly type: ObdTransportType;
  isSupportedOnPlatform(): boolean;
  getUnsupportedReason(): string | null;
  scanDevices(): Promise<ObdDeviceInfo[]>;
  connect(device: ObdDeviceInfo, options?: { baudRate?: number }): Promise<void>;
  disconnect(): Promise<void>;
  isConnected(): boolean;
  sendCommand(command: string, timeoutMs?: number): Promise<string>;
}

export interface AdapterCapabilities {
  elmVersion: string;
  stnVersion: string | null;
  isStnChip: boolean;
  isVlinkerFs: boolean;
  supportsAutoMsCan: boolean;
  voltageText?: string;
}

export type CanBusType = 'HS-CAN' | 'MS-CAN' | 'SW-CAN' | 'K-LINE' | 'AUTO';

export interface ObdRawLogEntry {
  timestamp: number;
  tx: string;
  rx: string;
}

export interface ObdModuleSpec {
  id: string;
  name: string;
  shortName: string;
  txHeader: string; // e.g. '7E0'
  rxFilter: string; // e.g. '7E8'
  bus: CanBusType;
  fallbackBus?: CanBusType; // e.g. MS-CAN fallback for older Ford BCM/IPC
  usesUdsDtc?: boolean; // Mode 19 02 vs standard Mode 03
}

export interface ExtendedPidSpec {
  key: string;
  label: string;
  unit: string;
  moduleId: string;
  txHeader: string;
  rxFilter: string;
  bus: CanBusType;
  command: string; // e.g. '22054B'
  responsePrefix: string; // e.g. '62054B'
  dieselOnly?: boolean;
  decode: (bytes: number[]) => number | string | null;
}

export interface ManufacturerObdProfile {
  id: ObdProfileId;
  name: string;
  makes: string[];
  recommendedAdapters: string[];
  notes: string;
  buses: Partial<Record<CanBusType, { stnCommand: string; elmFallback?: string }>>;
  modules: ObdModuleSpec[];
  extendedPids: ExtendedPidSpec[];
  odometerPid?: ExtendedPidSpec;
}
