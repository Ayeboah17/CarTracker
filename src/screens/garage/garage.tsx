import React from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Button, Layout, Text, useTheme } from '@ui-kitten/components';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import {
  Car as CarIcon,
  ChevronRight,
  Gauge,
  Plus,
} from 'lucide-react-native';
import { useVehicles } from '@/context/vehicleContext';
import { useSettings } from '@/context/settingsContext';
import { formatDistance } from '@/src/utils/units';
import GarageHeader from './GarageHeader';

export default function GarageScreen({ navigation }: { navigation: any }) {
  const { vehicles, addVehicle } = useVehicles();
  const { units, distUnit } = useSettings();
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const handleImport = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/json',
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.[0]?.uri) return;

      const fileContent = await FileSystem.readAsStringAsync(result.assets[0].uri);
      const data = JSON.parse(fileContent);

      if (Array.isArray(data.vehicles)) {
        data.vehicles.forEach((v: any, idx: number) => {
          if (v?.make && v?.model) {
            addVehicle({ ...v, id: `${Date.now()}_${idx}` });
          }
        });
        Alert.alert('Success', `Imported ${data.vehicles.length} vehicle(s) from backup!`);
        return;
      }

      if (!data.make || !data.model) {
        Alert.alert(
          'Invalid Data',
          'The JSON file does not look like a valid vehicle record (missing make/model).',
        );
        return;
      }

      addVehicle({
        ...data,
        id: Date.now().toString(),
      });
      Alert.alert(
        'Success',
        `Imported ${data.year || ''} ${data.make} ${data.model} successfully!`,
      );
    } catch (e) {
      console.error(e);
      Alert.alert('Error', 'Failed to read or parse the JSON file.');
    }
  };

  return (
    <Layout style={styles.container} level="2">
      <GarageHeader
        navigation={navigation}
        styles={{ ...styles, header: { ...styles.header, paddingTop: Math.max(insets.top + 12, 48) } }}
        handleImport={handleImport}
        vehicles={vehicles}
        theme={theme}
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {vehicles.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={[styles.emptyCircle, { backgroundColor: theme['color-basic-400'] }]}>
              <CarIcon size={64} color="white" />
            </View>
            <Text category="h6" style={{ marginTop: 20 }}>
              Your garage is empty
            </Text>
            <Text appearance="hint" style={{ textAlign: 'center', marginTop: 8, marginBottom: 28 }}>
              Import a vehicle backup via JSON or add a new car (with VIN decoding) to start
              tracking.
            </Text>
            <Button
              size="giant"
              accessoryLeft={<Plus color="white" />}
              onPress={() => navigation.navigate('AddVehicle')}
              style={styles.mainAddBtn}
            >
              Add Vehicle
            </Button>
          </View>
        ) : (
          vehicles.map((vehicle) => (
            <TouchableOpacity
              key={vehicle.id}
              activeOpacity={0.9}
              onPress={() => navigation.navigate('CarDashboard', { vehicleId: vehicle.id })}
              style={styles.cardContainer}
            >
              <Layout style={styles.card}>
                <Image source={{ uri: vehicle.image }} style={styles.cardImage} />

                <LinearGradient
                  colors={['rgba(0,0,0,0.12)', 'rgba(0,0,0,0.84)']}
                  style={styles.cardOverlay}
                />

                <View style={styles.cardContent}>
                  <View style={styles.cardTop}>
                    <View style={styles.trimChip}>
                      <Text category="c2" style={{ fontWeight: 'bold', color: 'white' }}>
                        {vehicle.year || 'N/A'}
                      </Text>
                    </View>
                    {vehicle.trim ? (
                      <View style={styles.trimChip}>
                        <Text category="c2" style={{ fontWeight: 'bold', color: 'white' }}>
                          {vehicle.trim}
                        </Text>
                      </View>
                    ) : null}
                    {vehicle.licensePlate ? (
                      <View style={styles.plateChip}>
                        <Text
                          category="c2"
                          style={{ fontWeight: '800', color: '#111827', letterSpacing: 1 }}
                        >
                          {vehicle.licensePlate}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <View>
                    <Text category="h4" style={{ color: 'white', fontWeight: '800' }}>
                      {vehicle.make}
                    </Text>
                    <Text category="h5" style={{ color: 'white', fontWeight: '300' }}>
                      {vehicle.model}
                    </Text>
                    {vehicle.vin ? (
                      <Text category="c2" style={{ color: 'rgba(255,255,255,0.72)', marginTop: 2 }}>
                        VIN: {vehicle.vin}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.cardBottom}>
                    <View style={styles.mileageContainer}>
                      <Gauge size={16} color="white" />
                      <Text category="s2" style={{ color: 'white', marginLeft: 6 }}>
                        {formatDistance(vehicle.mileage, units)} {distUnit}
                      </Text>
                    </View>
                    <View style={styles.arrowBtn}>
                      <ChevronRight size={20} color="black" />
                    </View>
                  </View>
                </View>
              </Layout>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {vehicles.length > 0 ? (
        <TouchableOpacity
          style={[
            styles.fab,
            {
              backgroundColor: theme['color-primary-500'],
              bottom: Math.max(insets.bottom + 20, 32),
            },
          ]}
          onPress={() => navigation.navigate('AddVehicle')}
        >
          <Plus color="white" size={30} />
        </TouchableOpacity>
      ) : null}
    </Layout>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingBottom: 16,
    backgroundColor: 'transparent',
    zIndex: 10,
  },
  headerTitle: { fontWeight: '900' },
  settingsBtn: {
    padding: 12,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  content: { padding: 20, paddingBottom: 110 },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 56,
    padding: 32,
  },
  emptyCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  mainAddBtn: { borderRadius: 30, paddingHorizontal: 32 },
  cardContainer: {
    marginBottom: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  card: {
    borderRadius: 24,
    height: 224,
    overflow: 'hidden',
    backgroundColor: 'black',
  },
  cardImage: { width: '100%', height: '100%', position: 'absolute' },
  cardOverlay: { ...StyleSheet.absoluteFill },
  cardContent: { flex: 1, padding: 22, justifyContent: 'space-between' },
  cardTop: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  trimChip: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  plateChip: {
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  mileageContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  arrowBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fab: {
    position: 'absolute',
    right: 28,
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
  },
});
