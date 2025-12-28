import React from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { BottomNavigation, BottomNavigationTab, useTheme } from '@ui-kitten/components';
import { BookOpen, Car, Sparkles } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import GarageScreen from '../screens/garage/garage';
import MechanicScreen from '../screens/mechanic/mechanic';
import GuidesScreen from '../screens/guides/guides';
import AddVehicleScreen from '../screens/garage/addVehicle';
import CarDashboardScreen from '../screens/garage/carDashboard';
import AddServiceScreen from '../screens/service/addService';
import AddIssueScreen from '../screens/issues/addIssue';
import GuideDetailScreen from '../screens/guides/guideDetail';
import EditCarScreen from '../screens/garage/editCar';
import IssueDetailScreen from '../screens/issues/issuesDetail';
import ServiceDetailScreen from '../screens/service/serviceDetail';

// Screen Imports


const { Navigator, Screen } = createBottomTabNavigator();
const Stack = createStackNavigator();

const BottomTab = ({ navigation, state }) => {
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
        <BottomNavigationTab 
          title={evaProps => (
            <Text style={[styles.tabTitle, { color: state.index === 0 ? '#2196F3' : theme['text-hint-color'] }]}>
              GARAGE
            </Text>
          )}
          icon={props => <Car {...props} color={state.index === 0 ? '#2196F3' : theme['text-hint-color']} />} 
        />
        <BottomNavigationTab 
          title={evaProps => (
            <Text style={[styles.tabTitle, { color: state.index === 1 ? '#2196F3' : theme['text-hint-color'] }]}>
              GUIDES
            </Text>
          )}
          icon={props => <BookOpen {...props} color={state.index === 1 ? '#2196F3' : theme['text-hint-color']} />} 
        />
      </BottomNavigation>
    </View>
  );
};

const TabNavigator = () => (
  <Navigator tabBar={props => <BottomTab {...props} />} screenOptions={{ headerShown: false }}>
    <Screen name='Garage' component={GarageScreen} />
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
      <Stack.Screen name="IssueDetail" component={IssueDetailScreen} />
      <Stack.Screen name="ServiceDetail" component={ServiceDetailScreen} />
      <Stack.Screen name="Mechanic" component={MechanicScreen} />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  tabContainer: {
    backgroundColor: 'white',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 20,
    overflow: 'hidden', 
  },
  bottomNavigation: {
    backgroundColor:'transparent',
    paddingTop: 12,
    height: 40,
  },
  tabTitle: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 4,
    letterSpacing: 0.5,
  }
});