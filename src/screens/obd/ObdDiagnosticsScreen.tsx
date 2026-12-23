import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Button,
  Card,
  Divider,
  Input,
  Layout,
  Modal,
  Spinner,
  Text,
  Toggle,
  useTheme,
} from '@ui-kitten/components';
import {
  Activity,
  AlertTriangle,
  Battery,
  Bluetooth,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Download,
  Flame,
  Fuel,
  Gauge,
  Hash,
  Play,
  Plus,
  Radio,
  RefreshCw,
  ShieldAlert,
  Sliders,
  Sparkles,
  Square,
  Tag,
  Terminal,
  Thermometer,
  Trash2,
  Usb,
  WifiOff,
  X,
} from 'lucide-react-native';
import GeneralHeader from '@/components/GeneralHeader';
import SimpleSelect from '@/components/ui/SimpleSelect';
import { useVehicles } from '@/context/vehicleContext';
import { useSettings } from '@/context/settingsContext';
import { obdClient } from '@/src/obd/obdClient';
import {
  DEFAULT_SELECTED_OBD_PIDS,
  OBD_PROFILES,
  OBD_PROFILE_LIST,
  STANDARD_OBD_PIDS,
  detectRecommendedProfile,
} from '@/src/obd/profiles';
import { AdapterCapabilities, CanBusType, ObdDeviceInfo, ObdRawLogEntry } from '@/src/obd/types';
import { computeTripSummary } from '@/src/obd/fuelCalculator';
import { exportObdSessionCsv } from '@/src/services/backupService';
import { SimpleLineChart } from '@/src/components/charts/SimpleCharts';
import { createId, nowTimestamp } from '@/src/utils/id';
import {
  CustomObdPid,
  ObdDtcRecord,
  ObdLogEvent,
  ObdProfileId,
  ObdSession,
  ObdTelemetrySample,
  ObdTransportType,
} from '@/src/types/vehicle';
import {
  celsiusToDisplay,
  efficiencyToDisplay,
  formatDistance,
  formatEfficiency,
  kmToDisplay,
  litersToDisplay,
} from '@/src/utils/units';

type DiagnosticsSection = 'live' | 'dtcs' | 'sessions';

const BAUD_OPTIONS = [
  { value: '115200', label: '115200 baud (vLinker FS USB default)' },
  { value: '38400', label: '38400 baud (Generic ELM327 USB)' },
  { value: '500000', label: '500000 baud (High-speed STN2120)' },
];

const BUS_OPTIONS: { value: CanBusType; label: string }[] = [
  { value: 'AUTO', label: 'AUTO (Standard OBD-II)' },
  { value: 'HS-CAN', label: 'HS-CAN (500 kbps)' },
  { value: 'MS-CAN', label: 'MS-CAN (125 kbps — Ford/vLinker FS)' },
  { value: 'SW-CAN', label: 'SW-CAN (GM GMLAN)' },
];

const QUICK_EVENT_TAGS = [
  'Cold Start',
  'Highway',
  'City',
  'WOT Pull',
  'Misfire / Rough',
  'Warning Light',
  'DPF Regen',
  'Idle Check',
];

export default function ObdDiagnosticsScreen({
  route,
  navigation,
}: {
  route: { params?: { vehicleId?: string } };
  navigation: any;
}) {
  const { vehicleId } = route.params || {};
  const {
    vehicles,
    updateVehicle,
    upsertObdSession,
    deleteObdSession,
    setActiveDtcs,
    syncOdometerFromObd,
    syncLiveObdToVehicle,
  } = useVehicles();
  const {
    units,
    distUnit,
    volUnit,
    effUnit,
    speedUnit,
    tempUnit,
    formatMoney,
  } = useSettings();
  const theme = useTheme();

  const vehicle = vehicles.find((v) => v.id === vehicleId);

  const [section, setSection] = useState<DiagnosticsSection>('live');
  const [transportType, setTransportType] = useState<ObdTransportType>('usb');
  const [baudRate, setBaudRate] = useState<string>('115200');
  const profileId: ObdProfileId =
    vehicle?.obdProfileId || detectRecommendedProfile(vehicle?.make);

  // Connection & discovery state
  const [scanningDevices, setScanningDevices] = useState(false);
  const [devices, setDevices] = useState<ObdDeviceInfo[]>([]);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(obdClient.isConnected());
  const [connectedDevice, setConnectedDevice] = useState<ObdDeviceInfo | null>(
    obdClient.getActiveDevice(),
  );
  const [capabilities, setCapabilities] = useState<AdapterCapabilities | null>(
    obdClient.getCapabilities(),
  );

  // Live telemetry, auto-sync & recording state
  const [polling, setPolling] = useState(false);
  const [recording, setRecording] = useState(false);
  const [linkTripToFuel, setLinkTripToFuel] = useState(true);
  const [latestSample, setLatestSample] = useState<ObdTelemetrySample | null>(
    vehicle?.latestObdTelemetry?.sample || null,
  );
  const [recordedSamples, setRecordedSamples] = useState<ObdTelemetrySample[]>([]);
  const [sessionEvents, setSessionEvents] = useState<ObdLogEvent[]>([]);

  // Bottom specific detail / event logger state
  const [selectedEventTag, setSelectedEventTag] = useState<string>('Idle Check');
  const [eventNoteInput, setEventNoteInput] = useState<string>('');
  const [customPidModalVisible, setCustomPidModalVisible] = useState(false);
  const [newPidLabel, setNewPidLabel] = useState('');
  const [newPidCmd, setNewPidCmd] = useState('');
  const [newPidPrefix, setNewPidPrefix] = useState('');
  const [newPidTx, setNewPidTx] = useState('7E0');
  const [newPidRx, setNewPidRx] = useState('7E8');
  const [newPidBus, setNewPidBus] = useState<CanBusType>('HS-CAN');
  const [newPidUnit, setNewPidUnit] = useState('');
  const [newPidScale, setNewPidScale] = useState('1');
  const [newPidOffset, setNewPidOffset] = useState('0');

  // Refs for stable polling & continuous VehicleContext auto-sync
  const activeSessionIdRef = useRef<string>('');
  const sessionStartRef = useRef<number>(0);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollCountRef = useRef<number>(0);
  const isPollingRef = useRef<boolean>(false);
  const isRecordingRef = useRef<boolean>(false);
  const prevSampleRef = useRef<ObdTelemetrySample | null>(null);
  const samplesRef = useRef<ObdTelemetrySample[]>([]);
  const eventsRef = useRef<ObdLogEvent[]>([]);
  const hasEcuOdometerRef = useRef<boolean>(false);

  // DTC scan state
  const [scanningDtcs, setScanningDtcs] = useState(false);
  const [includeHistoricalDtcs, setIncludeHistoricalDtcs] = useState(false);
  const [scanProgress, setScanProgress] = useState('');
  const dtcs: ObdDtcRecord[] = vehicle?.activeDtcs || [];
  const [scannedModules, setScannedModules] = useState<string[]>([]);
  const [rawLog, setRawLog] = useState<ObdRawLogEntry[]>(obdClient.getRawLog());
  const [showRawLog, setShowRawLog] = useState(false);
  const [ecuBusy, setEcuBusy] = useState(false);

  useEffect(() => {
    return () => {
      isPollingRef.current = false;
      if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
    };
  }, []);

  const firstFuelLog = vehicle?.fuelLogs?.[0];
  const latestPricePerLiter = !firstFuelLog
    ? undefined
    : firstFuelLog.pricePerUnit > 0
      ? firstFuelLog.pricePerUnit
      : firstFuelLog.volume > 0
        ? firstFuelLog.cost / firstFuelLog.volume
        : undefined;

  const liveTripSummary = computeTripSummary(recordedSamples, {
    fuelType: vehicle?.fuelType || 'gasoline',
    displacementL: vehicle?.displacementL || 1.6,
    latestPricePerLiter,
  });

  if (!vehicle) {
    return (
      <Layout style={styles.centered} level="2">
        <Text category="h6">No Vehicle Selected</Text>
      </Layout>
    );
  }

  const activeProfile = OBD_PROFILES[profileId] || OBD_PROFILES.generic;
  const activeTransportObj = obdClient.getTransport(transportType);
  const unsupportedReason = activeTransportObj.getUnsupportedReason();

  const defaultProfileExtendedKeys = activeProfile.extendedPids
    .filter((p) => !p.dieselOnly || vehicle.fuelType === 'diesel')
    .map((p) => p.key);

  const selectedPids: string[] =
    vehicle.selectedObdPids && vehicle.selectedObdPids.length > 0
      ? vehicle.selectedObdPids
      : [...DEFAULT_SELECTED_OBD_PIDS, ...defaultProfileExtendedKeys];

  const customPids: CustomObdPid[] = vehicle.customObdPids || [];

  const togglePidSelection = (pidKey: string) => {
    const exists = selectedPids.includes(pidKey);
    const next = exists
      ? selectedPids.filter((k) => k !== pidKey)
      : [...selectedPids, pidKey];
    if (next.length === 0) {
      Alert.alert('At Least One Sensor', 'Keep at least one sensor selected for polling.');
      return;
    }
    updateVehicle(vehicle.id, { selectedObdPids: next });
  };

  const handleAddCustomPid = () => {
    const label = newPidLabel.trim();
    const command = newPidCmd.trim().toUpperCase().replace(/\s+/g, '');
    const prefix = newPidPrefix.trim().toUpperCase().replace(/\s+/g, '');
    if (!label || !command) {
      Alert.alert('Missing Info', 'Enter a label and hex OBD command (e.g. 22033E).');
      return;
    }
    const autoPrefix =
      prefix ||
      (command.startsWith('22')
        ? `62${command.slice(2)}`
        : command.startsWith('01')
          ? `41${command.slice(2)}`
          : command);
    const newPid: CustomObdPid = {
      id: `custom_${createId()}`,
      label,
      command,
      responsePrefix: autoPrefix,
      txHeader: newPidTx.trim().toUpperCase() || undefined,
      rxFilter: newPidRx.trim().toUpperCase() || undefined,
      bus: newPidBus,
      unit: newPidUnit.trim(),
      scale: parseFloat(newPidScale) || 1,
      offset: parseFloat(newPidOffset) || 0,
    };
    const nextCustom = [...customPids, newPid];
    const nextSelected = [...selectedPids, newPid.id];
    updateVehicle(vehicle.id, {
      customObdPids: nextCustom,
      selectedObdPids: nextSelected,
    });
    setNewPidLabel('');
    setNewPidCmd('');
    setNewPidPrefix('');
    setNewPidUnit('');
    setNewPidScale('1');
    setNewPidOffset('0');
    setCustomPidModalVisible(false);
  };

  const handleDeleteCustomPid = (pidId: string) => {
    updateVehicle(vehicle.id, {
      customObdPids: customPids.filter((c) => c.id !== pidId),
      selectedObdPids: selectedPids.filter((k) => k !== pidId),
    });
  };

  const buildCurrentSessionObject = (
    samplesList: ObdTelemetrySample[],
    eventsList: ObdLogEvent[],
  ): ObdSession => {
    const trip = computeTripSummary(samplesList, {
      fuelType: vehicle.fuelType || 'gasoline',
      displacementL: vehicle.displacementL || 1.6,
      latestPricePerLiter,
    });
    return {
      id: activeSessionIdRef.current || createId(),
      startedAt: sessionStartRef.current || samplesList[0]?.timestamp || nowTimestamp(),
      endedAt: nowTimestamp(),
      adapterName: connectedDevice?.name || 'OBD-II Adapter',
      transport: connectedDevice?.transport || transportType,
      profileId,
      ecuVin: vehicle.vin || undefined,
      dtcs,
      trip,
      samples: samplesList,
      events: eventsList,
      linkedToFuelTab: linkTripToFuel,
    };
  };

  const handleLogEventDetail = () => {
    const note = eventNoteInput.trim();
    const newEvent: ObdLogEvent = {
      id: createId(),
      timestamp: nowTimestamp(),
      tag: selectedEventTag,
      note: note || selectedEventTag,
      rpm: latestSample?.rpm,
      speedKmh: latestSample?.speedKmh,
      coolantTempC: latestSample?.coolantTempC,
      batteryVoltage: latestSample?.batteryVoltage,
      instantLPer100km: latestSample?.instantLPer100km,
    };

    const nextEvents = [newEvent, ...eventsRef.current];
    eventsRef.current = nextEvents;
    setSessionEvents(nextEvents);
    setEventNoteInput('');

    // Immediately persist into VehicleContext if a recording session is active
    if (isRecordingRef.current && activeSessionIdRef.current) {
      const updatedSession = buildCurrentSessionObject(samplesRef.current, nextEvents);
      upsertObdSession(vehicle.id, updatedSession);
    } else if (latestSample) {
      // Even outside a full recording, create/update a quick detail log session so the note is never lost
      if (!activeSessionIdRef.current) {
        activeSessionIdRef.current = createId();
        sessionStartRef.current = nowTimestamp();
      }
      const snapshotList =
        samplesRef.current.length > 0 ? samplesRef.current : [latestSample];
      const updatedSession = buildCurrentSessionObject(snapshotList, nextEvents);
      upsertObdSession(vehicle.id, updatedSession);
    }
  };

  const handleProfileChange = (nextId: string) => {
    const casted = nextId as ObdProfileId;
    updateVehicle(vehicle.id, { obdProfileId: casted });
  };

  const handleScanDevices = async () => {
    if (unsupportedReason) {
      Alert.alert('Transport Unavailable', unsupportedReason);
      return;
    }
    setScanningDevices(true);
    setDevices([]);
    try {
      const found = await obdClient.scan(transportType);
      setDevices(found);
      if (found.length === 0) {
        Alert.alert(
          'No Adapters Found',
          transportType === 'usb'
            ? 'Plug in your USB OBD-II adapter (e.g. vLinker FS USB) via a USB OTG cable and try again.'
            : transportType === 'bluetooth_classic'
              ? 'Pair your Bluetooth OBD-II adapter in Android Bluetooth settings first, then scan again.'
              : 'Make sure your BLE OBD-II adapter is plugged into the OBD port with ignition ON.',
        );
      }
    } catch (e) {
      Alert.alert('Scan Error', e instanceof Error ? e.message : 'Could not scan for adapters.');
    } finally {
      setScanningDevices(false);
    }
  };

  const handleConnect = async (device: ObdDeviceInfo) => {
    setConnectingId(device.id);
    try {
      const caps = await obdClient.connect(device, {
        baudRate: parseInt(baudRate, 10) || 115200,
      });
      setIsConnected(true);
      setConnectedDevice(device);
      setCapabilities(caps);
      setRawLog(obdClient.getRawLog());

      // Automatic VehicleContext sync on connect: VIN (if empty) + ECU odometer
      let syncedNotes: string[] = [];
      hasEcuOdometerRef.current = false;
      try {
        const ecuVin = !vehicle.vin ? await obdClient.readVin() : null;
        const ecuOdoKm = await obdClient.readOdometerKm(profileId);
        if (ecuOdoKm && ecuOdoKm > 0) {
          hasEcuOdometerRef.current = true;
          syncedNotes.push(`Odometer synced (${formatDistance(ecuOdoKm, units)} ${distUnit})`);
        }
        if (ecuVin) {
          syncedNotes.push(`VIN synced (${ecuVin})`);
        }
        if (ecuVin || ecuOdoKm) {
          syncLiveObdToVehicle(vehicle.id, {
            ecuVin: ecuVin || undefined,
            ecuOdometerKm: ecuOdoKm || undefined,
          });
        }
        setRawLog(obdClient.getRawLog());
      } catch {
        // Non-fatal if ignition is accessory-only
      }

      Alert.alert(
        'OBD-II Connected',
        `${device.name}\nChip: ${caps.stnVersion || caps.elmVersion}${
          caps.supportsAutoMsCan ? '\nAuto HS-CAN / MS-CAN switching ready.' : ''
        }${syncedNotes.length > 0 ? `\n\nAuto-synced:\n• ${syncedNotes.join('\n• ')}` : ''}`,
      );
    } catch (e) {
      Alert.alert(
        'Connection Failed',
        e instanceof Error ? e.message : 'Could not connect to OBD-II adapter.',
      );
    } finally {
      setConnectingId(null);
    }
  };

  const stopLivePolling = async (saveSessionIfRecording: boolean) => {
    isPollingRef.current = false;
    setPolling(false);
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }

    if (saveSessionIfRecording && isRecordingRef.current) {
      isRecordingRef.current = false;
      setRecording(false);
      if (samplesRef.current.length > 0 && connectedDevice) {
        const finalSession = buildCurrentSessionObject(samplesRef.current, eventsRef.current);
        syncLiveObdToVehicle(vehicle.id, {
          obdTripAvgLPer100km: finalSession.trip.avgConsumptionLPer100km,
          activeSession: finalSession,
        });
        Alert.alert(
          'OBD Session Saved',
          `Recorded ${finalSession.samples.length} samples & ${(finalSession.events || []).length} event(s) (${formatDistance(finalSession.trip.distanceKm, units, 2)} ${distUnit}, ${litersToDisplay(finalSession.trip.fuelUsedL, units).toFixed(2)} ${volUnit}). Vehicle context updated automatically.`,
        );
      }
    } else {
      isRecordingRef.current = false;
      setRecording(false);
    }
    prevSampleRef.current = null;
  };

  const handleDisconnect = async () => {
    await stopLivePolling(true);
    await obdClient.disconnect();
    setIsConnected(false);
    setConnectedDevice(null);
    setCapabilities(null);
    activeSessionIdRef.current = '';
  };

  const runPollLoop = async () => {
    if (!isPollingRef.current || !obdClient.isConnected()) return;
    pollCountRef.current += 1;
    try {
      const sample = await obdClient.pollTelemetrySample({
        profileId,
        fuelType: vehicle.fuelType || 'gasoline',
        displacementL: vehicle.displacementL || 1.6,
        selectedPids,
        customPids,
        includeExtended: pollCountRef.current % 3 === 1,
      });

      // Calculate incremental distance driven since previous sample
      let deltaKm = 0;
      if (prevSampleRef.current) {
        const dtSec = Math.min(
          Math.max((sample.timestamp - prevSampleRef.current.timestamp) / 1000, 0),
          15,
        );
        const avgSpeedKmh =
          ((prevSampleRef.current.speedKmh ?? 0) + (sample.speedKmh ?? 0)) / 2;
        deltaKm = avgSpeedKmh * (dtSec / 3600);
      }
      prevSampleRef.current = sample;

      setLatestSample(sample);

      let activeSessionToSync: ObdSession | undefined;
      let obdTripAvg: number | undefined;

      if (isRecordingRef.current) {
        const nextSamples = [...samplesRef.current, sample];
        samplesRef.current = nextSamples;
        setRecordedSamples(nextSamples);

        // Auto-save recording session into VehicleContext every 5 samples so data is never lost
        if (nextSamples.length % 5 === 0) {
          activeSessionToSync = buildCurrentSessionObject(nextSamples, eventsRef.current);
          obdTripAvg = activeSessionToSync.trip.avgConsumptionLPer100km;
        }
      }

      // Continuously auto-update VehicleContext (latest telemetry + odometer delta + fuel efficiency)
      syncLiveObdToVehicle(vehicle.id, {
        latestTelemetry: {
          updatedAt: sample.timestamp,
          adapterName: connectedDevice?.name,
          profileId,
          sample,
        },
        tripDistanceDeltaKm: !hasEcuOdometerRef.current && deltaKm > 0 ? deltaKm : undefined,
        obdTripAvgLPer100km: obdTripAvg,
        activeSession: activeSessionToSync,
      });
    } catch (e) {
      console.warn('OBD poll cycle failed:', e);
    }

    if (isPollingRef.current) {
      pollTimerRef.current = setTimeout(runPollLoop, 1000);
    }
  };

  const handleStartLive = (record: boolean) => {
    if (!isConnected) {
      Alert.alert('Not Connected', 'Connect to a physical OBD-II adapter first.');
      return;
    }
    prevSampleRef.current = null;
    if (record) {
      activeSessionIdRef.current = createId();
      sessionStartRef.current = nowTimestamp();
      samplesRef.current = [];
      eventsRef.current = [];
      setRecordedSamples([]);
      setSessionEvents([]);
      isRecordingRef.current = true;
      setRecording(true);
    } else {
      isRecordingRef.current = false;
      setRecording(false);
    }
    if (!isPollingRef.current) {
      pollCountRef.current = 0;
      isPollingRef.current = true;
      setPolling(true);
      runPollLoop();
    }
  };

  const handleReadEcuVin = async () => {
    if (!isConnected) return;
    setEcuBusy(true);
    try {
      const vin = await obdClient.readVin();
      setRawLog(obdClient.getRawLog());
      if (vin) {
        updateVehicle(vehicle.id, { vin });
        Alert.alert('VIN Read from ECU', `Saved VIN: ${vin}`);
      } else {
        Alert.alert('VIN Unavailable', 'ECU did not return a Mode 09 02 VIN response.');
      }
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Failed to read VIN.');
    } finally {
      setEcuBusy(false);
    }
  };

  const handleSyncOdometer = async () => {
    if (!isConnected) return;
    setEcuBusy(true);
    try {
      const odoKm = await obdClient.readOdometerKm(profileId);
      setRawLog(obdClient.getRawLog());
      if (odoKm && odoKm > 0) {
        hasEcuOdometerRef.current = true;
        syncOdometerFromObd(vehicle.id, odoKm);
        Alert.alert(
          'Odometer Synced',
          `ECU Odometer: ${formatDistance(odoKm, units)} ${distUnit} updated on your vehicle.`,
        );
      } else {
        Alert.alert(
          'Odometer Not Supported',
          'This ECU did not respond to PID 01 A6 or the manufacturer IPC odometer PID. Driven OBD trip distance will still auto-update odometer while logging.',
        );
      }
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Failed to read ECU odometer.');
    } finally {
      setEcuBusy(false);
    }
  };

  const handleScanDtcs = async () => {
    if (!isConnected) {
      Alert.alert('Not Connected', 'Connect to a physical OBD-II adapter first.');
      return;
    }
    if (polling) {
      await stopLivePolling(false);
    }
    setScanningDtcs(true);
    setScanProgress('Initializing scan...');
    try {
      const result = await obdClient.scanAllDtcs(profileId, {
        includeHistorical: includeHistoricalDtcs,
        onProgress: setScanProgress,
      });
      setScannedModules(result.scannedModules);
      setRawLog(result.rawLog);
      setActiveDtcs(vehicle.id, result.dtcs);
      if (result.skippedMsCan) {
        Alert.alert(
          'MS-CAN Modules Skipped',
          'Your connected adapter does not report STN2120 auto MS-CAN switching (like vLinker FS). Standard & HS-CAN modules were scanned.',
        );
      }
    } catch (e) {
      Alert.alert('DTC Scan Failed', e instanceof Error ? e.message : 'Scan interrupted.');
    } finally {
      setScanningDtcs(false);
      setScanProgress('');
    }
  };

  const handleClearDtcs = () => {
    if (!isConnected) return;
    Alert.alert(
      'Clear Trouble Codes?',
      'This sends Mode 04 (and UDS clear commands) to reset the Check Engine Light and emissions readiness monitors. Only clear codes after noting or repairing the fault.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear DTCs',
          style: 'destructive',
          onPress: async () => {
            setScanningDtcs(true);
            setScanProgress('Clearing DTCs...');
            try {
              await obdClient.clearDtcs(profileId);
              setRawLog(obdClient.getRawLog());
              setActiveDtcs(vehicle.id, []);
              Alert.alert('Cleared', 'DTC clear command sent successfully.');
            } catch (e) {
              Alert.alert('Clear Failed', e instanceof Error ? e.message : 'Could not clear DTCs.');
            } finally {
              setScanningDtcs(false);
              setScanProgress('');
            }
          },
        },
      ],
    );
  };

  const handleAskAiAboutDtc = (dtc: ObdDtcRecord) => {
    const codeFull = dtc.ftb ? `${dtc.code}:${dtc.ftb}` : dtc.code;
    const flagsStr =
      dtc.statusFlags && dtc.statusFlags.length > 0 ? dtc.statusFlags.join(', ') : dtc.status;
    const prompt = `My OBD-II scan (${activeProfile.name}) found fault code ${codeFull} (${flagsStr}${
      dtc.moduleName ? ` in ${dtc.moduleName}` : ''
    }). What causes ${codeFull} on my ${vehicle.year} ${vehicle.make} ${vehicle.model}, is it safe to drive, and what should I check first?`;
    navigation.navigate('MechanicTab', { vehicleId: vehicle.id, prefillPrompt: prompt });
  };

  const handleLogDtcAsIssue = (dtc: ObdDtcRecord) => {
    const codeFull = dtc.ftb ? `${dtc.code}:${dtc.ftb}` : dtc.code;
    navigation.navigate('AddIssue', {
      vehicleId: vehicle.id,
      prefillType: 'OBD Fault',
      dtcCode: codeFull,
      prefillNotes: `${codeFull} (${
        dtc.statusFlags?.join(', ') || dtc.status
      }${dtc.moduleName ? ` - ${dtc.moduleName}` : ''}): ${dtc.description || ''}`.trim(),
    });
  };

  const handleExportSessionCsv = async (sess: ObdSession) => {
    try {
      await exportObdSessionCsv(vehicle, sess);
    } catch (e) {
      Alert.alert('Export Error', e instanceof Error ? e.message : 'Could not export CSV.');
    }
  };

  const handleDeleteSession = (sessId: string) => {
    Alert.alert('Delete OBD Session', 'Remove this recorded telemetry log?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deleteObdSession(vehicle.id, sessId),
      },
    ]);
  };

  const recordedEffChartData = recordedSamples
    .filter((s) => typeof s.instantLPer100km === 'number' && s.instantLPer100km > 0)
    .map((s, idx) => ({
      label: `${idx + 1}`,
      value: efficiencyToDisplay(s.instantLPer100km!, units),
    }));

  return (
    <Layout style={{ flex: 1 }} level="2">
      <GeneralHeader vehicle={vehicle} title="OBD-II Diagnostics" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Connection & Adapter Card */}
        <Layout level="1" style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Cpu
                size={20}
                color={isConnected ? theme['color-success-500'] : theme['color-primary-500']}
              />
              <Text category="h6" style={{ fontWeight: '700' }}>
                {isConnected ? 'Adapter Connected' : 'Connect OBD-II Adapter'}
              </Text>
            </View>
            {isConnected ? (
              <Button size="tiny" status="danger" appearance="outline" onPress={handleDisconnect}>
                Disconnect
              </Button>
            ) : null}
          </View>

          <View style={{ marginTop: 12 }}>
            <SimpleSelect
              label="Vehicle OBD Profile"
              value={profileId}
              options={OBD_PROFILE_LIST.map((p) => ({ value: p.id, label: p.name }))}
              onSelect={handleProfileChange}
            />
            <Text category="c2" appearance="hint" style={{ marginTop: -8, marginBottom: 12 }}>
              {activeProfile.notes}
            </Text>
          </View>

          {!isConnected ? (
            <>
              <View style={styles.transportRow}>
                {(
                  [
                    { id: 'usb', label: 'USB OTG', icon: Usb },
                    { id: 'bluetooth_classic', label: 'BT Classic', icon: Bluetooth },
                    { id: 'ble', label: 'BLE', icon: Radio },
                  ] as const
                ).map((t) => {
                  const active = transportType === t.id;
                  const IconComp = t.icon;
                  return (
                    <TouchableOpacity
                      key={t.id}
                      onPress={() => {
                        setTransportType(t.id);
                        setDevices([]);
                      }}
                      style={[
                        styles.transportBtn,
                        {
                          backgroundColor: active
                            ? theme['color-primary-500']
                            : theme['background-basic-color-2'],
                          borderColor: active
                            ? theme['color-primary-500']
                            : theme['border-basic-color-3'],
                        },
                      ]}
                    >
                      <IconComp size={16} color={active ? 'white' : theme['text-basic-color']} />
                      <Text
                        category="c1"
                        style={{
                          marginLeft: 6,
                          fontWeight: '700',
                          color: active ? 'white' : theme['text-basic-color'],
                        }}
                      >
                        {t.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {transportType === 'usb' ? (
                <SimpleSelect
                  label="USB Serial Baud Rate"
                  value={baudRate}
                  options={BAUD_OPTIONS}
                  onSelect={setBaudRate}
                />
              ) : null}

              {unsupportedReason ? (
                <Layout level="2" style={styles.warnBox}>
                  <WifiOff size={18} color={theme['color-warning-500']} />
                  <Text category="c1" style={{ flex: 1, marginLeft: 10 }}>
                    {unsupportedReason}
                  </Text>
                </Layout>
              ) : (
                <Button
                  size="small"
                  disabled={scanningDevices}
                  accessoryLeft={
                    scanningDevices
                      ? () => <Spinner size="tiny" />
                      : () => <RefreshCw size={16} color="white" />
                  }
                  onPress={handleScanDevices}
                >
                  {scanningDevices ? 'Scanning Adapters...' : 'Scan Hardware Adapters'}
                </Button>
              )}

              {devices.length > 0 ? (
                <View style={{ marginTop: 12, gap: 8 }}>
                  {devices.map((dev) => (
                    <Layout key={dev.id} level="2" style={styles.deviceRow}>
                      <View style={{ flex: 1, marginRight: 8 }}>
                        <Text category="s2" style={{ fontWeight: '700' }}>
                          {dev.name}
                        </Text>
                        <Text category="c2" appearance="hint">
                          {dev.isRecommended ? 'Recommended OBD Adapter • ' : ''}
                          {dev.address || `ID ${dev.id}`}
                        </Text>
                      </View>
                      <Button
                        size="tiny"
                        disabled={connectingId !== null}
                        onPress={() => handleConnect(dev)}
                      >
                        {connectingId === dev.id ? 'Connecting...' : 'Connect'}
                      </Button>
                    </Layout>
                  ))}
                </View>
              ) : null}

              <Text category="c2" appearance="hint" style={{ marginTop: 12 }}>
                Recommended for {activeProfile.name}: {activeProfile.recommendedAdapters[0]}
              </Text>
            </>
          ) : (
            <>
              <Layout level="2" style={styles.connectedSummary}>
                <View style={styles.rowBetween}>
                  <Text category="s2" style={{ fontWeight: '700' }}>
                    {connectedDevice?.name}
                  </Text>
                  <Text category="c1" status="success" style={{ fontWeight: '700' }}>
                    {capabilities?.voltageText || 'Connected'}
                  </Text>
                </View>
                <Text category="c2" appearance="hint" style={{ marginTop: 4 }}>
                  {capabilities?.stnVersion || capabilities?.elmVersion}
                  {capabilities?.supportsAutoMsCan
                    ? ' • Auto HS-CAN & MS-CAN Ready'
                    : ' • Standard HS-CAN / OBD-II'}
                </Text>
              </Layout>

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                <Button
                  size="tiny"
                  appearance="outline"
                  disabled={ecuBusy}
                  accessoryLeft={<Hash size={14} color={theme['color-primary-500']} />}
                  onPress={handleReadEcuVin}
                  style={{ flex: 1 }}
                >
                  Read ECU VIN
                </Button>
                <Button
                  size="tiny"
                  appearance="outline"
                  disabled={ecuBusy}
                  accessoryLeft={<Gauge size={14} color={theme['color-primary-500']} />}
                  onPress={handleSyncOdometer}
                  style={{ flex: 1 }}
                >
                  Sync Odometer
                </Button>
              </View>
            </>
          )}
        </Layout>

        {/* Sub-section Switcher */}
        <View style={styles.segmentRow}>
          {(
            [
              { id: 'live', label: 'Live & Fuel' },
              { id: 'dtcs', label: `DTCs (${dtcs.length})` },
              { id: 'sessions', label: `Logs (${(vehicle.obdSessions || []).length})` },
            ] as const
          ).map((tab) => {
            const active = section === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                onPress={() => setSection(tab.id)}
                style={[
                  styles.segmentBtn,
                  {
                    backgroundColor: active
                      ? theme['color-primary-500']
                      : theme['background-basic-color-1'],
                  },
                ]}
              >
                <Text
                  category="c1"
                  style={{
                    fontWeight: '700',
                    color: active ? 'white' : theme['text-basic-color'],
                  }}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* SECTION 1: LIVE TELEMETRY & FUEL USAGE */}
        {section === 'live' ? (
          <View>
            <Layout level="1" style={styles.card}>
              <View style={styles.rowBetween}>
                <Text category="s1" style={{ fontWeight: '700' }}>
                  Live Telemetry & Auto-Sync
                </Text>
                {recording ? (
                  <Text category="c1" status="danger" style={{ fontWeight: '700' }}>
                    REC ({recordedSamples.length})
                  </Text>
                ) : null}
              </View>

              <Text category="c2" appearance="hint" style={{ marginTop: 4 }}>
                Automatically syncs odometer, fuel stats, and ECU health to your Dashboard & AI
                Mechanic.
              </Text>

              <View style={[styles.rowBetween, { marginTop: 10, marginBottom: 14 }]}>
                <Text category="c1" appearance="hint" style={{ flex: 1, marginRight: 10 }}>
                  Link recorded OBD trip fuel stats to Fuel tab
                </Text>
                <Toggle checked={linkTripToFuel} onChange={setLinkTripToFuel} />
              </View>

              {!polling ? (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Button
                    style={{ flex: 1 }}
                    size="small"
                    appearance="outline"
                    disabled={!isConnected}
                    accessoryLeft={<Play size={16} color={theme['color-primary-500']} />}
                    onPress={() => handleStartLive(false)}
                  >
                    Live View
                  </Button>
                  <Button
                    style={{ flex: 1 }}
                    size="small"
                    status="danger"
                    disabled={!isConnected}
                    accessoryLeft={<Activity size={16} color="white" />}
                    onPress={() => handleStartLive(true)}
                  >
                    Record Trip
                  </Button>
                </View>
              ) : (
                <Button
                  size="small"
                  status="danger"
                  accessoryLeft={<Square size={16} color="white" />}
                  onPress={() => stopLivePolling(true)}
                >
                  {recording ? 'Stop & Save OBD Session' : 'Stop Live Polling'}
                </Button>
              )}
            </Layout>

            {/* Live Trip Fuel Summary */}
            {recording || recordedSamples.length > 0 ? (
              <Layout level="1" style={styles.card}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  <Fuel size={18} color={theme['color-info-500']} />
                  <Text category="s1" style={{ fontWeight: '700' }}>
                    Live Trip Fuel Tracker
                  </Text>
                </View>
                <View style={styles.gaugeGrid}>
                  <View style={[styles.gaugeBox, { backgroundColor: theme['background-basic-color-2'] }]}>
                    <Text category="c2" appearance="hint">
                      Instant
                    </Text>
                    <Text category="h6" style={{ fontWeight: '700' }}>
                      {latestSample?.instantLPer100km
                        ? formatEfficiency(latestSample.instantLPer100km, units)
                        : latestSample?.fuelRateLh !== undefined
                          ? `${latestSample.fuelRateLh.toFixed(1)} L/h`
                          : '-'}
                    </Text>
                    <Text category="c2" appearance="hint">
                      {latestSample?.instantLPer100km ? effUnit : 'Idle rate'}
                    </Text>
                  </View>

                  <View style={[styles.gaugeBox, { backgroundColor: theme['background-basic-color-2'] }]}>
                    <Text category="c2" appearance="hint">
                      Trip Avg
                    </Text>
                    <Text category="h6" style={{ fontWeight: '700' }}>
                      {formatEfficiency(liveTripSummary.avgConsumptionLPer100km, units)}
                    </Text>
                    <Text category="c2" appearance="hint">
                      {effUnit}
                    </Text>
                  </View>

                  <View style={[styles.gaugeBox, { backgroundColor: theme['background-basic-color-2'] }]}>
                    <Text category="c2" appearance="hint">
                      Fuel Used
                    </Text>
                    <Text category="h6" style={{ fontWeight: '700' }}>
                      {litersToDisplay(liveTripSummary.fuelUsedL, units).toFixed(2)}
                    </Text>
                    <Text category="c2" appearance="hint">
                      {volUnit}
                      {liveTripSummary.estimatedCost
                        ? ` (~${formatMoney(liveTripSummary.estimatedCost, 2)})`
                        : ''}
                    </Text>
                  </View>

                  <View style={[styles.gaugeBox, { backgroundColor: theme['background-basic-color-2'] }]}>
                    <Text category="c2" appearance="hint">
                      Distance
                    </Text>
                    <Text category="h6" style={{ fontWeight: '700' }}>
                      {formatDistance(liveTripSummary.distanceKm, units, 2)}
                    </Text>
                    <Text category="c2" appearance="hint">
                      {distUnit} • {liveTripSummary.durationSec}s
                    </Text>
                  </View>
                </View>
              </Layout>
            ) : null}

            {/* Live Sensor Gauges */}
            <Layout level="1" style={styles.card}>
              <Text category="s1" style={{ fontWeight: '700', marginBottom: 12 }}>
                Live ECU Sensors
              </Text>
              <View style={styles.gaugeGrid}>
                <View style={[styles.gaugeBox, { backgroundColor: theme['background-basic-color-2'] }]}>
                  <Gauge size={16} color={theme['color-primary-500']} />
                  <Text category="h6" style={{ fontWeight: '700', marginTop: 4 }}>
                    {latestSample?.rpm ?? '-'}
                  </Text>
                  <Text category="c2" appearance="hint">
                    RPM
                  </Text>
                </View>

                <View style={[styles.gaugeBox, { backgroundColor: theme['background-basic-color-2'] }]}>
                  <Activity size={16} color={theme['color-info-500']} />
                  <Text category="h6" style={{ fontWeight: '700', marginTop: 4 }}>
                    {latestSample?.speedKmh !== undefined
                      ? Math.round(kmToDisplay(latestSample.speedKmh, units))
                      : '-'}
                  </Text>
                  <Text category="c2" appearance="hint">
                    Speed ({speedUnit})
                  </Text>
                </View>

                <View style={[styles.gaugeBox, { backgroundColor: theme['background-basic-color-2'] }]}>
                  <Thermometer size={16} color={theme['color-danger-500']} />
                  <Text category="h6" style={{ fontWeight: '700', marginTop: 4 }}>
                    {latestSample?.coolantTempC !== undefined
                      ? `${Math.round(celsiusToDisplay(latestSample.coolantTempC, units))}${tempUnit}`
                      : '-'}
                  </Text>
                  <Text category="c2" appearance="hint">
                    Coolant
                  </Text>
                </View>

                <View style={[styles.gaugeBox, { backgroundColor: theme['background-basic-color-2'] }]}>
                  <Battery size={16} color={theme['color-success-500']} />
                  <Text category="h6" style={{ fontWeight: '700', marginTop: 4 }}>
                    {latestSample?.batteryVoltage !== undefined
                      ? `${latestSample.batteryVoltage.toFixed(1)}V`
                      : '-'}
                  </Text>
                  <Text category="c2" appearance="hint">
                    Battery
                  </Text>
                </View>

                <View style={[styles.gaugeBox, { backgroundColor: theme['background-basic-color-2'] }]}>
                  <Flame size={16} color={theme['color-warning-500']} />
                  <Text category="h6" style={{ fontWeight: '700', marginTop: 4 }}>
                    {latestSample?.engineLoadPct !== undefined
                      ? `${latestSample.engineLoadPct}%`
                      : '-'}
                  </Text>
                  <Text category="c2" appearance="hint">
                    Load / Thr {latestSample?.throttlePct ?? '-'}%
                  </Text>
                </View>

                <View style={[styles.gaugeBox, { backgroundColor: theme['background-basic-color-2'] }]}>
                  <Fuel size={16} color={theme['color-info-500']} />
                  <Text category="h6" style={{ fontWeight: '700', marginTop: 4 }}>
                    {latestSample?.fuelRateLh !== undefined
                      ? `${latestSample.fuelRateLh.toFixed(2)}`
                      : '-'}
                  </Text>
                  <Text category="c2" appearance="hint">
                    Fuel Rate (L/h)
                  </Text>
                </View>
              </View>

              {/* Extended & Custom PIDs Live Values */}
              {(activeProfile.extendedPids.length > 0 || customPids.length > 0) ? (
                <View style={{ marginTop: 14 }}>
                  <Divider style={{ marginBottom: 12 }} />
                  <Text category="label" appearance="hint" style={{ marginBottom: 8 }}>
                    Extended & Custom PIDs
                  </Text>
                  <View style={styles.gaugeGrid}>
                    {activeProfile.extendedPids
                      .filter(
                        (p) =>
                          (!p.dieselOnly || vehicle.fuelType === 'diesel') &&
                          selectedPids.includes(p.key),
                      )
                      .map((pid) => {
                        const rawVal = latestSample?.extended?.[pid.key];
                        const displayVal =
                          typeof rawVal === 'number' && pid.unit === '°C'
                            ? `${Math.round(celsiusToDisplay(rawVal, units))}${tempUnit}`
                            : rawVal !== undefined
                              ? `${rawVal}${pid.unit}`
                              : '-';
                        return (
                          <View
                            key={pid.key}
                            style={[
                              styles.gaugeBox,
                              { backgroundColor: theme['background-basic-color-2'] },
                            ]}
                          >
                            <Text category="c2" appearance="hint" numberOfLines={1}>
                              {pid.label}
                            </Text>
                            <Text category="s1" style={{ fontWeight: '700', marginTop: 4 }}>
                              {displayVal}
                            </Text>
                            <Text category="c2" appearance="hint">
                              {pid.moduleId.toUpperCase()} • {pid.bus}
                            </Text>
                          </View>
                        );
                      })}

                    {customPids
                      .filter((c) => selectedPids.includes(c.id))
                      .map((cp) => {
                        const val = latestSample?.extended?.[cp.id];
                        return (
                          <View
                            key={cp.id}
                            style={[
                              styles.gaugeBox,
                              { backgroundColor: theme['background-basic-color-2'] },
                            ]}
                          >
                            <Text category="c2" appearance="hint" numberOfLines={1}>
                              {cp.label}
                            </Text>
                            <Text category="s1" style={{ fontWeight: '700', marginTop: 4 }}>
                              {val !== undefined ? `${val} ${cp.unit}` : '-'}
                            </Text>
                            <Text category="c2" appearance="hint">
                              {cp.command}
                            </Text>
                          </View>
                        );
                      })}
                  </View>
                </View>
              ) : null}
            </Layout>

            {recordedEffChartData.length >= 2 ? (
              <SimpleLineChart
                title={`Live Fuel Consumption (${effUnit})`}
                data={recordedEffChartData}
                unit={effUnit}
                color={theme['color-info-500']}
              />
            ) : null}

            {/* BOTTOM SECTION A: SPECIFIC SENSORS & PID PICKER */}
            <Layout level="1" style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Sliders size={18} color={theme['color-primary-500']} />
                  <Text category="s1" style={{ fontWeight: '700' }}>
                    Specific Sensors & PIDs to Log
                  </Text>
                </View>
                <Button
                  size="tiny"
                  appearance="outline"
                  accessoryLeft={<Plus size={13} color={theme['color-primary-500']} />}
                  onPress={() => setCustomPidModalVisible(true)}
                >
                  Custom PID
                </Button>
              </View>
              <Text category="c2" appearance="hint" style={{ marginTop: 4, marginBottom: 10 }}>
                Select only the sensors you want to poll & log for faster refresh rates.
              </Text>

              <View style={styles.chipWrap}>
                {STANDARD_OBD_PIDS.map((item) => {
                  const active = selectedPids.includes(item.pid);
                  return (
                    <TouchableOpacity
                      key={item.pid}
                      onPress={() => togglePidSelection(item.pid)}
                      style={[
                        styles.pidChip,
                        {
                          backgroundColor: active
                            ? theme['color-primary-100']
                            : theme['background-basic-color-2'],
                          borderColor: active
                            ? theme['color-primary-500']
                            : theme['border-basic-color-3'],
                        },
                      ]}
                    >
                      <Text
                        category="c2"
                        style={{
                          fontWeight: active ? '700' : '400',
                          color: active ? theme['color-primary-700'] : theme['text-basic-color'],
                        }}
                      >
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}

                {activeProfile.extendedPids
                  .filter((p) => !p.dieselOnly || vehicle.fuelType === 'diesel')
                  .map((ext) => {
                    const active = selectedPids.includes(ext.key);
                    return (
                      <TouchableOpacity
                        key={ext.key}
                        onPress={() => togglePidSelection(ext.key)}
                        style={[
                          styles.pidChip,
                          {
                            backgroundColor: active
                              ? theme['color-info-100']
                              : theme['background-basic-color-2'],
                            borderColor: active
                              ? theme['color-info-500']
                              : theme['border-basic-color-3'],
                          },
                        ]}
                      >
                        <Text
                          category="c2"
                          style={{
                            fontWeight: active ? '700' : '400',
                            color: active ? theme['color-info-700'] : theme['text-basic-color'],
                          }}
                        >
                          {ext.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}

                {customPids.map((cp) => {
                  const active = selectedPids.includes(cp.id);
                  return (
                    <View
                      key={cp.id}
                      style={[
                        styles.pidChip,
                        {
                          backgroundColor: active
                            ? theme['color-warning-100']
                            : theme['background-basic-color-2'],
                          borderColor: active
                            ? theme['color-warning-500']
                            : theme['border-basic-color-3'],
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                        },
                      ]}
                    >
                      <TouchableOpacity onPress={() => togglePidSelection(cp.id)}>
                        <Text
                          category="c2"
                          style={{
                            fontWeight: active ? '700' : '400',
                            color: active ? theme['color-warning-700'] : theme['text-basic-color'],
                          }}
                        >
                          {cp.label} ({cp.command})
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleDeleteCustomPid(cp.id)}>
                        <X size={12} color={theme['color-danger-500']} />
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            </Layout>

            {/* BOTTOM SECTION B: LOG SPECIFIC DETAIL / EVENT MARKER */}
            <Layout level="1" style={styles.card}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <Tag size={18} color={theme['color-warning-500']} />
                <Text category="s1" style={{ fontWeight: '700' }}>
                  Log Specific Event / Detail
                </Text>
              </View>
              <Text category="c2" appearance="hint" style={{ marginBottom: 10 }}>
                Stamp a specific driving condition, symptom, or observation with live sensor data
                into your session & CSV.
              </Text>

              <View style={styles.chipWrap}>
                {QUICK_EVENT_TAGS.map((tag) => {
                  const active = selectedEventTag === tag;
                  return (
                    <TouchableOpacity
                      key={tag}
                      onPress={() => setSelectedEventTag(tag)}
                      style={[
                        styles.pidChip,
                        {
                          backgroundColor: active
                            ? theme['color-warning-500']
                            : theme['background-basic-color-2'],
                          borderColor: active
                            ? theme['color-warning-500']
                            : theme['border-basic-color-3'],
                        },
                      ]}
                    >
                      <Text
                        category="c2"
                        style={{
                          fontWeight: '700',
                          color: active ? 'white' : theme['text-basic-color'],
                        }}
                      >
                        {tag}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <Input
                  placeholder="Optional detail (e.g. slight hesitation at 2200 rpm)..."
                  value={eventNoteInput}
                  onChangeText={setEventNoteInput}
                  style={{ flex: 1 }}
                  size="small"
                />
                <Button size="small" status="warning" onPress={handleLogEventDetail}>
                  Log
                </Button>
              </View>

              {sessionEvents.length > 0 ? (
                <View style={{ marginTop: 12, gap: 8 }}>
                  {sessionEvents.slice(0, 6).map((ev) => (
                    <Layout key={ev.id} level="2" style={styles.eventRow}>
                      <View style={styles.rowBetween}>
                        <Text category="c1" status="warning" style={{ fontWeight: '700' }}>
                          {ev.tag}
                        </Text>
                        <Text category="c2" appearance="hint">
                          {new Date(ev.timestamp).toLocaleTimeString()}
                        </Text>
                      </View>
                      <Text category="c1" style={{ marginTop: 2 }}>
                        {ev.note}
                      </Text>
                      {(ev.rpm !== undefined || ev.speedKmh !== undefined) ? (
                        <Text category="c2" appearance="hint" style={{ marginTop: 2 }}>
                          {ev.rpm !== undefined ? `${ev.rpm} RPM` : ''}
                          {ev.speedKmh !== undefined
                            ? ` • ${Math.round(kmToDisplay(ev.speedKmh, units))} ${speedUnit}`
                            : ''}
                          {ev.coolantTempC !== undefined
                            ? ` • ${Math.round(celsiusToDisplay(ev.coolantTempC, units))}${tempUnit}`
                            : ''}
                        </Text>
                      ) : null}
                    </Layout>
                  ))}
                </View>
              ) : null}
            </Layout>
          </View>
        ) : null}

        {/* SECTION 2: DTC & MULTI-MODULE SCANNER */}
        {section === 'dtcs' ? (
          <View>
            <Layout level="1" style={styles.card}>
              <View style={[styles.rowBetween, { marginBottom: 12 }]}>
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text category="s2">Include Historical / Intermittent Codes</Text>
                  <Text category="c2" appearance="hint">
                    Off = Active, Confirmed, Pending & MIL faults only (UDS 19028F). On = also
                    includes cleared/intermittent history (1902AF).
                  </Text>
                </View>
                <Toggle checked={includeHistoricalDtcs} onChange={setIncludeHistoricalDtcs} />
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Button
                  style={{ flex: 1 }}
                  size="small"
                  disabled={!isConnected || scanningDtcs}
                  accessoryLeft={
                    scanningDtcs
                      ? () => <Spinner size="tiny" />
                      : () => <ShieldAlert size={16} color="white" />
                  }
                  onPress={handleScanDtcs}
                >
                  {scanningDtcs ? 'Scanning...' : 'Scan All Modules'}
                </Button>
                <Button
                  size="small"
                  status="danger"
                  appearance="outline"
                  disabled={!isConnected || scanningDtcs}
                  onPress={handleClearDtcs}
                >
                  Clear DTCs
                </Button>
              </View>

              {scanProgress ? (
                <Text category="c1" appearance="hint" style={{ marginTop: 10 }}>
                  {scanProgress}
                </Text>
              ) : null}

              {scannedModules.length > 0 ? (
                <Text category="c2" appearance="hint" style={{ marginTop: 10 }}>
                  Responded modules: {scannedModules.join(', ')}
                </Text>
              ) : null}
            </Layout>

            {dtcs.length === 0 ? (
              <Layout level="1" style={[styles.card, { alignItems: 'center', paddingVertical: 28 }]}>
                <CheckCircle2 size={36} color={theme['color-success-500']} />
                <Text category="s1" style={{ marginTop: 10, fontWeight: '700' }}>
                  No Active Trouble Codes
                </Text>
                <Text category="c2" appearance="hint" style={{ marginTop: 4, textAlign: 'center' }}>
                  Connect your OBD-II adapter and tap Scan All Modules to check Powertrain and
                  vehicle-specific ECUs.
                </Text>
              </Layout>
            ) : (
              dtcs.map((dtc, idx) => (
                <Layout key={`${dtc.code}-${dtc.ftb || ''}-${idx}`} level="1" style={styles.dtcCard}>
                  <View style={styles.rowBetween}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <AlertTriangle size={18} color={theme['color-danger-500']} />
                      <Text category="h6" status="danger" style={{ fontWeight: '800' }}>
                        {dtc.code}
                        {dtc.ftb ? `:${dtc.ftb}` : ''}
                      </Text>
                    </View>
                    <View style={[styles.badge, { backgroundColor: theme['background-basic-color-2'] }]}>
                      <Text category="c2" appearance="hint">
                        {dtc.bus || 'AUTO'}
                        {dtc.statusByte !== undefined
                          ? ` • 0x${dtc.statusByte.toString(16).toUpperCase().padStart(2, '0')}`
                          : ''}
                      </Text>
                    </View>
                  </View>

                  {dtc.statusFlags && dtc.statusFlags.length > 0 ? (
                    <View style={[styles.chipWrap, { marginTop: 6 }]}>
                      {dtc.statusFlags.map((flag) => (
                        <View
                          key={flag}
                          style={[
                            styles.statusFlagChip,
                            {
                              backgroundColor:
                                flag === 'Active' || flag === 'MIL On'
                                  ? theme['color-danger-100']
                                  : flag === 'Confirmed'
                                    ? theme['color-warning-100']
                                    : theme['background-basic-color-2'],
                            },
                          ]}
                        >
                          <Text
                            category="c2"
                            style={{
                              fontWeight: '700',
                              fontSize: 10,
                              color:
                                flag === 'Active' || flag === 'MIL On'
                                  ? theme['color-danger-700']
                                  : flag === 'Confirmed'
                                    ? theme['color-warning-700']
                                    : theme['text-hint-color'],
                            }}
                          >
                            {flag}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  {dtc.moduleName ? (
                    <Text category="c2" appearance="hint" style={{ marginTop: 6 }}>
                      Module: {dtc.moduleName}
                    </Text>
                  ) : null}

                  <Text category="p2" style={{ marginTop: 6 }}>
                    {dtc.description || 'OBD-II Diagnostic Trouble Code'}
                  </Text>

                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                    <Button
                      size="tiny"
                      style={{ flex: 1 }}
                      accessoryLeft={<Sparkles size={13} color="white" />}
                      onPress={() => handleAskAiAboutDtc(dtc)}
                    >
                      Ask AI Mechanic
                    </Button>
                    <Button
                      size="tiny"
                      appearance="outline"
                      status="warning"
                      style={{ flex: 1 }}
                      onPress={() => handleLogDtcAsIssue(dtc)}
                    >
                      Save to Issues
                    </Button>
                  </View>
                </Layout>
              ))
            )}

            {/* Collapsible Raw OBD Adapter Log */}
            <Layout level="1" style={styles.card}>
              <TouchableOpacity
                style={styles.rowBetween}
                onPress={() => {
                  setRawLog(obdClient.getRawLog());
                  setShowRawLog((v) => !v);
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Terminal size={16} color={theme['text-hint-color']} />
                  <Text category="s2" style={{ fontWeight: '700' }}>
                    Raw Adapter Log ({rawLog.length})
                  </Text>
                </View>
                {showRawLog ? (
                  <ChevronUp size={18} color={theme['text-hint-color']} />
                ) : (
                  <ChevronDown size={18} color={theme['text-hint-color']} />
                )}
              </TouchableOpacity>

              {showRawLog ? (
                <View style={{ marginTop: 10 }}>
                  {rawLog.length === 0 ? (
                    <Text category="c2" appearance="hint">
                      No commands logged yet. Connect and scan to inspect raw TX/RX frames.
                    </Text>
                  ) : (
                    <View style={styles.rawLogBox}>
                      {rawLog.slice(-30).map((entry, idx) => (
                        <Text key={`${entry.timestamp}-${idx}`} style={styles.rawLogLine}>
                          &gt; {entry.tx} {'\n'}  {entry.rx || '(empty)'}
                        </Text>
                      ))}
                    </View>
                  )}
                </View>
              ) : null}
            </Layout>
          </View>
        ) : null}

        {/* SECTION 3: RECORDED OBD SESSIONS */}
        {section === 'sessions' ? (
          <View>
            {(vehicle.obdSessions || []).length === 0 ? (
              <Layout level="1" style={[styles.card, { alignItems: 'center', paddingVertical: 28 }]}>
                <Activity size={36} color={theme['text-hint-color']} />
                <Text category="s1" style={{ marginTop: 10, fontWeight: '700' }}>
                  No Recorded OBD Sessions
                </Text>
                <Text category="c2" appearance="hint" style={{ marginTop: 4, textAlign: 'center' }}>
                  Start Record Trip under Live & Fuel while connected to log sensor telemetry and
                  fuel usage.
                </Text>
              </Layout>
            ) : (
              (vehicle.obdSessions || []).map((sess) => (
                <Layout key={sess.id} level="1" style={styles.card}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text category="s1" style={{ fontWeight: '700' }}>
                        {new Date(sess.startedAt).toLocaleString()}
                      </Text>
                      <Text category="c2" appearance="hint">
                        {sess.adapterName} • {sess.samples.length} samples •{' '}
                        {(sess.events || []).length} events • {sess.trip.durationSec}s
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <TouchableOpacity onPress={() => handleExportSessionCsv(sess)}>
                        <Download size={18} color={theme['color-primary-500']} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleDeleteSession(sess.id)}>
                        <Trash2 size={18} color={theme['color-danger-500']} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <Divider style={{ marginVertical: 10 }} />

                  <View style={styles.sessionStatsRow}>
                    <View>
                      <Text category="c2" appearance="hint">
                        Distance
                      </Text>
                      <Text category="s2" style={{ fontWeight: '700' }}>
                        {formatDistance(sess.trip.distanceKm, units, 2)} {distUnit}
                      </Text>
                    </View>
                    <View>
                      <Text category="c2" appearance="hint">
                        Fuel Used
                      </Text>
                      <Text category="s2" style={{ fontWeight: '700' }}>
                        {litersToDisplay(sess.trip.fuelUsedL, units).toFixed(2)} {volUnit}
                      </Text>
                    </View>
                    <View>
                      <Text category="c2" appearance="hint">
                        Avg Economy
                      </Text>
                      <Text category="s2" style={{ fontWeight: '700' }}>
                        {formatEfficiency(sess.trip.avgConsumptionLPer100km, units)} {effUnit}
                      </Text>
                    </View>
                  </View>

                  {sess.events && sess.events.length > 0 ? (
                    <View style={{ marginTop: 10, gap: 4 }}>
                      {sess.events.slice(0, 3).map((ev) => (
                        <Text key={ev.id} category="c2" appearance="hint" numberOfLines={1}>
                          • [{ev.tag}] {ev.note}
                        </Text>
                      ))}
                    </View>
                  ) : null}
                </Layout>
              ))
            )}
          </View>
        ) : null}
      </ScrollView>

      {/* Add Custom Hex PID Modal */}
      <Modal
        visible={customPidModalVisible}
        backdropStyle={styles.backdrop}
        onBackdropPress={() => setCustomPidModalVisible(false)}
        style={{ width: '92%' }}
      >
        <Card disabled={true} style={{ borderRadius: 16 }}>
          <View style={styles.rowBetween}>
            <Text category="h6">Add Custom OBD PID</Text>
            <TouchableOpacity onPress={() => setCustomPidModalVisible(false)}>
              <X size={20} color={theme['text-basic-color']} />
            </TouchableOpacity>
          </View>
          <ScrollView style={{ maxHeight: 420, marginTop: 12 }} showsVerticalScrollIndicator={false}>
            <Input
              label="Sensor Label *"
              placeholder="e.g. Turbo Boost"
              value={newPidLabel}
              onChangeText={setNewPidLabel}
              style={{ marginBottom: 10 }}
            />
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
              <Input
                label="Hex Command *"
                placeholder="e.g. 22033E"
                autoCapitalize="characters"
                value={newPidCmd}
                onChangeText={setNewPidCmd}
                style={{ flex: 1 }}
              />
              <Input
                label="Resp Prefix (auto)"
                placeholder="e.g. 62033E"
                autoCapitalize="characters"
                value={newPidPrefix}
                onChangeText={setNewPidPrefix}
                style={{ flex: 1 }}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
              <Input
                label="TX Header"
                placeholder="7E0"
                autoCapitalize="characters"
                value={newPidTx}
                onChangeText={setNewPidTx}
                style={{ flex: 1 }}
              />
              <Input
                label="RX Filter"
                placeholder="7E8"
                autoCapitalize="characters"
                value={newPidRx}
                onChangeText={setNewPidRx}
                style={{ flex: 1 }}
              />
            </View>
            <SimpleSelect
              label="CAN Bus"
              value={newPidBus}
              options={BUS_OPTIONS}
              onSelect={(v) => setNewPidBus(v as CanBusType)}
            />
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
              <Input
                label="Unit"
                placeholder="kPa / % / °C"
                value={newPidUnit}
                onChangeText={setNewPidUnit}
                style={{ flex: 1 }}
              />
              <Input
                label="Scale"
                keyboardType="decimal-pad"
                value={newPidScale}
                onChangeText={setNewPidScale}
                style={{ flex: 1 }}
              />
              <Input
                label="Offset"
                keyboardType="numbers-and-punctuation"
                value={newPidOffset}
                onChangeText={setNewPidOffset}
                style={{ flex: 1 }}
              />
            </View>
          </ScrollView>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 10 }}>
            <Button appearance="ghost" onPress={() => setCustomPidModalVisible(false)}>
              Cancel
            </Button>
            <Button onPress={handleAddCustomPid}>Add PID</Button>
          </View>
        </Card>
      </Modal>
    </Layout>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  content: { padding: 18, paddingBottom: 120 },
  card: {
    padding: 16,
    borderRadius: 18,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  transportRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  transportBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  warnBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
  },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
  },
  connectedSummary: {
    padding: 12,
    borderRadius: 12,
    marginTop: 8,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  segmentBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 12,
  },
  gaugeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  gaugeBox: {
    width: '48%',
    padding: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pidChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
  },
  eventRow: {
    padding: 10,
    borderRadius: 10,
  },
  dtcCard: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusFlagChip: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  rawLogBox: {
    backgroundColor: '#111827',
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  rawLogLine: {
    color: '#A7F3D0',
    fontSize: 11,
    fontFamily: 'monospace',
  },
  sessionStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.55)' },
});
