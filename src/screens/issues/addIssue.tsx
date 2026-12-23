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

const ISSUE_TYPES = [
  { value: 'Engine', label: 'Engine' },
  { value: 'Transmission', label: 'Transmission' },
  { value: 'Brakes', label: 'Brakes' },
  { value: 'Suspension', label: 'Suspension & Steering' },
  { value: 'Electrical', label: 'Electrical System' },
  { value: 'Cooling', label: 'Cooling System' },
  { value: 'Exhaust', label: 'Exhaust' },
  { value: 'Fuel', label: 'Fuel System' },
  { value: 'Body', label: 'Body & Exterior' },
  { value: 'Interior', label: 'Interior' },
  { value: 'OBD Fault', label: 'OBD Diagnostic Fault' },
  { value: 'Other', label: 'Other' },
];

export default function AddIssueScreen({
  route,
  navigation,
}: {
  route: {
    params: {
      vehicleId: string;
      prefillType?: string;
      prefillNotes?: string;
      dtcCode?: string;
    };
  };
  navigation: any;
}) {
  const { vehicleId, prefillType, prefillNotes, dtcCode } = route.params;
  const { addIssueLog, vehicles } = useVehicles();
  const { units, distUnit, currencySymbol } = useSettings();
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const vehicle = vehicles.find((v) => v.id === vehicleId);

  const [form, setForm] = useState({
    type: prefillType || (dtcCode ? 'OBD Fault' : ''),
    date: new Date().toISOString().split('T')[0],
    cost: '',
    mileage: vehicle ? Math.round(kmToDisplay(vehicle.mileage, units)).toString() : '',
    notes: prefillNotes || '',
  });
  const [attachments, setAttachments] = useState<MediaAttachment[]>([]);

  const handleSave = () => {
    if (!form.type) {
      Alert.alert('Missing Category', 'Please select an issue category.');
      return;
    }

    const mileageDisplay = parseFloat(form.mileage);
    const canonicalKm =
      !isNaN(mileageDisplay) && mileageDisplay >= 0
        ? Math.round(displayToKm(mileageDisplay, units))
        : vehicle?.mileage || 0;

    addIssueLog(vehicleId, {
      id: Date.now().toString(),
      type: form.type,
      date: form.date,
      cost: parseFloat(form.cost) || 0,
      mileage: canonicalKm,
      notes: form.notes.trim(),
      dtcCode,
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
        title="Log Issue"
        alignment="center"
        accessoryLeft={renderBack}
        style={{ paddingTop: Math.max(insets.top, 12) }}
      />
      <Divider />
      <Layout style={{ flex: 1 }} level="2">
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <SimpleSelect
            label="Issue Category *"
            value={form.type}
            options={ISSUE_TYPES}
            onSelect={(v) => setForm({ ...form, type: v })}
          />

          <DatePickerInput
            label="Date"
            value={form.date}
            onChange={(d) => setForm({ ...form, date: d })}
          />

          <View style={styles.row}>
            <Input
              label={`Est. Cost (${currencySymbol})`}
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
            label="Description / Symptoms"
            multiline={true}
            textStyle={{ minHeight: 80 }}
            value={form.notes}
            onChangeText={(t) => setForm({ ...form, notes: t })}
            style={styles.input}
            placeholder="Describe the problem, warning lights, or sounds..."
          />

          <AttachmentPicker
            label="Photos (Damage / Warning Lights)"
            attachments={attachments}
            onChange={setAttachments}
          />

          <Button size="large" style={{ marginTop: 12 }} status="warning" onPress={handleSave}>
            Log Issue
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
