import React, { useState } from 'react';
import { View, StyleSheet, Dimensions, SafeAreaView } from 'react-native';
import { Layout, Text, Button, useTheme } from '@ui-kitten/components';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Car, Wrench, Sparkles, ChevronRight, Activity, BookOpen, DownloadCloud, CheckCircle2 } from 'lucide-react-native';

const { width } = Dimensions.get('window');

const SLIDES = [
  {
    id: 1,
    title: 'Your Digital Garage',
    description: 'Keep all your vehicles\' data, specs, and history securely in one place. Switch between cars effortlessly and customize settings to your region.',
    icon: Car,
    bgColor: '#E3F2FD',
    iconColor: '#2196F3',
    highlights: ['Manage multiple vehicles', 'Auto-fill specs via AI', 'Customizable units & currency']
  },
  {
    id: 2,
    title: 'Track Maintenance & Fuel',
    description: 'Never miss an oil change again. Log service records, track fuel efficiency, and monitor upcoming service intervals based on time and mileage.',
    icon: Activity,
    bgColor: '#E8F5E9',
    iconColor: '#4CAF50',
    highlights: ['Time & mileage intervals', 'Cost breakdown charts', 'Fuel economy tracking']
  },
  {
    id: 3,
    title: 'Meet Your AI Mechanic',
    description: 'Describe symptoms to our AI assistant to diagnose issues instantly. The app automatically scans for known faults specific to your exact car model and year.',
    icon: Sparkles,
    bgColor: '#F3E5F5',
    iconColor: '#9C27B0',
    highlights: ['Context-aware chat', 'Automatic fault scanning', 'Instant repair advice']
  },
  {
    id: 4,
    title: 'Custom DIY Guides',
    description: 'Want to fix it yourself? Generate step-by-step repair manuals complete with required tools and parts. You can even edit steps or attach PDFs.',
    icon: BookOpen,
    bgColor: '#FFF8E1',
    iconColor: '#FFC107',
    highlights: ['Step-by-step instructions', 'Tools & parts lists', 'Attach external PDFs']
  },
  {
    id: 5,
    title: 'You Own Your Data',
    description: 'Your garage data stays on your device for complete privacy. Easily backup or transfer your records using our simple JSON import and export tools.',
    icon: DownloadCloud,
    bgColor: '#E0F2F1',
    iconColor: '#009688',
    highlights: ['100% Local storage', 'JSON Import / Export', 'No mandatory cloud sync']
  }
];

export default function OnboardingScreen({ navigation }) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const theme = useTheme();

  const handleNext = async () => {
    if (currentSlide < SLIDES.length - 1) {
      setCurrentSlide(currentSlide + 1);
    } else {
      // Mark onboarding as complete and navigate to the main app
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
        
        {/* Top Header - Skip Button */}
        <View style={styles.header}>
          {currentSlide < SLIDES.length - 1 ? (
            <Button appearance="ghost" status="basic" size="small" onPress={handleSkip}>
              Skip
            </Button>
          ) : (
            <View /> // Empty placeholder for alignment
          )}
        </View>

        {/* Slide Content */}
        <View style={styles.content}>
          <View style={[styles.iconContainer, { backgroundColor: slide.bgColor }]}>
            <Icon size={80} color={slide.iconColor} />
          </View>
          
          <Text category="h2" style={styles.title}>
            {slide.title}
          </Text>
          
          <Text category="p1" appearance="hint" style={styles.description}>
            {slide.description}
          </Text>

          {/* Feature Highlights */}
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

        {/* Bottom Footer - Dots & Next Button */}
        <View style={styles.footer}>
          <View style={styles.dotsContainer}>
            {SLIDES.map((_, index) => (
              <View 
                key={index} 
                style={[
                  styles.dot, 
                  { 
                    backgroundColor: currentSlide === index ? theme['color-primary-500'] : theme['color-basic-300'],
                    width: currentSlide === index ? 24 : 8 
                  }
                ]} 
              />
            ))}
          </View>

          <Button 
            onPress={handleNext} 
            size="large" 
            style={styles.nextButton}
            accessoryRight={currentSlide < SLIDES.length - 1 ? <ChevronRight color="white" /> : null}
          >
            {currentSlide === SLIDES.length - 1 ? "Get Started" : "Next"}
          </Button>
        </View>

      </SafeAreaView>
    </Layout>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    justifyContent: 'space-between',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 20,
    paddingTop: 20,
    height: 60,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  iconContainer: {
    width: 140,
    height: 140,
    borderRadius: 70,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
  },
  title: {
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 16,
  },
  description: {
    textAlign: 'center',
    fontSize: 15,
    lineHeight: 24,
    marginBottom: 32,
  },
  highlightsContainer: {
    width: '100%',
    backgroundColor: 'rgba(143, 155, 179, 0.08)',
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  highlightIcon: {
    marginRight: 12,
  },
  footer: {
    paddingHorizontal: 32,
    paddingBottom: 40,
    alignItems: 'center',
  },
  dotsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
  },
  dot: {
    height: 8,
    borderRadius: 4,
    marginHorizontal: 4,
  },
  nextButton: {
    width: '100%',
    borderRadius: 12,
  }
});