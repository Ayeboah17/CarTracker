import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { Card, Layout, Modal, Spinner, Text } from '@ui-kitten/components';
import { X } from 'lucide-react-native';
import { FeatureTutorial } from '@/src/types/vehicle';

export default function TutorialModal({
  tutorialLoading,
  tutorialContent,
  styles,
  tutorialVisible,
  selectedFeature,
  theme,
  setTutorialVisible,
}: {
  navigation?: any;
  tutorialLoading: boolean;
  tutorialContent: FeatureTutorial | null;
  styles: { backdrop: object };
  tutorialVisible: boolean;
  selectedFeature: string;
  theme: Record<string, string>;
  setTutorialVisible: (visible: boolean) => void;
}) {
  return (
    <Modal
      visible={tutorialVisible}
      backdropStyle={styles.backdrop}
      onBackdropPress={() => setTutorialVisible(false)}
      style={{ width: '90%' }}
    >
      <Card disabled={true} style={{ borderRadius: 16 }}>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 12,
          }}
        >
          <Text category="h6" style={{ flex: 1 }}>
            {selectedFeature}
          </Text>
          <TouchableOpacity onPress={() => setTutorialVisible(false)}>
            <X size={22} color={theme['text-basic-color']} />
          </TouchableOpacity>
        </View>

        {tutorialLoading ? (
          <View style={{ alignItems: 'center', padding: 24 }}>
            <Spinner />
            <Text style={{ marginTop: 12 }}>Asking Gemini AI...</Text>
          </View>
        ) : tutorialContent ? (
          <View>
            <Text category="p1" style={{ marginBottom: 14 }}>
              {tutorialContent.description}
            </Text>
            <Text category="s1" style={{ marginBottom: 8 }}>
              How to use:
            </Text>
            {(tutorialContent.usage || []).map((step: string, idx: number) => (
              <View key={idx} style={{ flexDirection: 'row', marginBottom: 8 }}>
                <View
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: theme['color-success-500'],
                    marginTop: 8,
                    marginRight: 8,
                  }}
                />
                <Text category="p2" style={{ flex: 1 }}>
                  {step}
                </Text>
              </View>
            ))}
            {tutorialContent.troubleshooting ? (
              <Layout level="4" style={{ marginTop: 14, padding: 12, borderRadius: 8 }}>
                <Text category="s2" style={{ color: theme['color-warning-500'], marginBottom: 4 }}>
                  Troubleshooting
                </Text>
                <Text category="c1">{tutorialContent.troubleshooting}</Text>
              </Layout>
            ) : null}
          </View>
        ) : (
          <Text>Error loading guide.</Text>
        )}
      </Card>
    </Modal>
  );
}
