import React, { useState } from 'react';
import { View, ScrollView, StyleSheet, Image, Alert, TouchableOpacity, Dimensions } from 'react-native';
import { Layout, Text, Button, Card, useTheme, Divider, TopNavigation, TopNavigationAction, Modal, Spinner, Input } from '@ui-kitten/components';
import { callGemini } from '@/src/AI/callGemini';
import { useVehicles } from '@/context/vehicleContext';
import { LinearGradient } from 'expo-linear-gradient';
import { 
  Wrench, Sparkles, BookOpen, Edit3, ArrowLeft, Trash2, 
  Gauge, Euro, AlertCircle, Book, CheckCircle2, X, Settings, ArrowRight,
  Droplet, Zap, Wind, Clock, Plus,
  ChevronRight
} from 'lucide-react-native';

const DEFAULT_SERVICE_INTERVALS = [
  { label: 'Oil Change', interval: 20000, key: 'oil_change', icon: Droplet },
  { label: 'Spark Plugs', interval: 60000, key: 'spark_plugs', icon: Zap },
  { label: 'Air Filter', interval: 60000, key: 'air_filter', icon: Wind },
  { label: 'Timing Belt', interval: 200000, key: 'timing_belt', icon: Clock },
];

export default function CarDashboardScreen({ route, navigation }) {
  const { vehicleId } = route.params;
  const { vehicles, deleteVehicle, updateVehicle, deleteServiceLog, deleteIssueLog, updateServiceInterval, addCustomService } = useVehicles();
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
  const [newServiceName, setNewServiceName] = useState('');
  const [newServiceInterval, setNewServiceInterval] = useState('');
  const [addingCustomService, setAddingCustomService] = useState(false);

  // Toggles for UI sections
  const [hideIssues, setHideIssues] = useState(false);
  const [hideFeatures, setHideFeatures] = useState(true);

  if (!vehicle) return null; 

  const allServiceIntervals = [
      ...DEFAULT_SERVICE_INTERVALS,
      ...(vehicle.customServices || []).map(s => ({ ...s, icon: Wrench }))
  ];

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
      const current = {};
      allServiceIntervals.forEach(item => {
          current[item.key] = (vehicle.customIntervals?.[item.key] || item.interval).toString();
      });
      setEditingIntervals(current);
      setIntervalModalVisible(true);
      setAddingCustomService(false);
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

  const handleAddCustomService = () => {
      if(newServiceName && newServiceInterval) {
          addCustomService(vehicleId, newServiceName, newServiceInterval);
          // Refresh the editing list to include new service immediately
          const newKey = newServiceName.toLowerCase().replace(/\s+/g, '_');
          setEditingIntervals(prev => ({...prev, [newKey]: newServiceInterval}));
          setNewServiceName('');
          setNewServiceInterval('');
          setAddingCustomService(false);
      }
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

  const renderBack = () => (
    <TouchableOpacity 
      style={styles.roundButton} 
      onPress={() => navigation.goBack()}
    >
      <ArrowLeft color="white" size={24} />
    </TouchableOpacity>
  );

  const renderTrash = () => (
    <TouchableOpacity 
      style={[styles.roundButton, { backgroundColor: 'rgba(255,59,48,0.2)' }]} 
      onPress={handleDeleteVehicle}
    >
      <Trash2 color="#FF3B30" size={24} />
    </TouchableOpacity>
  );

  const renderEdit = () =>(
    <TouchableOpacity style={styles.roundButton} onPress={() => navigation.navigate('EditCar', { vehicleId })}>
               <Edit3 size={24} color={'white'} />
          </TouchableOpacity>
  )
  
  const totalCost = vehicle.logs.reduce((acc, log) => acc + (log.cost || 0), 0) + (vehicle.issueLogs || []).reduce((acc, log) => acc + (log.cost || 0), 0);

  return (
    <Layout level='2' style={{ flex: 1,  }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        
        {/* Hero Section */}
        <View style={styles.heroContainer}>
          <Image source={{ uri: vehicle.image }} style={styles.heroImage} />
          <LinearGradient
            colors={['rgba(0,0,0,0.1)', 'rgba(0,0,0,0.8)']}
            style={styles.heroOverlay}
          />
          
          <View style={styles.heroNav}>
            {renderBack()}
            {renderEdit()}
            {}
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
          
          {/* Floating Stats */}
          <View style={styles.statsContainer}>
            <Layout level="1" style={styles.statCard}>
              <View style={[styles.statIconContainer, { backgroundColor: '#E3F2FD' }]}>
                 <Gauge size={24} color="#2196F3" />
              </View>
              <View>
                <Text category="c2" appearance="hint">Odometer</Text>
                <Text category="h6">{vehicle.mileage.toLocaleString()} km</Text>
              </View>
            </Layout>
            <Layout level="1" style={styles.statCard}>
              <View style={[styles.statIconContainer, { backgroundColor: '#E3F2FD' }]}>
                 <Euro size={24} color="#2196F3" />
              </View>
              <View>
                <Text category="c2" appearance="hint">Total Spent</Text>
                <Text category="h6">{totalCost.toLocaleString()}</Text>
              </View>
            </Layout>
            
          </View>

          {/* Quick Actions Grid */}
          <Text category="h6" style={styles.sectionHeader}>Actions</Text>
          <View style={styles.actionGrid}>
             <TouchableOpacity style={styles.actionTile} onPress={() => navigation.navigate('Mechanic',  {vehicleId } )}>
                <View style={[styles.actionIcon, { backgroundColor: '#E3F2FD' }]}>
                    <Sparkles size={28} color="#2196F3" />
                </View>
                <Text category="s2" style={styles.actionText}>Mechanic</Text>
             </TouchableOpacity>
             
             <TouchableOpacity style={styles.actionTile} onPress={() => navigation.navigate('Root', { screen: 'Guides', params: { vehicleId } })}>
                <View style={[styles.actionIcon, { backgroundColor: '#E3F2FD' }]}>
                    <BookOpen size={28} color="#2196F3" />
                </View>
                <Text category="s2" style={styles.actionText}>Guides</Text>
             </TouchableOpacity>

             <TouchableOpacity style={styles.actionTile} onPress={() => navigation.navigate('AddService', { vehicleId })}>
                <View style={[styles.actionIcon, { backgroundColor: '#E3F2FD' }]}>
                    <Wrench size={28} color="#2196F3" />
                </View>
                <Text category="s2" style={styles.actionText}>Log Service</Text>
             </TouchableOpacity>
             
             <TouchableOpacity style={styles.actionTile} onPress={() => navigation.navigate('AddIssue', { vehicleId })}>
                <View style={[styles.actionIcon, { backgroundColor: '#E3F2FD' }]}>
                    <AlertCircle size={28} color="#F44336" />
                </View>
                <Text category="s2" style={styles.actionText}>Log Issue</Text>
             </TouchableOpacity>
          </View>

          {/* Service Health Widget */}
          <View style={styles.widgetHeader}>
             <Text category="h6">Vehicle Health</Text>
             <TouchableOpacity onPress={handleOpenIntervals} style={styles.editBtn}>
                <Settings size={14} color="#3366FF" />
                <Text category="c1" status="primary" style={{marginLeft: 4}}>Intervals</Text>
             </TouchableOpacity>
          </View>
          
          <Layout level="1" style={styles.healthCard}>
            {allServiceIntervals.map((item, i) => {
              const currentInterval = vehicle.customIntervals?.[item.key] || item.interval;
              const last = vehicle.serviceStatus?.[item.key] || 0;
              const next = last + currentInterval;
              const remaining = next - vehicle.mileage;
              const progress = Math.max(0, Math.min(100, (1 - remaining/currentInterval) * 100));
              const isOverdue = remaining < 0;
              const Icon = item.icon || Wrench;

              return (
                <View key={i} style={[styles.healthRow, i === allServiceIntervals.length -1 && { borderBottomWidth: 0 }]}>
                  <View style={styles.healthIcon}>
                    <Icon size={18} color={isOverdue ? '#F44336' : '#90A4AE'} />
                  </View>
                  <View style={{flex: 1}}>
                    <View style={styles.healthMeta}>
                        <Text category="s2">{item.label}</Text>
                        <Text category="c2" style={{color: isOverdue ? '#F44336' : '#90A4AE', fontWeight: isOverdue?'bold':'normal'}}>
                           {isOverdue ? `${Math.abs(remaining).toLocaleString()} km OVER` : `${remaining.toLocaleString()} km left`}
                        </Text>
                    </View>
                    <View style={styles.progressBg}>
                        <View style={[
                            styles.progressFill, 
                            { width: `${progress}%`, backgroundColor: isOverdue ? '#F44336' : (progress > 80 ? '#FF9800' : '#4CAF50') }
                        ]} />
                    </View>
                  </View>
                </View>
              );
            })}
          </Layout>

          {/* Features Accordion */}
          <View style={styles.widgetHeader}>
            <Text category="h6">Features Guide</Text>
            <TouchableOpacity onPress={() => setHideFeatures(!hideFeatures)}>
                <Text category="c1" status="primary">{hideFeatures ? 'Show' : 'Hide'}</Text>
            </TouchableOpacity>
          </View>
          {!hideFeatures && vehicle.features && (
             <View style={styles.featureGrid}>
                {vehicle.features.map((feature, i) => (
                    <TouchableOpacity key={i} onPress={() => handleFeatureTutorial(feature)} style={styles.featureChip}>
                        <Text category="c2">{feature}</Text>
                    </TouchableOpacity>
                ))}
             </View>
          )}

          {/* History Widget */}
          <View style={styles.widgetHeader}>
            <Text category="h6">Recent History</Text>
           
          </View>
          
          <Layout level="1" style={styles.historyCard}>
            {/* Active Issues First */}
            {vehicle.issueLogs && vehicle.issueLogs.length > 0 && vehicle.issueLogs.map((log, i) => (
                <TouchableOpacity key={`issue-${i}`} onPress={() => navigation.navigate('IssueDetail', { vehicleId, issueId: log.id })} onLongPress={() => handleDeleteLog(log.id, true)}>
                    <View style={styles.historyItem}>
                        <View style={[styles.historyIcon, { backgroundColor: '#FFEBEE' }]}>
                            <AlertCircle size={20} color="#F44336" />
                        </View>
                        <View style={{flex: 1}}>
                            <Text category="s2" style={{color: '#D32F2F'}}>{log.type}</Text>
                              <Text category="c2" appearance="hint">{new Date(log.date).toLocaleDateString()} • {log.mileage.toLocaleString()} km</Text>
                            <Text>{log.notes}</Text>
                        </View>
                        <ChevronRight size={16} color="#C5CEE0" />
                    </View>
                    {(i < vehicle.issueLogs.length - 1 || vehicle.logs.length > 0) && <Divider />}
                </TouchableOpacity>
            ))}

            {/* Service Logs */}
            {vehicle.logs.length === 0 && (!vehicle.issueLogs || vehicle.issueLogs.length === 0) ? (
                 <View style={{padding: 24, alignItems: 'center'}}>
                    <Text appearance="hint">No history recorded.</Text>
                 </View>
            ) : (
               vehicle.logs.map((log, i) => (
                  <TouchableOpacity key={`log-${i}`} onPress={() => navigation.navigate('ServiceDetail', { vehicleId, logId: log.id })} onLongPress={() => handleDeleteLog(log.id)}>
                      <View style={styles.historyItem}>
                          <View style={[styles.historyIcon, { backgroundColor: '#E8F5E9' }]}>
                              <CheckCircle2 size={20} color="#4CAF50" />
                          </View>
                          <View style={{flex: 1}}>
                              <Text category="s2">{log.type}</Text>
                              <Text category="c2" appearance="hint">{new Date(log.date).toLocaleDateString()} • {log.mileage.toLocaleString()} km</Text>
                              <Text>{log.notes}</Text>
                          </View>
                          <Text category="s2" status="basic">€{log.cost}</Text>
                      </View>
                      {i < vehicle.logs.length - 1 && <Divider />}
                  </TouchableOpacity>
              ))
            )}
          </Layout>

        </View>

        <View>
          {renderTrash()}
        </View>
      </ScrollView>

      {/* Tutorial Modal */}
      <Modal visible={tutorialVisible} backdropStyle={styles.backdrop} onBackdropPress={() => setTutorialVisible(false)} style={{ width: '90%' }}>
        <Card disabled={true}>
          <View style={{flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginBottom:12}}>
             <Text category="h6">{selectedFeature}</Text>
             <TouchableOpacity onPress={() => setTutorialVisible(false)}>
                <X size={24} color="black" />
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
                   <View style={{width: 6, height: 6, borderRadius: 3, backgroundColor: '#4CAF50', marginTop: 8, marginRight: 8}} />
                   <Text category="p2" style={{flex:1}}>{step}</Text>
                </View>
              ))}
              <Layout level="4" style={{ marginTop: 16, padding: 12, borderRadius: 8 }}>
                 <Text category="s2" style={{color: '#FF9800', marginBottom: 4}}>Troubleshooting</Text>
                 <Text category="c1">{tutorialContent.troubleshooting}</Text>
              </Layout>
            </View>
          ) : ( <Text>Error loading.</Text> )}
        </Card>
      </Modal>

      {/* Intervals Modal */}
      <Modal visible={intervalModalVisible} backdropStyle={styles.backdrop} onBackdropPress={() => setIntervalModalVisible(false)} style={{ width: '90%' }}>
          <Card disabled={true}>
              <View style={{flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginBottom: 16}}>
                 <Text category="h6">Edit Intervals (km)</Text>
                 <TouchableOpacity onPress={() => setAddingCustomService(!addingCustomService)}>
                    <Text status="primary" category="s2">{addingCustomService ? 'Cancel' : '+ Add'}</Text>
                 </TouchableOpacity>
              </View>

              {addingCustomService ? (
                  <View style={{marginBottom: 16, backgroundColor: '#F7F9FC', padding: 12, borderRadius: 8}}>
                      <Text category="s2" style={{marginBottom: 8}}>New Service Type</Text>
                      <Input 
                        placeholder="Service Name (e.g. Tire Check)" 
                        value={newServiceName} 
                        onChangeText={setNewServiceName} 
                        style={{marginBottom: 8}}
                      />
                      <Input 
                        placeholder="Interval (km)" 
                        keyboardType="numeric" 
                        value={newServiceInterval} 
                        onChangeText={setNewServiceInterval} 
                        style={{marginBottom: 12}}
                      />
                      <Button size="small" onPress={handleAddCustomService}>Add Interval</Button>
                  </View>
              ) : (
                <ScrollView style={{maxHeight: 400}}>
                    {allServiceIntervals.map((item, idx) => (
                        <View key={idx} style={{marginBottom: 12}}>
                            <Text category="label" appearance="hint" style={{marginBottom:4}}>{item.label}</Text>
                            <Input keyboardType="numeric" size="small" value={editingIntervals[item.key]} onChangeText={text => setEditingIntervals(prev => ({...prev, [item.key]: text}))} />
                        </View>
                    ))}
                </ScrollView>
              )}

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
  heroContainer: { height: 320, width: '100%', position: 'relative' },
  heroImage: { width: '100%', height: '100%',  },
  heroOverlay: { ...StyleSheet.absoluteFillObject },
  heroNav: { position: 'absolute', top: 50, left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-between', zIndex: 10 },
  roundButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.3)', alignItems: 'center', justifyContent: 'center' },
  heroContent: { position: 'absolute', bottom: 50, left: 20, right: 20 },
  heroTitle: { color: 'white', fontWeight: '900', textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: {width: 0, height: 1}, textShadowRadius: 4 },
  heroSubtitle: { color: 'rgba(255,255,255,0.9)', marginTop: 4 },
  badgeRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  badge: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)' },
  
  bodyContent: { padding: 20, marginTop: -35 },
  statsContainer: { gap: 12, marginBottom: 30 },
  statCard: { flex: 1, flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 20, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 4 },
  statIconContainer: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  
  sectionHeader: { marginBottom: 16, fontSize: 18, fontWeight: '700', color: '#222B45' },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, marginBottom: 32 },
  actionTile: { width: '48%', backgroundColor: 'white', padding: 20, borderRadius: 20, alignItems: 'center', justifyContent: 'center', shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  actionIcon: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  actionText: { fontWeight: '700', color: '#222B45' },

  widgetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, marginTop: 12 },
  editBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#E3F2FD', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12 },
  healthCard: { padding: 20, borderRadius: 20, marginBottom: 12 },
  healthRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  healthIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#F7F9FC', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  healthMeta: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  progressBg: { height: 8, backgroundColor: '#EDF1F7', borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },

  historyCard: { borderRadius: 20, overflow: 'hidden', paddingVertical: 8 },
  historyItem: { flexDirection: 'row', alignItems: 'center', padding: 16 },
  historyIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: 12 },

  featureGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  featureChip: { backgroundColor: 'white', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: '#E4E9F2', marginBottom: 4 },

  backdrop: { backgroundColor: 'rgba(0, 0, 0, 0.5)' },
});