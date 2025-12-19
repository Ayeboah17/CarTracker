import React from 'react';
import { View, Image, StyleSheet, ScrollView } from 'react-native';
import { Layout, Text, Button, Card, useTheme } from '@ui-kitten/components';
import { Plus, Settings, ChevronRight, Gauge } from 'lucide-react-native';
import { useVehicles } from '@/context/vehicleContext';

export default function GarageScreen({ navigation }) {
  const { vehicles } = useVehicles();
  const theme = useTheme();

  return (
    <Layout style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text category="h3">My Garage</Text>
          <Text category="s1" appearance="hint">{vehicles.length} Vehicles • EU Spec</Text>
        </View>
        <Button 
          appearance="ghost" 
          accessoryLeft={<Settings color={theme['text-basic-color']} />} 
        />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {vehicles.length === 0 ? (
          <Layout level="2" style={styles.emptyState}>
            <Text category="h6" style={{ marginTop: 16 }}>No Vehicles</Text>
            <Text appearance="hint">Add a car to get started.</Text>
            <Button 
              style={{ marginTop: 24 }} 
              accessoryLeft={<Plus color="white" />}
              onPress={() => navigation.navigate('AddVehicle')}
            >
              Add Vehicle
            </Button>
          </Layout>
        ) : (
          vehicles.map(vehicle => (
            <Card 
              key={vehicle.id} 
              style={styles.card}
              onPress={() => navigation.navigate('CarDashboard', { vehicleId: vehicle.id })}
            >
              <View style={styles.cardRow}>
                <Image source={{ uri: vehicle.image }} style={styles.cardImage} />
                <View style={{ flex: 1 }}>
                  <Text category="h6">{vehicle.year} {vehicle.make} {vehicle.model}</Text>
                  <Text category="s2" appearance="hint">{vehicle.trim} • {vehicle.engine}</Text>
                  <View style={styles.badgeRow}>
                    <Gauge size={14} color={theme['color-primary-500']} />
                    <Text category="c1" style={{ marginLeft: 4 }}>{vehicle.mileage.toLocaleString()} km</Text>
                  </View>
                </View>
                <ChevronRight size={24} color={theme['color-basic-400']} />
              </View>
            </Card>
          ))
        )}
      </ScrollView>
      
      {vehicles.length > 0 && (
        <Button 
          style={styles.fab} 
          accessoryLeft={<Plus color="white" />}
          onPress={() => navigation.navigate('AddVehicle')}
        />
      )}
    </Layout>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 24, paddingTop: 60 },
  content: { padding: 16 },
  emptyState: { padding: 40, borderRadius: 16, alignItems: 'center', marginTop: 40 },
  card: { marginBottom: 16, borderRadius: 16, borderWidth: 0, elevation: 3 },
  cardRow: { flexDirection: 'row', alignItems: 'center' },
  cardImage: { width: 70, height: 70, borderRadius: 12, marginRight: 16, backgroundColor: '#eee' },
  badgeRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  fab: { position: 'absolute', bottom: 24, right: 24, borderRadius: 30, width: 60, height: 60, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 4.65, elevation: 8 },
});