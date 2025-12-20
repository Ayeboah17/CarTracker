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
    setVehicles(prev => [...prev, vehicle]);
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
        // Update service status: take the max mileage between current status and new log
        const currentLastMileage = v.serviceStatus?.[log.type] || 0;
        const newServiceStatus = { 
          ...(v.serviceStatus || {}),
          [log.type]: Math.max(currentLastMileage, log.mileage)
        };

        return { 
          ...v, 
          mileage: Math.max(v.mileage, log.mileage),
          logs: [log, ...v.logs],
          serviceStatus: newServiceStatus
        };
      }
      return v;
    }));
  };

  const deleteServiceLog = (vehicleId, logId) => {
    setVehicles(prev => prev.map(v => {
      if (v.id === vehicleId) {
        // 1. Remove the log
        const updatedLogs = v.logs.filter(log => log.id !== logId);
        
        // 2. Recalculate Service Status from scratch based on remaining logs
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

  return (
    <VehicleContext.Provider value={{ vehicles, addVehicle, updateVehicle, deleteVehicle, addServiceLog, deleteServiceLog }}>
      {children}
    </VehicleContext.Provider>
  );
};