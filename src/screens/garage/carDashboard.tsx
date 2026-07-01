import { useVehicles } from '@/context/vehicleContext';
import { useSettings } from '@/context/settingsContext';
import { callGemini } from '@/src/AI/callGemini';
import { Button, Card, Divider, Input, Layout, Modal, Spinner, Text, useTheme } from '@ui-kitten/components';
import * as FileSystem from 'expo-file-system/legacy';
import { LinearGradient } from 'expo-linear-gradient';
import * as Sharing from 'expo-sharing';
import React, { useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';

import {
  Activity,
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Download,
  Droplet,
  Edit3,
  Euro,
  DollarSign,
  PoundSterling,
  Coins,
  Fuel,
  Gauge,
  Info,
  Settings,
  Trash2,
  TrendingUp,
  Wrench,
  X
} from 'lucide-react-native';

const DEFAULT_SERVICE_INTERVALS = [
  { label: 'Oil Change', interval: 20000, intervalMonths: 12, key: 'oil_change', icon: Droplet },
];

export default function CarDashboardScreen({ route, navigation }) {
  const { vehicleId } = route.params;
  const { vehicles, deleteVehicle, updateVehicle, deleteServiceLog, deleteIssueLog, updateServiceInterval, addCustomService, deleteCustomService } = useVehicles();
  const { currency, units } = useSettings();
  const theme = useTheme();
  
  const vehicle = vehicles.find(v => v.id === vehicleId);
  
  const currencySymbol = currency === 'USD' ? '$' : currency === 'GBP' ? '£' : currency === 'CZK' ? 'Kč' : '€';
  const distUnit = units === 'imperial' ? 'mi' : 'km';
  const volUnit = units === 'imperial' ? 'gal' : 'L';
  const effUnit = units === 'imperial' ? 'mpg' : 'L/100km';
  const CurrencyIcon = currency === 'USD' ? DollarSign : currency === 'GBP' ? PoundSterling : currency === 'CZK' ? Coins : Euro;

  // States
  const [tutorialVisible, setTutorialVisible] = useState(false);
  const [tutorialLoading, setTutorialLoading] = useState(false);
  const [tutorialContent, setTutorialContent] = useState(null);
  const [selectedFeature, setSelectedFeature] = useState('');
  
  // Intervals Modal
  const [intervalModalVisible, setIntervalModalVisible] = useState(false);
  const [editingIntervals, setEditingIntervals] = useState({});
  const [newServiceName, setNewServiceName] = useState('');
  const [newServiceKm, setNewServiceKm] = useState('');
  const [newServiceMonths, setNewServiceMonths] = useState('');
  const [addingCustomService, setAddingCustomService] = useState(false);

  // Stats Modals
  const [mileageModalVisible, setMileageModalVisible] = useState(false);
  const [tempMileage, setTempMileage] = useState('');
  const [costStatsVisible, setCostStatsVisible] = useState(false);

  // Import Modal
  const [importModalVisible, setImportModalVisible] = useState(false);
  const [importJson, setImportJson] = useState('');

  // Common Issue Detail Modal
  const [issueModalVisible, setIssueModalVisible] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState(null);

  // UI sections
  const [hideIssues, setHideIssues] = useState(false);
  const [hideFeatures, setHideFeatures] = useState(true);

  if (!vehicle) return null; 

  const allServiceIntervals = [
      ...DEFAULT_SERVICE_INTERVALS,
      ...(vehicle.customServices || []).map(s => ({ ...s, icon: Wrench }))
  ];

  // Handlers
  const handleDeleteVehicle = () => {
    Alert.alert("Delete Vehicle", "Are you sure? This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => {
          deleteVehicle(vehicleId);
          navigation.navigate('Garage');
      }}
    ]);
  };

  const handleDeleteLog = (logId, isIssue = false) => {
    Alert.alert("Delete Log", "Remove this record?", [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => {
            if (isIssue) deleteIssueLog(vehicleId, logId);
            else deleteServiceLog(vehicleId, logId);
        }}
    ]);
  };

  const handleOpenIntervals = () => {
      const current = {};
      allServiceIntervals.forEach(item => {
          const stored = vehicle.customIntervals?.[item.key];
          if (typeof stored === 'object' && stored !== null) {
              current[item.key] = { km: stored.km?.toString() || '', months: stored.months?.toString() || '' };
          } else {
              current[item.key] = { 
                  km: stored?.toString() || item.interval?.toString() || '', 
                  months: item.intervalMonths?.toString() || '' 
              };
          }
      });
      setEditingIntervals(current);
      setIntervalModalVisible(true);
      setAddingCustomService(false);
  };

  const handleSaveIntervals = () => {
      const newIntervals = { ...vehicle.customIntervals };
      Object.keys(editingIntervals).forEach(key => {
          const val = editingIntervals[key];
          const km = parseInt(val.km);
          const months = parseInt(val.months);
          
          newIntervals[key] = { 
              km: isNaN(km) ? null : km, 
              months: isNaN(months) ? null : months 
          };
      });
      updateVehicle(vehicleId, { customIntervals: newIntervals });
      setIntervalModalVisible(false);
  };

  const handleAddCustomService = () => {
      if(newServiceName && (newServiceKm || newServiceMonths)) {
          const newKey = newServiceName.toLowerCase().replace(/\s+/g, '_');
          
          const newService = { 
              label: newServiceName, 
              key: newKey, 
          };
          
          const customServices = [...(vehicle.customServices || []), newService];
          const customIntervals = { 
              ...(vehicle.customIntervals || {}), 
              [newKey]: { 
                  km: parseInt(newServiceKm) || null, 
                  months: parseInt(newServiceMonths) || null 
              } 
          };
          
          updateVehicle(vehicleId, { customServices, customIntervals });
          
          setEditingIntervals(prev => ({
              ...prev, 
              [newKey]: { km: newServiceKm, months: newServiceMonths }
          }));

          setNewServiceName('');
          setNewServiceKm('');
          setNewServiceMonths('');
          setAddingCustomService(false);
      } else {
          Alert.alert("Missing Details", "Please provide a name and at least one interval.");
      }
  };

  const removeInterval = (key) => {
    Alert.alert("Remove Service", "Are you sure you want to remove this service interval?", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => {
          deleteCustomService(vehicleId, key);
          setEditingIntervals(prev => {
              const newState = { ...prev };
              delete newState[key];
              return newState;
          });
      }}
    ]);
  };

  const handleFeatureTutorial = async (feature) => {
    setSelectedFeature(feature);
    if (vehicle.featureTutorials && vehicle.featureTutorials[feature]) {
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
    const res = await callGemini(prompt, true);
    setTutorialLoading(false);
    if (res) {
      try {
        const data = JSON.parse(res);
        setTutorialContent(data);
        const updatedTutorials = { ...(vehicle.featureTutorials || {}), [feature]: data };
        updateVehicle(vehicleId, { featureTutorials: updatedTutorials });
      } catch (e) {
        setTutorialContent({ description: "Could not load info.", usage: [], troubleshooting: "Try again later." });
      }
    } else {
        setTutorialContent({ description: "AI service unavailable.", usage: [], troubleshooting: "" });
    }
  };

  const handleOpenIssue = (issue) => {
    setSelectedIssue(issue);
    setIssueModalVisible(true);
  };

  const handleExport = async () => {
    try {
      const json = JSON.stringify(vehicle, null, 2);
      const fileName = `${vehicle.make}_${vehicle.model}_Data.json`.replace(/\s+/g, '_');
      const fileUri = FileSystem.documentDirectory + fileName;

      await FileSystem.writeAsStringAsync(fileUri, json, { encoding: FileSystem.EncodingType.UTF8 });

      if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(fileUri);
      } else {
          Alert.alert("Exported", "File saved to: " + fileUri);
      }
    } catch (error) {
      Alert.alert("Error", error.message);
    }
  };

  const handleImport = () => {
    try {
      const data = JSON.parse(importJson);
      if (!data.make || !data.model) {
        Alert.alert("Invalid Data", "The JSON does not look like a valid vehicle record.");
        return;
      }
      const { id, ...vehicleData } = data;
      updateVehicle(vehicleId, vehicleData);
      setImportModalVisible(false);
      setImportJson('');
      Alert.alert("Success", "Vehicle data updated from JSON.");
    } catch (error) {
      Alert.alert("Error", "Invalid JSON format.");
    }
  };
  
  const handleUpdateMileage = () => {
    const m = parseInt(tempMileage);
    if (!isNaN(m)) {
        updateVehicle(vehicleId, { mileage: m });
        setMileageModalVisible(false);
    } else {
        Alert.alert("Invalid Input", "Please enter a valid number.");
    }
  };

  const renderBack = () => (
    <TouchableOpacity style={styles.roundButton} onPress={() => navigation.navigate('Garage')}>
      <ArrowLeft color="white" size={24} />
    </TouchableOpacity>
  );

  const renderTrash = () => (
    <TouchableOpacity style={[styles.roundButton, { backgroundColor: 'rgba(255,59,48,0.2)' }]} onPress={handleDeleteVehicle}>
      <Trash2 color="#FF3B30" size={24} />
    </TouchableOpacity>
  );
  
  const serviceCost = vehicle.logs.reduce((acc, log) => acc + (log.cost || 0), 0);
  const issueCost = (vehicle.issueLogs || []).reduce((acc, log) => acc + (log.cost || 0), 0);
  const fuelLogs = vehicle.fuelLogs || [];
  const fuelCost = fuelLogs.reduce((acc, log) => acc + (log.cost || 0), 0);
  const totalCost = serviceCost + fuelCost;

  const fuelEff = vehicle.fuelEfficiency ? vehicle.fuelEfficiency.toFixed(1) : '-';
  const tankSize = vehicle.fuelTankSize || 55;
  const estimatedRange = vehicle.fuelEfficiency > 0 ? ((tankSize / vehicle.fuelEfficiency) * 100).toFixed(0) : '-';
  const unresolvedIssuesCount = vehicle.issueLogs ? vehicle.issueLogs.length : 0;

  return (
    <Layout style={{ flex: 1 }} level="2">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        
        <View style={styles.heroContainer}>
          <Image source={{ uri: vehicle.image }} style={styles.heroImage} />
          <LinearGradient colors={['rgba(0,0,0,0.1)', 'rgba(0,0,0,0.8)']} style={styles.heroOverlay} />
          
          <View style={styles.heroNav}>
            {renderBack()}
            {renderTrash()}
          </View>

          <View style={styles.heroContent}>
            <View style={styles.badgeRow}>
               <View style={styles.badge}>
                  <Text category="c2" style={{ fontWeight: 'bold', color: 'white' }}>{vehicle.year}</Text>
               </View>
               <View style={styles.badge}>
                  <Text category="c2" style={{ fontWeight: 'bold', color: 'white' }}>{vehicle.trim || 'Standard'}</Text>
               </View>
            </View>
            <Text category="h1" style={styles.heroTitle}>{vehicle.make} {vehicle.model}</Text>
            <Text category="s1" style={styles.heroSubtitle}>{vehicle.engine}</Text>
          </View>
        </View>

        <View style={styles.bodyContent}>
          
          <View style={styles.statsContainer}>
            <TouchableOpacity style={{flex: 1}} activeOpacity={0.8} onPress={() => {
                setTempMileage(vehicle.mileage.toString());
                setMileageModalVisible(true);
            }}>
                <Layout level="1" style={styles.statCard}>
                <View style={[styles.statIconContainer, { backgroundColor: theme['background-basic-color-3'] }]}>
                    <Gauge size={24} color={theme['text-basic-color']} />
                </View>
                <View style={{flex: 1}}>
                    <Text category="c2" appearance="hint">Odometer</Text>
                    <Text category="h6" numberOfLines={1} adjustsFontSizeToFit>{vehicle.mileage.toLocaleString()} {distUnit}</Text>
                </View>
                </Layout>
            </TouchableOpacity>

            <TouchableOpacity style={{flex: 1}} activeOpacity={0.8} onPress={() => setCostStatsVisible(true)}>
                <Layout level="1" style={styles.statCard}>
                <View style={[styles.statIconContainer, { backgroundColor: theme['background-basic-color-3'] }]}>
                    <CurrencyIcon size={24} color={theme['text-basic-color']} />
                </View>
                <View style={{flex: 1}}>
                    <Text category="c2" appearance="hint">Total Spent</Text>
                    <Text category="h6" numberOfLines={1} adjustsFontSizeToFit>{currencySymbol}{totalCost.toLocaleString()}</Text>
                </View>
                </Layout>
            </TouchableOpacity>
          </View>

          <Text category="h6" style={styles.sectionHeader}>Quick Actions</Text>
          <View style={styles.actionGrid}>
             <TouchableOpacity style={{width: '48%', marginBottom: 12}} onPress={() => navigation.navigate('AddService', { vehicleId })}>
                <Layout level="1" style={styles.actionTile}>
                    <View style={[styles.actionIcon, { backgroundColor: theme['background-basic-color-3'] }]}>
                        <Wrench size={28} color={theme['text-basic-color']} />
                    </View>
                    <Text category="s2" style={{ fontWeight: '700' }}>Log Service</Text>
                </Layout>
             </TouchableOpacity>
             
             <TouchableOpacity style={{width: '48%', marginBottom: 12}} onPress={() => navigation.navigate('AddFillup', { vehicleId })}>
                <Layout level="1" style={styles.actionTile}>
                    <View style={[styles.actionIcon, { backgroundColor: theme['background-basic-color-3'] }]}>
                        <Fuel size={28} color={theme['text-basic-color']} />
                    </View>
                    <Text category="s2" style={{ fontWeight: '700' }}>Log Fuel</Text>
                </Layout>
             </TouchableOpacity>

             <TouchableOpacity style={{width: '48%', marginBottom: 12}} onPress={() => navigation.navigate('AddIssue', { vehicleId })}>
                <Layout level="1" style={styles.actionTile}>
                    <View style={[styles.actionIcon, { backgroundColor: theme['color-danger-100'] }]}>
                        <AlertCircle size={28} color={theme['color-danger-500']} />
                    </View>
                    <Text category="s2" style={{ fontWeight: '700' }}>Report Fault</Text>
                </Layout>
             </TouchableOpacity>

             <TouchableOpacity style={{width: '48%', marginBottom: 12}} onPress={() => navigation.navigate('EditCar', { vehicleId })}>
                <Layout level="1" style={styles.actionTile}>
                    <View style={[styles.actionIcon, { backgroundColor: theme['background-basic-color-3'] }]}>
                        <Edit3 size={28} color={theme['text-basic-color']} />
                    </View>
                    <Text category="s2" style={{ fontWeight: '700' }}>Edit Car</Text>
                </Layout>
             </TouchableOpacity>
          </View>

          <View style={styles.widgetHeader}>
             <Text category="h6">Service Health</Text>
             <TouchableOpacity onPress={handleOpenIntervals} style={styles.editBtn}>
                <Settings size={14} color={theme['color-primary-500']} />
                <Text category="c1" status="primary" style={{marginLeft: 4}}>Intervals</Text>
             </TouchableOpacity>
          </View>
          
          <Layout level="1" style={styles.healthCard}>
             <View style={[styles.healthRow, { borderBottomWidth: 1, borderBottomColor: theme['border-basic-color-3'], paddingBottom: 16 }]}>
                <View style={styles.healthIcon}>
                    <AlertCircle size={18} color={unresolvedIssuesCount > 0 ? theme['color-danger-500'] : theme['color-success-500']} />
                </View>
                <View style={{flex: 1}}>
                    <View style={styles.healthMeta}>
                        <Text category="s2">Unresolved Issues</Text>
                        <Text category="c2" status={unresolvedIssuesCount > 0 ? 'danger' : 'success'} style={{fontWeight: unresolvedIssuesCount > 0 ? 'bold' : 'normal'}}>
                           {unresolvedIssuesCount > 0 ? `${unresolvedIssuesCount} Issues` : 'All Good'}
                        </Text>
                    </View>
                </View>
             </View>

            {allServiceIntervals.map((item, i) => {
              const configuredInterval = vehicle.customIntervals?.[item.key] !== undefined 
                  ? vehicle.customIntervals[item.key] 
                  : { km: item.interval, months: item.intervalMonths };
              
              const intervalKm = typeof configuredInterval === 'object' && configuredInterval !== null ? configuredInterval.km : configuredInterval;
              const intervalMonths = typeof configuredInterval === 'object' && configuredInterval !== null ? configuredInterval.months : null;

              const lastLog = vehicle.logs?.find(l => l.type === item.key || l.type === item.label);
              const lastDate = lastLog ? new Date(lastLog.date) : null;
              const lastMileage = vehicle.serviceStatus?.[item.key] || 0;

              let kmProgress = 0, kmRemaining = 0, kmOverdue = false;
              let timeProgress = 0, timeRemainingDays = 0, timeOverdue = false;

              if (intervalKm) {
                  const nextKm = lastMileage + intervalKm;
                  kmRemaining = nextKm - vehicle.mileage;
                  kmProgress = Math.max(0, Math.min(100, (1 - kmRemaining/intervalKm) * 100));
                  kmOverdue = kmRemaining < 0;
              }

              if (intervalMonths) {
                  if (!lastDate) {
                      timeProgress = 0;
                      timeRemainingDays = intervalMonths * 30.44; 
                      timeOverdue = false;
                  } else {
                      const nextDate = new Date(lastDate);
                      nextDate.setMonth(nextDate.getMonth() + intervalMonths);
                      const now = new Date();
                      const diffTime = nextDate.getTime() - now.getTime();
                      timeRemainingDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                      const diffMonths = timeRemainingDays / 30.44;
                      timeProgress = Math.max(0, Math.min(100, (1 - diffMonths / intervalMonths) * 100));
                      timeOverdue = timeRemainingDays < 0;
                  }
              }

              let isOverdue = false;
              let progress = 0;
              let displayRemaining = '';

              if (intervalKm && intervalMonths) {
                  isOverdue = kmOverdue || timeOverdue;
                  progress = Math.max(kmProgress, timeProgress);
                  
                  if (kmOverdue && timeOverdue) {
                      displayRemaining = `${Math.abs(kmRemaining).toLocaleString()}${distUnit} & ${Math.abs(Math.floor(timeRemainingDays/30.44))}mo OVER`;
                  } else if (kmOverdue) {
                      displayRemaining = `${Math.abs(kmRemaining).toLocaleString()}${distUnit} OVER`;
                  } else if (timeOverdue) {
                      displayRemaining = `${Math.abs(Math.floor(timeRemainingDays/30.44))}mo OVER`;
                  } else {
                      if (kmProgress > timeProgress) {
                          displayRemaining = `${kmRemaining.toLocaleString()}${distUnit} left`;
                      } else {
                          displayRemaining = timeRemainingDays > 30 ? `${Math.floor(timeRemainingDays/30.44)}mo left` : `${timeRemainingDays} days left`;
                      }
                  }
              } else if (intervalKm) {
                  isOverdue = kmOverdue;
                  progress = kmProgress;
                  displayRemaining = isOverdue ? `${Math.abs(kmRemaining).toLocaleString()}${distUnit} OVER` : `${kmRemaining.toLocaleString()}${distUnit} left`;
              } else if (intervalMonths) {
                  isOverdue = timeOverdue;
                  progress = timeProgress;
                  const absDays = Math.abs(timeRemainingDays);
                  displayRemaining = isOverdue 
                    ? (absDays > 60 ? `${Math.floor(absDays/30.44)}mo OVER` : `${absDays} days OVER`)
                    : (absDays > 60 ? `${Math.floor(absDays/30.44)}mo left` : `${absDays} days left`);
              } else {
                  displayRemaining = "No interval set";
              }

              const Icon = item.icon || Wrench;

              return (
                <View key={i} style={[styles.healthRow, i === 0 && {marginTop: 16}, i === allServiceIntervals.length -1 && { borderBottomWidth: 0 }]}>
                  <View style={styles.healthIcon}>
                    <Icon size={18} color={isOverdue ? theme['color-danger-500'] : theme['text-hint-color']} />
                  </View>
                  <View style={{flex: 1}}>
                    <View style={styles.healthMeta}>
                        <Text category="s2">{item.label}</Text>
                        <Text category="c2" status={isOverdue ? 'danger' : 'basic'} style={{fontWeight: isOverdue?'bold':'normal'}}>
                           {displayRemaining}
                        </Text>
                    </View>
                    <View style={styles.progressBg}>
                        <View style={[
                            styles.progressFill, 
                            { width: `${progress}%`, backgroundColor: isOverdue ? theme['color-danger-500'] : (progress > 80 ? theme['color-warning-500'] : theme['color-success-500']) }
                        ]} />
                    </View>
                  </View>
                </View>
              );
            })}
          </Layout>

          <View style={styles.widgetHeader}>
             <Text category="h6">Fuel Status</Text>
          </View>
          <Layout level="1" style={styles.healthCard}>
              <View style={styles.healthRow}>
                  <View style={styles.healthIcon}>
                    <Activity size={18} color={theme['color-primary-500']} />
                  </View>
                  <View style={{flex: 1}}>
                    <View style={styles.healthMeta}>
                        <Text category="s2">Avg. Consumption</Text>
                        <Text category="c2" appearance="hint">{fuelEff} {effUnit}</Text>
                    </View>
                  </View>
              </View>
              <View style={[styles.healthRow, { borderBottomWidth: 0, marginBottom: 0 }]}>
                  <View style={styles.healthIcon}>
                    <TrendingUp size={18} color={theme['color-info-500']} />
                  </View>
                  <View style={{flex: 1}}>
                    <View style={styles.healthMeta}>
                        <Text category="s2">Estimated Range</Text>
                        <Text category="c2" appearance="hint">{estimatedRange} {distUnit}</Text>
                    </View>
                  </View>
              </View>
          </Layout>

          <View style={styles.sectionTitleRow}>
             <Text category="h6">Common Faults</Text>
             <TouchableOpacity onPress={() => setHideIssues(!hideIssues)}>
                <Text category="c1" status="primary">{hideIssues ? 'Show' : 'Hide'}</Text>
             </TouchableOpacity>
          </View>

          {!hideIssues && (
             vehicle.commonIssues && vehicle.commonIssues.length > 0 ? (
               <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontalScroll}>
                 {vehicle.commonIssues.map((issue, idx) => (
                    <TouchableOpacity 
                        key={idx} 
                        onPress={() => handleOpenIssue(issue)}
                        activeOpacity={0.8}
                    >
                        <Layout level="1" style={styles.issueCard}>
                            <View style={styles.issueHeader}>
                                <AlertCircle size={18} color={theme['color-warning-500']} />
                                <Text category="s2" style={{ marginLeft: 8, flex: 1, flexWrap: 'wrap' }} numberOfLines={1}>{issue.title}</Text>
                            </View>
                            <Text category="c1" appearance="hint" numberOfLines={2} style={{ marginBottom: 8, flex: 1 }}>{issue.symptoms}</Text>
                            <View style={styles.issueFooter}>
                                <Info size={12} color={theme['color-primary-500']} />
                                <Text category="c2" status="primary" style={{marginLeft: 4}}>Tap for details</Text>
                            </View>
                        </Layout>
                    </TouchableOpacity>
                 ))}
               </ScrollView>
             ) : (
                <Layout level="1" style={styles.emptyCard}>
                   <Spinner size="small" />
                   <Text category="c1" appearance="hint" style={{ marginTop: 8 }}>Analyzing vehicle database...</Text>
                </Layout>
             )
          )}

          <View style={styles.widgetHeader}>
            <Text category="h6">Features Guide</Text>
            <TouchableOpacity onPress={() => setHideFeatures(!hideFeatures)}>
                <Text category="c1" status="primary">{hideFeatures ? 'Show' : 'Hide'}</Text>
            </TouchableOpacity>
          </View>
          {!hideFeatures && vehicle.features && (
             <View style={styles.featureGrid}>
                {vehicle.features.map((feature, i) => (
                    <TouchableOpacity key={i} onPress={() => handleFeatureTutorial(feature)}>
                        <Layout level="1" style={styles.featureChip}>
                            <Text category="c2">{feature}</Text>
                        </Layout>
                    </TouchableOpacity>
                ))}
             </View>
          )}

          <View style={styles.widgetHeader}>
            <Text category="h6">Unresolved Issues</Text>
          </View>

          <Layout level="1" style={styles.historyCard}>
            {vehicle.issueLogs && vehicle.issueLogs.length > 0 ? vehicle.issueLogs.map((log, i) => (
                <TouchableOpacity key={`issue-${i}`} onPress={() => navigation.navigate('IssueDetail', { vehicleId, issueId: log.id })} onLongPress={() => handleDeleteLog(log.id, true)}>
                    <View style={[styles.historyRow, { borderLeftColor: theme['color-warning-500'], borderLeftWidth: 4 }]}>
                        <View style={{flex: 1, paddingRight: 8}}>
                            <Text category="s2" style={{color: theme['color-warning-700']}} numberOfLines={1}>{log.type} (Issue)</Text>
                            <Text category="c1" appearance="hint">{new Date(log.date).toLocaleDateString()} • {log.mileage.toLocaleString()} {distUnit} • {log.cost ? `${currencySymbol}${log.cost.toLocaleString()}` : 'Cost: N/A'}</Text>
                        </View>
                        <ChevronRight size={16} color={theme['text-hint-color']} />
                    </View>
                    <Divider />
                </TouchableOpacity>
            )) : (
               <View style={{padding: 24, alignItems: 'center'}}>
                    <Text appearance="hint">No active issues recorded.</Text>
               </View>
            )}

            <Text style={{paddingLeft: 16, paddingBottom: 8, paddingTop: 12, fontWeight: 'bold'}}>Total Est: {currencySymbol}{issueCost.toLocaleString()}</Text>
          </Layout>

          <View style={styles.widgetHeader}>
            <Text category="h6">Recent History</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Services')}> 
               <Text category="c1" status="primary">View All</Text>
            </TouchableOpacity>
          </View>
          
          <Layout level="1" style={styles.historyCard}>
            {vehicle.logs.length === 0 && (!vehicle.issueLogs || vehicle.issueLogs.length === 0) ? (
                 <View style={{padding: 24, alignItems: 'center'}}>
                    <Text appearance="hint">No history recorded.</Text>
                 </View>
            ) : (
               vehicle.logs.slice(0, 5).map((log, i) => (
                  <TouchableOpacity key={`log-${i}`} onPress={() => navigation.navigate('ServiceDetail', { vehicleId, logId: log.id })} onLongPress={() => handleDeleteLog(log.id)}>
                      <View style={styles.historyRow}>
                          <View style={[styles.historyIcon, { backgroundColor: theme['color-success-100'] }]}>
                              <CheckCircle2 size={20} color={theme['color-success-600']} />
                          </View>
                          <View style={{flex: 1, marginLeft: 12, paddingRight: 8}}>
                              <Text category="s2" numberOfLines={1}>{log.type}</Text>
                              <Text category="c2" appearance="hint">{new Date(log.date).toLocaleDateString()} • {log.mileage.toLocaleString()} {distUnit}</Text>
                          </View>
                          <Text category="s2" status="basic">{currencySymbol}{log.cost}</Text>
                      </View>
                      {i < vehicle.logs.length - 1 && <Divider />}
                  </TouchableOpacity>
              ))
            )}

            <Text style={{paddingLeft: 16, paddingBottom: 8, paddingTop: 12, fontWeight: 'bold'}}>Total: {currencySymbol}{serviceCost.toLocaleString()}</Text>
          </Layout>

           <Text category="h6" style={styles.sectionTitleRow}>Data Management</Text>
           <View style={styles.actionGrid}>
               <TouchableOpacity style={{width: '48%'}} onPress={handleExport}>
                  <Layout level="1" style={styles.actionTile}>
                      <View style={[styles.actionIcon, { backgroundColor: theme['color-primary-100'] }]}>
                          <Download size={28} color={theme['color-primary-500']} />
                      </View>
                      <Text category="s2" style={{ fontWeight: '700' }}>Export JSON</Text>
                  </Layout>
               </TouchableOpacity>
           </View>

        </View>
      </ScrollView>

      <Modal visible={tutorialVisible} backdropStyle={styles.backdrop} onBackdropPress={() => setTutorialVisible(false)} style={{ width: '90%' }}>
        <Card disabled={true}>
          <View style={{flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginBottom:12}}>
             <Text category="h6">{selectedFeature}</Text>
             <TouchableOpacity onPress={() => setTutorialVisible(false)}>
                <X size={24} color={theme['text-basic-color']} />
             </TouchableOpacity>
          </View>
          
          {tutorialLoading ? (
            <View style={{ alignItems: 'center', padding: 24 }}>
              <Spinner />
              <Text style={{ marginTop: 12 }}>Asking AI...</Text>
            </View>
          ) : tutorialContent ? (
            <View>
              <Text category="p1" style={{ marginBottom: 16 }}>{tutorialContent.description}</Text>
              <Text category="s1" style={{ marginBottom: 8 }}>How to use:</Text>
              {tutorialContent.usage?.map((step, idx) => (
                <View key={idx} style={{flexDirection:'row', marginBottom: 8}}>
                   <View style={{width: 6, height: 6, borderRadius: 3, backgroundColor: theme['color-success-500'], marginTop: 8, marginRight: 8}} />
                   <Text category="p2" style={{flex:1}}>{step}</Text>
                </View>
              ))}
              <Layout level="4" style={{ marginTop: 16, padding: 12, borderRadius: 8 }}>
                 <Text category="s2" style={{color: theme['color-warning-500'], marginBottom: 4}}>Troubleshooting</Text>
                 <Text category="c1">{tutorialContent.troubleshooting}</Text>
              </Layout>
            </View>
          ) : ( <Text>Error loading.</Text> )}
        </Card>
      </Modal>

      <Modal visible={issueModalVisible} backdropStyle={styles.backdrop} onBackdropPress={() => setIssueModalVisible(false)} style={{ width: '90%' }}>
          <Card disabled={true}>
              {selectedIssue && (
                  <>
                    <View style={{flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginBottom:16}}>
                        <Text category="h5" status="warning" style={{flex:1}}>{selectedIssue.title}</Text>
                        <TouchableOpacity onPress={() => setIssueModalVisible(false)}>
                            <X size={24} color={theme['text-basic-color']} />
                        </TouchableOpacity>
                    </View>
                    
                    <Text category="s1" style={{marginBottom: 4}}>Symptoms:</Text>
                    <Text category="p1" appearance="hint" style={{marginBottom: 16}}>{selectedIssue.symptoms}</Text>
                    
                    <Text category="s1" style={{marginBottom: 4}}>Recommended Fix:</Text>
                    <Layout level="4" style={{padding: 12, borderRadius: 8}}>
                        <Text category="p1">{selectedIssue.fix}</Text>
                    </Layout>

                    <Button style={{marginTop: 20}} status="basic" onPress={() => setIssueModalVisible(false)}>Close</Button>
                  </>
              )}
          </Card>
      </Modal>

      <Modal visible={intervalModalVisible} backdropStyle={styles.backdrop} onBackdropPress={() => setIntervalModalVisible(false)} style={{ width: '90%' }}>
          <Card disabled={true}>
              <View style={{flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginBottom: 16}}>
                 <Text category="h6">Edit Intervals</Text> 
                 <TouchableOpacity onPress={() => setAddingCustomService(!addingCustomService)}>
                    <Text status="primary" category="s2">{addingCustomService ? 'Cancel' : '+ Add'}</Text>
                 </TouchableOpacity>
              </View>

              {addingCustomService ? (
                  <Layout level="3" style={{marginBottom: 16, padding: 12, borderRadius: 8}}>
                      <Text category="s2" style={{marginBottom: 8}}>New Service Type</Text>
                      <Input 
                        placeholder="Service Name (e.g. Tire Check)" 
                        value={newServiceName} 
                        onChangeText={setNewServiceName} 
                        style={{marginBottom: 8}}
                      />
                      <View style={{flexDirection: 'row', gap: 8, marginBottom: 12}}>
                          <Input 
                            placeholder={`Mileage (${distUnit})`} 
                            keyboardType="numeric" 
                            value={newServiceKm} 
                            onChangeText={setNewServiceKm} 
                            style={{flex: 1}}
                          />
                          <Input 
                            placeholder="Time (Months)" 
                            keyboardType="numeric" 
                            value={newServiceMonths} 
                            onChangeText={setNewServiceMonths} 
                            style={{flex: 1}}
                          />
                      </View>
                      <Button size="small" onPress={handleAddCustomService}>Add Interval</Button>
                  </Layout>
              ) : (
                <ScrollView style={{maxHeight: 400}}>
                    {allServiceIntervals.map((item, idx) => {
                        const isCustom = !DEFAULT_SERVICE_INTERVALS.some(d => d.key === item.key);
                        return (
                        <View key={idx} style={{marginBottom: 16}}>
                            <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom:8}}>
                                <Text category="label" appearance="hint">{item.label}</Text>
                                {isCustom && (
                                    <TouchableOpacity onPress={() => removeInterval(item.key)}>
                                        <Text category="c1" status="danger">Remove</Text>
                                    </TouchableOpacity>
                                )}
                            </View>
                            <View style={{flexDirection: 'row', gap: 8}}>
                                <Input 
                                    placeholder={distUnit} 
                                    keyboardType="numeric" 
                                    size="small" 
                                    style={{flex: 1}} 
                                    value={editingIntervals[item.key]?.km || ''} 
                                    onChangeText={text => setEditingIntervals(prev => ({...prev, [item.key]: { ...prev[item.key], km: text }}))} 
                                />
                                <Input 
                                    placeholder="months" 
                                    keyboardType="numeric" 
                                    size="small" 
                                    style={{flex: 1}} 
                                    value={editingIntervals[item.key]?.months || ''} 
                                    onChangeText={text => setEditingIntervals(prev => ({...prev, [item.key]: { ...prev[item.key], months: text }}))} 
                                />
                            </View>
                        </View>
                    )})}
                </ScrollView>
              )}

              <View style={{flexDirection:'row', justifyContent:'flex-end', marginTop: 16, gap: 12}}>
                  <Button appearance="ghost" onPress={() => setIntervalModalVisible(false)}>Cancel</Button>
                  <Button onPress={handleSaveIntervals}>Save</Button>
              </View>
          </Card>
      </Modal>

      <Modal visible={mileageModalVisible} backdropStyle={styles.backdrop} onBackdropPress={() => setMileageModalVisible(false)} style={{ width: '80%' }}>
          <Card disabled={true}>
              <Text category="h6" style={{marginBottom: 16}}>Update Odometer</Text>
              <Input
                  keyboardType="numeric"
                  value={tempMileage}
                  onChangeText={setTempMileage}
                  style={{marginBottom: 16}}
                  accessoryRight={<Text category="c1" appearance="hint" style={{marginRight: 8}}>{distUnit}</Text>}
              />
              <View style={{flexDirection:'row', justifyContent:'flex-end', gap: 12}}>
                  <Button appearance="ghost" onPress={() => setMileageModalVisible(false)}>Cancel</Button>
                  <Button onPress={handleUpdateMileage}>Update</Button>
              </View>
          </Card>
      </Modal>

      <Modal visible={costStatsVisible} backdropStyle={styles.backdrop} onBackdropPress={() => setCostStatsVisible(false)} style={{ width: '85%' }}>
          <Card disabled={true}>
              <Text category="h5" style={{marginBottom: 4}}>Cost Breakdown</Text>
              <Text category="c1" appearance="hint" style={{marginBottom: 20}}>Total Lifetime Expenses</Text>
              
              <View style={styles.costRow}>
                  <View style={{flexDirection:'row', alignItems:'center'}}>
                      <Wrench size={16} color={theme['color-success-500']} style={{marginRight: 8}} />
                      <Text category="s1">Service & Maintenance</Text>
                  </View>
                  <Text category="s1">{currencySymbol}{serviceCost.toLocaleString()}</Text>
              </View>
              <Divider style={{marginVertical: 12}} />
              
              <View style={styles.costRow}>
                  <View style={{flexDirection:'row', alignItems:'center'}}>
                      <Fuel size={16} color={theme['color-info-500']} style={{marginRight: 8}} />
                      <Text category="s1">Fuel</Text>
                  </View>
                  <Text category="s1">{currencySymbol}{fuelCost.toLocaleString()}</Text>
              </View>
              <Divider style={{marginVertical: 12}} />

              <View style={styles.costRow}>
                  <View style={{flexDirection:'row', alignItems:'center'}}>
                      <AlertCircle size={16} color={theme['color-danger-500']} style={{marginRight: 8}} />
                      <Text category="s2">Upcoming Costs / Issues</Text>
                  </View>
                  <Text category="s2">{currencySymbol}{issueCost.toLocaleString()}</Text>
              </View>
              <Divider style={{marginVertical: 12}} />

              <View style={styles.costRow}>
                  <Text category="h6">Total Cost</Text>
                  <Text category="h6" status="primary">{currencySymbol}{(totalCost + issueCost).toLocaleString()}</Text>
              </View>

              <Button style={{marginTop: 24}} onPress={() => setCostStatsVisible(false)}>Close</Button>
          </Card>
      </Modal>
    </Layout>
  );
}

const styles = StyleSheet.create({
  heroContainer: { height: 320, width: '100%', position: 'relative' },
  heroImage: { width: '100%', height: '100%' },
  heroOverlay: { ...StyleSheet.absoluteFillObject },
  heroNav: { position: 'absolute', top: 50, left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-between', zIndex: 10 },
  roundButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.3)', alignItems: 'center', justifyContent: 'center' },
  heroContent: { position: 'absolute', bottom: 50, left: 20, right: 20 },
  heroTitle: { color: 'white', fontWeight: '900', textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: {width: 0, height: 1}, textShadowRadius: 4 },
  heroSubtitle: { color: 'rgba(255,255,255,0.9)', marginTop: 4 },
  badgeRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  badge: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)' },
  
  bodyContent: { padding: 20, marginTop: -30 },
  statsScroll: { marginBottom: 30, paddingLeft: 0, marginRight: -20 },
  statsContainer: { flexDirection: 'row', gap: 12, marginBottom: 32 },
  statCard: { width: 165, flexDirection: 'column', alignItems: 'flex-start', padding: 16, borderRadius: 20, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 4, marginRight: 12 },
  statIconContainer: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  
  sectionHeader: { marginBottom: 16, fontSize: 18, fontWeight: '700' },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 32 },
  actionTile: { paddingVertical: 20, paddingHorizontal: 4, borderRadius: 20, alignItems: 'center', justifyContent: 'center', shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  actionIcon: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  
  widgetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, marginTop: 12 },
  editBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12 },
  healthCard: { padding: 20, borderRadius: 20, marginBottom: 12 },
  healthRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  healthIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  healthMeta: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  progressBg: { height: 8, backgroundColor: 'rgba(143, 155, 179, 0.24)', borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },

  historyCard: { borderRadius: 20, overflow: 'hidden', paddingVertical: 8, marginBottom: 12 },
  historyItem: { flexDirection: 'row', alignItems: 'center', padding: 16 },
  historyIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: 12 },

  featureGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  featureChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(143, 155, 179, 0.24)', marginBottom: 4 },

  backdrop: { backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  costRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  
  // Issues
  sectionTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  horizontalScroll: { marginHorizontal: -20, paddingHorizontal: 20, paddingBottom: 10 },
  issueCard: { width: 180, padding: 16, borderRadius: 16, marginRight: 12, shadowOpacity: 0.05, elevation: 2 },
  issueHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  issueFooter: { flexDirection: 'row', alignItems: 'center', marginTop: 'auto', paddingTop: 12 },
  emptyCard: { padding: 24, alignItems: 'center', borderRadius: 16 },
  
  // History Row
  historyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
});