import React, { useState } from 'react';
import { ScrollView, View, StyleSheet, Alert, TouchableOpacity, Modal } from 'react-native';
import { Layout, Text, Button, Input, TopNavigation, TopNavigationAction, Divider, Spinner, useTheme, Card } from '@ui-kitten/components';

export default function LoadingModal({ visible, message }) {
  const theme = useTheme();
    return (
           <Modal visible={visible} backdropColor={'rgba(0,0,0,0.5)' } style={{ width: '80%', zIndex:1000 }}>
                <Card disabled={true}>
                  <View style={{ alignItems: 'center', padding: 16 }}>
                    <Spinner size='large'/>
                    <Text category="h6" style={{ marginTop: 16, textAlign: 'center' }}>{message}</Text>
                  </View>
                </Card>
              </Modal>
    )

}