import React, { useState } from 'react';
import { ScrollView, View, StyleSheet } from 'react-native';
import { Layout, Button, Input, TopNavigation, TopNavigationAction, Divider } from '@ui-kitten/components';
import { ArrowLeft } from 'lucide-react-native';
import { useVehicles } from '@/context/vehicleContext';
import SimpleSelect from '@/components/ui/SimpleSelect';

const DEFAULT_SERVICE_TYPES = [
  { value: 'oil_change', label: 'Oil Change' }, 
  { value: 'inspection', label: 'Annual Inspection' },
  { value: 'brake_fluid', label: 'Brake Fluid' }, 
  { value: 'spark_plugs', label: 'Spark Plugs' }, 
  { value: 'air_filter', label: 'Air Filter' },
  { value: 'timing_belt', label: 'Timing Belt (Wet)' }, 
  { value: 'tire_rotation', label: 'Tire Rotation' },
  { value: 'other', label: 'Other' }
];

export default function AddServiceScreen({ route, navigation }) {
    const { vehicleId } = route.params;
    const { addServiceLog, vehicles } = useVehicles();
    const [form, setForm] = useState({ type: '', date: new Date().toISOString().split('T')[0], cost: '', mileage: '', notes: '' });

    const vehicle = vehicles.find(v => v.id === vehicleId);
    
    // Merge default and custom services
    const serviceOptions = [
        ...DEFAULT_SERVICE_TYPES,
        ...(vehicle?.customServices || []).map(s => ({ value: s.key, label: s.label }))
    ];

    const handleSave = () => {
        if (!form.type || !form.cost) return;
        
        const newLog = { 
          id: Date.now().toString(), 
          ...form, 
          cost: parseFloat(form.cost), 
          mileage: parseInt(form.mileage) || 0 
        };
        
        addServiceLog(vehicleId, newLog);
        navigation.goBack();
    };

    const renderBack = () => <TopNavigationAction icon={<ArrowLeft color="black" />} onPress={() => navigation.goBack()} />;

    return (
        <Layout style={{ flex: 1 }}>
            <TopNavigation title="Add Service Log" alignment="center" accessoryLeft={renderBack} />
            <Divider />
            <Layout style={{ flex: 1 }} level="2">
                <ScrollView contentContainerStyle={styles.content}>
                    <SimpleSelect 
                      label="Service Type" 
                      value={form.type} 
                      options={serviceOptions} 
                      onSelect={v => setForm({...form, type: v})} 
                    />
                    
                    <View style={styles.row}>
                        <Input 
                          label="Date" 
                          value={form.date} 
                          onChangeText={t => setForm({...form, date: t})} 
                          style={[styles.input, { flex: 1, marginRight: 8 }]} 
                        />
                        <Input 
                          label="Cost (€)" 
                          keyboardType="numeric" 
                          value={form.cost} 
                          onChangeText={t => setForm({...form, cost: t})} 
                          style={[styles.input, { flex: 1, marginLeft: 8 }]} 
                        />
                    </View>

                    <Input 
                      label="Mileage (km)" 
                      keyboardType="numeric" 
                      value={form.mileage} 
                      onChangeText={t => setForm({...form, mileage: t})} 
                      style={styles.input} 
                    />
                    <Input 
                      label="Notes" 
                      multiline={true} 
                      textStyle={{ minHeight: 64 }} 
                      value={form.notes} 
                      onChangeText={t => setForm({...form, notes: t})} 
                      style={styles.input} 
                    />

                    <Button style={{ marginTop: 24 }} onPress={handleSave}>Save Record</Button>
                </ScrollView>
            </Layout>
        </Layout>
    );
}

const styles = StyleSheet.create({
  content: { padding: 24 },
  row: { flexDirection: 'row' },
  input: { marginBottom: 16 }
});