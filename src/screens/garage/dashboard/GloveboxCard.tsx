import React, { useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Button, Card, Input, Layout, Modal, Text, useTheme } from '@ui-kitten/components';
import {
  Calendar,
  CreditCard,
  Droplet,
  Edit3,
  FileCheck,
  Gauge,
  Hash,
  ShieldCheck,
  X,
} from 'lucide-react-native';
import { GloveboxSpecs, Vehicle } from '@/src/types/vehicle';
import { useSettings } from '@/context/settingsContext';
import {
  displayPressureToKpa,
  displayToLiters,
  kpaToDisplayPressure,
  litersToDisplay,
} from '@/src/utils/units';
import DatePickerInput from '@/components/ui/DatePickerInput';

function getExpiryStatus(iso?: string): { text: string; status: 'basic' | 'warning' | 'danger' } | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return null;
  const due = new Date(`${iso.slice(0, 10)}T23:59:59`);
  if (isNaN(due.getTime())) return null;
  const days = Math.ceil((due.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (days < 0) return { text: `Expired ${Math.abs(days)}d ago`, status: 'danger' };
  if (days <= 30) return { text: `Due in ${days}d`, status: 'warning' };
  return { text: iso.slice(0, 10), status: 'basic' };
}

export default function GloveboxCard({
  vehicle,
  onSave,
}: {
  vehicle: Vehicle;
  onSave: (updates: { vin?: string; licensePlate?: string; glovebox: GloveboxSpecs }) => void;
}) {
  const theme = useTheme();
  const { units, pressureUnit, volUnit } = useSettings();
  const g = vehicle.glovebox || {};

  const [visible, setVisible] = useState(false);
  const [vin, setVin] = useState(vehicle.vin || '');
  const [plate, setPlate] = useState(vehicle.licensePlate || '');
  const [tireSize, setTireSize] = useState(g.tireSize || '');
  const [frontPressure, setFrontPressure] = useState(
    g.frontTireKpa ? kpaToDisplayPressure(g.frontTireKpa, units).toFixed(1) : '',
  );
  const [rearPressure, setRearPressure] = useState(
    g.rearTireKpa ? kpaToDisplayPressure(g.rearTireKpa, units).toFixed(1) : '',
  );
  const [oilSpec, setOilSpec] = useState(g.oilSpec || '');
  const [oilCapacity, setOilCapacity] = useState(
    g.oilCapacityL ? litersToDisplay(g.oilCapacityL, units).toFixed(1) : '',
  );
  const [insuranceExpiry, setInsuranceExpiry] = useState(g.insuranceExpiry || '');
  const [inspectionExpiry, setInspectionExpiry] = useState(g.inspectionExpiry || '');
  const [registrationExpiry, setRegistrationExpiry] = useState(g.registrationExpiry || '');
  const [insuranceProvider, setInsuranceProvider] = useState(g.insuranceProvider || '');
  const [policyNumber, setPolicyNumber] = useState(g.policyNumber || '');

  const openModal = () => {
    const cur = vehicle.glovebox || {};
    setVin(vehicle.vin || '');
    setPlate(vehicle.licensePlate || '');
    setTireSize(cur.tireSize || '');
    setFrontPressure(
      cur.frontTireKpa ? kpaToDisplayPressure(cur.frontTireKpa, units).toFixed(1) : '',
    );
    setRearPressure(
      cur.rearTireKpa ? kpaToDisplayPressure(cur.rearTireKpa, units).toFixed(1) : '',
    );
    setOilSpec(cur.oilSpec || '');
    setOilCapacity(
      cur.oilCapacityL ? litersToDisplay(cur.oilCapacityL, units).toFixed(1) : '',
    );
    setInsuranceExpiry(cur.insuranceExpiry || '');
    setInspectionExpiry(cur.inspectionExpiry || '');
    setRegistrationExpiry(cur.registrationExpiry || '');
    setInsuranceProvider(cur.insuranceProvider || '');
    setPolicyNumber(cur.policyNumber || '');
    setVisible(true);
  };

  const handleSave = () => {
    const fVal = parseFloat(frontPressure);
    const rVal = parseFloat(rearPressure);
    const oilCapVal = parseFloat(oilCapacity);

    onSave({
      vin: vin.trim().toUpperCase(),
      licensePlate: plate.trim().toUpperCase(),
      glovebox: {
        tireSize: tireSize.trim(),
        frontTireKpa: !isNaN(fVal) && fVal > 0 ? displayPressureToKpa(fVal, units) : null,
        rearTireKpa: !isNaN(rVal) && rVal > 0 ? displayPressureToKpa(rVal, units) : null,
        oilSpec: oilSpec.trim(),
        oilCapacityL:
          !isNaN(oilCapVal) && oilCapVal > 0 ? displayToLiters(oilCapVal, units) : null,
        insuranceExpiry: insuranceExpiry.trim(),
        inspectionExpiry: inspectionExpiry.trim(),
        registrationExpiry: registrationExpiry.trim(),
        insuranceProvider: insuranceProvider.trim(),
        policyNumber: policyNumber.trim(),
      },
    });
    setVisible(false);
  };

  const insStatus = getExpiryStatus(g.insuranceExpiry);
  const motStatus = getExpiryStatus(g.inspectionExpiry);
  const regStatus = getExpiryStatus(g.registrationExpiry);

  const pressureSummary =
    g.frontTireKpa || g.rearTireKpa
      ? `F: ${g.frontTireKpa ? kpaToDisplayPressure(g.frontTireKpa, units).toFixed(1) : '-'} / R: ${g.rearTireKpa ? kpaToDisplayPressure(g.rearTireKpa, units).toFixed(1) : '-'} ${pressureUnit}`
      : 'Not set';

  return (
    <>
      <Layout level="1" style={styles.card}>
        <View style={styles.headerRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={20} color={theme['color-primary-500']} />
            <Text category="h6" style={{ fontWeight: '700' }}>
              Glovebox & Vehicle ID
            </Text>
          </View>
          <TouchableOpacity onPress={openModal} style={styles.editBtn}>
            <Edit3 size={16} color={theme['color-primary-500']} />
            <Text category="c1" status="primary" style={{ marginLeft: 4, fontWeight: '600' }}>
              Edit
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.grid}>
          <View style={[styles.itemBox, { backgroundColor: theme['background-basic-color-2'] }]}>
            <View style={styles.itemLabelRow}>
              <CreditCard size={13} color={theme['text-hint-color']} />
              <Text category="c2" appearance="hint" style={{ marginLeft: 4 }}>
                License Plate
              </Text>
            </View>
            <Text category="s1" style={{ fontWeight: '700', letterSpacing: 1 }}>
              {vehicle.licensePlate || 'Not set'}
            </Text>
          </View>

          <View style={[styles.itemBox, { backgroundColor: theme['background-basic-color-2'] }]}>
            <View style={styles.itemLabelRow}>
              <Hash size={13} color={theme['text-hint-color']} />
              <Text category="c2" appearance="hint" style={{ marginLeft: 4 }}>
                VIN
              </Text>
            </View>
            <Text category="c1" style={{ fontWeight: '700' }} numberOfLines={1}>
              {vehicle.vin || 'Not set'}
            </Text>
          </View>

          <View style={[styles.itemBox, { backgroundColor: theme['background-basic-color-2'] }]}>
            <View style={styles.itemLabelRow}>
              <Gauge size={13} color={theme['text-hint-color']} />
              <Text category="c2" appearance="hint" style={{ marginLeft: 4 }}>
                Tires ({g.tireSize || 'Size N/A'})
              </Text>
            </View>
            <Text category="c1" style={{ fontWeight: '600' }}>
              {pressureSummary}
            </Text>
          </View>

          <View style={[styles.itemBox, { backgroundColor: theme['background-basic-color-2'] }]}>
            <View style={styles.itemLabelRow}>
              <Droplet size={13} color={theme['text-hint-color']} />
              <Text category="c2" appearance="hint" style={{ marginLeft: 4 }}>
                Oil Spec
              </Text>
            </View>
            <Text category="c1" style={{ fontWeight: '600' }} numberOfLines={1}>
              {g.oilSpec || 'Not set'}
              {g.oilCapacityL
                ? ` (${litersToDisplay(g.oilCapacityL, units).toFixed(1)} ${volUnit})`
                : ''}
            </Text>
          </View>
        </View>

        {(insStatus || motStatus || regStatus) ? (
          <View style={styles.renewalsWrap}>
            {insStatus ? (
              <View style={styles.renewalRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <ShieldCheck size={14} color={theme['text-hint-color']} />
                  <Text category="c1">
                    Insurance{g.insuranceProvider ? ` (${g.insuranceProvider})` : ''}
                  </Text>
                </View>
                <Text category="c1" status={insStatus.status} style={{ fontWeight: '700' }}>
                  {insStatus.text}
                </Text>
              </View>
            ) : null}
            {motStatus ? (
              <View style={styles.renewalRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <FileCheck size={14} color={theme['text-hint-color']} />
                  <Text category="c1">MOT / Inspection</Text>
                </View>
                <Text category="c1" status={motStatus.status} style={{ fontWeight: '700' }}>
                  {motStatus.text}
                </Text>
              </View>
            ) : null}
            {regStatus ? (
              <View style={styles.renewalRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Calendar size={14} color={theme['text-hint-color']} />
                  <Text category="c1">Registration</Text>
                </View>
                <Text category="c1" status={regStatus.status} style={{ fontWeight: '700' }}>
                  {regStatus.text}
                </Text>
              </View>
            ) : null}
          </View>
        ) : (
          <Text category="c2" appearance="hint" style={{ marginTop: 10 }}>
            Tap Edit to add renewal dates (Insurance, MOT/Inspection, Registration) for automatic
            reminders.
          </Text>
        )}
      </Layout>

      <Modal
        visible={visible}
        backdropStyle={styles.backdrop}
        onBackdropPress={() => setVisible(false)}
        style={styles.modal}
      >
        <Card disabled={true} style={styles.modalCard}>
          <View style={styles.headerRow}>
            <Text category="h6">Glovebox & Vehicle Specs</Text>
            <TouchableOpacity onPress={() => setVisible(false)}>
              <X size={22} color={theme['text-basic-color']} />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ maxHeight: 460 }} showsVerticalScrollIndicator={false}>
            <Input
              label="License Plate"
              placeholder="e.g. 5A2 9410"
              autoCapitalize="characters"
              value={plate}
              onChangeText={setPlate}
              style={styles.input}
            />
            <Input
              label="VIN (17 Characters)"
              placeholder="WF0..."
              autoCapitalize="characters"
              maxLength={17}
              value={vin}
              onChangeText={setVin}
              style={styles.input}
            />
            <Input
              label="Tire Size"
              placeholder="e.g. 215/55 R16"
              value={tireSize}
              onChangeText={setTireSize}
              style={styles.input}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Input
                label={`Front Tire (${pressureUnit})`}
                placeholder={units === 'imperial' ? '33' : '2.3'}
                keyboardType="decimal-pad"
                value={frontPressure}
                onChangeText={setFrontPressure}
                style={[styles.input, { flex: 1 }]}
              />
              <Input
                label={`Rear Tire (${pressureUnit})`}
                placeholder={units === 'imperial' ? '32' : '2.2'}
                keyboardType="decimal-pad"
                value={rearPressure}
                onChangeText={setRearPressure}
                style={[styles.input, { flex: 1 }]}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Input
                label="Oil Viscosity / Spec"
                placeholder="e.g. 5W-20 WSS-M2C948-B"
                value={oilSpec}
                onChangeText={setOilSpec}
                style={[styles.input, { flex: 1.5 }]}
              />
              <Input
                label={`Capacity (${volUnit})`}
                placeholder="e.g. 4.1"
                keyboardType="decimal-pad"
                value={oilCapacity}
                onChangeText={setOilCapacity}
                style={[styles.input, { flex: 1 }]}
              />
            </View>

            <Input
              label="Insurance Provider"
              placeholder="Optional"
              value={insuranceProvider}
              onChangeText={setInsuranceProvider}
              style={styles.input}
            />
            <Input
              label="Policy Number"
              placeholder="Optional"
              value={policyNumber}
              onChangeText={setPolicyNumber}
              style={styles.input}
            />

            <DatePickerInput
              label="Insurance Expiry"
              value={insuranceExpiry}
              onChange={setInsuranceExpiry}
              allowClear={true}
            />
            <DatePickerInput
              label="MOT / Inspection Expiry"
              value={inspectionExpiry}
              onChange={setInspectionExpiry}
              allowClear={true}
            />
            <DatePickerInput
              label="Registration Expiry"
              value={registrationExpiry}
              onChange={setRegistrationExpiry}
              allowClear={true}
            />
          </ScrollView>

          <View style={styles.modalActions}>
            <Button appearance="ghost" onPress={() => setVisible(false)}>
              Cancel
            </Button>
            <Button onPress={handleSave}>Save Glovebox</Button>
          </View>
        </Card>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    padding: 18,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  itemBox: {
    width: '48%',
    padding: 12,
    borderRadius: 12,
  },
  itemLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  renewalsWrap: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(128,128,128,0.18)',
    gap: 8,
  },
  renewalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.55)' },
  modal: { width: '92%' },
  modalCard: { borderRadius: 18 },
  input: { marginBottom: 12 },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 12,
  },
});
