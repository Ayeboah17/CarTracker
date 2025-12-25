import React, { useState } from 'react';
import { ScrollView, View, StyleSheet, Alert } from 'react-native';
import { Layout, Text, Button, TopNavigation, TopNavigationAction, Divider, Card, useTheme, Input, Modal } from '@ui-kitten/components';
import { ArrowLeft, Trash2, CheckCircle2, AlertCircle, Euro, Gauge } from 'lucide-react-native';
import { useVehicles } from '@/context/vehicleContext';

export default function IssueDetailScreen({ route, navigation }) {
    const { vehicleId, issueId } = route.params;
    const { vehicles, deleteIssueLog, addServiceLog } = useVehicles();
    const theme = useTheme();

    const vehicle = vehicles.find(v => v.id === vehicleId);
    const issue = vehicle?.issueLogs?.find(i => i.id === issueId);

    // Resolution State
    const [resolveModalVisible, setResolveModalVisible] = useState(false);
    const [finalCost, setFinalCost] = useState(issue?.cost?.toString() || '');
    const [finalMileage, setFinalMileage] = useState(vehicle?.mileage?.toString() || issue?.mileage?.toString() || '');
    const [finalNotes, setFinalNotes] = useState(issue?.notes || '');

    if (!vehicle || !issue) return null;

    const handleDelete = () => {
        Alert.alert(
            "Delete Issue",
            "Are you sure you want to delete this issue record?",
            [
                { text: "Cancel", style: "cancel" },
                { 
                    text: "Delete", 
                    style: "destructive", 
                    onPress: () => {
                        deleteIssueLog(vehicleId, issueId);
                        navigation.goBack();
                    }
                }
            ]
        );
    };

    const confirmResolve = () => {
        const cost = parseFloat(finalCost);
        const mileage = parseInt(finalMileage);

        if (isNaN(mileage)) {
            Alert.alert("Invalid Input", "Please enter valid mileage.");
            return;
        }

        const newServiceLog = {
            id: Date.now().toString(),
            type: issue.type === 'Other' ? 'Repair' : issue.type, // Map issue type to service type roughly
            date: new Date().toISOString(),
            cost: isNaN(cost) ? 0 : cost,
            mileage: mileage,
            notes: `Resolved Issue: ${finalNotes}`
        };

        // Add to service history
        addServiceLog(vehicleId, newServiceLog);
        
        // Remove from active issues
        deleteIssueLog(vehicleId, issueId);

        setResolveModalVisible(false);
        navigation.goBack();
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
                title="Issue Details" 
                alignment="center" 
                accessoryLeft={renderBackAction} 
                accessoryRight={renderRightAction}
            />
            <Divider />
            <ScrollView contentContainerStyle={styles.content}>
                
                <Card style={[styles.card, { borderColor: theme['color-warning-500'] }]}>
                    <View style={styles.headerRow}>
                        <AlertCircle size={24} color={theme['color-warning-500']} />
                        <Text category="h5" style={{ marginLeft: 12 }}>{issue.type}</Text>
                    </View>
                    <Text category="s1" appearance="hint" style={{ marginTop: 4 }}>
                        Reported: {new Date(issue.date).toLocaleDateString()}
                    </Text>
                </Card>

                <Layout level="2" style={styles.section}>
                    <Text category="h6" style={styles.sectionTitle}>Description</Text>
                    <Text category="p1" style={{ lineHeight: 24 }}>{issue.notes || "No description provided."}</Text>
                </Layout>

                <View style={styles.row}>
                    <Card style={[styles.statCard, { marginRight: 8 }]}>
                        <Text category="c2" appearance="hint">Reported At</Text>
                        <Text category="s1">{issue.mileage.toLocaleString()} km</Text>
                    </Card>
                    <Card style={[styles.statCard, { marginLeft: 8 }]}>
                        <Text category="c2" appearance="hint">Est. Cost</Text>
                        <Text category="s1">€{issue.cost}</Text>
                    </Card>
                </View>

                <Button 
                    style={{ marginTop: 24 }} 
                    status="success" 
                    accessoryLeft={<CheckCircle2 color="white" />}
                    onPress={() => setResolveModalVisible(true)}
                >
                    Mark as Resolved
                </Button>

            </ScrollView>

            {/* Resolve Modal */}
            <Modal
                visible={resolveModalVisible}
                backdropStyle={styles.backdrop}
                onBackdropPress={() => setResolveModalVisible(false)}
                style={{ width: '85%' }}
            >
                <Card disabled={true}>
                    <Text category="h6" style={{ marginBottom: 16 }}>Complete Repair</Text>
                    
                    <Input
                        label="Final Cost (€)"
                        keyboardType="numeric"
                        value={finalCost}
                        onChangeText={setFinalCost}
                        style={{ marginBottom: 12 }}
                        accessoryLeft={<Euro size={16} color={theme['text-hint-color']} />}
                    />

                    <Input
                        label="Current Mileage (km)"
                        keyboardType="numeric"
                        value={finalMileage}
                        onChangeText={setFinalMileage}
                        style={{ marginBottom: 12 }}
                        accessoryLeft={<Gauge size={16} color={theme['text-hint-color']} />}
                    />

                    <Input
                        label="Resolution Notes"
                        multiline={true}
                        textStyle={{ minHeight: 64 }}
                        value={finalNotes}
                        onChangeText={setFinalNotes}
                        style={{ marginBottom: 16 }}
                    />

                    <View style={styles.modalFooter}>
                        <Button appearance="ghost" onPress={() => setResolveModalVisible(false)}>
                            Cancel
                        </Button>
                        <Button status="success" onPress={confirmResolve}>
                            Confirm
                        </Button>
                    </View>
                </Card>
            </Modal>
        </Layout>
    );
}

const styles = StyleSheet.create({
    content: { padding: 24 },
    card: { marginBottom: 24, borderLeftWidth: 6 },
    headerRow: { flexDirection: 'row', alignItems: 'center' },
    section: { padding: 16, borderRadius: 8, marginBottom: 24 },
    sectionTitle: { marginBottom: 8 },
    row: { flexDirection: 'row' },
    statCard: { flex: 1, padding: 16, alignItems: 'center', justifyContent: 'center' },
    backdrop: { backgroundColor: 'rgba(0, 0, 0, 0.5)' },
    modalFooter: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12 }
});