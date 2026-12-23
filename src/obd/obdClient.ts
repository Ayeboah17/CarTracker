import {
  CustomObdPid,
  FuelType,
  ObdDtcRecord,
  ObdProfileId,
  ObdTelemetrySample,
  ObdTransportType,
} from '@/src/types/vehicle';
import {
  AdapterCapabilities,
  CanBusType,
  ManufacturerObdProfile,
  ObdDeviceInfo,
  ObdRawLogEntry,
  ObdTransport,
} from '@/src/obd/types';
import {
  UDS_ACTIVE_FAULT_MASK,
  UDS_WITH_HISTORY_MASK,
  cleanElmLines,
  extractHexBytes,
  parseAtrvVoltage,
  parseStandardDtcs,
  parseStandardPid,
  parseUdsDtcs,
  parseVinResponse,
} from '@/src/obd/protocol/elmParser';
import { computeInstantLPer100km, estimateFuelRateLh } from '@/src/obd/fuelCalculator';
import { DEFAULT_SELECTED_OBD_PIDS, OBD_PROFILES } from '@/src/obd/profiles';
import { BleTransport } from '@/src/obd/transports/bleTransport';
import { BluetoothClassicTransport } from '@/src/obd/transports/bluetoothClassicTransport';
import { UsbSerialTransport } from '@/src/obd/transports/usbSerialTransport';

export class ObdClient {
  private transports: Record<ObdTransportType, ObdTransport> = {
    usb: new UsbSerialTransport(),
    bluetooth_classic: new BluetoothClassicTransport(),
    ble: new BleTransport(),
  };

  private activeTransport: ObdTransport | null = null;
  private activeDevice: ObdDeviceInfo | null = null;
  private capabilities: AdapterCapabilities | null = null;
  private currentBus: CanBusType = 'AUTO';
  private queue: Promise<unknown> = Promise.resolve();
  private rawLog: ObdRawLogEntry[] = [];

  getTransport(type: ObdTransportType): ObdTransport {
    return this.transports[type];
  }

  getActiveDevice(): ObdDeviceInfo | null {
    return this.activeDevice;
  }

  getCapabilities(): AdapterCapabilities | null {
    return this.capabilities;
  }

  getRawLog(): ObdRawLogEntry[] {
    return [...this.rawLog];
  }

  clearRawLog(): void {
    this.rawLog = [];
  }

  private pushRawLog(tx: string, rx: string): void {
    this.rawLog.push({
      timestamp: Date.now(),
      tx,
      rx: rx.replace(/\r/g, ' ').replace(/\n/g, ' ').trim(),
    });
    if (this.rawLog.length > 120) {
      this.rawLog = this.rawLog.slice(-120);
    }
  }

  isConnected(): boolean {
    return Boolean(this.activeTransport?.isConnected());
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const next = this.queue.then(task, task);
    this.queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  async sendRaw(command: string, timeoutMs = 4000, logExchange = false): Promise<string> {
    return this.enqueue(async () => {
      if (!this.activeTransport?.isConnected()) {
        throw new Error('No OBD-II adapter connected.');
      }
      const resp = await this.activeTransport.sendCommand(command, timeoutMs);
      if (logExchange) {
        this.pushRawLog(command, resp);
      }
      return resp;
    });
  }

  async scan(type: ObdTransportType): Promise<ObdDeviceInfo[]> {
    return this.transports[type].scanDevices();
  }

  async connect(
    device: ObdDeviceInfo,
    options?: { baudRate?: number },
  ): Promise<AdapterCapabilities> {
    await this.disconnect();
    this.clearRawLog();

    const transport = this.transports[device.transport];
    await transport.connect(device, options);
    this.activeTransport = transport;
    this.activeDevice = device;
    this.currentBus = 'AUTO';

    // Initialize ELM327 / STN2120 (vLinker FS) cleanly with ISO-TP framing enabled
    const elmInfo = await this.sendRaw('ATZ', 5000, true).catch(() => '');
    await this.sendRaw('ATE0', 2500, true).catch(() => '');
    await this.sendRaw('ATL0', 2500, false).catch(() => '');
    await this.sendRaw('ATS0', 2500, false).catch(() => '');
    await this.sendRaw('ATH0', 2500, false).catch(() => '');
    await this.sendRaw('ATCAF1', 2500, true).catch(() => ''); // CAN Auto Formatting ON
    await this.sendRaw('ATCFC1', 2500, true).catch(() => ''); // CAN Flow Control ON
    await this.sendRaw('ATAL', 2500, false).catch(() => ''); // Allow Long messages
    await this.sendRaw('ATST64', 2500, false).catch(() => ''); // 400ms CAN response timeout
    await this.sendRaw('ATAT1', 2500, false).catch(() => '');
    await this.sendRaw('ATSP0', 3000, true).catch(() => '');

    const ati = await this.sendRaw('ATI', 2500, true).catch(() => elmInfo);
    const sti = await this.sendRaw('STI', 2500, true).catch(() => '');
    const stic = await this.sendRaw('STDI', 2500, true).catch(() => '');
    const atrv = await this.sendRaw('ATRV', 2500, true).catch(() => '');

    const elmVersion = cleanElmLines(ati)[0] || 'ELM327';
    const stnLine = cleanElmLines(sti).find((l) => l.includes('STN')) || null;
    const isStnChip = Boolean(stnLine);
    const deviceLower = `${device.name} ${stic} ${sti}`.toLowerCase();
    const isVlinkerFs =
      deviceLower.includes('vlinker') && (deviceLower.includes('fs') || isStnChip);

    this.capabilities = {
      elmVersion,
      stnVersion: stnLine,
      isStnChip,
      isVlinkerFs,
      supportsAutoMsCan: isStnChip || isVlinkerFs,
      voltageText: cleanElmLines(atrv)[0],
    };

    return this.capabilities;
  }

  async disconnect(): Promise<void> {
    if (this.activeTransport) {
      await this.activeTransport.disconnect();
      this.activeTransport = null;
    }
    this.activeDevice = null;
    this.capabilities = null;
    this.currentBus = 'AUTO';
  }

  private async switchBus(
    bus: CanBusType,
    profile: ManufacturerObdProfile,
    logExchange = false,
  ): Promise<boolean> {
    if (bus === this.currentBus) return true;
    const busCfg = profile.buses[bus];
    if (!busCfg) {
      await this.sendRaw('ATSP0', 3000, logExchange).catch(() => '');
      this.currentBus = 'AUTO';
      return true;
    }

    if (bus === 'MS-CAN' && !this.capabilities?.supportsAutoMsCan) {
      return false;
    }

    const cmd = this.capabilities?.isStnChip
      ? busCfg.stnCommand
      : busCfg.elmFallback || busCfg.stnCommand;

    const resp = await this.sendRaw(cmd, 3500, logExchange).catch(() => '');
    if (resp.includes('?')) {
      return false;
    }
    // Re-ensure ISO-TP framing after protocol switch
    await this.sendRaw('ATCAF1', 2000, false).catch(() => '');
    await this.sendRaw('ATCFC1', 2000, false).catch(() => '');
    this.currentBus = bus;
    return true;
  }

  private async resetToStandardObd(logExchange = false): Promise<void> {
    await this.sendRaw('ATSH7DF', 2500, logExchange).catch(() => '');
    await this.sendRaw('ATCRA', 2500, logExchange).catch(() => '');
    await this.sendRaw('ATSP0', 2500, logExchange).catch(() => '');
    this.currentBus = 'AUTO';
  }

  /**
   * Reads standard OBD-II DTCs (Modes 03, 07, 0A) + Vehicle-Specific Module DTCs (HS-CAN / MS-CAN).
   * Uses UDS `19028F` (real active/confirmed/pending/MIL faults only) by default, or `1902AF`
   * when `includeHistorical` is enabled — never `1902FF` which dumps all ~264 testNotCompleted DTCs.
   */
  async scanAllDtcs(
    profileId: ObdProfileId,
    options?: {
      includeHistorical?: boolean;
      onProgress?: (status: string) => void;
    },
  ): Promise<{
    dtcs: ObdDtcRecord[];
    scannedModules: string[];
    skippedMsCan: boolean;
    rawLog: ObdRawLogEntry[];
  }> {
    const profile = OBD_PROFILES[profileId] || OBD_PROFILES.generic;
    const includeHistorical = Boolean(options?.includeHistorical);
    const filterMask = includeHistorical ? UDS_WITH_HISTORY_MASK : UDS_ACTIVE_FAULT_MASK;
    const udsDtcCmd = includeHistorical ? '1902AF' : '19028F';

    const allDtcs: ObdDtcRecord[] = [];
    const scannedModules: string[] = [];
    let skippedMsCan = false;

    options?.onProgress?.('Scanning standard OBD-II (Mode 03 / 07 / 0A)...');
    await this.resetToStandardObd(true);

    const mode03 = await this.sendRaw('03', 5000, true).catch(() => '');
    allDtcs.push(
      ...parseStandardDtcs(mode03, '43', 'stored', {
        moduleName: 'Powertrain (OBD-II)',
        bus: 'AUTO',
      }),
    );

    const mode07 = await this.sendRaw('07', 5000, true).catch(() => '');
    allDtcs.push(
      ...parseStandardDtcs(mode07, '47', 'pending', {
        moduleName: 'Powertrain (OBD-II)',
        bus: 'AUTO',
      }),
    );

    const mode0A = await this.sendRaw('0A', 5000, true).catch(() => '');
    allDtcs.push(
      ...parseStandardDtcs(mode0A, '4A', 'permanent', {
        moduleName: 'Powertrain (OBD-II)',
        bus: 'AUTO',
      }),
    );

    // Scan manufacturer-specific modules (e.g. Ford PCM/TCM/ABS/BCM/IPC/HVAC on HS-CAN & MS-CAN)
    for (const mod of profile.modules) {
      const candidateBuses: CanBusType[] = mod.fallbackBus
        ? [mod.bus, mod.fallbackBus]
        : [mod.bus];

      let moduleResponded = false;

      for (const bus of candidateBuses) {
        options?.onProgress?.(`Scanning ${mod.shortName} (${bus})...`);
        const switched = await this.switchBus(bus, profile, true);
        if (!switched) {
          if (bus === 'MS-CAN') skippedMsCan = true;
          continue;
        }

        await this.sendRaw(`ATSH${mod.txHeader}`, 2500, true).catch(() => '');
        await this.sendRaw(`ATCRA${mod.rxFilter}`, 2500, true).catch(() => '');

        const raw = await this.sendRaw(mod.usesUdsDtc ? udsDtcCmd : '03', 5000, true).catch(
          () => '',
        );

        const cleanLines = cleanElmLines(raw);
        if (cleanLines.length > 0) {
          moduleResponded = true;
          scannedModules.push(`${mod.shortName} (${bus})`);
          const parsed = mod.usesUdsDtc
            ? parseUdsDtcs(
                raw,
                { moduleId: mod.id, moduleName: mod.name, bus },
                filterMask,
              )
            : parseStandardDtcs(raw, '43', 'stored', {
                moduleId: mod.id,
                moduleName: mod.name,
                bus,
              });
          allDtcs.push(...parsed);
          break;
        }
      }

      if (!moduleResponded) {
        // Still note attempted module if needed; no false DTCs added
      }
    }

    await this.resetToStandardObd(false);

    // Deduplicate by (code + ftb + moduleId)
    const unique = new Map<string, ObdDtcRecord>();
    for (const dtc of allDtcs) {
      const key = `${dtc.code}:${dtc.ftb || ''}::${dtc.moduleId || 'obd'}`;
      if (!unique.has(key)) unique.set(key, dtc);
    }

    return {
      dtcs: Array.from(unique.values()),
      scannedModules,
      skippedMsCan,
      rawLog: this.getRawLog(),
    };
  }

  /**
   * Clears stored OBD-II DTCs (Mode 04) and UDS modules for the active profile.
   */
  async clearDtcs(profileId: ObdProfileId): Promise<void> {
    const profile = OBD_PROFILES[profileId] || OBD_PROFILES.generic;
    await this.resetToStandardObd(true);
    await this.sendRaw('04', 5000, true).catch(() => '');

    for (const mod of profile.modules) {
      if (!mod.usesUdsDtc) continue;
      const switched = await this.switchBus(mod.bus, profile, true);
      if (!switched) continue;
      await this.sendRaw(`ATSH${mod.txHeader}`, 2000, true).catch(() => '');
      await this.sendRaw(`ATCRA${mod.rxFilter}`, 2000, true).catch(() => '');
      await this.sendRaw('14FFFFFF', 3500, true).catch(() => '');
    }

    await this.resetToStandardObd(false);
  }

  /**
   * Reads 17-character VIN via OBD-II Mode 09 PID 02.
   */
  async readVin(): Promise<string | null> {
    await this.resetToStandardObd(false);
    const raw = await this.sendRaw('0902', 5000, true).catch(() => '');
    return parseVinResponse(raw);
  }

  /**
   * Reads ECU odometer in km (standard PID 01 A6 first, then profile-specific IPC PID e.g. Ford 22 404C).
   */
  async readOdometerKm(profileId: ObdProfileId): Promise<number | null> {
    await this.resetToStandardObd(false);
    const stdRaw = await this.sendRaw('01A6', 3500, true).catch(() => '');
    const stdKm = parseStandardPid('A6', stdRaw);
    if (stdKm && stdKm > 0) return Math.round(stdKm);

    const profile = OBD_PROFILES[profileId];
    if (profile?.odometerPid) {
      const pid = profile.odometerPid;
      const switched = await this.switchBus(pid.bus, profile, true);
      if (switched) {
        await this.sendRaw(`ATSH${pid.txHeader}`, 2000, true).catch(() => '');
        await this.sendRaw(`ATCRA${pid.rxFilter}`, 2000, true).catch(() => '');
        const raw = await this.sendRaw(pid.command, 3500, true).catch(() => '');
        const bytes = extractHexBytes(raw, pid.responsePrefix);
        const decoded = pid.decode(bytes);
        await this.resetToStandardObd(false);
        if (typeof decoded === 'number' && decoded > 0) {
          return Math.round(decoded);
        }
      }
    }

    return null;
  }

  /**
   * Polls a single live telemetry snapshot for ONLY the selected standard PIDs,
   * selected manufacturer Mode 22 PIDs, and any user-defined custom hex PIDs.
   */
  async pollTelemetrySample(options: {
    profileId: ObdProfileId;
    fuelType?: FuelType;
    displacementL?: number;
    selectedPids?: string[];
    customPids?: CustomObdPid[];
    includeExtended?: boolean;
  }): Promise<ObdTelemetrySample> {
    const sample: ObdTelemetrySample = {
      timestamp: Date.now(),
    };

    const activeSet = new Set(
      options.selectedPids && options.selectedPids.length > 0
        ? options.selectedPids
        : DEFAULT_SELECTED_OBD_PIDS,
    );

    const pollPid = async (pid: string): Promise<number | null> => {
      if (!activeSet.has(pid)) return null;
      const raw = await this.sendRaw(`01${pid}`, 2000, false).catch(() => '');
      return parseStandardPid(pid, raw);
    };

    const rpm = await pollPid('0C');
    const speedKmh = await pollPid('0D');
    const coolantTempC = await pollPid('05');
    const engineLoadPct = await pollPid('04');
    const throttlePct = await pollPid('11');
    const mafGs = await pollPid('10');
    const mapKpa = await pollPid('0B');
    const intakeTempC = await pollPid('0F');
    const fuelRateRaw = await pollPid('5E');
    const fuelLevelPct = await pollPid('2F');
    const stftPct = await pollPid('06');
    const ltftPct = await pollPid('07');
    const timingAdvanceDeg = await pollPid('0E');
    const baroKpa = await pollPid('33');
    let batteryVoltage = await pollPid('42');

    if (batteryVoltage === null && activeSet.has('42')) {
      const atrv = await this.sendRaw('ATRV', 1800, false).catch(() => '');
      batteryVoltage = parseAtrvVoltage(atrv);
    }

    if (rpm !== null) sample.rpm = Math.round(rpm);
    if (speedKmh !== null) sample.speedKmh = Math.round(speedKmh);
    if (coolantTempC !== null) sample.coolantTempC = Math.round(coolantTempC);
    if (engineLoadPct !== null) sample.engineLoadPct = Math.round(engineLoadPct);
    if (throttlePct !== null) sample.throttlePct = Math.round(throttlePct);
    if (mafGs !== null) sample.mafGs = Math.round(mafGs * 100) / 100;
    if (mapKpa !== null) sample.mapKpa = Math.round(mapKpa);
    if (baroKpa !== null) sample.baroKpa = Math.round(baroKpa);
    if (timingAdvanceDeg !== null) sample.timingAdvanceDeg = Math.round(timingAdvanceDeg * 10) / 10;
    if (intakeTempC !== null) sample.intakeTempC = Math.round(intakeTempC);
    if (fuelLevelPct !== null) sample.fuelLevelPct = Math.round(fuelLevelPct);
    if (stftPct !== null) sample.stftPct = Math.round(stftPct * 10) / 10;
    if (ltftPct !== null) sample.ltftPct = Math.round(ltftPct * 10) / 10;
    if (batteryVoltage !== null) sample.batteryVoltage = Math.round(batteryVoltage * 100) / 100;
    if (fuelRateRaw !== null) sample.fuelRateLh = Math.round(fuelRateRaw * 100) / 100;

    // Compute live fuel rate & instant consumption
    const effectiveFuelRate = estimateFuelRateLh(
      sample,
      options.fuelType || 'gasoline',
      options.displacementL || 1.6,
    );
    if (effectiveFuelRate !== null) {
      sample.fuelRateLh = Math.round(effectiveFuelRate * 100) / 100;
      sample.instantLPer100km = computeInstantLPer100km(effectiveFuelRate, sample.speedKmh);
    }

    // Manufacturer extended PIDs & user-defined custom hex PIDs
    const extended: Record<string, number | string> = {};
    let touchedBusOrHeader = false;
    const profile = OBD_PROFILES[options.profileId] || OBD_PROFILES.generic;

    if (options.includeExtended && profile.extendedPids.length > 0) {
      for (const ext of profile.extendedPids) {
        if (ext.dieselOnly && options.fuelType !== 'diesel') continue;
        // Poll if user selected this extended key OR if user hasn't customized PID list
        if (options.selectedPids && options.selectedPids.length > 0 && !activeSet.has(ext.key)) {
          continue;
        }
        const switched = await this.switchBus(ext.bus, profile, false);
        if (!switched) continue;
        touchedBusOrHeader = true;
        await this.sendRaw(`ATSH${ext.txHeader}`, 1800, false).catch(() => '');
        await this.sendRaw(`ATCRA${ext.rxFilter}`, 1800, false).catch(() => '');
        const raw = await this.sendRaw(ext.command, 2200, false).catch(() => '');
        const bytes = extractHexBytes(raw, ext.responsePrefix);
        const decoded = ext.decode(bytes);
        if (decoded !== null) {
          extended[ext.key] = decoded;
        }
      }
    }

    if (options.customPids && options.customPids.length > 0) {
      for (const custom of options.customPids) {
        if (!activeSet.has(custom.id)) continue;
        if (custom.bus && custom.bus !== 'AUTO') {
          const switched = await this.switchBus(custom.bus, profile, false);
          if (!switched) continue;
        }
        if (custom.txHeader) {
          touchedBusOrHeader = true;
          await this.sendRaw(`ATSH${custom.txHeader}`, 1800, false).catch(() => '');
        }
        if (custom.rxFilter) {
          touchedBusOrHeader = true;
          await this.sendRaw(`ATCRA${custom.rxFilter}`, 1800, false).catch(() => '');
        }
        const raw = await this.sendRaw(custom.command, 2200, false).catch(() => '');
        const bytes = extractHexBytes(raw, custom.responsePrefix);
        if (bytes.length > 0) {
          const rawNum = bytes.length >= 2 ? bytes[0] * 256 + bytes[1] : bytes[0];
          const scale = custom.scale ?? 1;
          const offset = custom.offset ?? 0;
          extended[custom.id] = Math.round((rawNum * scale + offset) * 100) / 100;
        }
      }
    }

    if (touchedBusOrHeader) {
      await this.resetToStandardObd(false);
    }

    if (Object.keys(extended).length > 0) {
      sample.extended = extended;
    }

    return sample;
  }
}

export const obdClient = new ObdClient();
