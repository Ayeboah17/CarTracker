import React from 'react';
import { ScrollView, View, StyleSheet, Alert } from 'react-native';
import { Layout, Text, TopNavigation, TopNavigationAction, Divider, Card, useTheme } from '@ui-kitten/components';
import { ArrowLeft, Trash2, Wrench, Calendar, Gauge, Euro, FileText } from 'lucide-react-native';
import { useVehicles } from '@/context/vehicleContext';

export default function ServiceDetailScreen({ route, navigation }) {
    const { vehicleId, logId } = route.params;
    const { vehicles, deleteServiceLog } = useVehicles();
    const theme = useTheme();

    const vehicle = vehicles.find(v => v.id === vehicleId);
    const log = vehicle?.logs?.find(l => l.id === logId);

    if (!vehicle || !log) return null;

    const handleDelete = () => {
        Alert.alert(
            "Delete Service Log",
            "Are you sure you want to delete this service record? Mileage stats may be recalculated.",
            [
                { text: "Cancel", style: "cancel" },
                { 
                    text: "Delete", 
                    style: "destructive", 
                    onPress: () => {
                        deleteServiceLog(vehicleId, logId);
                        navigation.goBack();
                    }
                }
            ]
        );
    };

    const renderBackAction = () => (
        <TopNavigationAction icon={<ArrowLeft color="black" />} onPress={() => navigation.goBack()} />
    );

    const renderRightAction = () => (
        <TopNavigationAction icon={<Trash2 color={theme['color-danger-500']} />} onPress={handleDelete} />
    );

    return (
        <Layout style={{ flex: 1 }}>
            <TopNavigation 
                title="Service Details" 
                alignment="center" 
                accessoryLeft={renderBackAction} 
                accessoryRight={renderRightAction}
            />
            <Divider />
            <ScrollView contentContainerStyle={styles.content}>
                
                <Card style={[styles.card, { borderColor: theme['color-success-500'] }]}>
                    <View style={styles.headerRow}>
                        <Wrench size={24} color={theme['color-success-500']} />
                        <Text category="h5" style={{ marginLeft: 12 }}>{log.type}</Text>
                    </View>
                    <View style={styles.dateRow}>
                        <Calendar size={16} color={theme['text-hint-color']} />
                        <Text category="s1" appearance="hint" style={{ marginLeft: 6 }}>
                            {new Date(log.date).toLocaleDateString()}
                        </Text>
                    </View>
                </Card>

                <View style={styles.row}>
                    <Card style={[styles.statCard, { marginRight: 8 }]}>
                        <View style={styles.iconTitle}>
                            <Gauge size={16} color={theme['text-hint-color']} />
                            <Text category="c2" appearance="hint" style={{marginLeft: 4}}>Mileage</Text>
                        </View>
                        <Text category="s1">{log.mileage.toLocaleString()} km</Text>
                    </Card>
                    <Card style={[styles.statCard, { marginLeft: 8 }]}>
                        <View style={styles.iconTitle}>
                            <Euro size={16} color={theme['text-hint-color']} />
                            <Text category="c2" appearance="hint" style={{marginLeft: 4}}>Cost</Text>
                        </View>
                        <Text category="s1">€{log.cost}</Text>
                    </Card>
                </View>

                <Layout level="2" style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <FileText size={16} color={theme['text-basic-color']} />
                        <Text category="h6" style={{ marginLeft: 8 }}>Notes</Text>
                    </View>
                    <Text category="p1" style={{ lineHeight: 24 }}>{log.notes || "No notes provided."}</Text>
                </Layout>

            </ScrollView>
        </Layout>
    );
}

const styles = StyleSheet.create({
    content: { padding: 24 },
    card: { marginBottom: 24, borderLeftWidth: 6 },
    headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
    dateRow: { flexDirection: 'row', alignItems: 'center' },
    section: { padding: 16, borderRadius: 8, marginBottom: 24 },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
    row: { flexDirection: 'row', marginBottom: 24 },
    statCard: { flex: 1, padding: 16 },
    iconTitle: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 }
});