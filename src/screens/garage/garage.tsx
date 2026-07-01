import React, { useState } from 'react';
import { View, Image, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { Layout, Text, Button, useTheme, Modal, Card, Input } from '@ui-kitten/components';
import { Plus, Settings, ChevronRight, Gauge, Car as CarIcon, Upload } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useVehicles } from '@/context/vehicleContext';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';

export default function GarageScreen({ navigation }) {
  const { vehicles, addVehicle } = useVehicles();
  const theme = useTheme();

  const [importVisible, setImportVisible] = useState(false);
  const [importJson, setImportJson] = useState('');

  const handleImport = async () => {
      try {
          const result = await DocumentPicker.getDocumentAsync({
              type: 'application/json',
              copyToCacheDirectory: true
          });

          if (result.canceled) return;

          const file = result.assets ? result.assets[0] : result;
          
          if (!file.uri) {
            Alert.alert("Error", "Could not load file.");
            return;
          }

          const fileContent = await FileSystem.readAsStringAsync(file.uri);
          const data = JSON.parse(fileContent);

          if (!data.make || !data.model) {
              Alert.alert("Invalid Data", "The JSON file does not look like a valid vehicle record (missing make/model).");
              return;
          }
          
          const newVehicle = { 
              ...data,
              id: Date.now().toString(),
          };
          
          addVehicle(newVehicle);
          Alert.alert("Success", `Imported ${data.year} ${data.make} ${data.model} successfully!`);
      } catch (e) {
          console.log(e);
          Alert.alert("Error", "Failed to read or parse the JSON file.");
      }
  };

  return (
    <Layout style={styles.container} level="2">
      <View style={styles.header}>
        <View>
          <Text category="h2" style={styles.headerTitle}>My Garage</Text>
          <Text category="s1" appearance="hint">{vehicles.length} Vehicles • Active</Text>
        </View>
        
        {/* Changed this button back to Settings, added a new Import button next to it */}
        <View style={{flexDirection: 'row', gap: 12}}>
            <TouchableOpacity 
                style={[styles.settingsBtn, { backgroundColor: theme['background-basic-color-1'] }]}
                onPress={handleImport}
            >
              <Upload size={20} color={theme['text-basic-color']} />
            </TouchableOpacity>
            
            <TouchableOpacity 
                style={[styles.settingsBtn, { backgroundColor: theme['background-basic-color-1'] }]}
                onPress={() => navigation.navigate('Settings')}
            >
              <Settings size={20} color={theme['text-basic-color']} />
            </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {vehicles.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={[styles.emptyCircle, { backgroundColor: theme['color-basic-300'] }]}>
                <CarIcon size={64} color="white" />
            </View>
            <Text category="h6" style={{ marginTop: 24 }}>Your garage is empty</Text>
            <Text appearance="hint" style={{ textAlign: 'center', marginTop: 8, marginBottom: 32 }}>
                Import a vehicle via JSON or add a new one to start tracking.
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
                                {vehicle.mileage.toLocaleString()}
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
    </Layout>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 20, paddingTop: 60, backgroundColor: 'transparent', zIndex: 10 },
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