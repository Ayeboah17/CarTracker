import React from 'react';
import { StatusBar } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import * as eva from '@eva-design/eva';
import { ApplicationProvider, IconRegistry } from '@ui-kitten/components';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { VehicleProvider } from '@/context/vehicleContext';
import AppNavigation from './src/navigation';

// Correct imports based on the src/ structure


export default function App() {
  return (
    <VehicleProvider>
      <ApplicationProvider {...eva} theme={eva.light}>
        <SafeAreaProvider style={{flex:1, height: '100%', overflow: 'hidden', paddingBottom:20, paddingTop:30 }}>
          <StatusBar animated />
          {/* NavigationContainer must wrap the top-level Navigator */}
    <NavigationContainer>
            <AppNavigation />
          </NavigationContainer>
        </SafeAreaProvider>
      </ApplicationProvider>
    </VehicleProvider>
  );
}