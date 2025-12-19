import React, { useState } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Text, Button, Card, Modal, useTheme } from '@ui-kitten/components';

export default function SimpleSelect({ label, value, options, onSelect }) {
  const [visible, setVisible] = useState(false);
  const theme = useTheme();

  return (
    <View style={styles.container}>
      <Text category="label" style={{ marginBottom: 4, color: theme['text-hint-color'] }}>{label}</Text>
      <Button 
        appearance="outline" 
        status="basic" 
        onPress={() => setVisible(true)}
        style={styles.button}
      >
        {value ? options.find(o => o.value === value)?.label || value : "Select..."}
      </Button>

      <Modal
        visible={visible}
        backdropStyle={styles.backdrop}
        onBackdropPress={() => setVisible(false)}
        style={styles.modal}
      >
        <Card disabled={true}>
          <Text category="h6" style={{ marginBottom: 16 }}>{label}</Text>
          <ScrollView style={{ maxHeight: 300 }}>
            {options.map((opt, i) => (
              <Button 
                key={i} 
                appearance="ghost" 
                status="basic"
                style={styles.optionButton}
                onPress={() => { onSelect(opt.value); setVisible(false); }}
              >
                {opt.label}
              </Button>
            ))}
          </ScrollView>
          <Button style={{ marginTop: 16 }} appearance="ghost" onPress={() => setVisible(false)}>Cancel</Button>
        </Card>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 16 },
  button: { justifyContent: 'flex-start' },
  modal: { width: '90%' },
  backdrop: { backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  optionButton: { justifyContent: 'flex-start' }
});