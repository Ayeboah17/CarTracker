import React, { useState } from 'react';
import { View, Image, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { Layout, Text, Button, useTheme, Modal, Card, Input } from '@ui-kitten/components';
import { Plus, Settings, ChevronRight, Gauge, Car as CarIcon, Upload, Download } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useVehicles } from '@/context/vehicleContext';

export default function GarageScreen({ navigation }) {
  const { vehicles, addVehicle } = useVehicles();
  const theme = useTheme();

  const [importVisible, setImportVisible] = useState(false);
  const [importJson, setImportJson] = useState('');

  const handleImport = () => {
      try {
          const data = JSON.parse(importJson);
          if (!data.make || !data.model) {
              Alert.alert("Invalid Data", "JSON must contain make and model.");
              return;
          }
          
          // Create new vehicle entry with unique ID but preserve all other data
          const newVehicle = { 
              ...data,
              id: Date.now().toString(),
          };
          
          addVehicle(newVehicle);
          setImportVisible(false);
          setImportJson('');
          Alert.alert("Success", "Vehicle imported successfully!");
      } catch (e) {
          Alert.alert("Error", "Invalid JSON format.");
      }
  };

  return (
    <Layout style={styles.container} level="2">
      {/* Modern Header */}
      <View style={styles.header}>
        <View>
          <Text category="h2" style={styles.headerTitle}>My Garage</Text>
          <Text category="s1" appearance="hint">{vehicles.length} Vehicles • Active</Text>
        </View>
        <TouchableOpacity 
            style={[styles.settingsBtn, { backgroundColor: theme['background-basic-color-1'] }]}
            onPress={() => setImportVisible(true)}
        >
          <Download size={24} color={theme['text-basic-color']} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {vehicles.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={[styles.emptyCircle, { backgroundColor: theme['color-basic-300'] }]}>
                <CarIcon size={64} color="white" />
            </View>
            <Text category="h6" style={{ marginTop: 24 }}>Your garage is empty</Text>
            <Text appearance="hint" style={{ textAlign: 'center', marginTop: 8, marginBottom: 32 }}>
                Add your first vehicle to start tracking services, expenses, and health.
            </Text>
            <Button 
              size="giant"
              accessoryLeft={<Plus color="white" />}
              onPress={() => navigation.navigate('AddVehicle')}
              style={styles.mainAddBtn}
            >
              Add Vehicle
            </Button>
          </View>
        ) : (
          vehicles.map(vehicle => (
            <TouchableOpacity 
              key={vehicle.id} 
              activeOpacity={0.9}
              onPress={() => navigation.navigate('CarDashboard', { vehicleId: vehicle.id })}
              style={styles.cardContainer}
            >
              <Layout style={styles.card}>
                <Image source={{ uri: vehicle.image }} style={styles.cardImage} />
                
                <LinearGradient
                  colors={['rgba(0,0,0,0.1)', 'rgba(0,0,0,0.8)']}
                  style={styles.cardOverlay}
                />
                
                <View style={styles.cardContent}>
                    <View style={styles.cardTop}>
                        <View style={styles.trimChip}>
                            <Text category="c2" style={{ fontWeight: 'bold', color: 'white' }}>{vehicle.year}</Text>
                        </View>
                        {vehicle.trim ? (
                            <View style={styles.trimChip}>
                                <Text category="c2" style={{ fontWeight: 'bold', color: 'white' }}>{vehicle.trim}</Text>
                            </View>
                        ) : null}
                    </View>

                    <View>
                        <Text category="h4" style={{ color: 'white' }}>{vehicle.make}</Text>
                        <Text category="h5" style={{ color: 'white', fontWeight: '300' }}>{vehicle.model}</Text>
                    </View>

                    <View style={styles.cardBottom}>
                        <View style={styles.mileageContainer}>
                            <Gauge size={16} color="white" />
                            <Text category="s2" style={{ color: 'white', marginLeft: 6 }}>
                                {vehicle.mileage.toLocaleString()} km
                            </Text>
                        </View>
                        <View style={styles.arrowBtn}>
                            <ChevronRight size={20} color="black" />
                        </View>
                    </View>
                </View>
              </Layout>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
      
      {vehicles.length > 0 && (
        <TouchableOpacity 
            style={[styles.fab, { backgroundColor: theme['color-primary-500'] }]}
            onPress={() => navigation.navigate('AddVehicle')}
        >
            <Plus color="white" size={32} />
        </TouchableOpacity>
      )}

      {/* Import Modal */}
      <Modal visible={importVisible} backdropStyle={{backgroundColor:'rgba(0,0,0,0.5)'}} onBackdropPress={() => setImportVisible(false)} style={{width:'90%'}}>
        <ScrollView>
         <Card disabled={true}>
             <Text category="h6" style={{marginBottom: 16}}>Import Vehicle</Text>
             <Text category="p2" appearance="hint" style={{marginBottom: 12}}>Paste your vehicle JSON here to add it to your garage.</Text>
             <Input 
                 multiline={true}
                 textStyle={{ minHeight: 100 }}
                 placeholder='{ "make": "Ford", "model": "Focus", ... }'
                 value={importJson}
                 onChangeText={setImportJson}
                 style={{marginBottom: 16}}
             />
             <View style={{flexDirection:'row', justifyContent:'flex-end', gap: 12}}>
                 <Button appearance="ghost" onPress={() => setImportVisible(false)}>Cancel</Button>
                 <Button onPress={handleImport}>Import</Button>
             </View>
         </Card>
         </ScrollView>
      </Modal>
    </Layout>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 20, paddingTop: 60, backgroundColor: 'white', borderBottomRightRadius: 30, borderBottomLeftRadius: 30, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 5, zIndex: 10 },
  headerTitle: { fontWeight: '900' },
  settingsBtn: { padding: 12, borderRadius: 16, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 3 },
  content: { padding: 20, paddingBottom: 100 },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', marginTop: 60, padding: 32 },
  emptyCircle: { width: 120, height: 120, borderRadius: 60, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  mainAddBtn: { borderRadius: 30, paddingHorizontal: 32 },
  
  // Card Styles
  cardContainer: { marginBottom: 24, shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 8 },
  card: { borderRadius: 24, height: 220, overflow: 'hidden', backgroundColor: 'black' },
  cardImage: { width: '100%', height: '100%', position: 'absolute' },
  cardOverlay: { ...StyleSheet.absoluteFillObject },
  cardContent: { flex: 1, padding: 24, justifyContent: 'space-between' },
  cardTop: { flexDirection: 'row', gap: 8 },
  trimChip: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)' },
  cardBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  mileageContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20 },
  arrowBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'white', alignItems: 'center', justifyContent: 'center' },
  
  fab: { position: 'absolute', bottom: 32, right: 32, width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 4.65, elevation: 8 },
});