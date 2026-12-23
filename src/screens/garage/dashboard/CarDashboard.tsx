import React, { useMemo, useState } from 'react';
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
  Card,
  Divider,
  Input,
  Layout,
  Modal,
  Text,
  useTheme,
} from '@ui-kitten/components';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as FileSystem from 'expo-file-system/legacy';
import { LinearGradient } from 'expo-linear-gradient';
import * as Sharing from 'expo-sharing';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Cpu,
  Download,
  Droplet,
  Edit3,
  Fuel,
  Gauge,
  Info,
  Plus,
  Settings,
  Trash2,
  TrendingUp,
  Wallet,
  Wrench,
  X,
} from 'lucide-react-native';
import { useVehicles } from '@/context/vehicleContext';
import { useSettings } from '@/context/settingsContext';
import { callGemini } from '@/src/AI/callGemini';
import { CommonIssue, FeatureTutorial, ServiceIntervalConfig } from '@/src/types/vehicle';
import {
  celsiusToDisplay,
  displayToKm,
  evaluateServiceInterval,
  formatDistance,
  formatEfficiency,
  kmToDisplay,
  normalizeIntervalConfig,
} from '@/src/utils/units';
import { BreakdownBar, SimpleBarChart } from '@/src/components/charts/SimpleCharts';
import GloveboxCard from './GloveboxCard';
import TutorialModal from './TutorialModal';

const DEFAULT_SERVICE_INTERVALS = [
  { label: 'Oil Change', interval: 20000, intervalMonths: 12, key: 'oil_change' },
];

export default function CarDashboardScreen({
  route,
  navigation,
}: {
  route: { params: { vehicleId: string } };
  navigation: any;
}) {
  const { vehicleId } = route.params;
  const {
    vehicles,
    deleteVehicle,
    updateVehicle,
    deleteCustomService,
    updateGlovebox,
  } = useVehicles();
  const { units, distUnit, effUnit, tempUnit, currencySymbol, formatMoney } = useSettings();
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const vehicle = vehicles.find((v) => v.id === vehicleId);

  const [tutorialVisible, setTutorialVisible] = useState(false);
  const [tutorialLoading, setTutorialLoading] = useState(false);
  const [tutorialContent, setTutorialContent] = useState<FeatureTutorial | null>(null);
  const [selectedFeature, setSelectedFeature] = useState('');

  // Intervals Modal
  const [intervalModalVisible, setIntervalModalVisible] = useState(false);
  const [editingIntervals, setEditingIntervals] = useState<
    Record<string, { dist: string; months: string }>
  >({});
  const [newServiceName, setNewServiceName] = useState('');
  const [newServiceDist, setNewServiceDist] = useState('');
  const [newServiceMonths, setNewServiceMonths] = useState('');
  const [addingCustomService, setAddingCustomService] = useState(false);

  // Stats Modals
  const [mileageModalVisible, setMileageModalVisible] = useState(false);
  const [tempMileage, setTempMileage] = useState('');
  const [costStatsVisible, setCostStatsVisible] = useState(false);

  // Common Issue Detail Modal
  const [issueModalVisible, setIssueModalVisible] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState<CommonIssue | null>(null);

  // Collapsible sections
  const [hideIssues, setHideIssues] = useState(false);
  const [hideFeatures, setHideFeatures] = useState(true);

  const monthlySpendData = useMemo(() => {
    if (!vehicle) return [];
    const buckets: Record<string, number> = {};
    const addEntry = (dateStr: string, cost: number) => {
      if (!dateStr || !Number.isFinite(cost) || cost <= 0) return;
      const key = dateStr.slice(0, 7); // YYYY-MM
      if (/^\d{4}-\d{2}$/.test(key)) {
        buckets[key] = (buckets[key] || 0) + cost;
      }
    };
    (vehicle.logs || []).forEach((l) => addEntry(l.date, l.cost));
    (vehicle.fuelLogs || []).forEach((l) => addEntry(l.date, l.cost));
    return Object.keys(buckets)
      .sort()
      .slice(-6)
      .map((k) => ({ label: k.slice(2), value: buckets[k] }));
  }, [vehicle]);

  if (!vehicle) return null;

  const allServiceIntervals = [
    ...DEFAULT_SERVICE_INTERVALS,
    ...(vehicle.customServices || []).map((s) => ({
      label: s.label,
      key: s.key,
      interval: s.interval || 0,
      intervalMonths: s.intervalMonths || 0,
    })),
  ];

  const evaluatedIntervals = allServiceIntervals.map((item) => {
    const cfg = normalizeIntervalConfig(
      vehicle.customIntervals?.[item.key],
      item.interval,
      item.intervalMonths,
    );
    return evaluateServiceInterval(
      item.key,
      item.label,
      cfg,
      vehicle.mileage,
      vehicle.serviceStatus || {},
      vehicle.logs || [],
    );
  });

  const urgentAlerts = evaluatedIntervals.filter(
    (s) => s.urgency === 'overdue' || s.urgency === 'due_soon',
  );

  const handleDeleteVehicle = () => {
    Alert.alert('Delete Vehicle', 'Are you sure? This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteVehicle(vehicleId);
          navigation.navigate('Garage');
        },
      },
    ]);
  };

  const handleOpenIntervals = () => {
    const current: Record<string, { dist: string; months: string }> = {};
    allServiceIntervals.forEach((item) => {
      const cfg = normalizeIntervalConfig(
        vehicle.customIntervals?.[item.key],
        item.interval,
        item.intervalMonths,
      );
      current[item.key] = {
        dist: cfg.km ? Math.round(kmToDisplay(cfg.km, units)).toString() : '',
        months: cfg.months ? cfg.months.toString() : '',
      };
    });
    setEditingIntervals(current);
    setIntervalModalVisible(true);
    setAddingCustomService(false);
  };

  const handleSaveIntervals = () => {
    const newIntervals: Record<string, ServiceIntervalConfig> = {};
    Object.keys(editingIntervals).forEach((key) => {
      const val = editingIntervals[key];
      const dist = parseFloat(val.dist);
      const months = parseInt(val.months, 10);
      newIntervals[key] = {
        km: !isNaN(dist) && dist > 0 ? Math.round(displayToKm(dist, units)) : null,
        months: !isNaN(months) && months > 0 ? months : null,
      };
    });
    updateVehicle(vehicleId, { customIntervals: newIntervals });
    setIntervalModalVisible(false);
  };

  const handleAddCustomService = () => {
    if (!newServiceName.trim() || (!newServiceDist && !newServiceMonths)) {
      Alert.alert('Missing Details', 'Provide a service name and at least one interval.');
      return;
    }
    const newKey = newServiceName.trim().toLowerCase().replace(/\s+/g, '_');
    const distVal = parseFloat(newServiceDist);
    const monthsVal = parseInt(newServiceMonths, 10);

    const customServices = [
      ...(vehicle.customServices || []),
      { label: newServiceName.trim(), key: newKey },
    ];
    const customIntervals = {
      ...(vehicle.customIntervals || {}),
      [newKey]: {
        km: !isNaN(distVal) && distVal > 0 ? Math.round(displayToKm(distVal, units)) : null,
        months: !isNaN(monthsVal) && monthsVal > 0 ? monthsVal : null,
      },
    };
    updateVehicle(vehicleId, { customServices, customIntervals });
    setEditingIntervals((prev) => ({
      ...prev,
      [newKey]: { dist: newServiceDist, months: newServiceMonths },
    }));
    setNewServiceName('');
    setNewServiceDist('');
    setNewServiceMonths('');
    setAddingCustomService(false);
  };

  const removeInterval = (key: string) => {
    Alert.alert('Remove Service', 'Remove this custom service interval?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          deleteCustomService(vehicleId, key);
          setEditingIntervals((prev) => {
            const copy = { ...prev };
            delete copy[key];
            return copy;
          });
        },
      },
    ]);
  };

  const handleFeatureTutorial = async (feature: string) => {
    setSelectedFeature(feature);
    if (vehicle.featureTutorials?.[feature]) {
      setTutorialContent(vehicle.featureTutorials[feature]);
      setTutorialVisible(true);
      return;
    }
    setTutorialLoading(true);
    setTutorialVisible(true);
    setTutorialContent(null);
    const prompt = `Create a short user guide for the feature "${feature}" on a ${vehicle.year} ${vehicle.make} ${vehicle.model}.
Return ONLY a JSON object: {
  "description": "One sentence description.",
  "usage": ["Step 1", "Step 2", "Step 3"],
  "troubleshooting": "One tip if it fails."
}`;
    const res = await callGemini({ prompt, isJson: true, modelTier: 'fast' });
    setTutorialLoading(false);
    if (res) {
      try {
        const data = JSON.parse(res) as FeatureTutorial;
        setTutorialContent(data);
        updateVehicle(vehicleId, {
          featureTutorials: { ...(vehicle.featureTutorials || {}), [feature]: data },
        });
      } catch {
        setTutorialContent({
          description: 'Could not parse guide.',
          usage: [],
          troubleshooting: 'Try again later.',
        });
      }
    } else {
      setTutorialContent({
        description: 'AI service unavailable. Check Settings -> AI Configuration.',
        usage: [],
        troubleshooting: '',
      });
    }
  };

  const handleExport = async () => {
    try {
      const json = JSON.stringify(vehicle, null, 2);
      const fileName = `${vehicle.make}_${vehicle.model}_Data.json`.replace(/\s+/g, '_');
      const fileUri = `${FileSystem.documentDirectory}${fileName}`;
      await FileSystem.writeAsStringAsync(fileUri, json, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri);
      } else {
        Alert.alert('Exported', `File saved to: ${fileUri}`);
      }
    } catch (error) {
      Alert.alert('Error', error instanceof Error ? error.message : 'Export failed.');
    }
  };

  const handleUpdateMileage = () => {
    const val = parseFloat(tempMileage);
    if (!isNaN(val) && val >= 0) {
      updateVehicle(vehicleId, { mileage: Math.round(displayToKm(val, units)) });
      setMileageModalVisible(false);
    } else {
      Alert.alert('Invalid Input', 'Please enter a valid odometer number.');
    }
  };

  const serviceCost = (vehicle.logs || []).reduce((acc, log) => acc + (log.cost || 0), 0);
  const issueCost = (vehicle.issueLogs || []).reduce((acc, log) => acc + (log.cost || 0), 0);
  const fuelCost = (vehicle.fuelLogs || []).reduce((acc, log) => acc + (log.cost || 0), 0);
  const totalCost = serviceCost + fuelCost;

  const fuelEffDisplay = formatEfficiency(vehicle.fuelEfficiency || 0, units);
  const tankSizeL = vehicle.fuelTankSize || 55;
  const estRangeKm =
    vehicle.fuelEfficiency > 0 ? (tankSizeL / vehicle.fuelEfficiency) * 100 : 0;
  const estimatedRangeDisplay = estRangeKm > 0 ? formatDistance(estRangeKm, units) : '-';
  const unresolvedIssuesCount = (vehicle.issueLogs || []).length;
  const activeDtcsCount = (vehicle.activeDtcs || []).length;

  return (
    <Layout style={{ flex: 1 }} level="2">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }}
      >
        {/* Hero */}
        <View style={styles.heroContainer}>
          <Image source={{ uri: vehicle.image }} style={styles.heroImage} />
          <LinearGradient
            colors={['rgba(0,0,0,0.18)', 'rgba(0,0,0,0.86)']}
            style={styles.heroOverlay}
          />

          <View style={[styles.heroNav, { top: Math.max(insets.top + 8, 44) }]}>
            <TouchableOpacity
              style={styles.roundButton}
              onPress={() => navigation.navigate('Garage')}
            >
              <ArrowLeft color="white" size={22} />
            </TouchableOpacity>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                style={styles.roundButton}
                onPress={() => navigation.navigate('EditCar', { vehicleId })}
              >
                <Edit3 color="white" size={20} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.roundButton} onPress={handleExport}>
                <Download color="white" size={20} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.roundButton, { backgroundColor: 'rgba(255,59,48,0.28)' }]}
                onPress={handleDeleteVehicle}
              >
                <Trash2 color="#FF453A" size={20} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.heroContent}>
            <View style={styles.badgeRow}>
              <View style={styles.badge}>
                <Text category="c2" style={{ fontWeight: 'bold', color: 'white' }}>
                  {vehicle.year}
                </Text>
              </View>
              {vehicle.trim ? (
                <View style={styles.badge}>
                  <Text category="c2" style={{ fontWeight: 'bold', color: 'white' }}>
                    {vehicle.trim}
                  </Text>
                </View>
              ) : null}
              {vehicle.licensePlate ? (
                <View style={styles.plateBadge}>
                  <Text
                    category="c2"
                    style={{ fontWeight: '800', color: '#111827', letterSpacing: 1 }}
                  >
                    {vehicle.licensePlate}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text category="h3" style={{ color: 'white', fontWeight: '800' }}>
              {vehicle.make} {vehicle.model}
            </Text>
            <Text category="c1" style={{ color: 'rgba(255,255,255,0.8)', marginTop: 2 }}>
              {vehicle.engine || 'Engine not set'}
              {vehicle.vin ? ` • VIN ${vehicle.vin}` : ''}
            </Text>
          </View>
        </View>

        <View style={styles.body}>
          {/* Due Soon / Overdue Maintenance Banner */}
          {urgentAlerts.length > 0 ? (
            <Layout
              level="1"
              style={[
                styles.alertBanner,
                {
                  borderLeftColor: urgentAlerts.some((a) => a.urgency === 'overdue')
                    ? theme['color-danger-500']
                    : theme['color-warning-500'],
                },
              ]}
            >
              <AlertTriangle
                size={20}
                color={
                  urgentAlerts.some((a) => a.urgency === 'overdue')
                    ? theme['color-danger-500']
                    : theme['color-warning-500']
                }
              />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text category="s2" style={{ fontWeight: '700' }}>
                  {urgentAlerts.length} Maintenance Item(s) Need Attention
                </Text>
                <Text category="c2" appearance="hint">
                  {urgentAlerts.map((a) => a.label).join(', ')}
                </Text>
              </View>
              <Button
                size="tiny"
                appearance="ghost"
                onPress={() => navigation.navigate('AddService', { vehicleId })}
              >
                Log
              </Button>
            </Layout>
          ) : null}

          {/* Quick Stats Grid */}
          <View style={styles.statsGrid}>
            <TouchableOpacity
              style={{ flex: 1 }}
              onPress={() => {
                setTempMileage(Math.round(kmToDisplay(vehicle.mileage, units)).toString());
                setMileageModalVisible(true);
              }}
            >
              <Layout level="1" style={styles.statTile}>
                <Gauge size={22} color={theme['color-primary-500']} />
                <Text category="h6" style={{ marginTop: 8, fontWeight: '700' }}>
                  {formatDistance(vehicle.mileage, units)}
                </Text>
                <Text category="c2" appearance="hint">
                  Odometer ({distUnit})
                </Text>
              </Layout>
            </TouchableOpacity>

            <TouchableOpacity style={{ flex: 1 }} onPress={() => setCostStatsVisible(true)}>
              <Layout level="1" style={styles.statTile}>
                <Wallet size={22} color={theme['color-success-500']} />
                <Text category="h6" style={{ marginTop: 8, fontWeight: '700' }}>
                  {formatMoney(totalCost, 0)}
                </Text>
                <Text category="c2" appearance="hint">
                  Total Spend
                </Text>
              </Layout>
            </TouchableOpacity>
          </View>

          <View style={styles.statsGrid}>
            <TouchableOpacity
              style={{ flex: 1 }}
              onPress={() => navigation.navigate('Fuel', { vehicleId })}
            >
              <Layout level="1" style={styles.statTile}>
                <Fuel size={22} color={theme['color-info-500']} />
                <Text category="h6" style={{ marginTop: 8, fontWeight: '700' }}>
                  {fuelEffDisplay} {effUnit}
                </Text>
                <Text category="c2" appearance="hint">
                  Est. Range: {estimatedRangeDisplay} {distUnit}
                </Text>
              </Layout>
            </TouchableOpacity>

            <TouchableOpacity
              style={{ flex: 1 }}
              onPress={() => navigation.navigate('OBD', { vehicleId })}
            >
              <Layout level="1" style={styles.statTile}>
                <Cpu
                  size={22}
                  color={
                    activeDtcsCount > 0 ? theme['color-danger-500'] : theme['color-primary-500']
                  }
                />
                <Text category="h6" style={{ marginTop: 8, fontWeight: '700' }}>
                  {activeDtcsCount > 0 ? `${activeDtcsCount} DTC(s)` : 'OBD Ready'}
                </Text>
                <Text category="c2" appearance="hint">
                  {(vehicle.obdSessions || []).length} Session(s)
                </Text>
              </Layout>
            </TouchableOpacity>
          </View>

          {/* Glovebox & Vehicle ID Card */}
          <GloveboxCard
            vehicle={vehicle}
            onSave={({ vin, licensePlate, glovebox }) => {
              updateVehicle(vehicleId, { vin, licensePlate });
              updateGlovebox(vehicleId, glovebox);
            }}
          />

          {/* Latest ECU Health & OBD Trip Card (Auto-Synced from OBD) */}
          {(vehicle.latestObdTelemetry || (vehicle.obdSessions && vehicle.obdSessions.length > 0)) ? (
            <Layout level="1" style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Cpu size={18} color={theme['color-primary-500']} />
                  <Text category="h6" style={{ fontWeight: '700' }}>
                    Latest ECU Health & OBD
                  </Text>
                </View>
                <TouchableOpacity onPress={() => navigation.navigate('OBD', { vehicleId })}>
                  <Text category="c1" status="primary" style={{ fontWeight: '700' }}>
                    Open OBD
                  </Text>
                </TouchableOpacity>
              </View>

              <Text category="c2" appearance="hint" style={{ marginTop: 4, marginBottom: 12 }}>
                Last synced:{' '}
                {new Date(
                  vehicle.latestObdTelemetry?.updatedAt ||
                    vehicle.obdSessions?.[0]?.endedAt ||
                    0,
                ).toLocaleString()}
              </Text>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {vehicle.latestObdTelemetry?.sample.batteryVoltage !== undefined ? (
                  <Layout level="2" style={{ width: '48%', padding: 12, borderRadius: 12 }}>
                    <Text category="c2" appearance="hint">
                      Battery Voltage
                    </Text>
                    <Text category="s1" style={{ fontWeight: '700', marginTop: 2 }}>
                      {vehicle.latestObdTelemetry.sample.batteryVoltage.toFixed(1)} V
                    </Text>
                  </Layout>
                ) : null}

                {vehicle.latestObdTelemetry?.sample.coolantTempC !== undefined ? (
                  <Layout level="2" style={{ width: '48%', padding: 12, borderRadius: 12 }}>
                    <Text category="c2" appearance="hint">
                      Coolant Temp
                    </Text>
                    <Text category="s1" style={{ fontWeight: '700', marginTop: 2 }}>
                      {Math.round(
                        celsiusToDisplay(vehicle.latestObdTelemetry.sample.coolantTempC, units),
                      )}
                      {tempUnit}
                    </Text>
                  </Layout>
                ) : null}

                {vehicle.latestObdTelemetry?.sample.fuelLevelPct !== undefined ? (
                  <Layout level="2" style={{ width: '48%', padding: 12, borderRadius: 12 }}>
                    <Text category="c2" appearance="hint">
                      ECU Fuel Level
                    </Text>
                    <Text category="s1" style={{ fontWeight: '700', marginTop: 2 }}>
                      {vehicle.latestObdTelemetry.sample.fuelLevelPct}%
                    </Text>
                  </Layout>
                ) : null}

                {vehicle.obdSessions?.[0]?.trip.avgConsumptionLPer100km ? (
                  <Layout level="2" style={{ width: '48%', padding: 12, borderRadius: 12 }}>
                    <Text category="c2" appearance="hint">
                      Last OBD Trip Avg
                    </Text>
                    <Text category="s1" style={{ fontWeight: '700', marginTop: 2 }}>
                      {formatEfficiency(
                        vehicle.obdSessions[0].trip.avgConsumptionLPer100km,
                        units,
                      )}{' '}
                      {effUnit}
                    </Text>
                  </Layout>
                ) : null}

                {vehicle.latestObdTelemetry?.sample.extended?.ford_oil_life !== undefined ? (
                  <Layout level="2" style={{ width: '48%', padding: 12, borderRadius: 12 }}>
                    <Text category="c2" appearance="hint">
                      Ford Oil Life
                    </Text>
                    <Text category="s1" style={{ fontWeight: '700', marginTop: 2 }}>
                      {vehicle.latestObdTelemetry.sample.extended.ford_oil_life}%
                    </Text>
                  </Layout>
                ) : null}

                {vehicle.latestObdTelemetry?.sample.extended?.ford_dpf_soot !== undefined ? (
                  <Layout level="2" style={{ width: '48%', padding: 12, borderRadius: 12 }}>
                    <Text category="c2" appearance="hint">
                      Ford DPF Soot
                    </Text>
                    <Text category="s1" style={{ fontWeight: '700', marginTop: 2 }}>
                      {vehicle.latestObdTelemetry.sample.extended.ford_dpf_soot}%
                    </Text>
                  </Layout>
                ) : null}
              </View>
            </Layout>
          ) : null}

          {/* Quick Shortcuts: DIY Guides & Log Issue */}
          <View style={styles.shortcutRow}>
            <TouchableOpacity
              style={{ flex: 1 }}
              onPress={() => navigation.navigate('Guides', { vehicleId })}
            >
              <Layout level="1" style={styles.shortcutCard}>
                <BookOpen size={20} color={theme['color-warning-500']} />
                <Text category="s2" style={{ marginLeft: 8, fontWeight: '700' }}>
                  DIY Guides ({(vehicle.savedGuides || []).length})
                </Text>
              </Layout>
            </TouchableOpacity>

            <TouchableOpacity
              style={{ flex: 1 }}
              onPress={() => navigation.navigate('AddIssue', { vehicleId })}
            >
              <Layout level="1" style={styles.shortcutCard}>
                <AlertCircle size={20} color={theme['color-danger-500']} />
                <Text category="s2" style={{ marginLeft: 8, fontWeight: '700' }}>
                  Log Issue ({unresolvedIssuesCount})
                </Text>
              </Layout>
            </TouchableOpacity>
          </View>

          {/* Maintenance Intervals */}
          <Layout level="1" style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Droplet size={20} color={theme['color-primary-500']} />
                <Text category="h6" style={{ fontWeight: '700' }}>
                  Maintenance Schedule
                </Text>
              </View>
              <TouchableOpacity onPress={handleOpenIntervals} style={{ padding: 4 }}>
                <Settings size={18} color={theme['text-hint-color']} />
              </TouchableOpacity>
            </View>

            {evaluatedIntervals.map((item) => {
              const barColor =
                item.urgency === 'overdue'
                  ? theme['color-danger-500']
                  : item.urgency === 'due_soon'
                    ? theme['color-warning-500']
                    : theme['color-success-500'];

              const remainParts: string[] = [];
              if (item.kmRemaining !== null) {
                remainParts.push(
                  item.kmRemaining <= 0
                    ? `Overdue by ${formatDistance(Math.abs(item.kmRemaining), units)} ${distUnit}`
                    : `${formatDistance(item.kmRemaining, units)} ${distUnit} left`,
                );
              }
              if (item.daysRemaining !== null) {
                remainParts.push(
                  item.daysRemaining <= 0
                    ? `Overdue by ${Math.abs(item.daysRemaining)}d`
                    : `${item.daysRemaining}d left`,
                );
              }

              return (
                <View key={item.key} style={styles.intervalRow}>
                  <View style={styles.sectionHeaderRow}>
                    <Text category="s2" style={{ fontWeight: '600' }}>
                      {item.label}
                    </Text>
                    <Text
                      category="c2"
                      style={{ color: barColor, fontWeight: '700' }}
                    >
                      {remainParts.length > 0 ? remainParts.join(' • ') : 'No logs yet'}
                    </Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View
                      style={{
                        width: `${Math.round(item.progress * 100)}%`,
                        height: '100%',
                        backgroundColor: barColor,
                        borderRadius: 4,
                      }}
                    />
                  </View>
                </View>
              );
            })}
          </Layout>

          {/* Active Issues */}
          {unresolvedIssuesCount > 0 ? (
            <Layout level="1" style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Text category="h6" style={{ fontWeight: '700' }}>
                  Open Issues ({unresolvedIssuesCount})
                </Text>
                <Button
                  size="tiny"
                  appearance="ghost"
                  onPress={() => navigation.navigate('AddIssue', { vehicleId })}
                >
                  + Add
                </Button>
              </View>
              {(vehicle.issueLogs || []).map((issue) => (
                <TouchableOpacity
                  key={issue.id}
                  style={[
                    styles.listRow,
                    { borderBottomColor: theme['border-basic-color-3'] },
                  ]}
                  onPress={() =>
                    navigation.navigate('IssueDetail', { vehicleId, issueId: issue.id })
                  }
                >
                  <View style={{ flex: 1 }}>
                    <Text category="s2" style={{ fontWeight: '700' }}>
                      {issue.type}
                      {issue.dtcCode ? ` (${issue.dtcCode})` : ''}
                    </Text>
                    <Text category="c2" appearance="hint" numberOfLines={1}>
                      {issue.notes || `${formatDistance(issue.mileage, units)} ${distUnit}`}
                    </Text>
                  </View>
                  <ChevronRight size={18} color={theme['text-hint-color']} />
                </TouchableOpacity>
              ))}
            </Layout>
          ) : null}

          {/* Known Model Issues */}
          {(vehicle.commonIssues || []).length > 0 ? (
            <Layout level="1" style={styles.sectionCard}>
              <TouchableOpacity
                style={styles.sectionHeaderRow}
                onPress={() => setHideIssues((h) => !h)}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Info size={18} color={theme['color-warning-500']} />
                  <Text category="h6" style={{ fontWeight: '700' }}>
                    Known Model Issues
                  </Text>
                </View>
                <Text category="c1" appearance="hint">
                  {hideIssues ? 'Show' : 'Hide'}
                </Text>
              </TouchableOpacity>

              {!hideIssues
                ? vehicle.commonIssues.map((issue, idx) => (
                    <TouchableOpacity
                      key={`${issue.title}-${idx}`}
                      style={[
                        styles.listRow,
                        { borderBottomColor: theme['border-basic-color-3'] },
                      ]}
                      onPress={() => {
                        setSelectedIssue(issue);
                        setIssueModalVisible(true);
                      }}
                    >
                      <Text category="s2" style={{ flex: 1 }}>
                        {issue.title}
                      </Text>
                      <ChevronRight size={18} color={theme['text-hint-color']} />
                    </TouchableOpacity>
                  ))
                : null}
            </Layout>
          ) : null}

          {/* Features & AI Tutorials */}
          {(vehicle.features || []).length > 0 ? (
            <Layout level="1" style={styles.sectionCard}>
              <TouchableOpacity
                style={styles.sectionHeaderRow}
                onPress={() => setHideFeatures((h) => !h)}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Wrench size={18} color={theme['color-info-500']} />
                  <Text category="h6" style={{ fontWeight: '700' }}>
                    Vehicle Features ({vehicle.features?.length || 0})
                  </Text>
                </View>
                <Text category="c1" appearance="hint">
                  {hideFeatures ? 'Show' : 'Hide'}
                </Text>
              </TouchableOpacity>

              {!hideFeatures ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                  {(vehicle.features || []).map((feat) => (
                    <TouchableOpacity
                      key={feat}
                      onPress={() => handleFeatureTutorial(feat)}
                      style={[
                        styles.featureChip,
                        {
                          backgroundColor: theme['background-basic-color-2'],
                          borderColor: theme['border-basic-color-3'],
                        },
                      ]}
                    >
                      <Text category="c1">{feat}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : null}
            </Layout>
          ) : null}

          {/* Monthly Spend Chart */}
          {monthlySpendData.length > 0 ? (
            <SimpleBarChart
              title="Monthly Spending (Fuel + Service)"
              data={monthlySpendData}
              valuePrefix={currencySymbol === 'Kč' ? '' : currencySymbol}
              valueSuffix={currencySymbol === 'Kč' ? ' Kč' : ''}
              color={theme['color-primary-500']}
            />
          ) : null}
        </View>
      </ScrollView>

      {/* Update Mileage Modal */}
      <Modal
        visible={mileageModalVisible}
        backdropStyle={styles.backdrop}
        onBackdropPress={() => setMileageModalVisible(false)}
        style={{ width: '88%' }}
      >
        <Card disabled={true} style={{ borderRadius: 16 }}>
          <Text category="h6" style={{ marginBottom: 14 }}>
            Update Odometer ({distUnit})
          </Text>
          <Input
            keyboardType="numeric"
            value={tempMileage}
            onChangeText={setTempMileage}
            style={{ marginBottom: 16 }}
          />
          <View style={styles.modalActions}>
            <Button appearance="ghost" onPress={() => setMileageModalVisible(false)}>
              Cancel
            </Button>
            <Button onPress={handleUpdateMileage}>Save</Button>
          </View>
        </Card>
      </Modal>

      {/* Cost Breakdown Modal */}
      <Modal
        visible={costStatsVisible}
        backdropStyle={styles.backdrop}
        onBackdropPress={() => setCostStatsVisible(false)}
        style={{ width: '90%' }}
      >
        <Card disabled={true} style={{ borderRadius: 18 }}>
          <View style={styles.sectionHeaderRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TrendingUp size={20} color={theme['color-primary-500']} />
              <Text category="h6">Ownership Cost Breakdown</Text>
            </View>
            <TouchableOpacity onPress={() => setCostStatsVisible(false)}>
              <X size={20} color={theme['text-basic-color']} />
            </TouchableOpacity>
          </View>
          <Divider style={{ marginVertical: 12 }} />
          <View style={styles.costLine}>
            <Text category="s2">Maintenance & Services</Text>
            <Text category="s1" style={{ fontWeight: '700' }}>
              {formatMoney(serviceCost, 2)}
            </Text>
          </View>
          <View style={styles.costLine}>
            <Text category="s2">Fuel</Text>
            <Text category="s1" style={{ fontWeight: '700' }}>
              {formatMoney(fuelCost, 2)}
            </Text>
          </View>
          <View style={styles.costLine}>
            <Text category="s2">Pending Issues (Est.)</Text>
            <Text category="s1" status="warning" style={{ fontWeight: '700' }}>
              {formatMoney(issueCost, 2)}
            </Text>
          </View>
          <Divider style={{ marginVertical: 10 }} />
          <View style={styles.costLine}>
            <Text category="h6">Total Spent</Text>
            <Text category="h6" status="primary">
              {formatMoney(totalCost, 2)}
            </Text>
          </View>
          <BreakdownBar
            items={[
              {
                label: 'Service',
                value: serviceCost,
                color: theme['color-primary-500'],
                formatted: formatMoney(serviceCost, 0),
              },
              {
                label: 'Fuel',
                value: fuelCost,
                color: theme['color-info-500'],
                formatted: formatMoney(fuelCost, 0),
              },
              {
                label: 'Est. Repairs',
                value: issueCost,
                color: theme['color-warning-500'],
                formatted: formatMoney(issueCost, 0),
              },
            ]}
          />
        </Card>
      </Modal>

      {/* Intervals Modal */}
      <Modal
        visible={intervalModalVisible}
        backdropStyle={styles.backdrop}
        onBackdropPress={() => setIntervalModalVisible(false)}
        style={{ width: '92%' }}
      >
        <Card disabled={true} style={{ borderRadius: 18 }}>
          <View style={styles.sectionHeaderRow}>
            <Text category="h6">Service Intervals</Text>
            <TouchableOpacity onPress={() => setIntervalModalVisible(false)}>
              <X size={20} color={theme['text-basic-color']} />
            </TouchableOpacity>
          </View>
          <ScrollView style={{ maxHeight: 380, marginTop: 12 }} showsVerticalScrollIndicator={false}>
            {allServiceIntervals.map((item) => (
              <View key={item.key} style={{ marginBottom: 14 }}>
                <View style={styles.sectionHeaderRow}>
                  <Text category="s2" style={{ fontWeight: '700' }}>
                    {item.label}
                  </Text>
                  {item.key !== 'oil_change' ? (
                    <TouchableOpacity onPress={() => removeInterval(item.key)}>
                      <Trash2 size={16} color={theme['color-danger-500']} />
                    </TouchableOpacity>
                  ) : null}
                </View>
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
                  <Input
                    label={`Distance (${distUnit})`}
                    keyboardType="numeric"
                    value={editingIntervals[item.key]?.dist || ''}
                    onChangeText={(t) =>
                      setEditingIntervals((prev) => ({
                        ...prev,
                        [item.key]: { ...prev[item.key], dist: t },
                      }))
                    }
                    style={{ flex: 1 }}
                  />
                  <Input
                    label="Months"
                    keyboardType="numeric"
                    value={editingIntervals[item.key]?.months || ''}
                    onChangeText={(t) =>
                      setEditingIntervals((prev) => ({
                        ...prev,
                        [item.key]: { ...prev[item.key], months: t },
                      }))
                    }
                    style={{ flex: 1 }}
                  />
                </View>
              </View>
            ))}

            {addingCustomService ? (
              <Layout level="2" style={{ padding: 12, borderRadius: 12, marginTop: 8 }}>
                <Input
                  label="Service Name"
                  placeholder="e.g. Timing Belt"
                  value={newServiceName}
                  onChangeText={setNewServiceName}
                  style={{ marginBottom: 8 }}
                />
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                  <Input
                    label={`Every (${distUnit})`}
                    keyboardType="numeric"
                    value={newServiceDist}
                    onChangeText={setNewServiceDist}
                    style={{ flex: 1 }}
                  />
                  <Input
                    label="Every (Months)"
                    keyboardType="numeric"
                    value={newServiceMonths}
                    onChangeText={setNewServiceMonths}
                    style={{ flex: 1 }}
                  />
                </View>
                <Button size="small" onPress={handleAddCustomService}>
                  Add Service Interval
                </Button>
              </Layout>
            ) : (
              <Button
                size="small"
                appearance="outline"
                accessoryLeft={<Plus size={16} color={theme['color-primary-500']} />}
                onPress={() => setAddingCustomService(true)}
              >
                Add Custom Interval
              </Button>
            )}
          </ScrollView>

          <View style={styles.modalActions}>
            <Button appearance="ghost" onPress={() => setIntervalModalVisible(false)}>
              Cancel
            </Button>
            <Button onPress={handleSaveIntervals}>Save</Button>
          </View>
        </Card>
      </Modal>

      {/* Common Issue Detail Modal */}
      <Modal
        visible={issueModalVisible}
        backdropStyle={styles.backdrop}
        onBackdropPress={() => setIssueModalVisible(false)}
        style={{ width: '90%' }}
      >
        <Card disabled={true} style={{ borderRadius: 16 }}>
          <View style={styles.sectionHeaderRow}>
            <Text category="h6" style={{ flex: 1 }}>
              {selectedIssue?.title}
            </Text>
            <TouchableOpacity onPress={() => setIssueModalVisible(false)}>
              <X size={20} color={theme['text-basic-color']} />
            </TouchableOpacity>
          </View>
          <Text category="label" appearance="hint" style={{ marginTop: 12 }}>
            Symptoms
          </Text>
          <Text category="p2" style={{ marginTop: 4 }}>
            {selectedIssue?.symptoms}
          </Text>
          <Text category="label" appearance="hint" style={{ marginTop: 12 }}>
            Typical Fix
          </Text>
          <Text category="p2" style={{ marginTop: 4 }}>
            {selectedIssue?.fix}
          </Text>
        </Card>
      </Modal>

      <TutorialModal
        navigation={navigation}
        tutorialLoading={tutorialLoading}
        tutorialContent={tutorialContent}
        styles={styles}
        tutorialVisible={tutorialVisible}
        selectedFeature={selectedFeature}
        theme={theme}
        setTutorialVisible={setTutorialVisible}
      />
    </Layout>
  );
}

const styles = StyleSheet.create({
  heroContainer: { height: 245, width: '100%', position: 'relative' },
  heroImage: { width: '100%', height: '100%' },
  heroOverlay: { ...StyleSheet.absoluteFill },
  heroNav: {
    position: 'absolute',
    left: 18,
    right: 18,
    zIndex: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  roundButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.38)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroContent: { position: 'absolute', bottom: 26, left: 20, right: 20 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 },
  badge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  plateBadge: {
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
  },
  body: { padding: 18 },
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderLeftWidth: 4,
    marginBottom: 16,
  },
  statsGrid: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  statTile: {
    padding: 16,
    borderRadius: 18,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  shortcutRow: { flexDirection: 'row', gap: 12, marginBottom: 18 },
  shortcutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 14,
  },
  sectionCard: {
    padding: 18,
    borderRadius: 18,
    marginBottom: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  intervalRow: { marginTop: 14 },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(128,128,128,0.18)',
    overflow: 'hidden',
    marginTop: 6,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  featureChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
  },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.55)' },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 14,
  },
  costLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 6,
  },
});
