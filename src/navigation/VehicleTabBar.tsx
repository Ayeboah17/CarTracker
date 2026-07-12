import { BottomNavigation, BottomNavigationTab, useTheme } from '@ui-kitten/components';
import { BookOpen, Car, ClipboardList, Fuel, Sparkles } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import {useSettings} from '@/context/settingsContext'
export const VehicleTabBar = ({ navigation, state }: any) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const { isDarkMode } = useSettings();


  const tabTheme = ()=>{
    return isDarkMode
  };

  

  // Lift the bar up off the bottom edge, accounting for devices with/without safe areas
  const bottomSpacing = insets.bottom > 0 ? insets.bottom : 20;

  return (
    <View style={[styles.floatingContainer, { bottom: bottomSpacing }]}>
      <View
        style={{
    borderRadius: 32,
    overflow: 'hidden',
    backgroundColor:  isDarkMode? '#1a2138' : 'rgba(255, 255, 255, 1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)', // Full perimeter highlight
  }}
      >
        <BottomNavigation
          selectedIndex={state.index}
          onSelect={index => navigation.navigate(state.routeNames[index])}
          appearance="noIndicator"
          style={styles.bottomNavigation}
        >
          <BottomNavigationTab title="OVERVIEW" icon={(props) => <Car {...props} color={isDarkMode ? '#ffff' : 'black'} />} />
          <BottomNavigationTab title="SERVICES" icon={(props) => <ClipboardList {...props} color={isDarkMode ? '#ffff' : 'black'} />} />
          <BottomNavigationTab title="FUEL" icon={(props) => <Fuel {...props} color={isDarkMode ? '#ffff' : 'black' } />} />
          <BottomNavigationTab title="MECHANIC" icon={(props) => <Sparkles {...props} color={isDarkMode ? '#ffff' : 'black' } />} />
          <BottomNavigationTab title="GUIDES" icon={(props) => <BookOpen {...props} color={isDarkMode ? '#ffff' : 'black' } />} />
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
    // Add a soft drop shadow so it visually lifts off the background content
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 15,
    elevation: 5, // Android shadow
    borderRadius: 32, // Matches the pill shape
  },

  bottomNavigation: {
    backgroundColor: 'transparent',
    height: 72, // Slightly taller to balance the rounded corners
    borderRadius: 32,
  },
});