import React from 'react';
import { Alert, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Button, Card, Layout, Text, useTheme } from '@ui-kitten/components';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Download,
  Image as ImageIcon,
  Plus,
  Wallet,
  Wrench,
} from 'lucide-react-native';
import GeneralHeader from '@/components/GeneralHeader';
import { useSettings } from '@/context/settingsContext';
import { useVehicles } from '@/context/vehicleContext';
import { exportServiceLogsCsv } from '@/src/services/backupService';
import { formatDistance } from '@/src/utils/units';

export default function ServicesScreen({
  route,
  navigation,
}: {
  route: { params?: { vehicleId?: string } };
  navigation: any;
}) {
  const { vehicleId } = route.params || {};
  const { vehicles } = useVehicles();
  const { units, distUnit, formatMoney } = useSettings();
  const theme = useTheme();

  const vehicle = vehicles.find((v) => v.id === vehicleId);

  if (!vehicle) {
    return (
      <Layout style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text category="h6">No Vehicle Selected</Text>
        <Text appearance="hint">Please select a vehicle from the Garage.</Text>
      </Layout>
    );
  }

  const logs = vehicle.logs || [];
  const totalCost = logs.reduce((acc, log) => acc + (log.cost || 0), 0);

  const handleExportCsv = async () => {
    if (logs.length === 0) {
      Alert.alert('No Data', 'Add at least one service record before exporting CSV.');
      return;
    }
    try {
      await exportServiceLogsCsv(vehicle);
    } catch (e) {
      Alert.alert('Export Error', e instanceof Error ? e.message : 'Could not export CSV.');
    }
  };

  return (
    <Layout style={{ flex: 1 }} level="2">
      <GeneralHeader
        vehicle={vehicle}
        title="Services"
        rightAccessory={
          <TouchableOpacity onPress={handleExportCsv} style={{ padding: 6 }}>
            <Download size={20} color={theme['text-basic-color']} />
          </TouchableOpacity>
        }
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.statsRow}>
          <Layout level="1" style={styles.statCard}>
            <AlertCircle size={24} color={theme['color-info-500']} />
            <Text category="h5" style={{ marginTop: 8, fontWeight: '700' }}>
              {logs.length}
            </Text>
            <Text category="c2" appearance="hint">
              Completed Services
            </Text>
          </Layout>
          <Layout level="1" style={styles.statCard}>
            <Wallet size={24} color={theme['color-success-500']} />
            <Text category="h5" style={{ marginTop: 8, fontWeight: '700' }}>
              {formatMoney(totalCost, 0)}
            </Text>
            <Text category="c2" appearance="hint">
              Total Spent
            </Text>
          </Layout>
        </View>

        <View style={styles.actionRow}>
          <Button
            style={{ flex: 1, borderRadius: 12 }}
            accessoryLeft={<Plus color="white" size={18} />}
            onPress={() => navigation.navigate('AddService', { vehicleId: vehicle.id })}
          >
            Add Service
          </Button>
          <Button
            style={{ flex: 1, borderRadius: 12 }}
            appearance="outline"
            accessoryLeft={<BookOpen color={theme['color-primary-500']} size={18} />}
            onPress={() => navigation.navigate('Guides', { vehicleId: vehicle.id })}
          >
            DIY Guides
          </Button>
        </View>

        {/* Quick Guides Banner */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => navigation.navigate('Guides', { vehicleId: vehicle.id })}
        >
          <Layout level="1" style={styles.guidesBanner}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
              <View
                style={[
                  styles.guideIconBox,
                  { backgroundColor: theme['color-warning-100'] },
                ]}
              >
                <BookOpen size={20} color={theme['color-warning-600']} />
              </View>
              <View style={{ flex: 1 }}>
                <Text category="s1" style={{ fontWeight: '700' }}>
                  Repair Guides & Manuals
                </Text>
                <Text category="c2" appearance="hint">
                  {(vehicle.savedGuides || []).length} saved guide(s) • Generate AI manuals or
                  attach PDFs
                </Text>
              </View>
            </View>
            <ChevronRight size={20} color={theme['text-hint-color']} />
          </Layout>
        </TouchableOpacity>

        <Text category="h6" style={styles.sectionTitle}>
          Service History
        </Text>

        {logs.length === 0 ? (
          <View style={styles.emptyState}>
            <Wrench size={46} color={theme['text-hint-color']} />
            <Text appearance="hint" style={{ marginTop: 14 }}>
              No service history recorded yet.
            </Text>
          </View>
        ) : (
          logs.map((log) => (
            <Card
              key={log.id}
              style={styles.card}
              onPress={() =>
                navigation.navigate('ServiceDetail', { vehicleId: vehicle.id, logId: log.id })
              }
            >
              <View style={styles.logRow}>
                <View
                  style={[
                    styles.iconContainer,
                    { backgroundColor: theme['color-success-100'] },
                  ]}
                >
                  <CheckCircle2 size={22} color={theme['color-success-600']} />
                </View>
                <View style={styles.logDetails}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text category="s1" style={{ fontWeight: '700' }}>
                      {log.type.replace(/_/g, ' ')}
                    </Text>
                    {log.attachments && log.attachments.length > 0 ? (
                      <ImageIcon size={13} color={theme['color-primary-500']} />
                    ) : null}
                  </View>
                  <Text category="c1" appearance="hint">
                    {new Date(log.date).toLocaleDateString()} •{' '}
                    {formatDistance(log.mileage, units)} {distUnit}
                  </Text>
                  {log.notes ? (
                    <Text category="c2" appearance="hint" numberOfLines={1}>
                      {log.notes}
                    </Text>
                  ) : null}
                </View>
                <View style={styles.logRight}>
                  <Text category="s2" status="primary" style={{ fontWeight: '700' }}>
                    {formatMoney(log.cost, 0)}
                  </Text>
                </View>
              </View>
            </Card>
          ))
        )}
      </ScrollView>
    </Layout>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, paddingBottom: 115 },
  statsRow: { flexDirection: 'row', gap: 14 },
  statCard: {
    flex: 1,
    padding: 18,
    borderRadius: 16,
    alignItems: 'center',
    shadowOpacity: 0.05,
    elevation: 2,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 18,
    marginBottom: 16,
  },
  guidesBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 16,
    marginBottom: 20,
  },
  guideIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  sectionTitle: { marginBottom: 12, fontWeight: '700' },
  emptyState: { alignItems: 'center', marginTop: 44 },
  card: {
    marginBottom: 12,
    borderRadius: 14,
    borderWidth: 0,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  logRow: { flexDirection: 'row', alignItems: 'center' },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  logDetails: { flex: 1 },
  logRight: { alignItems: 'flex-end', minWidth: 64 },
});
