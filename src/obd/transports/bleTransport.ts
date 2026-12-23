import { PermissionsAndroid, Platform } from 'react-native';
import { ObdDeviceInfo, ObdTransport } from '@/src/obd/types';

// Common GATT Service/Characteristic UUIDs used by vLinker (MC+/FD+/BM+), OBDLink CX, Veepeak, ELM327 BLE
const KNOWN_OBD_GATT_PROFILES = [
  {
    service: '0000fff0-0000-1000-8000-00805f9b34fb',
    notify: '0000fff1-0000-1000-8000-00805f9b34fb',
    write: '0000fff2-0000-1000-8000-00805f9b34fb',
  },
  {
    service: '000018f0-0000-1000-8000-00805f9b34fb',
    notify: '00002af0-0000-1000-8000-00805f9b34fb',
    write: '00002af1-0000-1000-8000-00805f9b34fb',
  },
  {
    service: '0000ffe0-0000-1000-8000-00805f9b34fb',
    notify: '0000ffe1-0000-1000-8000-00805f9b34fb',
    write: '0000ffe1-0000-1000-8000-00805f9b34fb',
  },
];

const OBD_NAME_HINTS = ['vlinker', 'obd', 'elm', 'vgate', 'obdlink', 'veepeak', 'carista', 'ios-vlink'];

function encodeBase64Ascii(str: string): string {
  // React Native / Hermes global btoa or fallback
  if (typeof globalThis.btoa === 'function') {
    return globalThis.btoa(str);
  }
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let output = '';
  for (let i = 0; i < str.length; i += 3) {
    const a = str.charCodeAt(i);
    const b = i + 1 < str.length ? str.charCodeAt(i + 1) : 0;
    const c = i + 2 < str.length ? str.charCodeAt(i + 2) : 0;
    const n = (a << 16) | (b << 8) | c;
    output +=
      chars[(n >> 18) & 63] +
      chars[(n >> 12) & 63] +
      (i + 1 < str.length ? chars[(n >> 6) & 63] : '=') +
      (i + 2 < str.length ? chars[n & 63] : '=');
  }
  return output;
}

function decodeBase64Ascii(base64: string): string {
  if (typeof globalThis.atob === 'function') {
    return globalThis.atob(base64);
  }
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const clean = base64.replace(/=+$/, '');
  let output = '';
  for (let i = 0; i < clean.length; i += 4) {
    const n =
      (chars.indexOf(clean[i]) << 18) |
      (chars.indexOf(clean[i + 1]) << 12) |
      (chars.indexOf(clean[i + 2] || 'A') << 6) |
      chars.indexOf(clean[i + 3] || 'A');
    output += String.fromCharCode((n >> 16) & 255);
    if (clean[i + 2]) output += String.fromCharCode((n >> 8) & 255);
    if (clean[i + 3]) output += String.fromCharCode(n & 255);
  }
  return output;
}

function getBlePlxModule(): { BleManager: new () => any } | null {
  if (Platform.OS === 'web') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('react-native-ble-plx');
    return mod?.BleManager ? mod : null;
  } catch {
    return null;
  }
}

async function requestBlePermissions(): Promise<boolean> {
  if (Platform.OS === 'ios') return true;
  if (Platform.OS !== 'android') return false;
  if (Platform.Version >= 31) {
    const res = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
    ]);
    return (
      res[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] === PermissionsAndroid.RESULTS.GRANTED &&
      res[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] === PermissionsAndroid.RESULTS.GRANTED
    );
  }
  const loc = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
  );
  return loc === PermissionsAndroid.RESULTS.GRANTED;
}

export class BleTransport implements ObdTransport {
  readonly type = 'ble' as const;

  private manager: any = null;
  private device: any = null;
  private serviceUuid = '';
  private writeUuid = '';
  private monitorSub: { remove(): void } | null = null;
  private buffer = '';
  private pendingResolve: ((resp: string) => void) | null = null;
  private pendingTimer: ReturnType<typeof setTimeout> | null = null;

  private ensureManager() {
    if (!this.manager) {
      const mod = getBlePlxModule();
      if (!mod) throw new Error(this.getUnsupportedReason() || 'BLE unavailable');
      this.manager = new mod.BleManager();
    }
    return this.manager;
  }

  isSupportedOnPlatform(): boolean {
    return (Platform.OS === 'android' || Platform.OS === 'ios') && getBlePlxModule() !== null;
  }

  getUnsupportedReason(): string | null {
    if (Platform.OS === 'web') {
      return 'Bluetooth BLE OBD-II requires the native Android or iOS Dev Build.';
    }
    if (!getBlePlxModule()) {
      return 'BLE native module (react-native-ble-plx) is not linked. Build an Expo Dev Client.';
    }
    return null;
  }

  async scanDevices(): Promise<ObdDeviceInfo[]> {
    const ok = await requestBlePermissions();
    if (!ok) throw new Error('Bluetooth BLE permissions denied.');

    const manager = this.ensureManager();
    const state = await manager.state();
    if (state !== 'PoweredOn') {
      throw new Error(`Bluetooth is ${state}. Turn on Bluetooth and try again.`);
    }

    const found = new Map<string, ObdDeviceInfo>();

    return new Promise<ObdDeviceInfo[]>((resolve, reject) => {
      const timer = setTimeout(() => {
        manager.stopDeviceScan();
        const list = Array.from(found.values()).sort(
          (a, b) => Number(b.isRecommended) - Number(a.isRecommended),
        );
        resolve(list);
      }, 4500);

      manager.startDeviceScan(null, { allowDuplicates: false }, (err: any, dev: any) => {
        if (err) {
          clearTimeout(timer);
          manager.stopDeviceScan();
          reject(err);
          return;
        }
        if (!dev?.id) return;
        const name = dev.name || dev.localName;
        if (!name) return;
        const lower = name.toLowerCase();
        const isRecommended = OBD_NAME_HINTS.some((h) => lower.includes(h));
        if (!found.has(dev.id)) {
          found.set(dev.id, {
            id: dev.id,
            name,
            transport: 'ble',
            rssi: typeof dev.rssi === 'number' ? dev.rssi : undefined,
            isRecommended,
          });
        }
      });
    });
  }

  async connect(device: ObdDeviceInfo): Promise<void> {
    const manager = this.ensureManager();
    await this.disconnect();

    const connected = await manager.connectToDevice(device.id, { timeout: 10000 });
    await connected.discoverAllServicesAndCharacteristics();

    const services = await connected.services();
    let matchedService = '';
    let matchedWrite = '';
    let matchedNotify = '';

    // 1. Try known OBD GATT profiles first
    for (const svc of services) {
      const svcUuid = String(svc.uuid).toLowerCase();
      const profile = KNOWN_OBD_GATT_PROFILES.find(
        (p) => p.service === svcUuid || svcUuid.startsWith(p.service.slice(4, 8)),
      );
      if (profile) {
        const chars = await connected.characteristicsForService(svc.uuid);
        const wChar = chars.find(
          (c: any) =>
            String(c.uuid).toLowerCase() === profile.write ||
            c.isWritableWithResponse ||
            c.isWritableWithoutResponse,
        );
        const nChar = chars.find(
          (c: any) => String(c.uuid).toLowerCase() === profile.notify || c.isNotifiable,
        );
        if (wChar && nChar) {
          matchedService = svc.uuid;
          matchedWrite = wChar.uuid;
          matchedNotify = nChar.uuid;
          break;
        }
      }
    }

    // 2. Fallback: find any custom service with writable + notifiable characteristics
    if (!matchedService) {
      for (const svc of services) {
        const chars = await connected.characteristicsForService(svc.uuid);
        const wChar = chars.find(
          (c: any) => c.isWritableWithResponse || c.isWritableWithoutResponse,
        );
        const nChar = chars.find((c: any) => c.isNotifiable || c.isIndicatable);
        if (wChar && nChar) {
          matchedService = svc.uuid;
          matchedWrite = wChar.uuid;
          matchedNotify = nChar.uuid;
          break;
        }
      }
    }

    if (!matchedService || !matchedWrite || !matchedNotify) {
      await connected.cancelConnection();
      throw new Error('Could not find compatible OBD-II BLE serial characteristics on this device.');
    }

    this.device = connected;
    this.serviceUuid = matchedService;
    this.writeUuid = matchedWrite;
    this.buffer = '';

    this.monitorSub = connected.monitorCharacteristicForService(
      matchedService,
      matchedNotify,
      (err: any, char: any) => {
        if (err || !char?.value) return;
        const text = decodeBase64Ascii(char.value);
        this.buffer += text;
        if (this.pendingResolve && this.buffer.includes('>')) {
          const result = this.buffer;
          this.buffer = '';
          if (this.pendingTimer) clearTimeout(this.pendingTimer);
          const resolve = this.pendingResolve;
          this.pendingResolve = null;
          this.pendingTimer = null;
          resolve(result);
        }
      },
    );
  }

  async disconnect(): Promise<void> {
    if (this.pendingTimer) {
      clearTimeout(this.pendingTimer);
      this.pendingTimer = null;
    }
    this.pendingResolve = null;
    this.monitorSub?.remove();
    this.monitorSub = null;
    if (this.device) {
      try {
        await this.device.cancelConnection();
      } catch {
        // Ignore disconnect errors
      }
      this.device = null;
    }
    this.buffer = '';
  }

  isConnected(): boolean {
    return this.device !== null;
  }

  async sendCommand(command: string, timeoutMs = 4000): Promise<string> {
    if (!this.device) throw new Error('BLE OBD adapter is not connected.');
    this.buffer = '';

    return new Promise<string>(async (resolve, reject) => {
      this.pendingResolve = resolve;
      this.pendingTimer = setTimeout(() => {
        const partial = this.buffer;
        this.buffer = '';
        this.pendingResolve = null;
        this.pendingTimer = null;
        if (partial.length > 0) {
          resolve(partial);
        } else {
          reject(new Error(`OBD BLE timeout waiting for "${command}"`));
        }
      }, timeoutMs);

      try {
        const encoded = encodeBase64Ascii(`${command.trim()}\r`);
        await this.device.writeCharacteristicWithoutResponseForService(
          this.serviceUuid,
          this.writeUuid,
          encoded,
        );
      } catch {
        try {
          const encoded = encodeBase64Ascii(`${command.trim()}\r`);
          await this.device.writeCharacteristicWithResponseForService(
            this.serviceUuid,
            this.writeUuid,
            encoded,
          );
        } catch (err) {
          if (this.pendingTimer) clearTimeout(this.pendingTimer);
          this.pendingResolve = null;
          this.pendingTimer = null;
          reject(err);
        }
      }
    });
  }
}
