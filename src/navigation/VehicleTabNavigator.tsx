import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { BottomNavigation, BottomNavigationTab, useTheme, Layout, Text } from '@ui-kitten/components';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Car, Wrench, Fuel, Sparkles, BookOpen, ArrowLeft, ClipboardList } from 'lucide-react-native';
import CarDashboardScreen from '../screens/garage/carDashboard';
import ServicesScreen from '../screens/service/ServicesScreen';
import FuelDetailsScreen from '../fuel/fuelDetails';
import MechanicScreen from '../screens/mechanic/mechanic';
import GuidesScreen from '../screens/guides/guides';

// Screens


const Tab = createBottomTabNavigator();

const VehicleTabBar = ({ navigation, state, descriptors }) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.tabContainer, { paddingBottom: insets.bottom }]}>
      <BottomNavigation
        selectedIndex={state.index}
        onSelect={index => navigation.navigate(state.routeNames[index])}
        appearance="noIndicator"
        style={styles.bottomNavigation}
      >
        <BottomNavigationTab title="OVERVIEW" icon={(props) => <Car {...props} />} />
        <BottomNavigationTab title="SERVICES" icon={(props) => <ClipboardList {...props} />} />
        <BottomNavigationTab title="FUEL" icon={(props) => <Fuel {...props} />} />
        <BottomNavigationTab title="MECHANIC" icon={(props) => <Sparkles {...props} />} />
        <BottomNavigationTab title="GUIDES" icon={(props) => <BookOpen {...props} />} />
      </BottomNavigation>
    </View>
  );
};

export default function VehicleTabNavigator({ route, navigation }) {
    const { vehicleId } = route.params;

    return (
        <Tab.Navigator 
            tabBar={props => <VehicleTabBar {...props} />} 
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

const styles = StyleSheet.create({
  tabContainer: {
    backgroundColor: '#fafbff',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    elevation: 50,
    overflow: 'hidden',
     
    
  },
  bottomNavigation: {
    backgroundColor: 'transparent',
    paddingTop: 12,
    height: 40,
    marginBottom:10
    },
});