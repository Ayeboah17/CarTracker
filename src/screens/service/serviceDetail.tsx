import React from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import {
  Button,
  Layout,
  Text,
  TopNavigation,
  TopNavigationAction,
  useTheme,
} from '@ui-kitten/components';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Calendar,
  FileText,
  Gauge,
  Trash2,
  Wallet,
  Wrench,
} from 'lucide-react-native';
import { useSettings } from '@/context/settingsContext';
import { useVehicles } from '@/context/vehicleContext';
import AttachmentPicker from '@/components/ui/AttachmentPicker';
import { formatDistance } from '@/src/utils/units';

export default function ServiceDetailScreen({
  route,
  navigation,
}: {
  route: { params: { vehicleId: string; logId: string } };
  navigation: any;
}) {
  const { vehicleId, logId } = route.params;
  const { vehicles, deleteServiceLog } = useVehicles();
  const { units, distUnit, formatMoney } = useSettings();
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const vehicle = vehicles.find((v) => v.id === vehicleId);
  const log = vehicle?.logs?.find((l) => l.id === logId);

  if (!vehicle || !log) return null;

  const handleDelete = () => {
    Alert.alert('Delete Record', 'This action cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteServiceLog(vehicleId, logId);
          navigation.goBack();
        },
      },
    ]);
  };

  const renderBackAction = () => (
    <TopNavigationAction
      icon={<ArrowLeft color={theme['text-basic-color']} />}
      onPress={() => navigation.goBack()}
    />
  );

  return (
    <Layout style={styles.container} level="2">
      <TopNavigation
        title="Service Record"
        alignment="center"
        accessoryLeft={renderBackAction}
        style={{ backgroundColor: 'transparent', paddingTop: Math.max(insets.top, 12) }}
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.headerContainer}>
          <View
            style={[
              styles.iconCircle,
              { backgroundColor: theme['color-success-100'] },
            ]}
          >
            <Wrench size={32} color={theme['color-success-600']} />
          </View>
          <Text category="h4" style={styles.title}>
            {log.type.replace(/_/g, ' ')}
          </Text>
          <View style={styles.dateChip}>
            <Calendar size={14} color={theme['text-hint-color']} />
            <Text category="c1" appearance="hint" style={{ marginLeft: 6 }}>
              {new Date(log.date).toLocaleDateString(undefined, {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <Layout level="1" style={styles.statCard}>
            <View
              style={[
                styles.statIcon,
                { backgroundColor: theme['color-primary-100'] },
              ]}
            >
              <Gauge size={20} color={theme['color-primary-600']} />
            </View>
            <View>
              <Text category="c2" appearance="hint">
                Mileage
              </Text>
              <Text category="h6">
                {formatDistance(log.mileage, units)} <Text category="c1">{distUnit}</Text>
              </Text>
            </View>
          </Layout>

          <Layout level="1" style={styles.statCard}>
            <View
              style={[
                styles.statIcon,
                { backgroundColor: theme['color-warning-100'] },
              ]}
            >
              <Wallet size={20} color={theme['color-warning-600']} />
            </View>
            <View>
              <Text category="c2" appearance="hint">
                Cost
              </Text>
              <Text category="h6">{formatMoney(log.cost, 2)}</Text>
            </View>
          </Layout>
        </View>

        <Layout level="1" style={styles.notesCard}>
          <View style={styles.sectionHeader}>
            <FileText size={18} color={theme['text-hint-color']} />
            <Text category="s1" style={{ marginLeft: 8, color: theme['text-hint-color'] }}>
              Notes
            </Text>
          </View>
          <Text category="p1" style={{ lineHeight: 24 }}>
            {log.notes || 'No notes provided for this service.'}
          </Text>
        </Layout>

        {log.attachments && log.attachments.length > 0 ? (
          <Layout level="1" style={styles.notesCard}>
            <AttachmentPicker
              label="Attached Receipts & Photos"
              attachments={log.attachments}
              readOnly={true}
            />
          </Layout>
        ) : null}

        <Button
          status="danger"
          appearance="outline"
          style={{ marginTop: 12 }}
          accessoryLeft={<Trash2 size={18} color={theme['color-danger-500']} />}
          onPress={handleDelete}
        >
          Delete Service Record
        </Button>
      </ScrollView>
    </Layout>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 20, paddingBottom: 48 },
  headerContainer: { alignItems: 'center', marginBottom: 24 },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: { textAlign: 'center', fontWeight: '700', marginBottom: 6, textTransform: 'capitalize' },
  dateChip: { flexDirection: 'row', alignItems: 'center' },
  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 18 },
  statCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    gap: 10,
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notesCard: { padding: 18, borderRadius: 18, marginBottom: 16 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
});
