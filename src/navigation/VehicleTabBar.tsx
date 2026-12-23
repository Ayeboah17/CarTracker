import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomNavigation, BottomNavigationTab } from '@ui-kitten/components';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Car,
  ClipboardList,
  Cpu,
  Fuel,
  Sparkles,
} from 'lucide-react-native';
import { useSettings } from '@/context/settingsContext';

export const VehicleTabBar = ({ navigation, state }: any) => {
  const insets = useSafeAreaInsets();
  const { isDarkMode } = useSettings();

  const bottomSpacing = insets.bottom > 0 ? insets.bottom : 18;
  const iconColor = isDarkMode ? '#ffffff' : '#111827';

  return (
    <View style={[styles.floatingContainer, { bottom: bottomSpacing }]}>
      <View
        style={{
          borderRadius: 20,
          overflow: 'hidden',
          backgroundColor: isDarkMode ? '#222b45' : 'rgba(255, 255, 255, 0.98)',
          borderWidth: 1,
          borderColor: isDarkMode ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.06)',
        }}
      >
        <BottomNavigation
          selectedIndex={state.index}
          onSelect={(index) => navigation.navigate(state.routeNames[index])}
          appearance="noIndicator"
          style={styles.bottomNavigation}
        >
          <BottomNavigationTab
            title="Overview"
            icon={(props) => <Car {...props} color={iconColor} />}
          />
          <BottomNavigationTab
            title="Services"
            icon={(props) => <ClipboardList {...props} color={iconColor} />}
          />
          <BottomNavigationTab
            title="Fuel"
            icon={(props) => <Fuel {...props} color={iconColor} />}
          />
          <BottomNavigationTab
            title="OBD"
            icon={(props) => <Cpu {...props} color={iconColor} />}
          />
          <BottomNavigationTab
            title="Mechanic"
            icon={(props) => <Sparkles {...props} color={iconColor} />}
          />
        </BottomNavigation>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  floatingContainer: {
    position: 'absolute',
    left: 16,
    right: 16,
    padding: 0,
    marginBottom: 8,
    shadowColor: '#161616',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 15,
    elevation: 6,
    borderRadius: 24,
  },
  bottomNavigation: {
    backgroundColor: 'transparent',
    height: 62,
  },
});
