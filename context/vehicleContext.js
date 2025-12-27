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

  const addVehicle = (vehicle) => {
    setVehicles(prev => [...prev, { ...vehicle, customServices: [], chatHistory: [] }]);
  };

  const updateVehicle = (id, updates) => {
    setVehicles(prev => prev.map(v => v.id === id ? { ...v, ...updates } : v));
  };

  const deleteVehicle = (id) => {
    setVehicles(prev => prev.filter(v => v.id !== id));
  };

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
                  customIntervals: {
                      ...(v.customIntervals || {}),
                      [type]: newInterval
                  }
              };
          }
          return v;
      }));
  };

  const addCustomService = (vehicleId, serviceName, interval) => {
    setVehicles(prev => prev.map(v => {
      if (v.id === vehicleId) {
        const newService = { 
            label: serviceName, 
            key: serviceName.toLowerCase().replace(/\s+/g, '_'), 
            interval: parseInt(interval) || 0
        };
        const updatedCustomServices = [...(v.customServices || []), newService];
        
        const updatedIntervals = {
            ...(v.customIntervals || {}),
            [newService.key]: newService.interval
        };

        return {
          ...v,
          customServices: updatedCustomServices,
          customIntervals: updatedIntervals
        };
      }
      return v;
    }));
  };

  const addChatMessage = (vehicleId, message) => {
    setVehicles(prev => prev.map(v => {
      if (v.id === vehicleId) {
        return {
          ...v,
          chatHistory: [...(v.chatHistory || []), message]
        };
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
        addChatMessage
    }}>
      {children}
    </VehicleContext.Provider>
  );
};