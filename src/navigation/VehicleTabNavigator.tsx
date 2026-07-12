import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { BottomNavigation, BottomNavigationTab, useTheme, Layout, Text } from '@ui-kitten/components';
import { View, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Car, Wrench, Fuel, Sparkles, BookOpen, ArrowLeft, ClipboardList } from 'lucide-react-native';

// Screens
import CarDashboardScreen from '../screens/garage/carDashboard'
import FuelDetailsScreen from '../fuel/fuelDetails';
import MechanicScreen from '../screens/mechanic/mechanic';
import GuidesScreen from '../screens/guides/guides';
import ServicesScreen from '../screens/service/ServicesScreen';
import { VehicleTabBar } from './VehicleTabBar';
import { IosTabBar } from './IosTabBar';

const Tab = createBottomTabNavigator();

const isIos = Platform.OS === 'ios';



export default function VehicleTabNavigator({ route, navigation }:any) {
    const { vehicleId } = route.params;

    return (
        <Tab.Navigator 
            tabBar={props => {return isIos ? <VehicleTabBar {...props} /> : <VehicleTabBar {...props} />;}} 
            screenOptions={{ headerShown: false }}
        >
            <Tab.Screen name="Overview" component={CarDashboardScreen} initialParams={{ vehicleId }} />
            <Tab.Screen name="Services" component={ServicesScreen} initialParams={{ vehicleId }} />
            <Tab.Screen name="Fuel" component={FuelDetailsScreen} initialParams={{ vehicleId }} />
            <Tab.Screen name="MechanicTab" component={MechanicScreen} initialParams={{ vehicleId }} />
            <Tab.Screen name="GuidesTab" component={GuidesScreen} initialParams={{ vehicleId }} />
        </Tab.Navigator>
    );
}

