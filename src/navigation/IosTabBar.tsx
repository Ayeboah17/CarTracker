import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { BottomNavigation, BottomNavigationTab, useTheme, Layout, Text } from '@ui-kitten/components';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Car, Wrench, Fuel, Sparkles, BookOpen, ArrowLeft, ClipboardList } from 'lucide-react-native';
import {NativeTabs,Label, Icon} from 'expo-router/unstable-native-tabs';

export const IosTabBar = ({ navigation, state, descriptors }:any) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <NativeTabs>
        <NativeTabs.Trigger name="Overview" >
            <Label>OVERVIEW</Label>
            <Icon name="car"/>
        </NativeTabs.Trigger>

    </NativeTabs>>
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