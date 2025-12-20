import React, { useState } from 'react';
import { ScrollView, View, StyleSheet } from 'react-native';
import { Layout, Text, Button, Input, TopNavigation, TopNavigationAction, Divider, useTheme } from '@ui-kitten/components';
import { ArrowLeft, Trash2, Plus } from 'lucide-react-native';
import { useVehicles } from '@/context/vehicleContext';

export default function EditCarScreen({ route, navigation }) {
  const { vehicleId } = route.params;
  const { vehicles, updateVehicle } = useVehicles();
  const vehicle = vehicles.find(v => v.id === vehicleId);
  const theme = useTheme();

  const [mileage, setMileage] = useState(vehicle.mileage.toString());
  const [features, setFeatures] = useState(vehicle.features || []);
  const [newFeature, setNewFeature] = useState('');
  const [engine,setEngine] = useState(vehicle.engine)
  const [model,setModel] = useState(vehicle.model)
  const [make,setMake] = useState(vehicle.make)
  const [year,setYear] = useState(vehicle.year)

  const handleSave = () => {
    updateVehicle(vehicleId, {
      mileage: parseInt(mileage) || vehicle.mileage,
      features: features
    });
    navigation.goBack();
  };

  const removeFeature = (feat) => {
    setFeatures(prev => prev.filter(f => f !== feat));
  };

  const addFeature = () => {
    if(newFeature.trim() && !features.includes(newFeature)) {
      setFeatures(prev => [...prev, newFeature]);
      setNewFeature('');
    }
  };

  const renderBack = () => <TopNavigationAction icon={<ArrowLeft color="black"/>} onPress={() => navigation.goBack()} />;

  return (
    <Layout style={{ flex: 1 }}>
      <TopNavigation title="Edit Details" alignment="center" accessoryLeft={renderBack} />
      <Divider />
      
      <ScrollView contentContainerStyle={{ padding: 24 }}>
        <Text category="s1" style={{ marginBottom: 8 }}>Update Odometer (km)</Text>
        <Input 
          value={mileage} 
          onChangeText={setMileage} 
          keyboardType="numeric" 
          style={{ marginBottom: 24 }}
        />

        <Text category="s1" style={{ marginBottom: 8 }}>Update Engine</Text>
        <Input 
          value={engine} 
          onChangeText={setEngine} 
          style={{ marginBottom: 24 }}
        />

         <Text category="s1" style={{ marginBottom: 8 }}>Update Make</Text>
        <Input 
          value={make} 
          onChangeText={setMake} 
          style={{ marginBottom: 24 }}
        />

         <Text category="s1" style={{ marginBottom: 8 }}>Update Model</Text>
        <Input 
          value={model} 
          onChangeText={setModel} 
          style={{ marginBottom: 24 }}
        />

        <Text category="s1" style={{ marginBottom: 8 }}>Update Year </Text>
        <Input 
          value={year} 
          onChangeText={setYear} 
          keyboardType="numeric" 
          style={{ marginBottom: 24 }}
        />

        <Text category="s1" style={{ marginBottom: 8 }}>Manage Features</Text>
        <View style={{ flexDirection: 'row', marginBottom: 16 }}>
          <Input 
            placeholder="Add custom feature..." 
            value={newFeature} 
            onChangeText={setNewFeature}
            style={{ flex: 1, marginRight: 8 }}
          />
          <Button size="small" accessoryLeft={<Plus color="white"/>} onPress={addFeature} />
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {features.map((item, index) => (
            <Button 
              key={index} 
              status="basic" 
              size="small" 
              accessoryRight={() => <Trash2 size={14} color={theme['color-danger-500']} />}
              onPress={() => removeFeature(item)}
            >
              {item}
            </Button>
          ))}
        </View>

        <Button style={{ marginTop: 32 }} onPress={handleSave}>Save Changes</Button>
      </ScrollView>
    </Layout>
  );
}