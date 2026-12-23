export type UnitSystem = 'metric' | 'imperial';
export type CurrencyCode = 'EUR' | 'USD' | 'GBP' | 'CZK';
export type ThemePreference = 'system' | 'light' | 'dark';
export type FuelType = 'gasoline' | 'diesel' | 'hybrid' | 'lpg' | 'electric';
export type ObdTransportType = 'usb' | 'bluetooth_classic' | 'ble';

export type ObdProfileId =
  | 'ford'
  | 'vag'
  | 'bmw'
  | 'toyota'
  | 'gm'
  | 'generic';

export interface MediaAttachment {
  id: string;
  uri: string;
  name?: string;
  mimeType?: string;
  createdAt: number;
}

export interface ServiceLog {
  id: string;
  type: string;
  date: string; // ISO date YYYY-MM-DD or full ISO string
  cost: number;
  mileage: number; // Canonical km
  notes?: string;
  attachments?: MediaAttachment[];
}

export interface IssueLog {
  id: string;
  type: string;
  date: string;
  cost: number;
  mileage: number; // Canonical km
  notes?: string;
  dtcCode?: string;
  attachments?: MediaAttachment[];
}

export interface FuelLog {
  id: string;
  date: string;
  cost: number;
  volume: number; // Canonical Liters
  pricePerUnit: number; // Price per canonical Liter
  mileage: number; // Canonical km
  isFullTank?: boolean; // Defaults to true for legacy logs
  notes?: string;
  attachments?: MediaAttachment[];
  obdSessionId?: string;
}

export interface CustomService {
  label: string;
  key: string;
  interval?: number; // Legacy km
  intervalMonths?: number;
  type?: 'km' | 'months';
}

export interface ServiceIntervalConfig {
  km: number | null;
  months: number | null;
}

export interface CommonIssue {
  title: string;
  symptoms: string;
  fix: string;
}

export interface FeatureTutorial {
  description: string;
  usage: string[];
  troubleshooting: string;
}

export interface ChatMessage {
  role: 'user' | 'ai';
  text: string;
  timestamp: number;
  imageUri?: string;
}

export interface GuidePdf {
  name: string;
  uri: string;
}

export interface SavedGuide {
  id: string;
  title: string;
  time: string;
  difficulty: string;
  tools: string[];
  parts: string[];
  steps: string[];
  recommendations: string[];
  image: string;
  pdfs?: GuidePdf[];
}

export interface GloveboxSpecs {
  tireSize?: string;
  frontPsi?: number | null; // Stored canonically in kPa or PSI? We store canonical bar/kPa? Let's store canonical kPa!
  rearPsi?: number | null; // Wait: keep field names clear: frontTireKpa, rearTireKpa
  frontTireKpa?: number | null;
  rearTireKpa?: number | null;
  oilSpec?: string;
  oilCapacityL?: number | null;
  insuranceExpiry?: string; // YYYY-MM-DD
  inspectionExpiry?: string; // MOT / STK / Technical Inspection YYYY-MM-DD
  registrationExpiry?: string; // YYYY-MM-DD
  insuranceProvider?: string;
  policyNumber?: string;
}

export interface ObdDtcRecord {
  code: string;
  status: 'stored' | 'pending' | 'permanent';
  ftb?: string; // 2-char hex Failure Type Byte (e.g. '00', '13')
  statusByte?: number; // Raw UDS status byte
  statusFlags?: string[]; // e.g. ['Active', 'Confirmed', 'MIL On']
  moduleId?: string;
  moduleName?: string;
  bus?: 'HS-CAN' | 'MS-CAN' | 'SW-CAN' | 'K-LINE' | 'AUTO';
  description?: string;
  detectedAt: number;
}

export interface CustomObdPid {
  id: string;
  label: string;
  command: string; // e.g. '22033E' or '010E'
  responsePrefix: string; // e.g. '62033E' or '410E'
  txHeader?: string; // e.g. '7E0'
  rxFilter?: string; // e.g. '7E8'
  bus?: 'HS-CAN' | 'MS-CAN' | 'SW-CAN' | 'K-LINE' | 'AUTO';
  unit: string;
  scale?: number; // rawValue * scale + offset
  offset?: number;
}

export interface ObdLogEvent {
  id: string;
  timestamp: number;
  tag: string;
  note: string;
  rpm?: number;
  speedKmh?: number;
  coolantTempC?: number;
  batteryVoltage?: number;
  instantLPer100km?: number;
}

export interface ObdTelemetrySample {
  timestamp: number;
  rpm?: number;
  speedKmh?: number;
  coolantTempC?: number;
  intakeTempC?: number;
  engineLoadPct?: number;
  throttlePct?: number;
  mafGs?: number;
  mapKpa?: number;
  baroKpa?: number;
  timingAdvanceDeg?: number;
  fuelRateLh?: number;
  instantLPer100km?: number;
  batteryVoltage?: number;
  fuelLevelPct?: number;
  stftPct?: number;
  ltftPct?: number;
  extended?: Record<string, number | string>;
}

export interface LatestObdTelemetry {
  updatedAt: number;
  adapterName?: string;
  profileId?: ObdProfileId;
  sample: ObdTelemetrySample;
}

export interface ObdTripSummary {
  distanceKm: number;
  fuelUsedL: number;
  avgConsumptionLPer100km: number;
  maxSpeedKmh: number;
  avgSpeedKmh: number;
  maxRpm: number;
  maxCoolantTempC?: number;
  minBatteryVoltage?: number;
  durationSec: number;
  estimatedCost?: number;
}

export interface ObdSession {
  id: string;
  startedAt: number;
  endedAt: number;
  adapterName: string;
  transport: ObdTransportType;
  profileId: ObdProfileId;
  ecuVin?: string;
  ecuOdometerKm?: number;
  dtcs: ObdDtcRecord[];
  trip: ObdTripSummary;
  samples: ObdTelemetrySample[];
  events?: ObdLogEvent[];
  linkedToFuelTab?: boolean;
}

export interface Vehicle {
  id: string;
  year: string;
  make: string;
  model: string;
  trim?: string;
  engine?: string;
  features?: string[];
  vin?: string;
  licensePlate?: string;
  fuelType?: FuelType;
  displacementL?: number;
  mileage: number; // Canonical km
  fuelTankSize: number; // Canonical Liters
  image: string;
  logs: ServiceLog[];
  serviceStatus: Record<string, number>; // key -> last mileage in canonical km
  customIntervals: Record<string, ServiceIntervalConfig | number>;
  customServices: CustomService[];
  commonIssues: CommonIssue[];
  featureTutorials: Record<string, FeatureTutorial>;
  issueLogs: IssueLog[];
  chatHistory: ChatMessage[];
  fuelLogs: FuelLog[];
  fuelEfficiency: number; // Canonical L/100km
  savedGuides?: SavedGuide[];
  glovebox?: GloveboxSpecs;
  obdProfileId?: ObdProfileId;
  obdSessions?: ObdSession[];
  activeDtcs?: ObdDtcRecord[];
  latestObdTelemetry?: LatestObdTelemetry;
  selectedObdPids?: string[];
  customObdPids?: CustomObdPid[];
  notes?: string;
  storageUnitVersion?: 2; // Marks migrated canonical metric records
}

export interface AiConfig {
  proxyUrl: string;
  modelTier: 'balanced' | 'fast';
}

export interface GarageBackupPayload {
  version: 2;
  exportedAt: string;
  appVersion: string;
  includesMedia: boolean;
  settings: {
    theme: ThemePreference;
    currency: CurrencyCode;
    units: UnitSystem;
    notificationsEnabled: boolean;
  };
  vehicles: Vehicle[];
  mediaData?: Record<string, string>; // uri -> base64 data URI when includesMedia=true
}
