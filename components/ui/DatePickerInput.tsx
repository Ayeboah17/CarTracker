import React, { useState } from 'react';
import { Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Button, Card, Input, Modal, Text, useTheme } from '@ui-kitten/components';
import { Calendar } from 'lucide-react-native';

export interface DatePickerInputProps {
  label?: string;
  value: string; // YYYY-MM-DD or empty
  onChange: (isoDate: string) => void;
  placeholder?: string;
  allowClear?: boolean;
  style?: object;
}

function parseIsoDate(value: string): Date {
  if (value && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    const parsed = new Date(`${value.slice(0, 10)}T12:00:00`);
    if (!isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

function toIsoDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function DatePickerInput({
  label,
  value,
  onChange,
  placeholder = 'YYYY-MM-DD',
  allowClear = false,
  style,
}: DatePickerInputProps) {
  const theme = useTheme();
  const [showPicker, setShowPicker] = useState(false);
  const [tempDate, setTempDate] = useState<Date>(parseIsoDate(value));

  if (Platform.OS === 'web') {
    return (
      <Input
        label={label}
        placeholder={placeholder}
        value={value}
        onChangeText={onChange}
        style={[styles.container, style]}
      />
    );
  }

  const handleOpen = () => {
    setTempDate(parseIsoDate(value));
    setShowPicker(true);
  };

  const handleAndroidChange = (event: DateTimePickerEvent, selected?: Date) => {
    setShowPicker(false);
    if (event.type === 'set' && selected) {
      onChange(toIsoDateString(selected));
    }
  };

  const handleIosConfirm = () => {
    onChange(toIsoDateString(tempDate));
    setShowPicker(false);
  };

  return (
    <View style={[styles.container, style]}>
      {label ? (
        <Text category="label" style={{ marginBottom: 6, color: theme['text-hint-color'] }}>
          {label}
        </Text>
      ) : null}

      <TouchableOpacity
        activeOpacity={0.7}
        onPress={handleOpen}
        style={[
          styles.field,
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
          }}
        >
          {value || placeholder}
        </Text>
        <Calendar size={18} color={theme['text-hint-color']} />
      </TouchableOpacity>

      {showPicker && Platform.OS === 'android' ? (
        <DateTimePicker
          value={tempDate}
          mode="date"
          display="default"
          onChange={handleAndroidChange}
        />
      ) : null}

      {showPicker && Platform.OS === 'ios' ? (
        <Modal
          visible={showPicker}
          backdropStyle={styles.backdrop}
          onBackdropPress={() => setShowPicker(false)}
          style={styles.iosModal}
        >
          <Card disabled={true} style={styles.iosCard}>
            <Text category="h6" style={{ marginBottom: 8 }}>
              {label || 'Select Date'}
            </Text>
            <DateTimePicker
              value={tempDate}
              mode="date"
              display="spinner"
              onChange={(_, selected) => {
                if (selected) setTempDate(selected);
              }}
            />
            <View style={styles.iosActions}>
              {allowClear ? (
                <Button
                  size="small"
                  appearance="ghost"
                  status="danger"
                  onPress={() => {
                    onChange('');
                    setShowPicker(false);
                  }}
                >
                  Clear
                </Button>
              ) : (
                <View />
              )}
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button
                  size="small"
                  appearance="ghost"
                  onPress={() => setShowPicker(false)}
                >
                  Cancel
                </Button>
                <Button size="small" onPress={handleIosConfirm}>
                  Done
                </Button>
              </View>
            </View>
          </Card>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 16 },
  field: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 8,
    borderWidth: 1,
    minHeight: 44,
  },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.5)' },
  iosModal: { width: '90%' },
  iosCard: { borderRadius: 16 },
  iosActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },
});
