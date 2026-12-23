import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

// Screens (exact case-sensitive paths for Linux/EAS Build & macOS)
import FuelDetailsScreen from '../screens/fuel/FuelDetails';
import CarDashboardScreen from '../screens/garage/dashboard/CarDashboard';
import MechanicScreen from '../screens/mechanic/mechanic';
import ObdDiagnosticsScreen from '../screens/obd/ObdDiagnosticsScreen';
import ServicesScreen from '../screens/service/ServicesScreen';
import { VehicleTabBar } from './VehicleTabBar';

export type VehicleTabParamList = {
  Overview: { vehicleId: string };
  Services: { vehicleId?: string };
  Fuel: { vehicleId: string };
  OBD: { vehicleId?: string };
  MechanicTab: { vehicleId?: string; prefillPrompt?: string };
};

const Tab = createBottomTabNavigator<VehicleTabParamList>();

export default function VehicleTabNavigator({ route }: any) {
  const { vehicleId } = route.params;

  return (
    <Tab.Navigator
      tabBar={(props) => <VehicleTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen
        name="Overview"
        component={CarDashboardScreen}
        initialParams={{ vehicleId }}
      />
      <Tab.Screen
        name="Services"
        component={ServicesScreen}
        initialParams={{ vehicleId }}
      />
      <Tab.Screen
        name="Fuel"
        component={FuelDetailsScreen}
        initialParams={{ vehicleId }}
      />
      <Tab.Screen
        name="OBD"
        component={ObdDiagnosticsScreen}
        initialParams={{ vehicleId }}
      />
      <Tab.Screen
        name="MechanicTab"
        component={MechanicScreen}
        initialParams={{ vehicleId }}
      />
    </Tab.Navigator>
  );
}
