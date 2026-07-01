import React from 'react';
import { StatusBar, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import * as eva from '@eva-design/eva';
import { ApplicationProvider, IconRegistry } from '@ui-kitten/components'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { VehicleProvider } from './context/vehicleContext';
import { SettingsProvider, useSettings } from './context/settingsContext'
import AppNavigation from './src/navigation';
// Separate component to consume SettingsContext for UI Kitten Theme
const RootApp = () => {
  const { isDarkMode } = useSettings();
  
  return (
    <>
      <ApplicationProvider {...eva} theme={isDarkMode ? eva.dark : eva.light}>
        <SafeAreaProvider>

          <NavigationContainer>
            <StatusBar 
              barStyle={isDarkMode ? "light-content" : "dark-content"} 
              backgroundColor={isDarkMode ? "#000000" : "#ffffff"} 
            />
            <AppNavigation />
          </NavigationContainer>

        </SafeAreaProvider>
      </ApplicationProvider>
    </>
  );
};

export default function App() {
  return (
    <SettingsProvider>
      <VehicleProvider>
        

        <RootApp/>
              </VehicleProvider>
    </SettingsProvider>
  );
}