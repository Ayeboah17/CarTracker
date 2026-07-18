import React, { createContext, useState, useEffect, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const VehicleContext = createContext();

export const useVehicles = () => useContext(VehicleContext);

export const VehicleProvider = ({ children }) => {
  const [vehicles, setVehicles] = useState([]);

  useEffect(() => {
    AsyncStorage.getItem('vehicles').then(data => {
      if (data) setVehicles(JSON.parse(data));
    });
  }, []);

  useEffect(() => {
    AsyncStorage.setItem('vehicles', JSON.stringify(vehicles));
  }, [vehicles]);

  // --- Fuel Calculation Helper ---
  const calculateEfficiency = (logs, currentMileage) => {
     if (!logs || logs.length === 0) return 0;
     
     // Sort by mileage asc
     const sorted = [...logs].sort((a, b) => a.mileage - b.mileage);
     
     let totalVol = 0;
     // Standard log-to-log volume (ignoring the first initial fill-up volume)
     for (let i = 1; i < sorted.length; i++) {
         totalVol += sorted[i].volume;
     }

     // If there is only 1 log, we use its volume directly as a rough approximation
     if (sorted.length === 1) {
         totalVol = sorted[0].volume;
     }

     // Total distance is based on current mileage minus the very first log's mileage
     const firstLogMileage = sorted[0].mileage;
     const distance = Math.max(currentMileage - firstLogMileage, 0);

     // L/100km
     if (distance > 0 && totalVol > 0) {
         return (totalVol / distance) * 100;
     }
     
     return 0;
  };

  // --- Core CRUD ---

  const addVehicle = (vehicle) => {
    setVehicles(prev => [...prev, { 
      ...vehicle, 
      customServices: vehicle.customServices || [], 
      chatHistory: vehicle.chatHistory || [],
      fuelLogs: vehicle.fuelLogs || [],
      fuelEfficiency: vehicle.fuelEfficiency || 0,
      logs: vehicle.logs || [],
      issueLogs: vehicle.issueLogs || [],
      commonIssues: vehicle.commonIssues || [],
      featureTutorials: vehicle.featureTutorials || {},
      serviceStatus: vehicle.serviceStatus || {},
      customIntervals: vehicle.customIntervals || {},
      notes: vehicle.notes || '',
    }]);
  };

  const updateVehicle = (id, updates) => {
    setVehicles(prev => prev.map(v => {
      if (v.id === id) {
        const updatedVehicle = { ...v, ...updates };
        
        // Recalculate fuel efficiency if logs or mileage data changed
        if (updatedVehicle.fuelLogs && updatedVehicle.fuelLogs.length > 0) {
            updatedVehicle.fuelEfficiency = calculateEfficiency(
                updatedVehicle.fuelLogs, 
                updatedVehicle.mileage
            );
        }
        
        return updatedVehicle;
      }
      return v;
    }));
  };

  const deleteVehicle = (id) => {
    setVehicles(prev => prev.filter(v => v.id !== id));
  };

  // --- Services & Issues ---

  const addServiceLog = (vehicleId, log) => {
    setVehicles(prev => prev.map(v => {
      if (v.id === vehicleId) {
        const currentLastMileage = v.serviceStatus?.[log.type] || 0;
        const newServiceStatus = { 
          ...(v.serviceStatus || {}),
          [log.type]: Math.max(currentLastMileage, log.mileage)
        };

        return { 
          ...v, 
          mileage: Math.max(v.mileage, log.mileage),
          logs: [log, ...(v.logs || [])],
          serviceStatus: newServiceStatus
        };
      }
      return v;
    }));
  };

  const deleteServiceLog = (vehicleId, logId) => {
    setVehicles(prev => prev.map(v => {
      if (v.id === vehicleId) {
        const updatedLogs = v.logs.filter(log => log.id !== logId);
        
        // Recalculate Service Status
        const newServiceStatus = {};
        updatedLogs.forEach(log => {
            const currentMax = newServiceStatus[log.type] || 0;
            if (log.mileage > currentMax) {
                newServiceStatus[log.type] = log.mileage;
            }
        });

        return {
          ...v,
          logs: updatedLogs,
          serviceStatus: newServiceStatus
        };
      }
      return v;
    }));
  };

  const addIssueLog = (vehicleId, log) => {
    setVehicles(prev => prev.map(v => {
        if (v.id === vehicleId) {
            return {
                ...v,
                mileage: Math.max(v.mileage, log.mileage),
                issueLogs: [log, ...(v.issueLogs || [])]
            };
        }
        return v;
    }));
  };

  const deleteIssueLog = (vehicleId, logId) => {
      setVehicles(prev => prev.map(v => {
          if (v.id === vehicleId) {
              return {
                  ...v,
                  issueLogs: (v.issueLogs || []).filter(l => l.id !== logId)
              };
          }
          return v;
      }));
  };

  const updateServiceInterval = (vehicleId, type, newInterval) => {
      setVehicles(prev => prev.map(v => {
          if (v.id === vehicleId) {
              return {
                  ...v,
                  customIntervals: { ...(v.customIntervals || {}), [type]: newInterval }
              };
          }
          return v;
      }));
  };

  const addCustomService = (vehicleId, serviceName, interval, type = 'km') => {
    setVehicles(prev => prev.map(v => {
      if (v.id === vehicleId) {
        const newService = { 
            label: serviceName, 
            key: serviceName.toLowerCase().replace(/\s+/g, '_'), 
            interval: parseInt(interval) || 0,
            type: type // Supports 'km' or 'months'
        };
        return {
          ...v,
          customServices: [...(v.customServices || []), newService],
          customIntervals: { ...(v.customIntervals || {}), [newService.key]: newService.interval }
        };
      }
      return v;
    }));
  };

  const deleteCustomService = (vehicleId, serviceKey) => {
    setVehicles(prev => prev.map(v => {
        if (v.id === vehicleId) {
            // Remove the service from customServices array
            const newCustomServices = (v.customServices || []).filter(s => s.key !== serviceKey);
            
            // Remove the corresponding interval from customIntervals object
            const newCustomIntervals = { ...v.customIntervals };
            delete newCustomIntervals[serviceKey];
            
            return {
                ...v,
                customServices: newCustomServices,
                customIntervals: newCustomIntervals
            };
        }
        return v;
    }));
  };

  const addChatMessage = (vehicleId, message) => {
    setVehicles(prev => prev.map(v => {
      if (v.id === vehicleId) {
        return { ...v, chatHistory: [...(v.chatHistory || []), message] };
      }
      return v;
    }));
  };

  // --- Fuel ---

  const addFuelLog = (vehicleId, log) => {
      setVehicles(prev => prev.map(v => {
          if (v.id === vehicleId) {
              const newLogs = [log, ...(v.fuelLogs || [])];
              const newMileage = Math.max(v.mileage || 0, log.mileage);
              const efficiency = calculateEfficiency(newLogs, newMileage);
              
              return {
                  ...v,
                  mileage: newMileage,
                  fuelLogs: newLogs,
                  fuelEfficiency: efficiency
              };
          }
          return v;
      }));
  };

  const deleteFuelLog = (vehicleId, logId) => {
      setVehicles(prev => prev.map(v => {
          if (v.id === vehicleId) {
              const newLogs = (v.fuelLogs || []).filter(l => l.id !== logId);
              const efficiency = calculateEfficiency(newLogs, v.mileage);
              return { ...v, fuelLogs: newLogs, fuelEfficiency: efficiency };
          }
          return v;
      }));
  };




  return (
    <VehicleContext.Provider value={{ 
        vehicles, 
        addVehicle, 
        updateVehicle, 
        deleteVehicle, 
        addServiceLog, 
        deleteServiceLog, 
        addIssueLog, 
        deleteIssueLog, 
        updateServiceInterval,
        addCustomService,
        deleteCustomService,
        addChatMessage,
        addFuelLog,
        deleteFuelLog
    }}>
      {children}
    </VehicleContext.Provider>
  );
};