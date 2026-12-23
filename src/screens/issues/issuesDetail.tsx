import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import {
  Button,
  Card,
  Input,
  Layout,
  Modal,
  Text,
  TopNavigation,
  TopNavigationAction,
  useTheme,
} from '@ui-kitten/components';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Gauge,
  Trash2,
  Wallet,
} from 'lucide-react-native';
import { useVehicles } from '@/context/vehicleContext';
import { useSettings } from '@/context/settingsContext';
import AttachmentPicker from '@/components/ui/AttachmentPicker';
import { displayToKm, formatDistance, kmToDisplay } from '@/src/utils/units';
import { createId } from '@/src/utils/id';

export default function IssueDetailScreen({
  route,
  navigation,
}: {
  route: { params: { vehicleId: string; issueId: string } };
  navigation: any;
}) {
  const { vehicleId, issueId } = route.params;
  const { vehicles, deleteIssueLog, addServiceLog } = useVehicles();
  const { units, distUnit, currencySymbol, formatMoney } = useSettings();
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const vehicle = vehicles.find((v) => v.id === vehicleId);
  const issue = vehicle?.issueLogs?.find((i) => i.id === issueId);

  const [resolveModalVisible, setResolveModalVisible] = useState(false);
  const [finalCost, setFinalCost] = useState(issue?.cost?.toString() || '');
  const [finalMileage, setFinalMileage] = useState(
    vehicle ? Math.round(kmToDisplay(vehicle.mileage, units)).toString() : '',
  );
  const [finalNotes, setFinalNotes] = useState(issue?.notes || '');

  if (!vehicle || !issue) return null;

  const handleDelete = () => {
    Alert.alert('Delete Issue', 'Remove this issue record?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteIssueLog(vehicleId, issueId);
          navigation.goBack();
        },
      },
    ]);
  };

  const confirmResolve = () => {
    const cost = parseFloat(finalCost);
    const mileageDisplay = parseFloat(finalMileage);

    if (isNaN(mileageDisplay) || mileageDisplay < 0) {
      Alert.alert('Error', `Please enter a valid mileage (${distUnit}).`);
      return;
    }

    addServiceLog(vehicleId, {
      id: createId(),
      type: issue.type === 'Other' ? 'Repair' : issue.type,
      date: new Date().toISOString().split('T')[0],
      cost: isNaN(cost) ? 0 : cost,
      mileage: Math.round(displayToKm(mileageDisplay, units)),
      notes: `Resolved Issue: ${issue.type}. ${finalNotes}`.trim(),
      attachments: issue.attachments,
    });
    deleteIssueLog(vehicleId, issueId);
    setResolveModalVisible(false);
    navigation.goBack();
  };

  const renderBackAction = () => (
    <TopNavigationAction
      icon={<ArrowLeft color={theme['text-basic-color']} />}
      onPress={() => navigation.goBack()}
    />
  );
  const renderRightAction = () => (
    <TopNavigationAction
      icon={<Trash2 color={theme['color-danger-500']} />}
      onPress={handleDelete}
    />
  );

  return (
    <Layout style={styles.container} level="2">
      <TopNavigation
        title="Issue Details"
        alignment="center"
        accessoryLeft={renderBackAction}
        accessoryRight={renderRightAction}
        style={{ backgroundColor: 'transparent', paddingTop: Math.max(insets.top, 12) }}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.headerContainer}>
          <View style={[styles.iconCircle, { backgroundColor: theme['color-warning-100'] }]}>
            <AlertCircle size={32} color={theme['color-warning-600']} />
          </View>
          <Text category="h4" style={styles.title}>
            {issue.type}
            {issue.dtcCode ? ` (${issue.dtcCode})` : ''}
          </Text>
          <Text category="c1" appearance="hint">
            {new Date(issue.date).toLocaleDateString()}
          </Text>
        </View>

        <View style={styles.statsRow}>
          <Layout level="1" style={styles.statCard}>
            <Gauge size={20} color={theme['text-hint-color']} />
            <Text category="s1" style={{ marginTop: 8, fontWeight: '700' }}>
              {formatDistance(issue.mileage, units)}
            </Text>
            <Text category="c2" appearance="hint">
              {distUnit} Reported
            </Text>
          </Layout>
          <Layout level="1" style={styles.statCard}>
            <Wallet size={20} color={theme['text-hint-color']} />
            <Text category="s1" style={{ marginTop: 8, fontWeight: '700' }}>
              {formatMoney(issue.cost, 0)}
            </Text>
            <Text category="c2" appearance="hint">
              Est. Cost
            </Text>
          </Layout>
        </View>

        <Layout level="1" style={styles.descCard}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
            <ClipboardList size={18} color={theme['text-basic-color']} />
            <Text category="h6" style={{ marginLeft: 8 }}>
              Symptoms
            </Text>
          </View>
          <Text category="p1" style={{ lineHeight: 24 }}>
            {issue.notes || 'No details provided.'}
          </Text>
        </Layout>

        {issue.attachments && issue.attachments.length > 0 ? (
          <Layout level="1" style={[styles.descCard, { marginTop: 16 }]}>
            <AttachmentPicker label="Attached Photos" attachments={issue.attachments} readOnly={true} />
          </Layout>
        ) : null}

        <Button
          style={{ marginTop: 24 }}
          status="success"
          size="large"
          accessoryLeft={<CheckCircle2 color="white" size={20} />}
          onPress={() => setResolveModalVisible(true)}
        >
          Mark as Resolved
        </Button>
      </ScrollView>

      <Modal
        visible={resolveModalVisible}
        backdropStyle={styles.backdrop}
        onBackdropPress={() => setResolveModalVisible(false)}
        style={{ width: '90%' }}
      >
        <Card disabled={true} style={{ borderRadius: 16 }}>
          <Text category="h6" style={{ marginBottom: 16 }}>
            Complete Repair
          </Text>
          <Input
            label={`Final Cost (${currencySymbol})`}
            keyboardType="decimal-pad"
            value={finalCost}
            onChangeText={setFinalCost}
            style={{ marginBottom: 12 }}
          />
          <Input
            label={`Current Mileage (${distUnit})`}
            keyboardType="numeric"
            value={finalMileage}
            onChangeText={setFinalMileage}
            style={{ marginBottom: 12 }}
          />
          <Input
            label="Resolution Notes"
            multiline={true}
            textStyle={{ minHeight: 64 }}
            value={finalNotes}
            onChangeText={setFinalNotes}
            style={{ marginBottom: 16 }}
          />
          <View style={styles.modalFooter}>
            <Button appearance="ghost" onPress={() => setResolveModalVisible(false)}>
              Cancel
            </Button>
            <Button status="success" onPress={confirmResolve}>
              Confirm
            </Button>
          </View>
        </Card>
      </Modal>
    </Layout>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 20, paddingBottom: 48 },
  headerContainer: { alignItems: 'center', marginBottom: 26 },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: { marginBottom: 4, textAlign: 'center', fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  statCard: { flex: 1, padding: 16, borderRadius: 16, alignItems: 'center' },
  descCard: { padding: 20, borderRadius: 18 },
  backdrop: { backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  modalFooter: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12 },
});
