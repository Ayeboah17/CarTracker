import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ChatMessage,
  FuelLog,
  GloveboxSpecs,
  IssueLog,
  LatestObdTelemetry,
  ObdDtcRecord,
  ObdSession,
  ServiceIntervalConfig,
  ServiceLog,
  Vehicle,
} from '@/src/types/vehicle';
import { calculateCanonicalEfficiency } from '@/src/utils/units';

export interface VehicleContextValue {
  vehicles: Vehicle[];
  isLoaded: boolean;
  addVehicle: (vehicle: Partial<Vehicle> & { id: string; make: string; model: string }) => void;
  updateVehicle: (id: string, updates: Partial<Vehicle>) => void;
  deleteVehicle: (id: string) => void;
  replaceAllVehicles: (newVehicles: Vehicle[]) => void;
  addServiceLog: (vehicleId: string, log: ServiceLog) => void;
  deleteServiceLog: (vehicleId: string, logId: string) => void;
  addIssueLog: (vehicleId: string, log: IssueLog) => void;
  deleteIssueLog: (vehicleId: string, logId: string) => void;
  updateServiceInterval: (
    vehicleId: string,
    type: string,
    newInterval: ServiceIntervalConfig | number,
  ) => void;
  addCustomService: (
    vehicleId: string,
    serviceName: string,
    interval: number | string,
    type?: 'km' | 'months',
  ) => void;
  deleteCustomService: (vehicleId: string, serviceKey: string) => void;
  addChatMessage: (vehicleId: string, message: ChatMessage) => void;
  clearChatHistory: (vehicleId: string) => void;
  addFuelLog: (vehicleId: string, log: FuelLog) => void;
  deleteFuelLog: (vehicleId: string, logId: string) => void;
  updateGlovebox: (vehicleId: string, glovebox: GloveboxSpecs) => void;
  addObdSession: (vehicleId: string, session: ObdSession) => void;
  upsertObdSession: (vehicleId: string, session: ObdSession) => void;
  deleteObdSession: (vehicleId: string, sessionId: string) => void;
  setActiveDtcs: (vehicleId: string, dtcs: ObdDtcRecord[]) => void;
  syncOdometerFromObd: (vehicleId: string, odometerKm: number) => void;
  syncLiveObdToVehicle: (
    vehicleId: string,
    payload: {
      latestTelemetry?: LatestObdTelemetry;
      ecuVin?: string;
      ecuOdometerKm?: number;
      tripDistanceDeltaKm?: number;
      obdTripAvgLPer100km?: number;
      activeSession?: ObdSession;
    },
  ) => void;
}

const VehicleContext = createContext<VehicleContextValue>({
  vehicles: [],
  isLoaded: false,
  addVehicle: () => {},
  updateVehicle: () => {},
  deleteVehicle: () => {},
  replaceAllVehicles: () => {},
  addServiceLog: () => {},
  deleteServiceLog: () => {},
  addIssueLog: () => {},
  deleteIssueLog: () => {},
  updateServiceInterval: () => {},
  addCustomService: () => {},
  deleteCustomService: () => {},
  addChatMessage: () => {},
  clearChatHistory: () => {},
  addFuelLog: () => {},
  deleteFuelLog: () => {},
  updateGlovebox: () => {},
  addObdSession: () => {},
  upsertObdSession: () => {},
  deleteObdSession: () => {},
  setActiveDtcs: () => {},
  syncOdometerFromObd: () => {},
  syncLiveObdToVehicle: () => {},
});

export const useVehicles = (): VehicleContextValue => useContext(VehicleContext);

function normalizeVehicle(raw: Partial<Vehicle> & { id: string; make: string; model: string }): Vehicle {
  const fuelLogs = (raw.fuelLogs || []).map((log) => ({
    ...log,
    isFullTank: log.isFullTank !== false,
    pricePerUnit:
      Number.isFinite(log.pricePerUnit) && log.pricePerUnit > 0
        ? log.pricePerUnit
        : log.volume > 0
          ? log.cost / log.volume
          : 0,
  }));

  const mileage = Number.isFinite(raw.mileage) ? (raw.mileage as number) : 0;
  const computedEfficiency =
    fuelLogs.length > 0
      ? calculateCanonicalEfficiency(fuelLogs, mileage)
      : raw.fuelEfficiency || 0;

  return {
    id: raw.id,
    year: raw.year || '',
    make: raw.make,
    model: raw.model,
    trim: raw.trim || '',
    engine: raw.engine || '',
    features: raw.features || [],
    vin: raw.vin || '',
    licensePlate: raw.licensePlate || '',
    fuelType: raw.fuelType || 'gasoline',
    displacementL: raw.displacementL,
    mileage,
    fuelTankSize: Number.isFinite(raw.fuelTankSize) && (raw.fuelTankSize as number) > 0
      ? (raw.fuelTankSize as number)
      : 55,
    image:
      raw.image ||
      'https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?auto=format&fit=crop&w=800&q=80',
    logs: raw.logs || [],
    serviceStatus: raw.serviceStatus || {},
    customIntervals: raw.customIntervals || {},
    customServices: raw.customServices || [],
    commonIssues: raw.commonIssues || [],
    featureTutorials: raw.featureTutorials || {},
    issueLogs: raw.issueLogs || [],
    chatHistory: raw.chatHistory || [],
    fuelLogs,
    fuelEfficiency: computedEfficiency,
    savedGuides: raw.savedGuides || [],
    glovebox: raw.glovebox || {},
    obdProfileId: raw.obdProfileId,
    obdSessions: raw.obdSessions || [],
    activeDtcs: raw.activeDtcs || [],
    latestObdTelemetry: raw.latestObdTelemetry,
    selectedObdPids: raw.selectedObdPids,
    customObdPids: raw.customObdPids || [],
    notes: raw.notes || '',
    storageUnitVersion: 2,
  };
}

export const VehicleProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem('vehicles')
      .then((data) => {
        if (!mounted) return;
        if (data) {
          try {
            const parsed = JSON.parse(data);
            if (Array.isArray(parsed)) {
              setVehicles(
                parsed
                  .filter((v) => v && v.id && v.make && v.model)
                  .map((v) => normalizeVehicle(v)),
              );
            }
          } catch (e) {
            console.error('Failed to parse stored vehicles:', e);
          }
        }
      })
      .catch((e) => {
        console.error('Failed to load vehicles from AsyncStorage:', e);
      })
      .finally(() => {
        if (mounted) setIsLoaded(true);
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Only persist AFTER initial AsyncStorage load finishes so we never overwrite saved data with []
  useEffect(() => {
    if (!isLoaded) return;
    AsyncStorage.setItem('vehicles', JSON.stringify(vehicles)).catch((e) => {
      console.error('Failed to persist vehicles:', e);
    });
  }, [vehicles, isLoaded]);

  // --- Core CRUD ---

  const addVehicle = (vehicle: Partial<Vehicle> & { id: string; make: string; model: string }) => {
    setVehicles((prev) => [...prev, normalizeVehicle(vehicle)]);
  };

  const updateVehicle = (id: string, updates: Partial<Vehicle>) => {
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id !== id) return v;
        const updatedVehicle: Vehicle = { ...v, ...updates };
        if (updatedVehicle.fuelLogs && updatedVehicle.fuelLogs.length > 0) {
          updatedVehicle.fuelEfficiency = calculateCanonicalEfficiency(
            updatedVehicle.fuelLogs,
            updatedVehicle.mileage,
          );
        } else if (updates.fuelLogs && updates.fuelLogs.length === 0) {
          updatedVehicle.fuelEfficiency = 0;
        }
        return updatedVehicle;
      }),
    );
  };

  const deleteVehicle = (id: string) => {
    setVehicles((prev) => prev.filter((v) => v.id !== id));
  };

  const replaceAllVehicles = (newVehicles: Vehicle[]) => {
    setVehicles(newVehicles.map((v) => normalizeVehicle(v)));
  };

  // --- Services & Issues ---

  const addServiceLog = (vehicleId: string, log: ServiceLog) => {
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id !== vehicleId) return v;
        const currentLastMileage = v.serviceStatus?.[log.type] || 0;
        const newServiceStatus = {
          ...(v.serviceStatus || {}),
          [log.type]: Math.max(currentLastMileage, log.mileage),
        };

        return {
          ...v,
          mileage: Math.max(v.mileage, log.mileage),
          logs: [log, ...(v.logs || [])],
          serviceStatus: newServiceStatus,
        };
      }),
    );
  };

  const deleteServiceLog = (vehicleId: string, logId: string) => {
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id !== vehicleId) return v;
        const updatedLogs = (v.logs || []).filter((log) => log.id !== logId);
        const newServiceStatus: Record<string, number> = {};
        updatedLogs.forEach((log) => {
          const currentMax = newServiceStatus[log.type] || 0;
          if (log.mileage > currentMax) {
            newServiceStatus[log.type] = log.mileage;
          }
        });

        return {
          ...v,
          logs: updatedLogs,
          serviceStatus: newServiceStatus,
        };
      }),
    );
  };

  const addIssueLog = (vehicleId: string, log: IssueLog) => {
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id !== vehicleId) return v;
        return {
          ...v,
          mileage: Math.max(v.mileage, log.mileage),
          issueLogs: [log, ...(v.issueLogs || [])],
        };
      }),
    );
  };

  const deleteIssueLog = (vehicleId: string, logId: string) => {
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id !== vehicleId) return v;
        return {
          ...v,
          issueLogs: (v.issueLogs || []).filter((l) => l.id !== logId),
        };
      }),
    );
  };

  const updateServiceInterval = (
    vehicleId: string,
    type: string,
    newInterval: ServiceIntervalConfig | number,
  ) => {
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id !== vehicleId) return v;
        return {
          ...v,
          customIntervals: { ...(v.customIntervals || {}), [type]: newInterval },
        };
      }),
    );
  };

  const addCustomService = (
    vehicleId: string,
    serviceName: string,
    interval: number | string,
    type: 'km' | 'months' = 'km',
  ) => {
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id !== vehicleId) return v;
        const parsedInterval = typeof interval === 'number' ? interval : parseInt(interval, 10) || 0;
        const key = serviceName.toLowerCase().trim().replace(/\s+/g, '_');
        const newService = {
          label: serviceName.trim(),
          key,
          interval: parsedInterval,
          type,
        };
        return {
          ...v,
          customServices: [...(v.customServices || []), newService],
          customIntervals: {
            ...(v.customIntervals || {}),
            [key]:
              type === 'months'
                ? { km: null, months: parsedInterval || null }
                : { km: parsedInterval || null, months: null },
          },
        };
      }),
    );
  };

  const deleteCustomService = (vehicleId: string, serviceKey: string) => {
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id !== vehicleId) return v;
        const newCustomServices = (v.customServices || []).filter((s) => s.key !== serviceKey);
        const newCustomIntervals = { ...(v.customIntervals || {}) };
        delete newCustomIntervals[serviceKey];

        return {
          ...v,
          customServices: newCustomServices,
          customIntervals: newCustomIntervals,
        };
      }),
    );
  };

  const addChatMessage = (vehicleId: string, message: ChatMessage) => {
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id !== vehicleId) return v;
        return { ...v, chatHistory: [...(v.chatHistory || []), message] };
      }),
    );
  };

  const clearChatHistory = (vehicleId: string) => {
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id !== vehicleId) return v;
        return { ...v, chatHistory: [] };
      }),
    );
  };

  // --- Fuel ---

  const addFuelLog = (vehicleId: string, log: FuelLog) => {
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id !== vehicleId) return v;
        const newLogs = [log, ...(v.fuelLogs || [])];
        const newMileage = Math.max(v.mileage || 0, log.mileage);
        const efficiency = calculateCanonicalEfficiency(newLogs, newMileage);

        return {
          ...v,
          mileage: newMileage,
          fuelLogs: newLogs,
          fuelEfficiency: efficiency,
        };
      }),
    );
  };

  const deleteFuelLog = (vehicleId: string, logId: string) => {
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id !== vehicleId) return v;
        const newLogs = (v.fuelLogs || []).filter((l) => l.id !== logId);
        const efficiency = calculateCanonicalEfficiency(newLogs, v.mileage);
        return { ...v, fuelLogs: newLogs, fuelEfficiency: efficiency };
      }),
    );
  };

  // --- Glovebox & OBD ---

  const updateGlovebox = (vehicleId: string, glovebox: GloveboxSpecs) => {
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id !== vehicleId) return v;
        return { ...v, glovebox: { ...(v.glovebox || {}), ...glovebox } };
      }),
    );
  };

  const addObdSession = (vehicleId: string, session: ObdSession) => {
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id !== vehicleId) return v;
        const filtered = (v.obdSessions || []).filter((s) => s.id !== session.id);
        const nextSessions = [session, ...filtered].slice(0, 50);
        const shouldUseObdEff =
          (v.fuelLogs || []).length < 2 && session.trip.avgConsumptionLPer100km > 0;
        return {
          ...v,
          vin: v.vin || session.ecuVin || '',
          obdSessions: nextSessions,
          activeDtcs: session.dtcs.length > 0 ? session.dtcs : v.activeDtcs,
          fuelEfficiency: shouldUseObdEff
            ? session.trip.avgConsumptionLPer100km
            : v.fuelEfficiency,
        };
      }),
    );
  };

  const upsertObdSession = (vehicleId: string, session: ObdSession) => {
    addObdSession(vehicleId, session);
  };

  const deleteObdSession = (vehicleId: string, sessionId: string) => {
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id !== vehicleId) return v;
        return {
          ...v,
          obdSessions: (v.obdSessions || []).filter((s) => s.id !== sessionId),
        };
      }),
    );
  };

  const setActiveDtcs = (vehicleId: string, dtcs: ObdDtcRecord[]) => {
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id !== vehicleId) return v;
        return { ...v, activeDtcs: dtcs };
      }),
    );
  };

  const syncOdometerFromObd = (vehicleId: string, odometerKm: number) => {
    if (!Number.isFinite(odometerKm) || odometerKm <= 0) return;
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id !== vehicleId) return v;
        const rounded = Math.round(odometerKm);
        const nextMileage = Math.max(v.mileage, rounded);
        const efficiency =
          v.fuelLogs.length > 0 ? calculateCanonicalEfficiency(v.fuelLogs, nextMileage) : v.fuelEfficiency;
        return { ...v, mileage: nextMileage, fuelEfficiency: efficiency };
      }),
    );
  };

  const syncLiveObdToVehicle = (
    vehicleId: string,
    payload: {
      latestTelemetry?: LatestObdTelemetry;
      ecuVin?: string;
      ecuOdometerKm?: number;
      tripDistanceDeltaKm?: number;
      obdTripAvgLPer100km?: number;
      activeSession?: ObdSession;
    },
  ) => {
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id !== vehicleId) return v;

        let nextMileage = v.mileage;
        if (payload.ecuOdometerKm && payload.ecuOdometerKm > nextMileage) {
          nextMileage = Math.round(payload.ecuOdometerKm);
        } else if (payload.tripDistanceDeltaKm && payload.tripDistanceDeltaKm > 0) {
          nextMileage = Math.round((nextMileage + payload.tripDistanceDeltaKm) * 100) / 100;
        }

        let nextFuelEff = v.fuelEfficiency;
        if (
          (v.fuelLogs || []).length < 2 &&
          payload.obdTripAvgLPer100km &&
          payload.obdTripAvgLPer100km > 0
        ) {
          nextFuelEff = payload.obdTripAvgLPer100km;
        }

        let nextSessions = v.obdSessions || [];
        if (payload.activeSession) {
          const filtered = nextSessions.filter((s) => s.id !== payload.activeSession!.id);
          nextSessions = [payload.activeSession, ...filtered].slice(0, 50);
        }

        return {
          ...v,
          vin: v.vin || payload.ecuVin || '',
          mileage: nextMileage,
          fuelEfficiency: nextFuelEff,
          latestObdTelemetry: payload.latestTelemetry ?? v.latestObdTelemetry,
          obdSessions: nextSessions,
        };
      }),
    );
  };

  return (
    <VehicleContext.Provider
      value={{
        vehicles,
        isLoaded,
        addVehicle,
        updateVehicle,
        deleteVehicle,
        replaceAllVehicles,
        addServiceLog,
        deleteServiceLog,
        addIssueLog,
        deleteIssueLog,
        updateServiceInterval,
        addCustomService,
        deleteCustomService,
        addChatMessage,
        clearChatHistory,
        addFuelLog,
        deleteFuelLog,
        updateGlovebox,
        addObdSession,
        upsertObdSession,
        deleteObdSession,
        setActiveDtcs,
        syncOdometerFromObd,
        syncLiveObdToVehicle,
      }}
    >
      {children}
    </VehicleContext.Provider>
  );
};
