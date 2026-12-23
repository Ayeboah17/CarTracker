import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import {
  Button,
  Divider,
  Input,
  Layout,
  TopNavigation,
  TopNavigationAction,
  useTheme,
} from '@ui-kitten/components';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';
import { useVehicles } from '@/context/vehicleContext';
import { useSettings } from '@/context/settingsContext';
import SimpleSelect from '@/components/ui/SimpleSelect';
import DatePickerInput from '@/components/ui/DatePickerInput';
import AttachmentPicker from '@/components/ui/AttachmentPicker';
import { MediaAttachment } from '@/src/types/vehicle';
import { displayToKm, kmToDisplay } from '@/src/utils/units';

const DEFAULT_SERVICE_TYPES = [
  { value: 'oil_change', label: 'Oil Change' },
  { value: 'inspection', label: 'Annual Inspection' },
  { value: 'brake_fluid', label: 'Brake Fluid' },
  { value: 'spark_plugs', label: 'Spark Plugs' },
  { value: 'air_filter', label: 'Air Filter' },
  { value: 'timing_belt', label: 'Timing Belt (Wet)' },
  { value: 'tire_rotation', label: 'Tire Rotation' },
  { value: 'other', label: 'Other' },
];

export default function AddServiceScreen({
  route,
  navigation,
}: {
  route: { params: { vehicleId: string } };
  navigation: any;
}) {
  const { vehicleId } = route.params;
  const { addServiceLog, vehicles } = useVehicles();
  const { units, distUnit, currencySymbol } = useSettings();
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const vehicle = vehicles.find((v) => v.id === vehicleId);

  const [form, setForm] = useState({
    type: '',
    date: new Date().toISOString().split('T')[0],
    cost: '',
    mileage: vehicle ? Math.round(kmToDisplay(vehicle.mileage, units)).toString() : '',
    notes: '',
  });
  const [attachments, setAttachments] = useState<MediaAttachment[]>([]);

  const serviceOptions = [
    ...DEFAULT_SERVICE_TYPES,
    ...(vehicle?.customServices || []).map((s) => ({ value: s.key, label: s.label })),
  ];

  const handleSave = () => {
    if (!form.type) {
      Alert.alert('Missing Service Type', 'Please select a service type.');
      return;
    }
    const costVal = parseFloat(form.cost);
    if (isNaN(costVal) || costVal < 0) {
      Alert.alert('Invalid Cost', 'Please enter a valid cost (enter 0 if DIY/free).');
      return;
    }

    const mileageDisplay = parseFloat(form.mileage);
    const canonicalKm =
      !isNaN(mileageDisplay) && mileageDisplay >= 0
        ? Math.round(displayToKm(mileageDisplay, units))
        : vehicle?.mileage || 0;

    addServiceLog(vehicleId, {
      id: Date.now().toString(),
      type: form.type,
      date: form.date,
      cost: costVal,
      mileage: canonicalKm,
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
        title="Add Service Log"
        alignment="center"
        accessoryLeft={renderBack}
        style={{ paddingTop: Math.max(insets.top, 12) }}
      />
      <Divider />
      <Layout style={{ flex: 1 }} level="2">
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <SimpleSelect
            label="Service Type *"
            value={form.type}
            options={serviceOptions}
            onSelect={(v) => setForm({ ...form, type: v })}
          />

          <DatePickerInput
            label="Date"
            value={form.date}
            onChange={(d) => setForm({ ...form, date: d })}
          />

          <View style={styles.row}>
            <Input
              label={`Cost (${currencySymbol}) *`}
              keyboardType="decimal-pad"
              value={form.cost}
              onChangeText={(t) => setForm({ ...form, cost: t })}
              style={[styles.input, { flex: 1, marginRight: 8 }]}
            />
            <Input
              label={`Mileage (${distUnit})`}
              keyboardType="numeric"
              value={form.mileage}
              onChangeText={(t) => setForm({ ...form, mileage: t })}
              style={[styles.input, { flex: 1, marginLeft: 8 }]}
            />
          </View>

          <Input
            label="Notes"
            multiline={true}
            textStyle={{ minHeight: 70 }}
            value={form.notes}
            onChangeText={(t) => setForm({ ...form, notes: t })}
            style={styles.input}
          />

          <AttachmentPicker
            label="Receipts & Invoices"
            attachments={attachments}
            onChange={setAttachments}
          />

          <Button size="large" style={{ marginTop: 12 }} onPress={handleSave}>
            Save Record
          </Button>
        </ScrollView>
      </Layout>
    </Layout>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 48 },
  row: { flexDirection: 'row' },
  input: { marginBottom: 14 },
});
