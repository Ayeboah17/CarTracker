import React, { useState } from 'react';
import { ScrollView, View, StyleSheet, Alert } from 'react-native';
import { Layout, Text, Button, TopNavigation, TopNavigationAction, Divider, Card, useTheme, Input, Modal } from '@ui-kitten/components';
import { ArrowLeft, Trash2, CheckCircle2, AlertCircle, Euro, DollarSign, PoundSterling, Coins, Gauge, ClipboardList } from 'lucide-react-native';
import { useVehicles } from '@/context/vehicleContext';
import { useSettings } from '@/context/settingsContext';

export default function IssueDetailScreen({ route, navigation }) {
    const { vehicleId, issueId } = route.params;
    const { vehicles, deleteIssueLog, addServiceLog } = useVehicles();
    const { currency, units } = useSettings();
    const theme = useTheme();

    const vehicle = vehicles.find(v => v.id === vehicleId);
    const issue = vehicle?.issueLogs?.find(i => i.id === issueId);

    // Resolution State
    const [resolveModalVisible, setResolveModalVisible] = useState(false);
    const [finalCost, setFinalCost] = useState(issue?.cost?.toString() || '');
    const [finalMileage, setFinalMileage] = useState(vehicle?.mileage?.toString() || issue?.mileage?.toString() || '');
    const [finalNotes, setFinalNotes] = useState(issue?.notes || '');

    if (!vehicle || !issue) return null;

    const currencySymbol = currency === 'USD' ? '$' : currency === 'GBP' ? '£' : currency === 'CZK' ? 'Kč' : '€';
    const distUnit = units === 'imperial' ? 'mi' : 'km';
    const CurrencyIcon = currency === 'USD' ? DollarSign : currency === 'GBP' ? PoundSterling : currency === 'CZK' ? Coins : Euro;

    const handleDelete = () => {
        Alert.alert("Delete", "Are you sure?", [{ text: "Cancel" }, { text: "Delete", style: "destructive", onPress: () => { deleteIssueLog(vehicleId, issueId); navigation.goBack(); } }]);
    };

    const confirmResolve = () => {
        const cost = parseFloat(finalCost);
        const mileage = parseInt(finalMileage);

        if (isNaN(mileage)) return Alert.alert("Error", "Invalid mileage");

        const newServiceLog = {
            id: Date.now().toString(),
            type: issue.type === 'Other' ? 'Repair' : issue.type,
            date: new Date().toISOString(),
            cost: isNaN(cost) ? 0 : cost,
            mileage: mileage,
            notes: `Resolved Issue: ${issue.type}. ${finalNotes}`
        };
        addServiceLog(vehicleId, newServiceLog);
        deleteIssueLog(vehicleId, issueId);
        setResolveModalVisible(false);
        navigation.goBack();
    };

    const renderBackAction = () => <TopNavigationAction icon={<ArrowLeft color="black" />} onPress={() => navigation.goBack()} />;
    const renderRightAction = () => <TopNavigationAction icon={<Trash2 color={theme['color-danger-500']} />} onPress={handleDelete} />;

    return (
        <Layout style={styles.container} level="2">
            <TopNavigation title="Issue Details" alignment="center" accessoryLeft={renderBackAction} accessoryRight={renderRightAction} style={{backgroundColor:'transparent'}} />
            <ScrollView contentContainerStyle={styles.content}>
                
                <View style={styles.headerContainer}>
                    <View style={[styles.iconCircle, { backgroundColor: theme['color-warning-100'] }]}>
                        <AlertCircle size={32} color={theme['color-warning-600']} />
                    </View>
                    <Text category="h4" style={styles.title}>{issue.type}</Text>
                    <Text category="c1" appearance="hint">{new Date(issue.date).toLocaleDateString()}</Text>
                </View>

                <View style={styles.statsRow}>
                    <Layout level="1" style={styles.statCard}>
                         <Gauge size={20} color={theme['text-hint-color']} />
                         <Text category="s1" style={{marginTop: 8}}>{issue.mileage.toLocaleString()}</Text>
                         <Text category="c2" appearance="hint">{distUnit} Reported</Text>
                    </Layout>
                    <Layout level="1" style={styles.statCard}>
                         <CurrencyIcon size={20} color={theme['text-hint-color']} />
                         <Text category="s1" style={{marginTop: 8}}>{currencySymbol}{issue.cost}</Text>
                         <Text category="c2" appearance="hint">Est. Cost</Text>
                    </Layout>
                </View>

                <Layout level="1" style={styles.descCard}>
                    <View style={{flexDirection:'row', alignItems:'center', marginBottom: 12}}>
                        <ClipboardList size={18} color={theme['text-basic-color']} />
                        <Text category="h6" style={{marginLeft: 8}}>Symptoms</Text>
                    </View>
                    <Text category="p1" style={{lineHeight: 24}}>{issue.notes || "No details provided."}</Text>
                </Layout>

                <Button 
                    style={{ marginTop: 24 }} 
                    status="success" 
                    size="large"
                    accessoryLeft={<CheckCircle2 color="white" />}
                    onPress={() => setResolveModalVisible(true)}
                >
                    Mark as Resolved
                </Button>

            </ScrollView>

            {/* Resolve Modal */}
            <Modal visible={resolveModalVisible} backdropStyle={styles.backdrop} onBackdropPress={() => setResolveModalVisible(false)} style={{ width: '90%' }}>
                <Card disabled={true}>
                    <Text category="h6" style={{ marginBottom: 16 }}>Complete Repair</Text>
                    <Input label={`Final Cost (${currencySymbol})`} keyboardType="numeric" value={finalCost} onChangeText={setFinalCost} style={{ marginBottom: 12 }} />
                    <Input label={`Current Mileage (${distUnit})`} keyboardType="numeric" value={finalMileage} onChangeText={setFinalMileage} style={{ marginBottom: 12 }} />
                    <Input label="Resolution Notes" multiline={true} textStyle={{ minHeight: 64 }} value={finalNotes} onChangeText={setFinalNotes} style={{ marginBottom: 16 }} />
                    <View style={styles.modalFooter}>
                        <Button appearance="ghost" onPress={() => setResolveModalVisible(false)}>Cancel</Button>
                        <Button status="success" onPress={confirmResolve}>Confirm</Button>
                    </View>
                </Card>
            </Modal>
        </Layout>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    content: { padding: 24 },
    headerContainer: { alignItems: 'center', marginBottom: 32 },
    iconCircle: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
    title: { marginBottom: 4 },
    statsRow: { flexDirection: 'row', gap: 12, marginBottom: 24 },
    statCard: { flex: 1, padding: 16, borderRadius: 16, alignItems: 'center' },
    descCard: { padding: 24, borderRadius: 20, minHeight: 120 },
    backdrop: { backgroundColor: 'rgba(0, 0, 0, 0.5)' },
    modalFooter: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12 }
});