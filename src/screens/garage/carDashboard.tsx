import React, { useState } from 'react';
import { View, ScrollView, StyleSheet, Image, Alert, TouchableOpacity } from 'react-native';
import { Layout, Text, Button, Card, useTheme, Divider, TopNavigation, TopNavigationAction, Modal, Spinner, Input } from '@ui-kitten/components';
import { useVehicles } from '@/context/vehicleContext';
import { callGemini } from '@/src/AI/callGemini';

import { 
  Wrench, Sparkles, BookOpen, Edit3, ArrowLeft, Trash2, 
  Gauge, Euro, AlertCircle, Book, CheckCircle2, X, Settings
} from 'lucide-react-native';

const DEFAULT_SERVICE_INTERVALS = [
  { label: 'Oil Change', interval: 20000, key: 'oil_change' },
  { label: 'Spark Plugs', interval: 60000, key: 'spark_plugs' },
  { label: 'Air Filter', interval: 60000, key: 'air_filter' },
  { label: 'Timing Belt', interval: 200000, key: 'timing_belt' },
];

export default function CarDashboardScreen({ route, navigation }) {
  const { vehicleId } = route.params;
  const { vehicles, deleteVehicle, updateVehicle, deleteServiceLog, deleteIssueLog, updateServiceInterval } = useVehicles();
  const theme = useTheme();
  
  const vehicle = vehicles.find(v => v.id === vehicleId);
  
  // States
  const [tutorialVisible, setTutorialVisible] = useState(false);
  const [tutorialLoading, setTutorialLoading] = useState(false);
  const [tutorialContent, setTutorialContent] = useState(null);
  const [selectedFeature, setSelectedFeature] = useState('');
  
  // Intervals Modal
  const [intervalModalVisible, setIntervalModalVisible] = useState(false);
  const [editingIntervals, setEditingIntervals] = useState({});

  // Toggles for UI sections
  const [hideIssues, setHideIssues] = useState(true);
  const [hideFeatures, setHideFeatures] = useState(true);

  if (!vehicle) return null; 

  // --- Handlers ---

  const handleDeleteVehicle = () => {
    Alert.alert("Delete Vehicle", "Are you sure? This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => {
          deleteVehicle(vehicleId);
          navigation.goBack();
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
      // Load current intervals into local state for editing
      const current = {};
      DEFAULT_SERVICE_INTERVALS.forEach(item => {
          current[item.key] = (vehicle.customIntervals?.[item.key] || item.interval).toString();
      });
      setEditingIntervals(current);
      setIntervalModalVisible(true);
  };

  const handleSaveIntervals = () => {
      Object.keys(editingIntervals).forEach(key => {
          const val = parseInt(editingIntervals[key]);
          if (!isNaN(val)) {
              updateServiceInterval(vehicleId, key, val);
          }
      });
      setIntervalModalVisible(false);
  };

  const handleFeatureTutorial = async (feature) => {
    setSelectedFeature(feature);
    
    // Check cache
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
        // Cache result
        const updatedTutorials = { ...(vehicle.featureTutorials || {}), [feature]: data };
        updateVehicle(vehicleId, { featureTutorials: updatedTutorials });
      } catch (e) {
        setTutorialContent({ description: "Could not load info.", usage: [], troubleshooting: "Try again later." });
      }
    } else {
        setTutorialContent({ description: "AI service unavailable.", usage: [], troubleshooting: "" });
    }
  };

  const renderBack = () => <TopNavigationAction icon={<ArrowLeft color="black" />} onPress={() => navigation.goBack()} />;
  const renderTrash = () => <TopNavigationAction icon={<Trash2 color="red" />} onPress={handleDeleteVehicle} />;
  
  const totalCost = vehicle.logs.reduce((acc, log) => acc + (log.cost || 0), 0) + (vehicle.issueLogs || []).reduce((acc, log) => acc + (log.cost || 0), 0);

  return (
    <Layout style={{ flex: 1 }}>
      <TopNavigation title={`${vehicle.make} ${vehicle.model}`} alignment="center" accessoryLeft={renderBack} accessoryRight={renderTrash} subtitle={vehicle.engine} />
      <Divider />
      
      <ScrollView>
        <Image source={{ uri: vehicle.image }} style={{ width: '100%', height: 200 }} />
        
        <View style={styles.content}>
          {/* Quick Stats Grid */}
          <View style={styles.statsGrid}>
            <Card style={styles.statCard}>
              <Gauge size={20} color={theme['color-primary-500']} />
              <Text category="h6" style={{ marginTop: 8 }}>{vehicle.mileage.toLocaleString()}</Text>
              <Text category="c1" appearance="hint">Kilometers</Text>
            </Card>
            <Card style={styles.statCard}>
              <Euro size={20} color={theme['color-primary-500']} />
              <Text category="h6" style={{ marginTop: 8 }}>{totalCost}</Text>
              <Text category="c1" appearance="hint">Total Cost</Text>
            </Card>
          </View>

          <View style={styles.statsGrid}>
            <Card style={styles.statCard}>
              <AlertCircle size={20} color={theme['color-primary-500']} />
              <Text category="h6" style={{ marginTop: 8 }}>{vehicle.issueLogs?.length}</Text>
              <Text category="c1" appearance="hint">Unresolved Issues</Text>
            </Card>
            <Card style={styles.statCard}>
              <Wrench size={20} color={theme['color-primary-500']} />
              <Text category="h6" style={{ marginTop: 8 }}>{`${(vehicle.issueLogs?.length + vehicle.logs?.length)}`}</Text>
              <Text category="c1" appearance="hint">Total Services</Text>
            </Card>
          </View>


          {/* Service Intervals */}
          <View style={styles.rowBetween}>
             <Text category="h6" style={styles.sectionTitle}>Service Health</Text>
             <Button size="tiny" appearance="ghost" accessoryLeft={<Settings size={14} color={theme['color-primary-500']} />} onPress={handleOpenIntervals}>
                Intervals
             </Button>
          </View>
          
          <Card>
            {DEFAULT_SERVICE_INTERVALS.map((item, i) => {
              const currentInterval = vehicle.customIntervals?.[item.key] || item.interval;
              const last = vehicle.serviceStatus?.[item.key] || 0;
              const next = last + currentInterval;
              const remaining = next - vehicle.mileage;
              const progress = Math.max(0, Math.min(100, (1 - remaining/currentInterval) * 100));
              const isOverdue = remaining < 0;

              return (
                <View key={i} style={{ marginBottom: 16 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                    <Text category="s2">{item.label}</Text>
                    <Text category="c1" status={isOverdue ? 'danger' : 'basic'}>
                      {isOverdue ? `${Math.abs(remaining).toLocaleString()} km OVERDUE` : `${remaining.toLocaleString()} km left`}
                    </Text>
                  </View>
                  <Layout level="3" style={{ height: 6, borderRadius: 3, overflow: 'hidden' }}>
                    <View style={{ 
                      height: '100%', 
                      width: `${progress}%`, 
                      backgroundColor: isOverdue ? theme['color-danger-500'] : (progress > 80 ? theme['color-warning-500'] : theme['color-success-500'])
                    }} />
                  </Layout>
                </View>
              );
            })}
          </Card>

          {/* Common Issues */}
          <View style={styles.rowBetween}>
             <Text category="h6" style={styles.sectionTitle}>Common Issues</Text>
             <Button size="tiny" appearance="ghost" onPress={() => setHideIssues(!hideIssues)}>
                {hideIssues ? 'Show' : 'Hide'}
             </Button>
          </View>

          {!hideIssues && (
             vehicle.commonIssues && vehicle.commonIssues.length > 0 ? (
               vehicle.commonIssues.map((issue, idx) => (
                <Card key={idx} style={styles.issueCard}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                    <AlertCircle size={16} color={theme['color-warning-600']} />
                    <Text category="s1" style={{ marginLeft: 8, color: theme['color-warning-700'] }}>{issue.title}</Text>
                  </View>
                  <Text category="p2" appearance="hint" style={{ marginBottom: 8 }}>{issue.symptoms}</Text>
                  <Layout level="2" style={{ padding: 8, borderRadius: 4 }}>
                    <Text category="c1" status="primary">Fix: {issue.fix}</Text>
                  </Layout>
                </Card>
              ))
             ) : (
                <Layout level="2" style={{ padding: 16, alignItems: 'center', borderRadius: 8 }}>
                   <Spinner size="small" />
                   <Text category="c1" appearance="hint" style={{ marginTop: 8 }}>Scanning vehicle database...</Text>
                </Layout>
             )
          )}

          {/* Features */}
          {vehicle.features && vehicle.features.length > 0 && (
            <>
              <View style={styles.rowBetween}>
                <Text category="h6" style={styles.sectionTitle}>Features & Tutorials</Text>
                <Button size="tiny" appearance="ghost" onPress={() => setHideFeatures(!hideFeatures)}>
                    {hideFeatures ? 'Show' : 'Hide'}
                </Button>
              </View>
              
              {!hideFeatures && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                    {vehicle.features.map((feature, i) => (
                    <Button 
                        key={i} 
                        size="small" 
                        appearance="outline" 
                        status="basic"
                        style={{ margin: 4 }}
                        accessoryLeft={<Book size={14} color={theme['text-hint-color']} />}
                        onPress={() => handleFeatureTutorial(feature)}
                    >
                        {feature}
                    </Button>
                    ))}
                </View>
              )}
            </>
          )}

          {/* Quick Actions */}
          <Text category="h6" style={styles.sectionTitle}>Actions</Text>
          <View style={styles.actionGrid}>
            <Button 
              style={styles.actionBtn} 
              appearance="outline" 
              status="primary"
              accessoryLeft={<Sparkles color={theme['color-primary-500']}/>}
              onPress={() => navigation.navigate('Root', { screen: 'Mechanic', params: { vehicleId } })}
            >
              Mechanic
            </Button>
            <Button 
              style={styles.actionBtn} 
              appearance="outline" 
              status="info"
              accessoryLeft={<BookOpen color={theme['color-info-500']}/>}
              onPress={() => navigation.navigate('Root', { screen: 'Guides', params: { vehicleId } })}
            >
              Guides
            </Button>
            <Button 
              style={styles.actionBtn} 
              appearance="outline" 
              status="success"
              accessoryLeft={<Wrench color={theme['color-success-500']}/>}
              onPress={() => navigation.navigate('AddService', { vehicleId })}
            >
              Log Service
            </Button>
            <Button 
              style={styles.actionBtn} 
              appearance="outline" 
              status="warning"
              accessoryLeft={<AlertCircle color={theme['color-warning-500']}/>}
              onPress={() => navigation.navigate('AddIssue', { vehicleId })}
            >
              Log Issue
            </Button>
            <Button 
              style={[styles.actionBtn, { width: '100%' }]} 
              appearance="outline" 
              status="basic"
              accessoryLeft={<Edit3 color={theme['text-hint-color']}/>}
              onPress={() => navigation.navigate('EditCar', { vehicleId })}
            >
              Edit Car
            </Button>
          </View>

          {/* Issue Logs Section */}
          <Text category="h6" style={styles.sectionTitle}>Reported Issues</Text>
          {(!vehicle.issueLogs || vehicle.issueLogs.length === 0) ? (
             <Text appearance="hint">No reported issues.</Text>
          ) : (
             vehicle.issueLogs.map((log, i) => (
                <TouchableOpacity key={i} onPress={() => navigation.navigate('IssueDetail', { vehicleId, issueId: log.id })}>
                    <Layout level="4" style={[styles.logItem, { borderLeftColor: theme['color-warning-500'], borderLeftWidth: 4 }]}>
                        <View>
                            <Text category="s1">{log.type}</Text>
                            <Text category="p2">{log.notes}</Text>
                            <Text category="c2" appearance="hint" style={{marginTop: 4}}>{new Date(log.date).toLocaleDateString()} • {log.mileage.toLocaleString()} km</Text>
                        </View>
                        {log.cost > 0 && <Text status="warning">€{log.cost}</Text>}
                    </Layout>
                </TouchableOpacity>
            ))
          )}

          {/* Service Logs Section */}
          <Text category="h6" style={styles.sectionTitle}>Service History</Text>
          {vehicle.logs.length === 0 ? (
             <Text appearance="hint">No service history yet.</Text>
          ) : (
             vehicle.logs.slice(0, 10).map((log, i) => (
                <TouchableOpacity key={i} onPress={() => navigation.navigate('ServiceDetail', { vehicleId, logId: log.id })} onLongPress={() => handleDeleteLog(log.id)}>
                    <Layout level="2" style={styles.logItem}>
                    <View>
                        <Text category="s1">{log.type}</Text>
                        {log.notes ? <Text category="c1" appearance="hint">{log.notes}</Text> : null}
                        <Text category="c2" appearance="hint" style={{marginTop: 4}}>{new Date(log.date).toLocaleDateString()} • {log.mileage.toLocaleString()} km</Text>
                    </View>
                    <Text status="primary">€{log.cost}</Text>
                    </Layout>
                </TouchableOpacity>
            ))
          )}

        </View>
      </ScrollView>

      {/* Tutorial Modal */}
      <Modal
        visible={tutorialVisible}
        backdropStyle={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
        onBackdropPress={() => setTutorialVisible(false)}
        style={{ width: '90%' }}
      >
        <Card disabled={true}>
          <View style={{flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginBottom:12}}>
             <Text category="h6">{selectedFeature}</Text>
             <X size={24} color="black" onPress={() => setTutorialVisible(false)} />
          </View>
          
          {tutorialLoading ? (
            <View style={{ alignItems: 'center', padding: 24 }}>
              <Spinner />
              <Text style={{ marginTop: 12 }}>Asking AI...</Text>
            </View>
          ) : tutorialContent ? (
            <View>
              <Text category="p1" style={{ marginBottom: 16 }}>{tutorialContent.description}</Text>
              
              <Text category="s1" style={{ marginBottom: 8, color: theme['color-primary-600'] }}>How to use:</Text>
              {tutorialContent.usage?.map((step, idx) => (
                <View key={idx} style={{flexDirection:'row', marginBottom: 6}}>
                   <CheckCircle2 size={16} color="green" style={{marginRight:8, marginTop:2}}/>
                   <Text category="p2" style={{flex:1}}>{step}</Text>
                </View>
              ))}

              <Layout level="4" style={{ marginTop: 16, padding: 12, borderRadius: 8 }}>
                 <View style={{flexDirection:'row', alignItems:'center', marginBottom:4}}>
                    <Wrench size={14} color={theme['color-warning-600']}/>
                    <Text category="label" style={{ marginLeft: 6, color: theme['color-warning-700'] }}>Troubleshooting</Text>
                 </View>
                 <Text category="c1">{tutorialContent.troubleshooting}</Text>
              </Layout>
              
              <Button size="small" style={{ marginTop: 16 }} onPress={() => setTutorialVisible(false)}>Close</Button>
            </View>
          ) : (
            <Text>Failed to load tutorial.</Text>
          )}
        </Card>
      </Modal>

      {/* Service Interval Edit Modal */}
      <Modal
        visible={intervalModalVisible}
        backdropStyle={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
        onBackdropPress={() => setIntervalModalVisible(false)}
        style={{ width: '85%' }}
      >
          <Card disabled={true}>
              <Text category="h6" style={{marginBottom: 16}}>Edit Service Intervals (km)</Text>
              <ScrollView style={{maxHeight: 400}}>
                  {DEFAULT_SERVICE_INTERVALS.map((item, idx) => (
                      <View key={idx} style={{marginBottom: 12}}>
                          <Text category="label" appearance="hint">{item.label}</Text>
                          <Input 
                              keyboardType="numeric"
                              value={editingIntervals[item.key]}
                              onChangeText={text => setEditingIntervals(prev => ({...prev, [item.key]: text}))}
                          />
                      </View>
                  ))}
              </ScrollView>
              <View style={{flexDirection:'row', justifyContent:'flex-end', marginTop: 16, gap: 12}}>
                  <Button appearance="ghost" onPress={() => setIntervalModalVisible(false)}>Cancel</Button>
                  <Button onPress={handleSaveIntervals}>Save</Button>
              </View>
          </Card>
      </Modal>
    </Layout>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40 },
  statsGrid: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  statCard: { flex: 1, alignItems: 'center', padding: 16 },
  sectionTitle: { marginBottom: 12, marginTop: 16 },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 24 },
  actionBtn: { width: '48%' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, marginBottom: 8 },
  logItem: { padding: 16, borderRadius: 12, flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  issueCard: { marginBottom: 12, borderLeftWidth: 4, borderLeftColor: '#FFA726' }
});