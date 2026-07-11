import { BottomNavigation, BottomNavigationTab, useTheme } from '@ui-kitten/components';
import { BookOpen, Car, ClipboardList, Fuel, Sparkles } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const VehicleTabBar = ({ navigation, state, descriptors }:any) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <>
    <View style={[styles.tabContainer, { paddingBottom: insets.bottom, backgroundColor: theme['background-basic-color-1'] }]}>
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
    </>
  );
};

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
    backgroundColor: 'transparent',
    paddingTop: 12,
    height: 60,
  },
});