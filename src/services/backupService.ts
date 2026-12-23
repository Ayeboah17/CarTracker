import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import Constants from 'expo-constants';
import {
  CurrencyCode,
  GarageBackupPayload,
  ObdSession,
  ThemePreference,
  UnitSystem,
  Vehicle,
} from '@/src/types/vehicle';

function csvEscape(val: unknown): string {
  const str = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function shareTextFile(fileName: string, content: string, mimeType: string): Promise<string> {
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const fileUri = `${FileSystem.documentDirectory}${safeName}`;
  await FileSystem.writeAsStringAsync(fileUri, content, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri, { mimeType });
  }
  return fileUri;
}

// --- Full Garage JSON Backup & Restore ---

function collectLocalMediaUris(vehicles: Vehicle[]): string[] {
  const uris = new Set<string>();
  for (const v of vehicles) {
    if (v.image && v.image.startsWith('file://')) {
      uris.add(v.image);
    }
    for (const log of v.logs || []) {
      for (const att of log.attachments || []) {
        if (att.uri.startsWith('file://')) uris.add(att.uri);
      }
    }
    for (const log of v.issueLogs || []) {
      for (const att of log.attachments || []) {
        if (att.uri.startsWith('file://')) uris.add(att.uri);
      }
    }
    for (const log of v.fuelLogs || []) {
      for (const att of log.attachments || []) {
        if (att.uri.startsWith('file://')) uris.add(att.uri);
      }
    }
  }
  return Array.from(uris);
}

export async function exportFullGarageBackup(params: {
  vehicles: Vehicle[];
  settings: {
    theme: ThemePreference;
    currency: CurrencyCode;
    units: UnitSystem;
    notificationsEnabled: boolean;
  };
  includeMedia: boolean;
}): Promise<string> {
  const mediaData: Record<string, string> = {};

  if (params.includeMedia) {
    const uris = collectLocalMediaUris(params.vehicles);
    for (const uri of uris) {
      try {
        const info = await FileSystem.getInfoAsync(uri);
        if (info.exists) {
          const base64 = await FileSystem.readAsStringAsync(uri, {
            encoding: FileSystem.EncodingType.Base64,
          });
          mediaData[uri] = base64;
        }
      } catch {
        // Skip unreadable files
      }
    }
  }

  const payload: GarageBackupPayload = {
    version: 2,
    exportedAt: new Date().toISOString(),
    appVersion: Constants.expoConfig?.version || '1.0.0',
    includesMedia: params.includeMedia,
    settings: params.settings,
    vehicles: params.vehicles,
    ...(params.includeMedia ? { mediaData } : {}),
  };

  const stamp = new Date().toISOString().slice(0, 10);
  return shareTextFile(
    `CarTracker_Backup_${stamp}.json`,
    JSON.stringify(payload, null, 2),
    'application/json',
  );
}

async function restoreBundledMedia(
  vehicles: Vehicle[],
  mediaData?: Record<string, string>,
): Promise<Vehicle[]> {
  if (!mediaData || Object.keys(mediaData).length === 0 || !FileSystem.documentDirectory) {
    return vehicles;
  }

  const dir = `${FileSystem.documentDirectory}cartracker_media/`;
  const dirInfo = await FileSystem.getInfoAsync(dir);
  if (!dirInfo.exists) {
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  }

  const remapped: Record<string, string> = {};
  let counter = 0;
  for (const [oldUri, base64] of Object.entries(mediaData)) {
    try {
      const extMatch = oldUri.match(/\.([a-zA-Z0-9]+)$/);
      const ext = extMatch ? extMatch[1] : 'jpg';
      const newUri = `${dir}restored_${Date.now()}_${counter++}.${ext}`;
      await FileSystem.writeAsStringAsync(newUri, base64, {
        encoding: FileSystem.EncodingType.Base64,
      });
      remapped[oldUri] = newUri;
    } catch {
      // Skip failing media restore
    }
  }

  const mapUri = (uri: string) => remapped[uri] || uri;

  return vehicles.map((v) => ({
    ...v,
    image: v.image ? mapUri(v.image) : v.image,
    logs: (v.logs || []).map((l) => ({
      ...l,
      attachments: l.attachments?.map((a) => ({ ...a, uri: mapUri(a.uri) })),
    })),
    issueLogs: (v.issueLogs || []).map((l) => ({
      ...l,
      attachments: l.attachments?.map((a) => ({ ...a, uri: mapUri(a.uri) })),
    })),
    fuelLogs: (v.fuelLogs || []).map((l) => ({
      ...l,
      attachments: l.attachments?.map((a) => ({ ...a, uri: mapUri(a.uri) })),
    })),
  }));
}

export async function pickAndParseGarageBackup(): Promise<GarageBackupPayload | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: 'application/json',
    copyToCacheDirectory: true,
  });

  if (result.canceled || !result.assets?.[0]?.uri) return null;

  const content = await FileSystem.readAsStringAsync(result.assets[0].uri);
  const parsed = JSON.parse(content) as Partial<GarageBackupPayload> & {
    make?: string;
    model?: string;
  };

  // Support both full garage backup (version 2) and single-vehicle legacy export
  if (Array.isArray(parsed.vehicles)) {
    const restoredVehicles = await restoreBundledMedia(parsed.vehicles, parsed.mediaData);
    return {
      version: 2,
      exportedAt: parsed.exportedAt || new Date().toISOString(),
      appVersion: parsed.appVersion || '1.0.0',
      includesMedia: Boolean(parsed.includesMedia),
      settings: parsed.settings || {
        theme: 'system',
        currency: 'EUR',
        units: 'metric',
        notificationsEnabled: true,
      },
      vehicles: restoredVehicles,
    };
  }

  if (parsed.make && parsed.model) {
    return {
      version: 2,
      exportedAt: new Date().toISOString(),
      appVersion: '1.0.0',
      includesMedia: false,
      settings: {
        theme: 'system',
        currency: 'EUR',
        units: 'metric',
        notificationsEnabled: true,
      },
      vehicles: [{ ...(parsed as unknown as Vehicle), id: Date.now().toString() }],
    };
  }

  throw new Error('Selected JSON is not a valid CarTracker backup or vehicle file.');
}

// --- CSV Exports ---

export async function exportServiceLogsCsv(vehicle: Vehicle): Promise<string> {
  const header = ['Date', 'Type', 'Mileage (km)', 'Cost', 'Notes'].join(',');
  const rows = (vehicle.logs || []).map((log) =>
    [log.date, log.type, log.mileage, log.cost, log.notes || ''].map(csvEscape).join(','),
  );
  const csv = [header, ...rows].join('\n');
  return shareTextFile(`${vehicle.make}_${vehicle.model}_Services.csv`, csv, 'text/csv');
}

export async function exportFuelLogsCsv(vehicle: Vehicle): Promise<string> {
  const header = [
    'Date',
    'Mileage (km)',
    'Volume (L)',
    'PricePerLiter',
    'TotalCost',
    'FullTank',
    'Notes',
  ].join(',');
  const rows = (vehicle.fuelLogs || []).map((log) =>
    [
      log.date,
      log.mileage,
      log.volume,
      log.pricePerUnit?.toFixed(3) ?? '',
      log.cost.toFixed(2),
      log.isFullTank !== false ? 'Yes' : 'No',
      log.notes || '',
    ]
      .map(csvEscape)
      .join(','),
  );
  const csv = [header, ...rows].join('\n');
  return shareTextFile(`${vehicle.make}_${vehicle.model}_Fuel.csv`, csv, 'text/csv');
}

export async function exportObdSessionCsv(vehicle: Vehicle, session: ObdSession): Promise<string> {
  const extendedKeys = Array.from(
    new Set(session.samples.flatMap((s) => Object.keys(s.extended || {}))),
  );
  const header = [
    'Timestamp',
    'RPM',
    'Speed_kmh',
    'Coolant_C',
    'Intake_C',
    'Load_pct',
    'Throttle_pct',
    'MAF_gs',
    'MAP_kPa',
    'Baro_kPa',
    'TimingAdv_deg',
    'FuelRate_Lh',
    'Instant_L100km',
    'Battery_V',
    'FuelLevel_pct',
    'STFT_pct',
    'LTFT_pct',
    ...extendedKeys,
    'Event_Tag',
    'Event_Note',
  ].join(',');

  const sampleRows = session.samples.map((s) => ({
    ts: s.timestamp,
    row: [
      new Date(s.timestamp).toISOString(),
      s.rpm ?? '',
      s.speedKmh ?? '',
      s.coolantTempC ?? '',
      s.intakeTempC ?? '',
      s.engineLoadPct ?? '',
      s.throttlePct ?? '',
      s.mafGs ?? '',
      s.mapKpa ?? '',
      s.baroKpa ?? '',
      s.timingAdvanceDeg ?? '',
      s.fuelRateLh ?? '',
      s.instantLPer100km ?? '',
      s.batteryVoltage ?? '',
      s.fuelLevelPct ?? '',
      s.stftPct ?? '',
      s.ltftPct ?? '',
      ...extendedKeys.map((k) => s.extended?.[k] ?? ''),
      '',
      '',
    ]
      .map(csvEscape)
      .join(','),
  }));

  const eventRows = (session.events || []).map((ev) => ({
    ts: ev.timestamp,
    row: [
      new Date(ev.timestamp).toISOString(),
      ev.rpm ?? '',
      ev.speedKmh ?? '',
      ev.coolantTempC ?? '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      ev.instantLPer100km ?? '',
      ev.batteryVoltage ?? '',
      '',
      '',
      '',
      ...extendedKeys.map(() => ''),
      ev.tag,
      ev.note,
    ]
      .map(csvEscape)
      .join(','),
  }));

  const mergedRows = [...sampleRows, ...eventRows]
    .sort((a, b) => a.ts - b.ts)
    .map((r) => r.row);

  const stamp = new Date(session.startedAt).toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const csv = [header, ...mergedRows].join('\n');
  return shareTextFile(`${vehicle.make}_${vehicle.model}_OBD_${stamp}.csv`, csv, 'text/csv');
}
