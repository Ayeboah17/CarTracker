import React, { useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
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
import {
  ArrowLeft,
  Camera,
  CheckSquare,
  Image as ImageIcon,
  Sparkles,
} from 'lucide-react-native';
import SimpleSelect from '@/components/ui/SimpleSelect';
import LoadingModal from '@/components/ui/loadingModal';
import { pickVehiclePhoto } from '@/components/ui/AttachmentPicker';
import { useSettings } from '@/context/settingsContext';
import { useVehicles } from '@/context/vehicleContext';
import { carBrands } from '@/context/car_brands';
import { callGemini } from '@/src/AI/callGemini';
import { decodeVin, isValidVinFormat, normalizeVin } from '@/src/services/vinDecoder';
import { FuelType } from '@/src/types/vehicle';
import { displayToKm, displayToLiters } from '@/src/utils/units';

const COMMON_FEATURES = [
  'Quickclear Windscreen',
  'Cruise Control',
  'Adaptive Cruise Control',
  'Active City Stop',
  'Bi-Xenon/Xenon Headlights',
  'LED Headlights',
  'Keyless Entry',
  'Rear Parking Sensors',
  'Front Parking Sensors',
  'Rear View Camera',
  'Sat Nav',
  'Heated Seats',
  'Heated Steering Wheel',
  'Leather Upholstery',
  'Blind Spot Info',
  'Lane Keeping Aid',
  'Sunroof',
  'Premium Sound',
  'AdBlue',
  'Adaptive Lights',
  'Android Auto/Apple CarPlay',
  'DAB',
  'Digital Instrument Cluster',
  'Hands-Free Tailgate',
  'Head-Up Display',
  'Hill-start Assist',
  'Intelligent Park Assist',
  'Isofix',
  'Massaging Seats',
  'Remote Start',
  'Surround View Camera System',
  'Tire Pressure Monitoring System',
  'Wireless Phone Charging',
  'Traffic Sign Recognition',
  'Driver Alert System',
  'Electric Parking Brake',
  'Start/Stop System',
  'Paddle Shifters',
  'Tow Bar',
];

const FUEL_TYPES: Array<{ value: FuelType; label: string }> = [
  { value: 'gasoline', label: 'Gasoline / Petrol' },
  { value: 'diesel', label: 'Diesel' },
  { value: 'hybrid', label: 'Hybrid / PHEV' },
  { value: 'lpg', label: 'LPG / CNG' },
  { value: 'electric', label: 'Electric (EV)' },
];

const CAR_IMAGES = [
  'https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1542362567-b07e54358753?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1503376763036-066120622c74?auto=format&fit=crop&w=800&q=80',
];

export default function AddVehicleScreen({ navigation }: { navigation: any }) {
  const { addVehicle, updateVehicle } = useVehicles();
  const { units, distUnit, volUnit } = useSettings();
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const [form, setForm] = useState({
    vin: '',
    licensePlate: '',
    year: '2018',
    make: '',
    model: '',
    mileage: '',
    engine: '',
    trim: '',
    fuelType: 'gasoline' as FuelType,
    displacementL: '',
    fuelTankSize: units === 'imperial' ? '14.5' : '55',
    image: CAR_IMAGES[0],
    features: [] as string[],
  });

  const [loadingModalVisible, setLoadingModalVisible] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');

  const handleDecodeVin = async () => {
    const cleaned = normalizeVin(form.vin);
    if (!isValidVinFormat(cleaned)) {
      Alert.alert(
        'Invalid VIN',
        'A valid VIN has exactly 17 alphanumeric characters (excluding I, O, and Q).',
      );
      return;
    }

    setLoadingMessage('Decoding VIN via NHTSA & Gemini...');
    setLoadingModalVisible(true);
    const decoded = await decodeVin(cleaned);
    setLoadingModalVisible(false);

    if (!decoded) {
      Alert.alert('Decode Failed', 'Could not decode this VIN. Please fill in details manually.');
      return;
    }

    setForm((prev) => ({
      ...prev,
      vin: cleaned,
      year: decoded.year || prev.year,
      make: decoded.make || prev.make,
      model: decoded.model || prev.model,
      trim: decoded.trim || prev.trim,
      engine: decoded.engine || prev.engine,
      fuelType: decoded.fuelType || prev.fuelType,
      displacementL: decoded.displacementL ? decoded.displacementL.toFixed(1) : prev.displacementL,
    }));

    Alert.alert(
      'VIN Decoded',
      `Auto-filled ${decoded.year || ''} ${decoded.make || ''} ${decoded.model || ''} (${decoded.source.toUpperCase()}).`,
    );
  };

  const handlePickPhoto = async (source: 'camera' | 'library') => {
    const uri = await pickVehiclePhoto(source);
    if (uri) {
      setForm((prev) => ({ ...prev, image: uri }));
    }
  };

  const toggleFeature = (feature: string) => {
    setForm((prev) => ({
      ...prev,
      features: prev.features.includes(feature)
        ? prev.features.filter((f) => f !== feature)
        : [...prev.features, feature],
    }));
  };

  const handleAdd = () => {
    if (!form.make.trim() || !form.model.trim()) {
      Alert.alert('Missing Information', 'Please select a Make and enter a Model.');
      return;
    }

    const rawMileage = parseFloat(form.mileage);
    const canonicalMileageKm =
      !isNaN(rawMileage) && rawMileage >= 0 ? Math.round(displayToKm(rawMileage, units)) : 0;

    const rawTank = parseFloat(form.fuelTankSize);
    const canonicalTankL =
      !isNaN(rawTank) && rawTank > 0 ? Math.round(displayToLiters(rawTank, units) * 10) / 10 : 55;

    const disp = parseFloat(form.displacementL);
    const newVehicleId = Date.now().toString();

    addVehicle({
      id: newVehicleId,
      vin: normalizeVin(form.vin),
      licensePlate: form.licensePlate.trim().toUpperCase(),
      year: form.year.trim(),
      make: form.make.trim(),
      model: form.model.trim(),
      trim: form.trim.trim(),
      engine: form.engine.trim(),
      fuelType: form.fuelType,
      displacementL: !isNaN(disp) && disp > 0 ? disp : undefined,
      mileage: canonicalMileageKm,
      fuelTankSize: canonicalTankL,
      image: form.image || CAR_IMAGES[Math.floor(Math.random() * CAR_IMAGES.length)],
      features: form.features,
    });

    // Background enrichment for common issues via Gemini
    const issuePrompt = `Identify 3 common technical issues for a ${form.year} ${form.make} ${form.model} ${form.engine}. Return ONLY a JSON array: [{"title": "...", "symptoms": "...", "fix": "..."}]`;
    callGemini({ prompt: issuePrompt, isJson: true, modelTier: 'fast' }).then((res) => {
      if (res) {
        try {
          const issues = JSON.parse(res);
          if (Array.isArray(issues)) {
            updateVehicle(newVehicleId, { commonIssues: issues });
          }
        } catch {
          // Ignore malformed background AI output
        }
      }
    });

    navigation.goBack();
  };

  const renderBackAction = () => (
    <TopNavigationAction
      icon={<ArrowLeft color={theme['text-basic-color']} />}
      onPress={() => navigation.goBack()}
    />
  );

  return (
    <Layout style={{ flex: 1 }}>
      <TopNavigation
        title="Add Vehicle"
        alignment="center"
        accessoryLeft={renderBackAction}
        style={{ paddingTop: Math.max(insets.top, 12) }}
      />
      <Divider />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Vehicle Photo Picker */}
        <View style={styles.photoCard}>
          <Image source={{ uri: form.image }} style={styles.photoPreview} />
          <View style={styles.photoButtons}>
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
        </View>

        {/* VIN & License Plate */}
        <Layout
          level="2"
          style={[styles.optionsContainer, { borderColor: theme['border-basic-color-3'] }]}
        >
          <Text category="s1" style={{ marginBottom: 10, fontWeight: '700' }}>
            Vehicle Identification
          </Text>
          <View style={styles.vinRow}>
            <Input
              label="VIN (17 chars)"
              placeholder="e.g. WF0..."
              autoCapitalize="characters"
              maxLength={17}
              value={form.vin}
              onChangeText={(t) => setForm({ ...form, vin: t.toUpperCase() })}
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
            placeholder="e.g. 5A2 9410"
            autoCapitalize="characters"
            value={form.licensePlate}
            onChangeText={(t) => setForm({ ...form, licensePlate: t.toUpperCase() })}
            style={{ marginTop: 10 }}
          />
        </Layout>

        <SimpleSelect
          label="Make *"
          value={form.make}
          options={carBrands}
          onSelect={(v) => setForm({ ...form, make: v })}
        />

        <Input
          label="Model *"
          placeholder="e.g. Focus"
          value={form.model}
          onChangeText={(t) => setForm({ ...form, model: t })}
          style={styles.input}
        />

        <View style={styles.row}>
          <Input
            label="Year"
            placeholder="2018"
            keyboardType="numeric"
            value={form.year}
            onChangeText={(t) => setForm({ ...form, year: t })}
            style={[styles.input, { flex: 1, marginRight: 8 }]}
          />
          <Input
            label={`Odometer (${distUnit})`}
            placeholder="0"
            keyboardType="numeric"
            value={form.mileage}
            onChangeText={(t) => setForm({ ...form, mileage: t })}
            style={[styles.input, { flex: 1, marginLeft: 8 }]}
          />
        </View>

        <Layout
          level="2"
          style={[styles.optionsContainer, { borderColor: theme['border-basic-color-3'] }]}
        >
          <Text category="s1" style={{ marginBottom: 10, fontWeight: '700' }}>
            Powertrain & Tank
          </Text>

          <SimpleSelect
            label="Fuel Type (used for OBD fuel math)"
            value={form.fuelType}
            options={FUEL_TYPES}
            onSelect={(v) => setForm({ ...form, fuelType: v as FuelType })}
          />

          <Input
            label="Engine"
            placeholder="e.g. 1.5L EcoBoost"
            value={form.engine}
            onChangeText={(v) => setForm({ ...form, engine: v })}
            style={styles.input}
          />
          <Input
            label="Trim"
            placeholder="e.g. Titanium / ST-Line"
            value={form.trim}
            onChangeText={(v) => setForm({ ...form, trim: v })}
            style={styles.input}
          />

          <View style={styles.row}>
            <Input
              label="Displacement (L)"
              placeholder="e.g. 2.0"
              keyboardType="decimal-pad"
              value={form.displacementL}
              onChangeText={(t) => setForm({ ...form, displacementL: t })}
              style={[styles.input, { flex: 1, marginRight: 8, marginBottom: 0 }]}
            />
            <Input
              label={`Tank Size (${volUnit})`}
              placeholder={units === 'imperial' ? '14.5' : '55'}
              keyboardType="decimal-pad"
              value={form.fuelTankSize}
              onChangeText={(t) => setForm({ ...form, fuelTankSize: t })}
              style={[styles.input, { flex: 1, marginLeft: 8, marginBottom: 0 }]}
            />
          </View>
        </Layout>

        <Text category="s1" style={{ marginTop: 8, marginBottom: 10, fontWeight: '700' }}>
          Equipment & Features
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {COMMON_FEATURES.map((feature) => {
            const isSelected = form.features.includes(feature);
            return (
              <TouchableOpacity
                key={feature}
                onPress={() => toggleFeature(feature)}
                style={[
                  styles.featureChip,
                  {
                    backgroundColor: isSelected
                      ? theme['color-primary-100']
                      : theme['background-basic-color-1'],
                    borderColor: isSelected
                      ? theme['color-primary-500']
                      : theme['border-basic-color-3'],
                  },
                ]}
              >
                <Text
                  category="c1"
                  style={{
                    color: isSelected
                      ? theme['color-primary-700']
                      : theme['text-basic-color'],
                  }}
                >
                  {feature}
                </Text>
                {isSelected ? (
                  <CheckSquare
                    size={14}
                    color={theme['color-primary-700']}
                    style={{ marginLeft: 6 }}
                  />
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>

        <Button style={{ marginTop: 24 }} size="large" onPress={handleAdd}>
          Save Vehicle
        </Button>
      </ScrollView>

      <LoadingModal
        visible={loadingModalVisible}
        message={loadingMessage}
        subtitle="Using NHTSA vPIC & Gemini AI"
      />
    </Layout>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 48 },
  photoCard: { marginBottom: 18 },
  photoPreview: {
    width: '100%',
    height: 170,
    borderRadius: 16,
    marginBottom: 10,
    backgroundColor: '#111827',
  },
  photoButtons: { flexDirection: 'row', gap: 10 },
  vinRow: { flexDirection: 'row', alignItems: 'center' },
  input: { marginBottom: 14 },
  row: { flexDirection: 'row' },
  optionsContainer: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 16,
  },
  featureChip: {
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
});
