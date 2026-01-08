import React from 'react';
import { StyleSheet } from 'react-native';
import { createStackNavigator } from '@react-navigation/stack';

// Screens


// Navigators
import VehicleTabNavigator from './VehicleTabNavigator';
import GarageScreen from '../screens/garage/garage';
import AddVehicleScreen from '../screens/garage/addVehicle';
import AddServiceScreen from '../screens/service/addService';
import AddIssueScreen from '../screens/issues/addIssue';
import AddFillupScreen from '../fuel/addFillUp';
import GuideDetailScreen from '../screens/guides/guideDetail';
import IssueDetailScreen from '../screens/issues/issuesDetail';
import ServiceDetailScreen from '../screens/service/serviceDetail';
import EditCarScreen from '../screens/garage/editCar';

const Stack = createStackNavigator();

export default function AppNavigation() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Garage" component={GarageScreen} />
      
      {/* The Dashboard is now a Tab Navigator */}
      <Stack.Screen name="CarDashboard" component={VehicleTabNavigator} />
      
      <Stack.Screen name="AddVehicle" component={AddVehicleScreen} />
      <Stack.Screen name="AddService" component={AddServiceScreen} />
      <Stack.Screen name="AddIssue" component={AddIssueScreen} />
      <Stack.Screen name="AddFillup" component={AddFillupScreen} />
      
      <Stack.Screen name="GuideDetail" component={GuideDetailScreen} />
      <Stack.Screen name="IssueDetail" component={IssueDetailScreen} />
      <Stack.Screen name="ServiceDetail" component={ServiceDetailScreen} />
      <Stack.Screen name="EditCar" component={EditCarScreen} />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({});