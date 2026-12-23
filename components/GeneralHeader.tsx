import { Divider, Text } from '@ui-kitten/components';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Vehicle } from '@/src/types/vehicle';

export interface GeneralHeaderProps {
  vehicle?: Vehicle | null;
  title: string;
  rightAccessory?: React.ReactNode;
}

export default function GeneralHeader({
  vehicle,
  title,
  rightAccessory,
}: GeneralHeaderProps) {
  const insets = useSafeAreaInsets();

  return (
    <>
      <View style={[styles.container, { paddingTop: Math.max(insets.top + 8, 24) }]}>
        <View style={styles.sideSlot} />
        <View style={styles.center}>
          <Text category="h5" style={styles.title}>
            {title}
          </Text>
          {vehicle ? (
            <Text category="c1" appearance="hint" numberOfLines={1}>
              {vehicle.year} {vehicle.make} {vehicle.model}
              {vehicle.licensePlate ? ` • ${vehicle.licensePlate}` : ''}
            </Text>
          ) : null}
        </View>
        <View style={[styles.sideSlot, styles.rightSlot]}>{rightAccessory}</View>
      </View>
      <Divider />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  sideSlot: {
    width: 44,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  rightSlot: {
    alignItems: 'flex-end',
  },
  center: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    fontWeight: '700',
  },
});
