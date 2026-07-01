import React, { useState } from 'react';
import { ScrollView, View, StyleSheet } from 'react-native';
import { Layout, Button, Input, TopNavigation, TopNavigationAction, Divider, Text, useTheme } from '@ui-kitten/components';
import { ArrowLeft, Fuel } from 'lucide-react-native';
import { useVehicles } from '@/context/vehicleContext';

export default function AddFillupScreen({ route, navigation }) {
    const { vehicleId } = route.params;
    const { addFuelLog, vehicles } = useVehicles();
    
    // Attempt to pre-fill mileage
    const vehicle = vehicles.find(v => v.id === vehicleId);
    
    const [form, setForm] = useState({ 
        date: new Date().toISOString().split('T')[0], 
        cost: '', 
        volume: '', 
        pricePerUnit: '',
        mileage: vehicle?.mileage?.toString() || '' 
    });
    const theme = useTheme()

    // Auto-calc helper that uses the new value immediately
    const handleCostCalc = (val, type) => {
        // Create a temporary updated form object to perform calculations on current values
        const updatedForm = { ...form, [type]: val };
        
        const vol = parseFloat(updatedForm.volume);
        const ppu = parseFloat(updatedForm.pricePerUnit);
        const cost = parseFloat(updatedForm.cost);

        // Perform calculation if we have enough data (2 out of 3 fields)
        // We only update the third field if the user is currently editing one of the other two
        // This prevents circular updates fighting each other.
        
        if (type === 'volume') {
             if (ppu && !isNaN(ppu)) {
                 updatedForm.cost = (vol * ppu).toFixed(2);
             } else if (cost && !isNaN(cost)) {
                 updatedForm.pricePerUnit = (cost / vol).toFixed(3);
             }
        } else if (type === 'pricePerUnit') {
             if (vol && !isNaN(vol)) {
                 updatedForm.cost = (vol * ppu).toFixed(2);
             }
        } else if (type === 'cost') {
             if (vol && !isNaN(vol)) {
                 updatedForm.pricePerUnit = (cost / vol).toFixed(3);
             }
        }

        setForm(updatedForm);
    };

    const handleSave = () => {
        if (!form.cost || !form.volume || !form.mileage) return;
        
        const newLog = { 
          id: Date.now().toString(), 
          date: form.date,
          cost: parseFloat(form.cost),
          volume: parseFloat(form.volume),
          pricePerUnit: parseFloat(form.pricePerUnit),
          mileage: parseInt(form.mileage)
        };
        
        addFuelLog(vehicleId, newLog);
        navigation.goBack();
    };

     

    const renderBack = () => <TopNavigationAction icon={<ArrowLeft color={theme["text-basic-color"]} />} onPress={() => navigation.goBack()} />;

    return (
        <Layout style={{ flex: 1 }}>
            <TopNavigation title="Add Fill Up" alignment="center" accessoryLeft={renderBack} style={{marginTop:30}} />
            <Divider />
            <Layout style={{ flex: 1 }} level="2">
                <ScrollView contentContainerStyle={styles.content}>
                    
                    <View style={styles.header}>
                        <Fuel size={48} color="#2196F3" />
                        <Text category="s1" appearance="hint" style={{marginTop: 8}}>Log your refueling</Text>
                    </View>

                    <Input 
                        label="Date" 
                        value={form.date} 
                        onChangeText={t => setForm({...form, date: t})} 
                        style={styles.input} 
                    />
                    
                    <Input 
                        label="Current Odometer " 
                        keyboardType="numeric" 
                        value={form.mileage} 
                        onChangeText={t => setForm({...form, mileage: t})} 
                        style={styles.input} 
                    />

                    <View style={styles.row}>
                        <Input 
                            label="Volume " 
                            keyboardType="numeric" 
                            value={form.volume} 
                            onChangeText={t => handleCostCalc(t, 'volume')} 
                            style={[styles.input, { flex: 1, marginRight: 8 }]} 
                        />
                        <Input 
                            label="Price" 
                            keyboardType="numeric" 
                            value={form.pricePerUnit} 
                            onChangeText={t => handleCostCalc(t, 'pricePerUnit')} 
                            style={[styles.input, { flex: 1, marginLeft: 8 }]} 
                        />
                    </View>

                    <Input 
                        label="Total Cost" 
                        keyboardType="numeric" 
                        value={form.cost} 
                        onChangeText={t => handleCostCalc(t, 'cost')} 
                        style={styles.input} 
                        status="primary"
                    />

                    <Button style={{ marginTop: 24 }} onPress={handleSave}>Save Record</Button>
                </ScrollView>
            </Layout>
        </Layout>
    );
}

const styles = StyleSheet.create({
  content: { padding: 24 },
  header: { alignItems: 'center', marginBottom: 24 },
  row: { flexDirection: 'row' },
  input: { marginBottom: 16 }
});