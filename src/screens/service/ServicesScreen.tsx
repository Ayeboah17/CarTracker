import React, { useState, useEffect } from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { Layout, Text, Card, useTheme, Divider, TopNavigation, TopNavigationAction, Button } from '@ui-kitten/components';
import { ArrowLeft, Wrench, CheckCircle2, Trash2, Plus } from 'lucide-react-native';
import { useVehicles } from '@/context/vehicleContext';

export default function ServicesScreen({ route, navigation }) {
  const { vehicleId } = route.params || {};
  const { vehicles, deleteServiceLog } = useVehicles();
  const theme = useTheme();

  // If no vehicleId is passed via params (e.g. from tab bar), try to find a default or selected vehicle.
  // Ideally, this screen is used within a context where a vehicle is selected.
  // For this implementation, we'll assume vehicleId is passed or we show a placeholder.
  
  const vehicle = vehicles.find(v => v.id === vehicleId);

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

  return (
    <Layout style={{ flex: 1 }}>
      <TopNavigation 
        title="Service History" 
        subtitle={`${vehicle.year} ${vehicle.make} ${vehicle.model}`}
        alignment="center" 
        accessoryLeft={renderBackAction}
        accessoryRight={renderAddAction}
      />
      <Divider />
      
      <ScrollView contentContainerStyle={styles.content}>
        {vehicle.logs.length === 0 ? (
            <View style={styles.emptyState}>
                <Wrench size={48} color={theme['text-hint-color']} />
                <Text appearance="hint" style={{ marginTop: 16 }}>No service history recorded.</Text>
                <Button size="small" style={{ marginTop: 16 }} onPress={() => navigation.navigate('AddService', { vehicleId })}>Log Service</Button>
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
                            <Text category="c1" appearance="hint">{new Date(log.date).toLocaleDateString()} • {log.mileage.toLocaleString()} km</Text>
                            {log.notes ? <Text category="c2" appearance="hint" numberOfLines={1}>{log.notes}</Text> : null}
                        </View>
                        <View style={styles.logRight}>
                            <Text category="s2" status="primary">€{log.cost}</Text>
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
  content: { padding: 16, paddingBottom: 40 },
  emptyState: { alignItems: 'center', marginTop: 60 },
  card: { marginBottom: 12, borderRadius: 12, borderWidth: 0, elevation: 2, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4 },
  logRow: { flexDirection: 'row', alignItems: 'center' },
  iconContainer: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginRight: 16 },
  logDetails: { flex: 1 },
  logRight: { alignItems: 'flex-end', minWidth: 60 }
});