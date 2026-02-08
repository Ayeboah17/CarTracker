import React from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { Layout, Text, Card, useTheme, Button, Divider, TopNavigation, TopNavigationAction } from '@ui-kitten/components';
import { useVehicles } from '@/context/vehicleContext';
import { Plus, Fuel, TrendingUp, DollarSign, Calendar, Trash2 } from 'lucide-react-native';

export default function FuelDetailsScreen({ route, navigation }) {
    const { vehicleId } = route.params;
    const { vehicles, deleteFuelLog } = useVehicles();
    const theme = useTheme();

    const vehicle = vehicles.find(v => v.id === vehicleId);
    if (!vehicle) return null;

    const logs = vehicle.fuelLogs || [];
    const totalSpent = logs.reduce((sum, l) => sum + l.cost, 0);
    const avgConsumption = vehicle.fuelEfficiency || 0;

    // Calculate Range Estimate (Simple: Avg Consump * 50L tank assumption, or just show last fill)
    // For now, let's just show avg consumption stat.

    return (
        <Layout style={{ flex: 1 }} level="2">
            <View style={styles.headerContainer}>
                <Text category="h4" style={{marginTop: 20, marginLeft: 0}}>Fuel Monitor</Text>
                <Text category="s3" appearance='hint' style={{marginTop: 0, marginLeft: 0}}>{vehicle ? `${vehicle.year} ${vehicle.make} ${vehicle.model}` : ''}</Text>
            
            </View>

            <ScrollView contentContainerStyle={styles.content}>
                
                {/* Stats Cards */}
                <View style={styles.statsRow}>
                    <Layout level="1" style={styles.statCard}>
                        <Fuel size={24} color={theme['color-info-500']} />
                        <Text category="h6" style={{marginTop: 8}}>{avgConsumption.toFixed(1)}</Text>
                        <Text category="c2" appearance="hint">L/100km</Text>
                    </Layout>
                    <Layout level="1" style={styles.statCard}>
                        <DollarSign size={24} color={theme['color-success-500']} />
                        <Text category="h6" style={{marginTop: 8}}>€{totalSpent.toFixed(0)}</Text>
                        <Text category="c2" appearance="hint">Total Cost</Text>
                    </Layout>
                </View>



<View style={{marginVertical: 24, alignItems: 'center'}}>
                <Button style={{ marginTop: 16 }} onPress={() => navigation.navigate('AddFillup', { vehicleId })}>Add Fill Up</Button>
</View>


                <Text category="h6" style={styles.sectionTitle}>History</Text>

                {logs.length === 0 ? (
                    <Text appearance="hint" style={{textAlign:'center', marginTop: 20}}>No fuel logs yet.</Text>
                ) : (
                    logs.map((log, i) => (
                        <Layout key={i} level="1" style={styles.logItem}>
                            <View style={styles.logLeft}>
                                <Text category="s1">€{log.cost.toFixed(2)}</Text>
                                <View style={{flexDirection:'row', alignItems:'center', marginTop: 4}}>
                                    <Calendar size={12} color="#8F9BB3" />
                                    <Text category="c2" appearance="hint" style={{marginLeft: 4}}>{log.date}</Text>
                                </View>
                            </View>

                            <View style={styles.logCenter}>
                                <Text category="s2">{log.volume} L</Text>
                                <Text category="c2" appearance="hint">@ {log.pricePerUnit}/L</Text>
                            </View>

                            <View style={styles.logRight}>
                                <Text category="c1" appearance="hint">{log.mileage} km</Text>
                                <TouchableOpacity onPress={() => deleteFuelLog(vehicleId, log.id)} style={{marginTop: 4}}>
                                    <Trash2 size={16} color={theme['color-danger-500']} />
                                </TouchableOpacity>
                            </View>
                        </Layout>
                    ))
                )}
            </ScrollView>
        </Layout>
    );
}

const styles = StyleSheet.create({
    headerContainer: { backgroundColor: 'white', paddingBottom: 20, alignItems: 'center' },
    content: { padding: 20 },
    statsRow: { flexDirection: 'row', gap: 16 },
    statCard: { flex: 1, padding: 20, borderRadius: 16, alignItems: 'center', shadowOpacity: 0.05, elevation: 2 },
    sectionTitle: { marginBottom: 12 },
    logItem: { flexDirection: 'row', justifyContent: 'space-between', padding: 16, borderRadius: 12, marginBottom: 12 },
    logRight: { alignItems: 'flex-end' },
    logCenter: { alignItems: 'center' }
});