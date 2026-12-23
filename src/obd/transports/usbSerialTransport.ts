import { Platform } from 'react-native';
import { ObdDeviceInfo, ObdTransport } from '@/src/obd/types';

// Known USB-to-Serial vendor IDs used by OBD-II adapters (FTDI = vLinker FS USB / OBDLink EX)
const KNOWN_USB_VENDORS: Record<number, string> = {
  0x0403: 'FTDI (vLinker FS / OBDLink)',
  0x10c4: 'Silicon Labs CP210x',
  0x1a86: 'CH340 / CH341',
  0x067b: 'Prolific PL2303',
};

export function asciiToHex(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    out += text.charCodeAt(i).toString(16).padStart(2, '0');
  }
  return out.toUpperCase();
}

export function hexToAscii(hex: string): string {
  const clean = hex.replace(/[^0-9A-Fa-f]/g, '');
  let out = '';
  for (let i = 0; i + 1 < clean.length; i += 2) {
    const code = parseInt(clean.slice(i, i + 2), 16);
    if (!isNaN(code)) out += String.fromCharCode(code);
  }
  return out;
}

interface UsbSerialModule {
  UsbSerialManager: {
    list(): Promise<Array<{ deviceId: number; vendorId: number; productId: number }>>;
    hasPermission(deviceId: number): Promise<boolean>;
    tryRequestPermission(deviceId: number): Promise<boolean>;
    open(
      deviceId: number,
      options: { baudRate: number; parity: number; dataBits: number; stopBits: number },
    ): Promise<{
      send(hexStr: string): Promise<null>;
      onReceived(listener: (data: { deviceId: number; data: string }) => void): {
        remove(): void;
      };
      close(): Promise<unknown>;
    }>;
  };
  Parity: { None: number };
}

function getUsbModule(): UsbSerialModule | null {
  if (Platform.OS !== 'android') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('react-native-usb-serialport-for-android') as UsbSerialModule;
    return mod?.UsbSerialManager ? mod : null;
  } catch {
    return null;
  }
}

export class UsbSerialTransport implements ObdTransport {
  readonly type = 'usb' as const;

  private port: {
    send(hexStr: string): Promise<null>;
    onReceived(listener: (data: { deviceId: number; data: string }) => void): {
      remove(): void;
    };
    close(): Promise<unknown>;
  } | null = null;
  private sub: { remove(): void } | null = null;
  private buffer = '';
  private pendingResolve: ((resp: string) => void) | null = null;
  private pendingTimer: ReturnType<typeof setTimeout> | null = null;

  isSupportedOnPlatform(): boolean {
    return Platform.OS === 'android' && getUsbModule() !== null;
  }

  getUnsupportedReason(): string | null {
    if (Platform.OS === 'ios') {
      return 'iOS blocks generic USB OTG serial adapters. Use Bluetooth BLE on iOS or an Android device for vLinker FS USB.';
    }
    if (Platform.OS === 'web') {
      return 'USB OTG OBD-II requires the native Android Dev Build.';
    }
    if (!getUsbModule()) {
      return 'USB Serial native module not linked. Build an Android Dev Client (npx expo run:android or EAS Dev Build).';
    }
    return null;
  }

  async scanDevices(): Promise<ObdDeviceInfo[]> {
    const mod = getUsbModule();
    if (!mod) throw new Error(this.getUnsupportedReason() || 'USB Serial unavailable');

    const devices = await mod.UsbSerialManager.list();
    return devices.map((d) => {
      const vendorLabel = KNOWN_USB_VENDORS[d.vendorId] || `USB Serial (0x${d.vendorId.toString(16)})`;
      return {
        id: String(d.deviceId),
        name: `${vendorLabel} #${d.deviceId}`,
        transport: 'usb',
        vendorId: d.vendorId,
        productId: d.productId,
        isRecommended: d.vendorId === 0x0403, // FTDI = vLinker FS USB / OBDLink EX
      };
    });
  }

  async connect(device: ObdDeviceInfo, options?: { baudRate?: number }): Promise<void> {
    const mod = getUsbModule();
    if (!mod) throw new Error(this.getUnsupportedReason() || 'USB Serial unavailable');

    await this.disconnect();

    const deviceId = parseInt(device.id, 10);
    const hasPerm = await mod.UsbSerialManager.hasPermission(deviceId);
    if (!hasPerm) {
      const granted = await mod.UsbSerialManager.tryRequestPermission(deviceId);
      if (!granted) {
        // Android shows system USB permission dialog asynchronously; ask user to tap connect again if needed
        throw new Error('USB permission requested — accept the Android prompt and tap Connect again.');
      }
    }

    const baudRate = options?.baudRate || 115200; // vLinker FS USB defaults to 115200 (also supports 500000)
    const port = await mod.UsbSerialManager.open(deviceId, {
      baudRate,
      parity: mod.Parity?.None ?? 0,
      dataBits: 8,
      stopBits: 1,
    });

    this.port = port;
    this.buffer = '';
    this.sub = port.onReceived((event) => {
      const chunk = hexToAscii(event.data);
      this.buffer += chunk;
      if (this.pendingResolve && this.buffer.includes('>')) {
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
    if (this.port) {
      try {
        await this.port.close();
      } catch {
        // Ignore close errors
      }
      this.port = null;
    }
    this.buffer = '';
  }

  isConnected(): boolean {
    return this.port !== null;
  }

  async sendCommand(command: string, timeoutMs = 4000): Promise<string> {
    if (!this.port) throw new Error('USB OBD adapter is not connected.');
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
          reject(new Error(`OBD USB timeout waiting for response to "${command}"`));
        }
      }, timeoutMs);

      try {
        await this.port!.send(asciiToHex(`${command.trim()}\r`));
      } catch (err) {
        if (this.pendingTimer) clearTimeout(this.pendingTimer);
        this.pendingResolve = null;
        this.pendingTimer = null;
        reject(err);
      }
    });
  }
}
