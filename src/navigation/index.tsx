import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createStackNavigator } from '@react-navigation/stack';
import { Spinner, useTheme } from '@ui-kitten/components';

// Screens (exact case-sensitive imports)
import AddFillupScreen from '../screens/fuel/AddFillUp';
import AddVehicleScreen from '../screens/garage/addVehicle';
import EditCarScreen from '../screens/garage/dashboard/EditCar';
import GarageScreen from '../screens/garage/garage';
import GuideDetailScreen from '../screens/guides/guideDetail';
import GuidesScreen from '../screens/guides/guides';
import IntroScreen from '../screens/intro/intro';
import AddIssueScreen from '../screens/issues/addIssue';
import IssueDetailScreen from '../screens/issues/issuesDetail';
import AddServiceScreen from '../screens/service/addService';
import ServiceDetailScreen from '../screens/service/serviceDetail';
import SettingsScreen from '../screens/settings/settings';

// Navigators
import VehicleTabNavigator from './VehicleTabNavigator';

import { SavedGuide } from '../types/vehicle';

export type RootStackParamList = {
  Onboarding: undefined;
  Garage: undefined;
  Settings: undefined;
  CarDashboard: { vehicleId: string };
  AddVehicle: undefined;
  AddService: { vehicleId: string };
  AddIssue: {
    vehicleId: string;
    prefillType?: string;
    prefillNotes?: string;
    dtcCode?: string;
  };
  AddFillup: { vehicleId: string };
  Guides: { vehicleId?: string };
  GuideDetail: { guide: SavedGuide };
  IssueDetail: { vehicleId: string; issueId: string };
  ServiceDetail: { vehicleId: string; logId: string };
  EditCar: { vehicleId: string };
};

const Stack = createStackNavigator<RootStackParamList>();

export default function AppNavigation() {
  const [isFirstLaunch, setIsFirstLaunch] = useState<boolean | null>(null);
  const theme = useTheme();

  useEffect(() => {
    AsyncStorage.getItem('has_seen_onboarding')
      .then((value) => {
        setIsFirstLaunch(value === null);
      })
      .catch(() => {
        setIsFirstLaunch(false);
      });
  }, []);

  if (isFirstLaunch === null) {
    return (
      <View
        style={[
          styles.loadingContainer,
          { backgroundColor: theme['background-basic-color-1'] },
        ]}
      >
        <Spinner size="giant" />
      </View>
    );
  }

  return (
    <Stack.Navigator
      screenOptions={{ headerShown: false }}
      initialRouteName={isFirstLaunch ? 'Onboarding' : 'Garage'}
    >
      <Stack.Screen name="Onboarding" component={IntroScreen} />
      <Stack.Screen name="Garage" component={GarageScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />

      <Stack.Screen name="CarDashboard" component={VehicleTabNavigator} />

      <Stack.Screen name="AddVehicle" component={AddVehicleScreen} />
      <Stack.Screen name="AddService" component={AddServiceScreen} />
      <Stack.Screen name="AddIssue" component={AddIssueScreen} />
      <Stack.Screen name="AddFillup" component={AddFillupScreen} />

      <Stack.Screen name="Guides" component={GuidesScreen} />
      <Stack.Screen name="GuideDetail" component={GuideDetailScreen} />
      <Stack.Screen name="IssueDetail" component={IssueDetailScreen} />
      <Stack.Screen name="ServiceDetail" component={ServiceDetailScreen} />
      <Stack.Screen name="EditCar" component={EditCarScreen} />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
