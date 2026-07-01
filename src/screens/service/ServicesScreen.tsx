import React, { useState, useEffect } from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { Layout, Text, Card, useTheme, Divider, TopNavigation, TopNavigationAction, Button } from '@ui-kitten/components';
import { ArrowLeft, Wrench, CheckCircle2, Trash2, Plus, AlertCircle, Euro } from 'lucide-react-native';
import { useVehicles } from '@/context/vehicleContext';
import { useSettings } from '@/context/settingsContext';

export default function ServicesScreen({ route, navigation }) {
  const { vehicleId } = route.params || {};
  const { vehicles, deleteServiceLog } = useVehicles();
  const theme = useTheme();

  // If no vehicleId is passed via params (e.g. from tab bar), try to find a default or selected vehicle.
  // Ideally, this screen is used within a context where a vehicle is selected.
  // For this implementation, we'll assume vehicleId is passed or we show a placeholder.
  
  const vehicle = vehicles.find(v => v.id === vehicleId);

  const totalCost = vehicle.logs.reduce((acc, log) => acc + (log.cost || 0), 0);

  const handleDeleteLog = (logId) => {
    // You might want to add an Alert confirmation here similar to other screens
    deleteServiceLog(vehicleId, logId);
  };

  const renderBackAction = () => (
    navigation.canGoBack() ? <TopNavigationAction icon={<ArrowLeft color="black" />} onPress={() => navigation.goBack()} /> : null
  );

  const renderAddAction = () => (
    <TopNavigationAction icon={<Plus color={theme['color-primary-500']} />} onPress={() => navigation.navigate('AddService', { vehicleId })} />
  );

  if (!vehicle) {
     return (
        <Layout style={{flex:1, justifyContent: 'center', alignItems: 'center'}}>
            <Text category="h6">No Vehicle Selected</Text>
            <Text appearance="hint">Please select a vehicle from the Garage.</Text>
        </Layout>
     )
  }

      const { currency, units } = useSettings();
    const currencySymbol = currency === 'USD' ? '$' : currency === 'GBP' ? '£' : currency === 'CZK' ? 'Kč' : '€';
    const distUnit = units === 'imperial' ? 'mi' : 'km';
    const volUnit = units === 'imperial' ? 'gal' : 'L';
    const effUnit = units === 'imperial' ? 'mpg' : 'L/100km';

  return (
    <Layout style={{ flex: 1 }} level="2">
                  <View style={styles.headerContainer}>
                      <Text category="h4" style={{marginTop: 0, marginLeft: 0}}>Services</Text>
                      <Text category="s3" appearance='hint' style={{marginTop: 0, marginLeft: 0}}>{vehicle ? `${vehicle.year} ${vehicle.make} ${vehicle.model}` : ''}</Text>
                      
                  </View>

      <Divider />
      
      <ScrollView style={styles.content}>

        <View style={styles.statsRow}>
                    <Layout level="1" style={styles.statCard}>
                        <AlertCircle size={24} color={theme['color-info-500']} />
                        <Text category="h6" style={{marginTop: 8}}>{vehicle.logs.length}</Text>
                        <Text category="c2" appearance="hint">Completed Services</Text>
                    </Layout>
                    <Layout level="1" style={styles.statCard}>
                        <Euro size={24} color={theme['color-success-500']} />
                        <Text category="h6" style={{marginTop: 8}}>{currencySymbol}{totalCost.toLocaleString()}</Text>
                        <Text category="c2" appearance="hint">Total Spent</Text>
                    </Layout>
                </View>

                <View style={{marginVertical: 24, alignItems: 'center'}}>
                                <Button style={{ marginTop: 16 }} onPress={() => navigation.navigate('AddService', { vehicleId })}>Add Service</Button>
                </View>

                <ScrollView>

        {vehicle.logs.length === 0 ? (
            <View style={styles.emptyState}>
                <Wrench size={48} color={theme['text-hint-color']} />
                <Text appearance="hint" style={{ marginTop: 16 }}>No service history recorded.</Text>
            </View>
        ) : (
          
            vehicle.logs.map((log, i) => (
                <Card key={log.id} style={styles.card} onPress={() => navigation.navigate('ServiceDetail', { vehicleId, logId: log.id })}>
                    <View style={styles.logRow}>
                        <View style={[styles.iconContainer, { backgroundColor: theme['color-success-100'] }]}>
                            <CheckCircle2 size={24} color={theme['color-success-600']} />
                        </View>
                        <View style={styles.logDetails}>
                            <Text category="s1">{log.type}</Text>
                            <Text category="c1" appearance="hint">{new Date(log.date).toLocaleDateString()} • {log.mileage.toLocaleString()} {distUnit}</Text>
                            {log.notes ? <Text category="c2" appearance="hint" numberOfLines={1}>{log.notes}</Text> : null}
                        </View>
                        <View style={styles.logRight}>
                            <Text category="s2" status="primary">{currencySymbol}{log.cost}</Text>
                        </View>
                    </View>
                </Card>
            ))
        )}
        </ScrollView>
      </ScrollView>
    </Layout>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 40 },
  statsRow: { flexDirection: 'row', gap: 16 },
  statCard: { flex: 1, padding: 20, borderRadius: 16, alignItems: 'center', shadowOpacity: 0.05, elevation: 2 },
  headerContainer: { paddingBottom: 10, alignItems: 'center',marginTop:35 },
  emptyState: { alignItems: 'center', marginTop: 60 },
  card: { marginBottom: 12, borderRadius: 12, borderWidth: 0, elevation: 2, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4 },
  logRow: { flexDirection: 'row', alignItems: 'center' },
  iconContainer: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginRight: 16 },
  logDetails: { flex: 1 },
  logRight: { alignItems: 'flex-end', minWidth: 60 }
});