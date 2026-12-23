import { PermissionsAndroid, Platform } from 'react-native';
import { ObdDeviceInfo, ObdTransport } from '@/src/obd/types';

interface RnBtClassicDevice {
  id: string;
  name: string;
  address: string;
  connect(options?: Record<string, unknown>): Promise<boolean>;
  disconnect(): Promise<boolean>;
  isConnected(): Promise<boolean>;
  write(data: string, encoding?: string): Promise<boolean>;
  onDataReceived(listener: (event: { data: string }) => void): { remove(): void };
}

interface RnBtClassicModule {
  isBluetoothEnabled(): Promise<boolean>;
  getBondedDevices(): Promise<RnBtClassicDevice[]>;
  connectToDevice(address: string, options?: Record<string, unknown>): Promise<RnBtClassicDevice>;
}

function getBtClassicModule(): RnBtClassicModule | null {
  if (Platform.OS !== 'android') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('react-native-bluetooth-classic');
    return (mod?.default || mod) as RnBtClassicModule;
  } catch {
    return null;
  }
}

async function requestAndroidBtPermissions(): Promise<boolean> {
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

const OBD_NAME_HINTS = ['vlinker', 'obd', 'elm', 'vgate', 'obdlink', 'carista', 'veepeak'];

export class BluetoothClassicTransport implements ObdTransport {
  readonly type = 'bluetooth_classic' as const;

  private device: RnBtClassicDevice | null = null;
  private sub: { remove(): void } | null = null;
  private buffer = '';
  private pendingResolve: ((resp: string) => void) | null = null;
  private pendingTimer: ReturnType<typeof setTimeout> | null = null;

  isSupportedOnPlatform(): boolean {
    return Platform.OS === 'android' && getBtClassicModule() !== null;
  }

  getUnsupportedReason(): string | null {
    if (Platform.OS === 'ios') {
      return 'iOS restricts Bluetooth Classic SPP to MFi-certified accessories. Use Bluetooth BLE on iOS (e.g. vLinker FD+/MC+ BLE).';
    }
    if (Platform.OS === 'web') {
      return 'Bluetooth Classic SPP requires the native Android Dev Build.';
    }
    if (!getBtClassicModule()) {
      return 'Bluetooth Classic native module not linked. Build an Android Dev Client.';
    }
    return null;
  }

  async scanDevices(): Promise<ObdDeviceInfo[]> {
    const mod = getBtClassicModule();
    if (!mod) throw new Error(this.getUnsupportedReason() || 'Bluetooth Classic unavailable');

    const ok = await requestAndroidBtPermissions();
    if (!ok) throw new Error('Bluetooth permissions denied.');

    const enabled = await mod.isBluetoothEnabled();
    if (!enabled) throw new Error('Please enable Bluetooth on your device.');

    const bonded = await mod.getBondedDevices();
    return bonded
      .map((d) => {
        const lower = (d.name || '').toLowerCase();
        const isRecommended = OBD_NAME_HINTS.some((h) => lower.includes(h));
        return {
          id: d.address || d.id,
          address: d.address,
          name: d.name || d.address,
          transport: 'bluetooth_classic' as const,
          isRecommended,
        };
      })
      .sort((a, b) => Number(b.isRecommended) - Number(a.isRecommended));
  }

  async connect(device: ObdDeviceInfo): Promise<void> {
    const mod = getBtClassicModule();
    if (!mod) throw new Error(this.getUnsupportedReason() || 'Bluetooth Classic unavailable');

    await this.disconnect();

    const address = device.address || device.id;
    const connected = await mod.connectToDevice(address, {
      delimiter: '>',
      charset: 'ascii',
    });

    this.device = connected;
    this.buffer = '';
    this.sub = connected.onDataReceived((event) => {
      this.buffer += `${event.data}>`;
      if (this.pendingResolve) {
        const result = this.buffer;
        this.buffer = '';
        if (this.pendingTimer) clearTimeout(this.pendingTimer);
        const resolve = this.pendingResolve;
        this.pendingResolve = null;
        this.pendingTimer = null;
        resolve(result);
      }
    });
  }

  async disconnect(): Promise<void> {
    if (this.pendingTimer) {
      clearTimeout(this.pendingTimer);
      this.pendingTimer = null;
    }
    this.pendingResolve = null;
    this.sub?.remove();
    this.sub = null;
    if (this.device) {
      try {
        await this.device.disconnect();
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
    if (!this.device) throw new Error('Bluetooth Classic OBD adapter is not connected.');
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
          reject(new Error(`OBD Bluetooth Classic timeout on "${command}"`));
        }
      }, timeoutMs);

      try {
        await this.device!.write(`${command.trim()}\r`, 'ascii');
      } catch (err) {
        if (this.pendingTimer) clearTimeout(this.pendingTimer);
        this.pendingResolve = null;
        this.pendingTimer = null;
        reject(err);
      }
    });
  }
}
