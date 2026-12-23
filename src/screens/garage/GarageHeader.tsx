import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { Text } from '@ui-kitten/components';
import { Settings, Upload } from 'lucide-react-native';

export default function GarageHeader({
  navigation,
  styles,
  vehicles,
  handleImport,
  theme,
}: {
  navigation: any;
  styles: any;
  vehicles: any[];
  handleImport: () => void;
  theme: Record<string, string>;
}) {
  return (
    <View style={styles.header}>
      <View>
        <Text category="h2" style={styles.headerTitle}>
          My Garage
        </Text>
        <Text category="s1" appearance="hint">
          {vehicles.length} Vehicles • Active
        </Text>
      </View>

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <TouchableOpacity
          style={[styles.settingsBtn, { backgroundColor: theme['background-basic-color-1'] }]}
          onPress={handleImport}
        >
          <Upload size={20} color={theme['text-basic-color']} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.settingsBtn, { backgroundColor: theme['background-basic-color-1'] }]}
          onPress={() => navigation.navigate('Settings')}
        >
          <Settings size={20} color={theme['text-basic-color']} />
        </TouchableOpacity>
      </View>
    </View>
  );
}
