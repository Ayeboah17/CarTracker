import AsyncStorage from "@react-native-async-storage/async-storage";
import { createStackNavigator } from "@react-navigation/stack";
import { Spinner } from "@ui-kitten/components";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

// Screens
import AddFillupScreen from "../screens/fuel/AddFillUp";
import AddVehicleScreen from "../screens/garage/AddVehicle";
import EditCarScreen from "../screens/garage/dashboard/EditCar";
import GarageScreen from "../screens/garage/Garage";
import GuideDetailScreen from "../screens/guides/guideDetail";
import IntroScreen from "../screens/intro/intro";
import AddIssueScreen from "../screens/issues/addIssue";
import IssueDetailScreen from "../screens/issues/issuesDetail";
import AddServiceScreen from "../screens/service/AddService";
import ServiceDetailScreen from "../screens/service/ServiceDetail";
import SettingsScreen from "../screens/settings/Settings";

// Navigators
import VehicleTabNavigator from "./VehicleTabNavigator";

const Stack = createStackNavigator();

export default function AppNavigation() {
  const [isFirstLaunch, setIsFirstLaunch] = useState<any>(null);

  useEffect(() => {
    // Check if the user has completed onboarding
    AsyncStorage.getItem("has_seen_onboarding").then((value) => {
      if (value === null) {
        setIsFirstLaunch(true);
      } else {
        setIsFirstLaunch(false);
      }
    });
  }, []);

  // Show a blank/loading screen while checking AsyncStorage
  if (isFirstLaunch === null) {
    return (
      <View style={styles.loadingContainer}>
        <Spinner size="giant" />
      </View>
    );
  }

  return (
    <Stack.Navigator
      screenOptions={{ headerShown: false }}
      initialRouteName={isFirstLaunch ? "Onboarding" : "Garage"}
    >
      <Stack.Screen name="Onboarding" component={IntroScreen} />
      <Stack.Screen name="Garage" component={GarageScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />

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

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#ffffff",
  },
});
