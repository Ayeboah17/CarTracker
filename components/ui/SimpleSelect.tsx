import React, { useState } from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { Text, Card, useTheme, Modal } from '@ui-kitten/components';
import { ChevronDown } from 'lucide-react-native';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SimpleSelectProps {
  label?: string;
  value: string;
  options: SelectOption[];
  onSelect: (value: string) => void;
  placeholder?: string;
}

export default function SimpleSelect({
  label,
  value,
  options,
  onSelect,
  placeholder = 'Select...',
}: SimpleSelectProps) {
  const [visible, setVisible] = useState(false);
  const theme = useTheme();

  const selectedLabel = value
    ? options.find((o) => o.value === value)?.label || value
    : placeholder;

  return (
    <View style={styles.container}>
      {label ? (
        <Text category="label" style={{ marginBottom: 6, color: theme['text-hint-color'] }}>
          {label}
        </Text>
      ) : null}

      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => setVisible(true)}
        style={[
          styles.button,
          {
            borderColor: theme['border-basic-color-4'],
            backgroundColor: theme['background-basic-color-1'],
          },
        ]}
      >
        <Text
          category="p1"
          style={{
            color: value ? theme['text-basic-color'] : theme['text-hint-color'],
            flex: 1,
          }}
          numberOfLines={1}
        >
          {selectedLabel}
        </Text>
        <ChevronDown size={20} color={theme['text-hint-color']} />
      </TouchableOpacity>

      <Modal
        visible={visible}
        backdropStyle={styles.backdrop}
        onBackdropPress={() => setVisible(false)}
        style={styles.modal}
      >
        <Card disabled={true} style={styles.card}>
          <Text category="h6" style={{ marginBottom: 16, marginLeft: 8 }}>
            {label || 'Select Option'}
          </Text>
          <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
            {options.map((opt, i) => (
              <TouchableOpacity
                key={`${opt.value}-${i}`}
                style={[
                  styles.optionItem,
                  { borderBottomColor: theme['border-basic-color-3'] },
                ]}
                onPress={() => {
                  onSelect(opt.value);
                  setVisible(false);
                }}
              >
                <Text
                  category="p1"
                  style={{
                    color:
                      opt.value === value
                        ? theme['color-primary-500']
                        : theme['text-basic-color'],
                    fontWeight: opt.value === value ? '700' : '400',
                  }}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <TouchableOpacity style={styles.cancelButton} onPress={() => setVisible(false)}>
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
    borderWidth: 1,
  },
  modal: { width: '88%' },
  card: { borderRadius: 16, padding: 8 },
  backdrop: { backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  optionItem: {
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
  },
  cancelButton: {
    alignItems: 'center',
    paddingVertical: 12,
    marginTop: 8,
  },
});
