import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import {
  Button,
  Divider,
  Input,
  Layout,
  Text,
  Toggle,
  TopNavigation,
  TopNavigationAction,
  useTheme,
} from '@ui-kitten/components';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Fuel } from 'lucide-react-native';
import { useVehicles } from '@/context/vehicleContext';
import { useSettings } from '@/context/settingsContext';
import DatePickerInput from '@/components/ui/DatePickerInput';
import AttachmentPicker from '@/components/ui/AttachmentPicker';
import { MediaAttachment } from '@/src/types/vehicle';
import {
  displayPricePerUnitToPerLiter,
  displayToKm,
  displayToLiters,
  kmToDisplay,
} from '@/src/utils/units';

export default function AddFillupScreen({
  route,
  navigation,
}: {
  route: { params: { vehicleId: string } };
  navigation: any;
}) {
  const { vehicleId } = route.params;
  const { addFuelLog, vehicles } = useVehicles();
  const { units, distUnit, volUnit, currencySymbol } = useSettings();
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const vehicle = vehicles.find((v) => v.id === vehicleId);

  const [form, setForm] = useState({
    date: new Date().toISOString().split('T')[0],
    cost: '',
    volume: '',
    pricePerUnit: '',
    mileage: vehicle ? Math.round(kmToDisplay(vehicle.mileage, units)).toString() : '',
    notes: '',
  });
  const [isFullTank, setIsFullTank] = useState(true);
  const [attachments, setAttachments] = useState<MediaAttachment[]>([]);

  const handleCostCalc = (val: string, type: 'volume' | 'pricePerUnit' | 'cost') => {
    const updatedForm = { ...form, [type]: val };

    const vol = parseFloat(updatedForm.volume);
    const ppu = parseFloat(updatedForm.pricePerUnit);
    const cost = parseFloat(updatedForm.cost);

    if (type === 'volume') {
      if (vol > 0 && ppu > 0) {
        updatedForm.cost = (vol * ppu).toFixed(2);
      } else if (vol > 0 && cost > 0) {
        updatedForm.pricePerUnit = (cost / vol).toFixed(3);
      }
    } else if (type === 'pricePerUnit') {
      if (vol > 0 && ppu > 0) {
        updatedForm.cost = (vol * ppu).toFixed(2);
      }
    } else if (type === 'cost') {
      if (vol > 0 && cost > 0) {
        updatedForm.pricePerUnit = (cost / vol).toFixed(3);
      }
    }

    setForm(updatedForm);
  };

  const handleSave = () => {
    const volDisplay = parseFloat(form.volume);
    const costVal = parseFloat(form.cost);
    const mileageDisplay = parseFloat(form.mileage);

    if (isNaN(mileageDisplay) || mileageDisplay < 0) {
      Alert.alert('Missing Odometer', `Please enter a valid odometer reading (${distUnit}).`);
      return;
    }
    if (isNaN(volDisplay) || volDisplay <= 0) {
      Alert.alert('Missing Volume', `Please enter the fuel volume (${volUnit}).`);
      return;
    }
    if (isNaN(costVal) || costVal <= 0) {
      Alert.alert('Missing Cost', 'Please enter a valid total cost.');
      return;
    }

    const parsedPpu = parseFloat(form.pricePerUnit);
    const displayPpu = !isNaN(parsedPpu) && parsedPpu > 0 ? parsedPpu : costVal / volDisplay;

    const canonicalVolumeL = displayToLiters(volDisplay, units);
    const canonicalPricePerLiter = displayPricePerUnitToPerLiter(displayPpu, units);
    const canonicalMileageKm = Math.round(displayToKm(mileageDisplay, units));

    addFuelLog(vehicleId, {
      id: Date.now().toString(),
      date: form.date,
      cost: costVal,
      volume: Math.round(canonicalVolumeL * 100) / 100,
      pricePerUnit: Math.round(canonicalPricePerLiter * 1000) / 1000,
      mileage: canonicalMileageKm,
      isFullTank,
      notes: form.notes.trim(),
      attachments,
    });
    navigation.goBack();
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
        title="Add Fill Up"
        alignment="center"
        accessoryLeft={renderBack}
        style={{ paddingTop: Math.max(insets.top, 12) }}
      />
      <Divider />
      <Layout style={{ flex: 1 }} level="2">
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <Fuel size={42} color={theme['color-info-500']} />
            <Text category="s1" appearance="hint" style={{ marginTop: 8 }}>
              Log your refueling ({distUnit}, {volUnit})
            </Text>
          </View>

          <DatePickerInput
            label="Date"
            value={form.date}
            onChange={(d) => setForm({ ...form, date: d })}
          />

          <Input
            label={`Current Odometer (${distUnit})`}
            keyboardType="numeric"
            value={form.mileage}
            onChangeText={(t) => setForm({ ...form, mileage: t })}
            style={styles.input}
          />

          <View style={styles.row}>
            <Input
              label={`Volume (${volUnit})`}
              keyboardType="decimal-pad"
              value={form.volume}
              onChangeText={(t) => handleCostCalc(t, 'volume')}
              style={[styles.input, { flex: 1, marginRight: 8 }]}
            />
            <Input
              label={`Price (${currencySymbol}/${volUnit})`}
              keyboardType="decimal-pad"
              value={form.pricePerUnit}
              onChangeText={(t) => handleCostCalc(t, 'pricePerUnit')}
              style={[styles.input, { flex: 1, marginLeft: 8 }]}
            />
          </View>

          <Input
            label={`Total Cost (${currencySymbol})`}
            keyboardType="decimal-pad"
            value={form.cost}
            onChangeText={(t) => handleCostCalc(t, 'cost')}
            style={styles.input}
            status="primary"
          />

          <Layout level="1" style={styles.toggleRow}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text category="s2">Full Tank Fill-Up</Text>
              <Text category="c2" appearance="hint">
                Turn off for partial top-ups so fuel efficiency stays accurate.
              </Text>
            </View>
            <Toggle checked={isFullTank} onChange={setIsFullTank} />
          </Layout>

          <Input
            label="Notes (Optional)"
            placeholder="Station, fuel grade (95/98/Diesel)..."
            value={form.notes}
            onChangeText={(t) => setForm({ ...form, notes: t })}
            style={styles.input}
          />

          <AttachmentPicker
            label="Fuel Receipt Photo"
            attachments={attachments}
            onChange={setAttachments}
          />

          <Button size="large" style={{ marginTop: 8 }} onPress={handleSave}>
            Save Fill Up
          </Button>
        </ScrollView>
      </Layout>
    </Layout>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 48 },
  header: { alignItems: 'center', marginBottom: 20 },
  row: { flexDirection: 'row' },
  input: { marginBottom: 14 },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 12,
    marginBottom: 16,
  },
});
