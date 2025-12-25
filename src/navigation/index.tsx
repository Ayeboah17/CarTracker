import React from 'react';
import { StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { BottomNavigation, BottomNavigationTab } from '@ui-kitten/components';
import { BookOpen, Car, Sparkles } from 'lucide-react-native';
import GarageScreen from '../screens/garage/garage';
import MechanicScreen from '../screens/mechanic/mechanic';
import GuidesScreen from '../screens/guides/guides';
import AddServiceScreen from '../screens/service/addService';
import AddVehicleScreen from '../screens/garage/addVehicle';
import CarDashboardScreen from '../screens/garage/carDashboard';
import AddIssueScreen from '../screens/issues/addIssue';
import GuideDetailScreen from '../screens/guides/guideDetail';
import EditCarScreen from '../screens/garage/editCar';
import IssueDetailScreen from '../screens/issues/issuesDetail';
import ServiceDetailScreen from '../screens/service/serviceDetail';

// Flat imports matching your src/screens/ folder


const { Navigator, Screen } = createBottomTabNavigator();
const Stack = createStackNavigator();

const BottomTab = ({ navigation, state }) => (
  <BottomNavigation
    selectedIndex={state.index}
    onSelect={index => navigation.navigate(state.routeNames[index])}>
    <BottomNavigationTab title='GARAGE' icon={(props) => <Car {...props} />} />
    <BottomNavigationTab title='MECHANIC' icon={(props) => <Sparkles {...props} />} />
    <BottomNavigationTab title='GUIDES' icon={(props) => <BookOpen {...props} />} />
  </BottomNavigation>
);

const TabNavigator = () => (
  <Navigator tabBar={props => <BottomTab {...props} />} screenOptions={{ headerShown: false }}>
    <Screen name='Garage' component={GarageScreen} />
    <Screen name='Mechanic' component={MechanicScreen} />
    <Screen name='Guides' component={GuidesScreen} />
  </Navigator>
);

export default function AppNavigation() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Root" component={TabNavigator} />
      
      <Stack.Screen name="AddVehicle" component={AddVehicleScreen} />
      <Stack.Screen name="CarDashboard" component={CarDashboardScreen} />
      <Stack.Screen name="AddService" component={AddServiceScreen} />
      <Stack.Screen name="AddIssue" component={AddIssueScreen} />
      <Stack.Screen name="GuideDetail" component={GuideDetailScreen} />
      <Stack.Screen name="EditCar" component={EditCarScreen} />
      <Stack.Screen name='IssueDetail' component={IssueDetailScreen}/>
      <Stack.Screen name='ServiceDetail' component={ServiceDetailScreen}/>
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({});