import React from 'react';
import { View } from 'react-native';
import { Card, Modal, Spinner, Text } from '@ui-kitten/components';

export interface LoadingModalProps {
  visible: boolean;
  message: string;
  subtitle?: string;
}

export default function LoadingModal({ visible, message, subtitle }: LoadingModalProps) {
  return (
    <Modal
      visible={visible}
      backdropStyle={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
      style={{ width: '80%' }}
    >
      <Card disabled={true}>
        <View style={{ alignItems: 'center', padding: 16 }}>
          <Spinner size="large" />
          <Text category="h6" style={{ marginTop: 16, textAlign: 'center' }}>
            {message}
          </Text>
          {subtitle ? (
            <Text appearance="hint" category="c1" style={{ marginTop: 8, textAlign: 'center' }}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </Card>
    </Modal>
  );
}
