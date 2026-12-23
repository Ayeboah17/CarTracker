import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Layout, Text, useTheme } from '@ui-kitten/components';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Activity,
  Car,
  CheckCircle2,
  ChevronRight,
  Cpu,
  DownloadCloud,
  Sparkles,
} from 'lucide-react-native';

const SLIDES = [
  {
    id: 1,
    title: 'Your Digital Garage',
    description:
      "Keep all your vehicles' VIN, license plates, glovebox specs, and history in one place with automatic unit conversion.",
    icon: Car,
    bgColor: '#E3F2FD',
    iconColor: '#2196F3',
    highlights: ['VIN decoder & license plates', 'Glovebox specs & renewal alerts', 'Metric & Imperial conversion'],
  },
  {
    id: 2,
    title: 'OBD-II Diagnostics',
    description:
      'Connect via USB OTG (vLinker FS), Bluetooth Classic, or BLE to read/clear DTCs, scan vehicle modules, and log live fuel usage.',
    icon: Cpu,
    bgColor: '#EDE7F6',
    iconColor: '#673AB7',
    highlights: ['Ford HS-CAN / MS-CAN support', 'Live trip fuel & PID logging', 'Export telemetry to CSV'],
  },
  {
    id: 3,
    title: 'Track Maintenance & Fuel',
    description:
      'Log services with receipts, track full/partial fill-ups with efficiency charts, and get local reminders before renewals are due.',
    icon: Activity,
    bgColor: '#E8F5E9',
    iconColor: '#4CAF50',
    highlights: ['Proactive reminder alerts', 'Fuel & spending charts', 'Receipt photo attachments'],
  },
  {
    id: 4,
    title: 'Multimodal AI Mechanic',
    description:
      'Ask Gemini about symptoms, active OBD fault codes, or snap a photo of a dashboard warning light for instant guidance.',
    icon: Sparkles,
    bgColor: '#F3E5F5',
    iconColor: '#9C27B0',
    highlights: ['Photo & OBD-aware diagnosis', 'Custom DIY repair guides', 'BYOK or custom proxy support'],
  },
  {
    id: 5,
    title: 'You Own Your Data',
    description:
      'Everything stays locally on your device. Export full garage backups (with optional photos) or CSV spreadsheets anytime.',
    icon: DownloadCloud,
    bgColor: '#E0F2F1',
    iconColor: '#009688',
    highlights: ['100% Local storage', 'Full Garage JSON Backup', 'CSV export for logs & OBD'],
  },
];

export default function OnboardingScreen({ navigation }: { navigation: any }) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const theme = useTheme();

  const handleNext = async () => {
    if (currentSlide < SLIDES.length - 1) {
      setCurrentSlide(currentSlide + 1);
    } else {
      await AsyncStorage.setItem('has_seen_onboarding', 'true');
      navigation.replace('Garage');
    }
  };

  const handleSkip = async () => {
    await AsyncStorage.setItem('has_seen_onboarding', 'true');
    navigation.replace('Garage');
  };

  const slide = SLIDES[currentSlide];
  const Icon = slide.icon;

  return (
    <Layout style={styles.container} level="1">
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          {currentSlide < SLIDES.length - 1 ? (
            <Button appearance="ghost" status="basic" size="small" onPress={handleSkip}>
              Skip
            </Button>
          ) : (
            <View />
          )}
        </View>

        <View style={styles.content}>
          <View style={[styles.iconContainer, { backgroundColor: slide.bgColor }]}>
            <Icon size={76} color={slide.iconColor} />
          </View>

          <Text category="h2" style={styles.title}>
            {slide.title}
          </Text>

          <Text category="p1" appearance="hint" style={styles.description}>
            {slide.description}
          </Text>

          <View style={styles.highlightsContainer}>
            {slide.highlights.map((highlight, index) => (
              <View key={index} style={styles.highlightRow}>
                <CheckCircle2 size={16} color={slide.iconColor} style={styles.highlightIcon} />
                <Text category="s2" style={{ color: theme['text-basic-color'] }}>
                  {highlight}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.footer}>
          <View style={styles.dotsContainer}>
            {SLIDES.map((_, index) => (
              <View
                key={index}
                style={[
                  styles.dot,
                  {
                    backgroundColor:
                      currentSlide === index
                        ? theme['color-primary-500']
                        : theme['color-basic-300'],
                    width: currentSlide === index ? 24 : 8,
                  },
                ]}
              />
            ))}
          </View>

          <Button
            onPress={handleNext}
            size="large"
            style={styles.nextButton}
            accessoryRight={
              currentSlide < SLIDES.length - 1
                ? () => <ChevronRight color="white" size={20} />
                : undefined
            }
          >
            {currentSlide === SLIDES.length - 1 ? 'Get Started' : 'Next'}
          </Button>
        </View>
      </SafeAreaView>
    </Layout>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1, justifyContent: 'space-between' },
  header: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 20,
    paddingTop: 12,
    height: 56,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  iconContainer: {
    width: 136,
    height: 136,
    borderRadius: 68,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
  },
  title: { textAlign: 'center', marginBottom: 14, fontWeight: '800' },
  description: { textAlign: 'center', lineHeight: 23, marginBottom: 28 },
  highlightsContainer: { width: '100%', gap: 10 },
  highlightRow: { flexDirection: 'row', alignItems: 'center' },
  highlightIcon: { marginRight: 10 },
  footer: { paddingHorizontal: 24, paddingBottom: 28 },
  dotsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 20,
    gap: 8,
  },
  dot: { height: 8, borderRadius: 4 },
  nextButton: { borderRadius: 14 },
});
