import React, { useEffect } from 'react';
import { StatusBar } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import * as eva from '@eva-design/eva';
import { ApplicationProvider } from '@ui-kitten/components';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { VehicleProvider, useVehicles } from './context/vehicleContext';
import { SettingsProvider, useSettings } from './context/settingsContext';
import AppNavigation from './src/navigation';
import {
  configureNotificationHandler,
  syncMaintenanceNotifications,
} from './src/services/notifications';

configureNotificationHandler();

const RootApp = () => {
  const { isDarkMode, notificationsEnabled } = useSettings();
  const { vehicles, isLoaded } = useVehicles();

  useEffect(() => {
    if (!isLoaded) return;
    syncMaintenanceNotifications(vehicles, notificationsEnabled);
  }, [vehicles, isLoaded, notificationsEnabled]);

  return (
    <ApplicationProvider {...eva} theme={isDarkMode ? eva.dark : eva.light}>
      <SafeAreaProvider>
        <NavigationContainer>
          <StatusBar
            barStyle={isDarkMode ? 'light-content' : 'dark-content'}
            backgroundColor={isDarkMode ? '#000000' : '#ffffff'}
          />
          <AppNavigation />
        </NavigationContainer>
      </SafeAreaProvider>
    </ApplicationProvider>
  );
};

export default function App() {
  return (
    <SettingsProvider>
      <VehicleProvider>
        <RootApp />
      </VehicleProvider>
    </SettingsProvider>
  );
}
