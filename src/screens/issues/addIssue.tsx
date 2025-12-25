import React, { useState } from 'react';
import { ScrollView, View, StyleSheet } from 'react-native';
import { Layout, Button, Input, TopNavigation, TopNavigationAction, Divider } from '@ui-kitten/components';
import { ArrowLeft } from 'lucide-react-native';
import { useVehicles } from '@/context/vehicleContext';
import SimpleSelect from '@/components/ui/SimpleSelect';

const ISSUE_TYPES = [
  { value: 'Engine', label: 'Engine' },
  { value: 'Transmission', label: 'Transmission' },  
  { value: 'Brakes', label: 'Brakes' },
  { value: 'Suspension', label: 'Suspension & Steering' },
  { value: 'Electrical', label: 'Electrical System' },
  { value: 'Cooling', label: 'Cooling System' },
  { value: 'Exhaust', label: 'Exhaust' },
  { value: 'Fuel', label: 'Fuel System' },
  { value: 'Body', label: 'Body & Exterior' },
  { value: 'Interior', label: 'Interior' },
  { value: 'Other', label: 'Other' }
];

export default function AddIssueScreen({ route, navigation }) {
    const { vehicleId } = route.params;
    const { addIssueLog } = useVehicles();
    const [form, setForm] = useState({ type: '', date: new Date().toISOString().split('T')[0], cost: '', mileage: '', notes: '' });

    const handleSave = () => {
        if (!form.type) return;
        
        const newLog = { 
          id: Date.now().toString(), 
          ...form, 
          cost: parseFloat(form.cost) || 0, 
          mileage: parseInt(form.mileage) || 0 
        };
        
        addIssueLog(vehicleId, newLog);
        navigation.goBack();
    };

    const renderBack = () => <TopNavigationAction icon={<ArrowLeft color="black" />} onPress={() => navigation.goBack()} />;

    return (
        <Layout style={{ flex: 1 }}>
            <TopNavigation title="Log Issue" alignment="center" accessoryLeft={renderBack} />
            <Divider />
            <Layout style={{ flex: 1 }} level="2">
                <ScrollView contentContainerStyle={styles.content}>
                    <SimpleSelect
                      label="Issue Category" 
                      value={form.type} 
                      options={ISSUE_TYPES} 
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
                          label="Est. Cost (€)" 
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
                      label="Description / Symptoms" 
                      multiline={true} 
                      textStyle={{ minHeight: 80 }} 
                      value={form.notes} 
                      onChangeText={t => setForm({...form, notes: t})} 
                      style={styles.input} 
                      placeholder="Describe the problem..."
                    />

                    <Button style={{ marginTop: 24 }} status="warning" onPress={handleSave}>Log Issue</Button>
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