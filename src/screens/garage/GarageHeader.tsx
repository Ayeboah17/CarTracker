import React, { useState } from 'react';
import { View, Image, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { Layout, Text, Button, useTheme, Modal, Card, Input } from '@ui-kitten/components';
import { Plus, Settings, ChevronRight, Gauge, Car as CarIcon, Upload } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useVehicles } from '@/context/vehicleContext';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';



export default function GarageHeader({navigation,styles,vehicles, handleImport,theme}:{navigation:any,styles:any,vehicles:any,handleImport:any, theme:any}){
    return(
              <View style={styles.header}>
        <View>
          <Text category="h2" style={styles.headerTitle}>My Garage</Text>
          <Text category="s1" appearance="hint">{vehicles.length} Vehicles • Active</Text>
        </View>
        
        <View style={{flexDirection: 'row', gap: 12}}>
            <TouchableOpacity 
                style={[styles.settingsBtn, { backgroundColor: theme['background-basic-color-1'] }]}
                onPress={handleImport}
            >
              <Upload size={20} color={theme['text-basic-color']} />
            </TouchableOpacity>
            
            <TouchableOpacity 
                style={[styles.settingsBtn, { backgroundColor: theme['background-basic-color-1'] }]}
                onPress={() => navigation.navigate('Settings')}
            >
              <Settings size={20} color={theme['text-basic-color']} />
            </TouchableOpacity>
        </View>
      </View>
    )
}