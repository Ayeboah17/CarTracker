import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Platform } from "react-native";

// Screens
import FuelDetailsScreen from "../screens/fuel/FuelDetails";
import CarDashboardScreen from "../screens/garage/dashboard/CarDashboard";
import GuidesScreen from "../screens/guides/guides";
import MechanicScreen from "../screens/mechanic/Mechanic";
import ServicesScreen from "../screens/service/ServicesScreen";
import { VehicleTabBar } from "./VehicleTabBar";

const Tab = createBottomTabNavigator();

const isIos = Platform.OS === "ios";

export default function VehicleTabNavigator({ route, navigation }: any) {
  const { vehicleId } = route.params;

  return (
    <Tab.Navigator
      tabBar={(props) => {
        return isIos ? (
          <VehicleTabBar {...props} />
        ) : (
          <VehicleTabBar {...props} />
        );
      }}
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
        name="MechanicTab"
        component={MechanicScreen}
        initialParams={{ vehicleId }}
      />
      <Tab.Screen
        name="GuidesTab"
        component={GuidesScreen}
        initialParams={{ vehicleId }}
      />
    </Tab.Navigator>
  );
}
