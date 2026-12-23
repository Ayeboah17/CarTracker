import React from 'react';
import { Alert, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Button, Layout, Text, useTheme } from '@ui-kitten/components';
import {
  Activity,
  Calendar,
  Download,
  Fuel,
  Image as ImageIcon,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react-native';
import GeneralHeader from '@/components/GeneralHeader';
import { useVehicles } from '@/context/vehicleContext';
import { useSettings } from '@/context/settingsContext';
import { SimpleLineChart } from '@/src/components/charts/SimpleCharts';
import { exportFuelLogsCsv } from '@/src/services/backupService';
import {
  computeFuelTrends,
  efficiencyToDisplay,
  formatDistance,
  formatEfficiency,
  litersToDisplay,
  pricePerLiterToDisplay,
} from '@/src/utils/units';

export default function FuelDetailsScreen({
  route,
  navigation,
}: {
  route: { params: { vehicleId: string } };
  navigation: any;
}) {
  const { vehicleId } = route.params;
  const { vehicles, deleteFuelLog } = useVehicles();
  const { units, distUnit, volUnit, effUnit, currencySymbol, formatMoney } = useSettings();
  const theme = useTheme();

  const vehicle = vehicles.find((v) => v.id === vehicleId);
  if (!vehicle) return null;

  const logs = vehicle.fuelLogs || [];
  const totalSpent = logs.reduce((sum, l) => sum + l.cost, 0);
  const avgDisplayEff = formatEfficiency(vehicle.fuelEfficiency || 0, units);

  const trends = computeFuelTrends(logs);
  const effChartData = trends
    .filter((t) => t.lPer100km > 0)
    .map((t) => ({
      label: t.label,
      value: efficiencyToDisplay(t.lPer100km, units),
    }));

  const priceChartData = trends
    .filter((t) => t.pricePerLiter > 0)
    .map((t) => ({
      label: t.label,
      value: pricePerLiterToDisplay(t.pricePerLiter, units),
    }));

  const linkedObdSessions = (vehicle.obdSessions || []).filter((s) => s.linkedToFuelTab);

  const handleDelete = (logId: string) => {
    Alert.alert('Delete Fuel Log', 'Remove this fill-up record?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deleteFuelLog(vehicleId, logId),
      },
    ]);
  };

  const handleExportCsv = async () => {
    if (logs.length === 0) {
      Alert.alert('No Data', 'Add at least one fill-up before exporting CSV.');
      return;
    }
    try {
      await exportFuelLogsCsv(vehicle);
    } catch (e) {
      Alert.alert('Export Error', e instanceof Error ? e.message : 'Failed to export CSV.');
    }
  };

  return (
    <Layout style={{ flex: 1 }} level="2">
      <GeneralHeader
        vehicle={vehicle}
        title="Fuel"
        rightAccessory={
          <TouchableOpacity onPress={handleExportCsv} style={{ padding: 6 }}>
            <Download size={20} color={theme['text-basic-color']} />
          </TouchableOpacity>
        }
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Stats Cards */}
        <View style={styles.statsRow}>
          <Layout level="1" style={styles.statCard}>
            <Fuel size={24} color={theme['color-info-500']} />
            <Text category="h5" style={{ marginTop: 8, fontWeight: '700' }}>
              {avgDisplayEff}
            </Text>
            <Text category="c2" appearance="hint">
              Avg {effUnit}
            </Text>
          </Layout>
          <Layout level="1" style={styles.statCard}>
            <Wallet size={24} color={theme['color-success-500']} />
            <Text category="h5" style={{ marginTop: 8, fontWeight: '700' }}>
              {formatMoney(totalSpent, 0)}
            </Text>
            <Text category="c2" appearance="hint">
              Total Fuel Cost
            </Text>
          </Layout>
        </View>

        <Button
          style={{ marginVertical: 18, borderRadius: 12 }}
          accessoryLeft={<Plus color="white" size={18} />}
          onPress={() => navigation.navigate('AddFillup', { vehicleId })}
        >
          Add Fill Up
        </Button>

        {/* Trend Charts */}
        {logs.length >= 2 ? (
          <>
            <SimpleLineChart
              title={`Fuel Economy Trend (${effUnit})`}
              subtitle={units === 'imperial' ? 'Higher is better' : 'Lower is better'}
              data={effChartData}
              unit={effUnit}
              color={theme['color-info-500']}
            />
            <SimpleLineChart
              title={`Fuel Price Trend (${currencySymbol}/${volUnit})`}
              data={priceChartData}
              unit={`${currencySymbol}/${volUnit}`}
              color={theme['color-warning-500']}
            />
          </>
        ) : null}

        {/* Linked OBD Trip Summaries */}
        {linkedObdSessions.length > 0 ? (
          <View style={{ marginBottom: 16 }}>
            <Text category="h6" style={styles.sectionTitle}>
              Linked OBD Fuel Trips
            </Text>
            {linkedObdSessions.slice(0, 3).map((sess) => (
              <Layout key={sess.id} level="1" style={styles.obdTripCard}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Activity size={18} color={theme['color-primary-500']} />
                  <View style={{ flex: 1 }}>
                    <Text category="s2">
                      {new Date(sess.startedAt).toLocaleDateString()} •{' '}
                      {formatDistance(sess.trip.distanceKm, units, 1)} {distUnit}
                    </Text>
                    <Text category="c2" appearance="hint">
                      Used {litersToDisplay(sess.trip.fuelUsedL, units).toFixed(2)} {volUnit} • Avg{' '}
                      {formatEfficiency(sess.trip.avgConsumptionLPer100km, units)} {effUnit}
                    </Text>
                  </View>
                </View>
              </Layout>
            ))}
          </View>
        ) : null}

        <Text category="h6" style={styles.sectionTitle}>
          Fill-Up History ({logs.length})
        </Text>

        {logs.length === 0 ? (
          <Text appearance="hint" style={{ textAlign: 'center', marginTop: 20 }}>
            No fuel logs yet. Tap Add Fill Up to start tracking consumption.
          </Text>
        ) : (
          logs.map((log) => {
            const displayVol = litersToDisplay(log.volume, units);
            const displayPpu = pricePerLiterToDisplay(
              log.pricePerUnit || (log.volume > 0 ? log.cost / log.volume : 0),
              units,
            );
            return (
              <Layout key={log.id} level="1" style={styles.logItem}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text category="s1" style={{ fontWeight: '700' }}>
                      {formatMoney(log.cost, 2)}
                    </Text>
                    {log.isFullTank === false ? (
                      <View
                        style={[
                          styles.partialBadge,
                          { backgroundColor: theme['color-warning-100'] },
                        ]}
                      >
                        <Text category="c2" style={{ color: theme['color-warning-700'], fontSize: 10 }}>
                          Partial
                        </Text>
                      </View>
                    ) : null}
                    {log.attachments && log.attachments.length > 0 ? (
                      <ImageIcon size={13} color={theme['color-primary-500']} />
                    ) : null}
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                    <Calendar size={12} color={theme['text-hint-color']} />
                    <Text category="c2" appearance="hint" style={{ marginLeft: 4 }}>
                      {log.date}
                    </Text>
                  </View>
                </View>

                <View style={styles.logCenter}>
                  <Text category="s2">
                    {displayVol.toFixed(2)} {volUnit}
                  </Text>
                  <Text category="c2" appearance="hint">
                    @ {currencySymbol}
                    {displayPpu.toFixed(2)}/{volUnit}
                  </Text>
                </View>

                <View style={styles.logRight}>
                  <Text category="c1" appearance="hint">
                    {formatDistance(log.mileage, units)} {distUnit}
                  </Text>
                  <TouchableOpacity
                    onPress={() => handleDelete(log.id)}
                    style={{ marginTop: 6, padding: 2 }}
                  >
                    <Trash2 size={16} color={theme['color-danger-500']} />
                  </TouchableOpacity>
                </View>
              </Layout>
            );
          })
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
  sectionTitle: { marginBottom: 12, fontWeight: '700' },
  obdTripCard: {
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
  },
  logItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    borderRadius: 14,
    marginBottom: 10,
  },
  logRight: { alignItems: 'flex-end', minWidth: 74 },
  logCenter: { alignItems: 'center', marginHorizontal: 10 },
  partialBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
});
