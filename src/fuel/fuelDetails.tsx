import React from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { Layout, Text, Card, useTheme, Button, Divider, TopNavigation, TopNavigationAction } from '@ui-kitten/components';
import { useVehicles } from '@/context/vehicleContext';
import { useSettings } from '@/context/settingsContext';
import { Plus, Fuel, TrendingUp, DollarSign, Calendar, Trash2 } from 'lucide-react-native';

export default function FuelDetailsScreen({ route, navigation }) {
    const { vehicleId } = route.params;
    const { vehicles, deleteFuelLog } = useVehicles();
    const { currency, units } = useSettings();
    const theme = useTheme();

    const vehicle = vehicles.find(v => v.id === vehicleId);
    if (!vehicle) return null;

    const logs = vehicle.fuelLogs || [];
    const totalSpent = logs.reduce((sum, l) => sum + l.cost, 0);
    const avgConsumption = vehicle.fuelEfficiency || 0;

    const currencySymbol = currency === 'USD' ? '$' : currency === 'GBP' ? '£' : currency === 'CZK' ? 'Kč' : '€';
    const distUnit = units === 'imperial' ? 'mi' : 'km';
    const volUnit = units === 'imperial' ? 'gal' : 'L';
    const effUnit = units === 'imperial' ? 'mpg' : 'L/100km';

    return (
        <Layout style={{ flex: 1 }} level="2">
                              <View style={{alignItems:'center',marginTop:35}}>
                                  <Text category="h4" style={{marginTop: 0, marginLeft: 0}}>Fuel</Text>
                                  <Text category="s3" appearance='hint' style={{marginTop: 0, marginLeft: 0}}>{vehicle ? `${vehicle.year} ${vehicle.make} ${vehicle.model}` : ''}</Text>
                                  
                              </View>

            <ScrollView contentContainerStyle={styles.content}>
                
                {/* Stats Cards */}
                <View style={styles.statsRow}>
                    <Layout level="1" style={styles.statCard}>
                        <Fuel size={24} color={theme['color-info-500']} />
                        <Text category="h6" style={{marginTop: 8}}>{avgConsumption.toFixed(1)}</Text>
                        <Text category="c2" appearance="hint">{effUnit}</Text>
                    </Layout>
                    <Layout level="1" style={styles.statCard}>
                        <DollarSign size={24} color={theme['color-success-500']} />
                        <Text category="h6" style={{marginTop: 8}}>{currencySymbol}{totalSpent.toFixed(0)}</Text>
                        <Text category="c2" appearance="hint">Total Cost</Text>
                    </Layout>
                </View>

                <Button 
                    style={{ marginVertical: 24 }} 
                    accessoryLeft={<Plus color="white"/>}
                    onPress={() => navigation.navigate('AddFillup', { vehicleId })}
                >
                    Add Fill Up
                </Button>

                <Text category="h6" style={styles.sectionTitle}>History</Text>

                {logs.length === 0 ? (
                    <Text appearance="hint" style={{textAlign:'center', marginTop: 20}}>No fuel logs yet.</Text>
                ) : (
                    logs.map((log, i) => (
                        <Layout key={i} level="1" style={styles.logItem}>
                            <View style={styles.logLeft}>
                                <Text category="s1">{currencySymbol}{log.cost.toFixed(2)}</Text>
                                <View style={{flexDirection:'row', alignItems:'center', marginTop: 4}}>
                                    <Calendar size={12} color={theme['text-hint-color']} />
                                    <Text category="c2" appearance="hint" style={{marginLeft: 4}}>{log.date}</Text>
                                </View>
                            </View>

                            <View style={styles.logCenter}>
                                <Text category="s2">{log.volume} {volUnit}</Text>
                                <Text category="c2" appearance="hint">@ {currencySymbol}{log.pricePerUnit}/{volUnit}</Text>
                            </View>

                            <View style={styles.logRight}>
                                <Text category="c1" appearance="hint">{log.mileage} {distUnit}</Text>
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
    content: { padding: 20 },
    statsRow: { flexDirection: 'row', gap: 16 },
    statCard: { flex: 1, padding: 20, borderRadius: 16, alignItems: 'center', shadowOpacity: 0.05, elevation: 2 },
    sectionTitle: { marginBottom: 12 },
    logItem: { flexDirection: 'row', justifyContent: 'space-between', padding: 16, borderRadius: 12, marginBottom: 12 },
    logRight: { alignItems: 'flex-end' },
    logCenter: { alignItems: 'center' }
});