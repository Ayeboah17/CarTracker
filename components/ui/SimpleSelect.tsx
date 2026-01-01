import React, { useState } from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity, Modal } from 'react-native';
import { Text, Card, useTheme } from '@ui-kitten/components';
import { ChevronDown } from 'lucide-react-native';

export default function SimpleSelect({ label, value, options, onSelect }) {
  const [visible, setVisible] = useState(false);
  const theme = useTheme();

  const selectedLabel = value ? options.find(o => o.value === value)?.label || value : "Select...";

  return (
    <View style={styles.container}>
      {label && <Text category="label" style={{ marginBottom: 6, color: theme['text-hint-color'] }}>{label}</Text>}
      
      <TouchableOpacity 
        activeOpacity={0.7}
        onPress={() => setVisible(true)}
        style={[styles.button, { borderColor: theme['color-basic-400'], backgroundColor: 'white' }]}
      >
        <Text category="p1" style={{ color: value ? theme['text-basic-color'] : theme['text-hint-color'] }}>
            {selectedLabel}
        </Text>
        <ChevronDown size={20} color={theme['text-hint-color']} />
      </TouchableOpacity>

      <Modal
        visible={visible}
        backdropColor={'rgba(0, 0, 0, 0.5)'}
        onBackdropPress={() => setVisible(false)}
        style={styles.modal}
      >
        <Card disabled={true} style={styles.card}>
          <Text category="h6" style={{ marginBottom: 16, marginLeft: 8 }}>{label || "Select Option"}</Text>
          <ScrollView style={{ maxHeight: 300 }} showsVerticalScrollIndicator={false}>
            {options.map((opt, i) => (
              <TouchableOpacity 
                key={i} 
                style={styles.optionItem}
                onPress={() => { onSelect(opt.value); setVisible(false); }}
              >
                <Text category="p1" style={{ color: opt.value === value ? theme['color-primary-500'] : theme['text-basic-color'] }}>
                    {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <TouchableOpacity 
            style={styles.cancelButton}
            onPress={() => setVisible(false)}
          >
              <Text status="primary">Cancel</Text>
          </TouchableOpacity>
        </Card>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 16 },
  button: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingHorizontal: 16, 
    paddingVertical: 12, 
    borderRadius: 8, 
    borderWidth: 1 
  },
  modal: { width: '85%', height:"30%", },
  card: { borderRadius: 16, padding: 8 },
  backdrop: { backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  optionItem: { 
    paddingVertical: 14, 
    paddingHorizontal: 12, 
    borderBottomWidth: 1, 
    borderBottomColor: '#F7F9FC' 
  },
  cancelButton: { 
    alignItems: 'center', 
    paddingVertical: 12, 
    marginTop: 8 
  }
});