import React, { useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import {
  Button,
  Divider,
  Input,
  Layout,
  Text,
  TopNavigation,
  TopNavigationAction,
  useTheme,
} from '@ui-kitten/components';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Camera, Image as ImageIcon, Plus, Sparkles, Trash2 } from 'lucide-react-native';
import { useSettings } from '@/context/settingsContext';
import { useVehicles } from '@/context/vehicleContext';
import SimpleSelect from '@/components/ui/SimpleSelect';
import LoadingModal from '@/components/ui/loadingModal';
import { pickVehiclePhoto } from '@/components/ui/AttachmentPicker';
import { decodeVin, isValidVinFormat, normalizeVin } from '@/src/services/vinDecoder';
import { FuelType } from '@/src/types/vehicle';
import {
  displayToKm,
  displayToLiters,
  kmToDisplay,
  litersToDisplay,
} from '@/src/utils/units';

const FUEL_TYPES: Array<{ value: FuelType; label: string }> = [
  { value: 'gasoline', label: 'Gasoline / Petrol' },
  { value: 'diesel', label: 'Diesel' },
  { value: 'hybrid', label: 'Hybrid / PHEV' },
  { value: 'lpg', label: 'LPG / CNG' },
  { value: 'electric', label: 'Electric (EV)' },
];

export default function EditCarScreen({
  route,
  navigation,
}: {
  route: { params: { vehicleId: string } };
  navigation: any;
}) {
  const { vehicleId } = route.params;
  const { vehicles, updateVehicle } = useVehicles();
  const { units, distUnit, volUnit } = useSettings();
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const vehicle = vehicles.find((v) => v.id === vehicleId);

  const [make, setMake] = useState(vehicle?.make || '');
  const [model, setModel] = useState(vehicle?.model || '');
  const [year, setYear] = useState(vehicle?.year?.toString() || '');
  const [trim, setTrim] = useState(vehicle?.trim || '');
  const [engine, setEngine] = useState(vehicle?.engine || '');
  const [vin, setVin] = useState(vehicle?.vin || '');
  const [licensePlate, setLicensePlate] = useState(vehicle?.licensePlate || '');
  const [fuelType, setFuelType] = useState<FuelType>(vehicle?.fuelType || 'gasoline');
  const [displacementL, setDisplacementL] = useState(
    vehicle?.displacementL ? vehicle.displacementL.toString() : '',
  );
  const [image, setImage] = useState(vehicle?.image || '');

  const [mileage, setMileage] = useState(
    vehicle ? Math.round(kmToDisplay(vehicle.mileage, units)).toString() : '',
  );
  const [tankSize, setTankSize] = useState(
    vehicle ? litersToDisplay(vehicle.fuelTankSize || 55, units).toFixed(1) : '55',
  );
  const [features, setFeatures] = useState<string[]>(vehicle?.features || []);
  const [newFeature, setNewFeature] = useState('');
  const [decodingVin, setDecodingVin] = useState(false);

  if (!vehicle) return null;

  const handleDecodeVin = async () => {
    const cleaned = normalizeVin(vin);
    if (!isValidVinFormat(cleaned)) {
      Alert.alert('Invalid VIN', 'VIN must be 17 valid alphanumeric characters.');
      return;
    }
    setDecodingVin(true);
    const decoded = await decodeVin(cleaned);
    setDecodingVin(false);
    if (!decoded) {
      Alert.alert('Decode Failed', 'Could not decode this VIN.');
      return;
    }
    setVin(cleaned);
    if (decoded.year) setYear(decoded.year);
    if (decoded.make) setMake(decoded.make);
    if (decoded.model) setModel(decoded.model);
    if (decoded.trim) setTrim(decoded.trim);
    if (decoded.engine) setEngine(decoded.engine);
    if (decoded.fuelType) setFuelType(decoded.fuelType);
    if (decoded.displacementL) setDisplacementL(decoded.displacementL.toFixed(1));
    Alert.alert('VIN Decoded', `Updated details from ${decoded.source.toUpperCase()}.`);
  };

  const handlePickPhoto = async (source: 'camera' | 'library') => {
    const uri = await pickVehiclePhoto(source);
    if (uri) setImage(uri);
  };

  const handleSave = () => {
    if (!make.trim() || !model.trim()) {
      Alert.alert('Validation Error', 'Make and Model are required.');
      return;
    }

    const parsedMileage = parseFloat(mileage);
    const canonicalKm =
      !isNaN(parsedMileage) && parsedMileage >= 0
        ? Math.round(displayToKm(parsedMileage, units))
        : vehicle.mileage;

    const parsedTank = parseFloat(tankSize);
    const canonicalTankL =
      !isNaN(parsedTank) && parsedTank > 0
        ? Math.round(displayToLiters(parsedTank, units) * 10) / 10
        : vehicle.fuelTankSize;

    const parsedDisp = parseFloat(displacementL);

    updateVehicle(vehicleId, {
      make: make.trim(),
      model: model.trim(),
      year: year.trim(),
      trim: trim.trim(),
      engine: engine.trim(),
      vin: normalizeVin(vin),
      licensePlate: licensePlate.trim().toUpperCase(),
      fuelType,
      displacementL: !isNaN(parsedDisp) && parsedDisp > 0 ? parsedDisp : undefined,
      image: image || vehicle.image,
      mileage: canonicalKm,
      fuelTankSize: canonicalTankL,
      features,
    });
    navigation.goBack();
  };

  const removeFeature = (feat: string) => {
    setFeatures((prev) => prev.filter((f) => f !== feat));
  };

  const addFeature = () => {
    const trimmed = newFeature.trim();
    if (trimmed && !features.includes(trimmed)) {
      setFeatures((prev) => [...prev, trimmed]);
      setNewFeature('');
    }
  };

  const renderBack = () => (
    <TopNavigationAction
      icon={<ArrowLeft color={theme['text-basic-color']} />}
      onPress={() => navigation.goBack()}
    />
  );

  return (
    <Layout style={{ flex: 1 }}>
      <TopNavigation
        title="Edit Details"
        alignment="center"
        accessoryLeft={renderBack}
        style={{ paddingTop: Math.max(insets.top, 12) }}
      />
      <Divider />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Image source={{ uri: image }} style={styles.photoPreview} />
        <View style={styles.photoBtnRow}>
          <Button
            size="small"
            appearance="outline"
            accessoryLeft={<Camera size={16} color={theme['color-primary-500']} />}
            onPress={() => handlePickPhoto('camera')}
            style={{ flex: 1 }}
          >
            Take Photo
          </Button>
          <Button
            size="small"
            appearance="outline"
            accessoryLeft={<ImageIcon size={16} color={theme['color-primary-500']} />}
            onPress={() => handlePickPhoto('library')}
            style={{ flex: 1 }}
          >
            Gallery
          </Button>
        </View>

        <Text category="h6" style={styles.sectionHeader}>
          Identification
        </Text>

        <View style={styles.vinRow}>
          <Input
            label="VIN (17 Characters)"
            value={vin}
            autoCapitalize="characters"
            maxLength={17}
            onChangeText={(t) => setVin(t.toUpperCase())}
            style={{ flex: 1, marginRight: 8 }}
          />
          <Button
            size="small"
            style={{ marginTop: 18 }}
            accessoryLeft={<Sparkles size={15} color="white" />}
            onPress={handleDecodeVin}
          >
            Decode
          </Button>
        </View>

        <Input
          label="License Plate"
          value={licensePlate}
          autoCapitalize="characters"
          onChangeText={(t) => setLicensePlate(t.toUpperCase())}
          style={{ marginTop: 12, marginBottom: 20 }}
        />

        <Text category="h6" style={styles.sectionHeader}>
          Vehicle Details
        </Text>

        <Input label="Make" value={make} onChangeText={setMake} style={styles.input} />
        <Input label="Model" value={model} onChangeText={setModel} style={styles.input} />

        <View style={styles.rowGap}>
          <Input
            label="Year"
            value={year}
            onChangeText={setYear}
            keyboardType="numeric"
            style={{ flex: 1 }}
          />
          <Input label="Trim" value={trim} onChangeText={setTrim} style={{ flex: 1 }} />
        </View>

        <SimpleSelect
          label="Fuel Type"
          value={fuelType}
          options={FUEL_TYPES}
          onSelect={(v) => setFuelType(v as FuelType)}
        />

        <Input label="Engine" value={engine} onChangeText={setEngine} style={styles.input} />

        <Divider style={{ marginVertical: 16 }} />

        <Text category="h6" style={styles.sectionHeader}>
          Specs & Stats
        </Text>

        <Input
          label={`Odometer (${distUnit})`}
          value={mileage}
          onChangeText={setMileage}
          keyboardType="numeric"
          style={styles.input}
        />

        <View style={styles.rowGap}>
          <Input
            label={`Fuel Tank Size (${volUnit})`}
            value={tankSize}
            onChangeText={setTankSize}
            keyboardType="decimal-pad"
            style={{ flex: 1 }}
          />
          <Input
            label="Displacement (L)"
            value={displacementL}
            onChangeText={setDisplacementL}
            keyboardType="decimal-pad"
            style={{ flex: 1 }}
          />
        </View>

        <Divider style={{ marginVertical: 16 }} />

        <Text category="h6" style={styles.sectionHeader}>
          Features
        </Text>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
          <Input
            placeholder="Add feature (e.g. Heated Seats)"
            value={newFeature}
            onChangeText={setNewFeature}
            style={{ flex: 1 }}
          />
          <Button
            accessoryLeft={<Plus color="white" size={18} />}
            onPress={addFeature}
            size="medium"
          />
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 28 }}>
          {features.map((feat, idx) => (
            <Layout
              key={`${feat}-${idx}`}
              level="2"
              style={[styles.featureChip, { borderColor: theme['border-basic-color-3'] }]}
            >
              <Text category="c1" style={{ marginRight: 8 }}>
                {feat}
              </Text>
              <TouchableOpacity onPress={() => removeFeature(feat)}>
                <Trash2 size={14} color={theme['color-danger-500']} />
              </TouchableOpacity>
            </Layout>
          ))}
        </View>

        <Button size="large" onPress={handleSave}>
          Save Changes
        </Button>
      </ScrollView>

      <LoadingModal visible={decodingVin} message="Decoding VIN..." />
    </Layout>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 48 },
  photoPreview: {
    width: '100%',
    height: 170,
    borderRadius: 16,
    marginBottom: 10,
    backgroundColor: '#111827',
  },
  photoBtnRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  sectionHeader: { marginBottom: 12, fontWeight: '700' },
  vinRow: { flexDirection: 'row', alignItems: 'center' },
  input: { marginBottom: 14 },
  rowGap: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  featureChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
});
