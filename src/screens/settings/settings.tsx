import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import {
  Button,
  Divider,
  Input,
  Layout,
  Radio,
  RadioGroup,
  Spinner,
  Text,
  Toggle,
  TopNavigation,
  TopNavigationAction,
  useTheme,
} from '@ui-kitten/components';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import {
  ArrowLeft,
  Bell,
  Coins,
  DollarSign,
  Download,
  Euro,
  Eye,
  EyeOff,
  Key,
  Moon,
  PoundSterling,
  Ruler,
  Scale,
  Smartphone,
  Sparkles,
  Sun,
  Upload,
} from 'lucide-react-native';
import { useSettings } from '@/context/settingsContext';
import { useVehicles } from '@/context/vehicleContext';
import { testGeminiConnection } from '@/src/AI/callGemini';
import {
  exportFullGarageBackup,
  pickAndParseGarageBackup,
} from '@/src/services/backupService';
import { CurrencyCode, ThemePreference, UnitSystem } from '@/src/types/vehicle';

const CURRENCIES: Array<{ value: CurrencyCode; label: string; icon: typeof Euro }> = [
  { value: 'EUR', label: 'Euro (€)', icon: Euro },
  { value: 'USD', label: 'US Dollar ($)', icon: DollarSign },
  { value: 'GBP', label: 'British Pound (£)', icon: PoundSterling },
  { value: 'CZK', label: 'Czech Koruna (Kč)', icon: Coins },
];

const THEMES: Array<{ value: ThemePreference; label: string; icon: typeof Sun }> = [
  { value: 'system', label: 'System Default', icon: Smartphone },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
];

const UNITS: Array<{ value: UnitSystem; label: string; icon: typeof Ruler }> = [
  { value: 'metric', label: 'Metric (km, L, L/100km, °C, bar)', icon: Ruler },
  { value: 'imperial', label: 'Imperial (mi, gal, mpg, °F, psi)', icon: Scale },
];

const MODEL_TIERS: Array<{ value: 'balanced' | 'fast'; label: string }> = [
  { value: 'balanced', label: 'Balanced — Gemini 4 Hydrogen (best diagnostics & vision)' },
  { value: 'fast', label: 'Fast — Gemini 3.5 Flash-Lite (lowest latency & cost)' },
];

export default function SettingsScreen({ navigation }: { navigation: any }) {
  const {
    theme: appTheme,
    setTheme,
    currency,
    setCurrency,
    units,
    setUnits,
    notificationsEnabled,
    setNotificationsEnabled,
    aiConfig,
    setAiConfig,
    hasCustomApiKey,
    getStoredApiKey,
    setStoredApiKey,
    restoreSettings,
  } = useSettings();
  const { vehicles, replaceAllVehicles } = useVehicles();
  const uiTheme = useTheme();
  const insets = useSafeAreaInsets();

  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [proxyUrlInput, setProxyUrlInput] = useState(aiConfig.proxyUrl || '');
  const [testingAi, setTestingAi] = useState(false);
  const [includeMediaInBackup, setIncludeMediaInBackup] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);

  useEffect(() => {
    getStoredApiKey().then((k) => {
      if (k) setApiKeyInput(k);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveAiConfig = async () => {
    const cleanedKey = apiKeyInput.replace(/\s+/g, '');
    const cleanedProxy = proxyUrlInput.trim();
    setApiKeyInput(cleanedKey);
    setProxyUrlInput(cleanedProxy);
    await setStoredApiKey(cleanedKey);
    await setAiConfig({ proxyUrl: cleanedProxy });
    Alert.alert(
      'Saved',
      cleanedProxy
        ? 'Custom proxy URL saved.'
        : cleanedKey
          ? 'Your Gemini API key has been saved securely on this device.'
          : 'Cleared custom API key.',
    );
  };

  const handleClearApiKey = async () => {
    setApiKeyInput('');
    await setStoredApiKey('');
    Alert.alert('Cleared', 'Stored Gemini API key removed.');
  };

  const handleTestAi = async () => {
    setTestingAi(true);
    const cleanedKey = apiKeyInput.replace(/\s+/g, '');
    const cleanedProxy = proxyUrlInput.trim();
    setApiKeyInput(cleanedKey);
    setProxyUrlInput(cleanedProxy);
    await setStoredApiKey(cleanedKey);
    await setAiConfig({ proxyUrl: cleanedProxy });
    const result = await testGeminiConnection();
    setTestingAi(false);
    Alert.alert(result.ok ? 'Gemini Connected' : 'Connection Failed', result.message);
  };

  const handleExportGarage = async () => {
    setBackupBusy(true);
    try {
      await exportFullGarageBackup({
        vehicles,
        settings: {
          theme: appTheme,
          currency,
          units,
          notificationsEnabled,
        },
        includeMedia: includeMediaInBackup,
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Export failed.';
      Alert.alert('Backup Failed', msg);
    } finally {
      setBackupBusy(false);
    }
  };

  const handleRestoreGarage = async () => {
    setBackupBusy(true);
    try {
      const backup = await pickAndParseGarageBackup();
      if (!backup) {
        setBackupBusy(false);
        return;
      }
      Alert.alert(
        'Restore Garage Backup',
        `Found ${backup.vehicles.length} vehicle(s) exported on ${backup.exportedAt.slice(0, 10)}. Replace current garage data?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Restore',
            style: 'destructive',
            onPress: async () => {
              replaceAllVehicles(backup.vehicles);
              if (backup.settings) {
                await restoreSettings(backup.settings);
              }
              Alert.alert('Restored', `Restored ${backup.vehicles.length} vehicle(s) successfully.`);
            },
          },
        ],
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Could not parse backup file.';
      Alert.alert('Restore Failed', msg);
    } finally {
      setBackupBusy(false);
    }
  };

  const renderBackAction = () => (
    <TopNavigationAction
      icon={<ArrowLeft color={uiTheme['text-basic-color']} />}
      onPress={() => navigation.goBack()}
    />
  );

  const hasEnvKey = Boolean(process.env.EXPO_PUBLIC_API_KEY);

  return (
    <Layout style={styles.container} level="2">
      <TopNavigation
        title="Settings"
        alignment="center"
        accessoryLeft={renderBackAction}
        style={{ backgroundColor: 'transparent', paddingTop: Math.max(insets.top, 12) }}
      />
      <Divider />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Appearance */}
        <Layout level="1" style={styles.sectionCard}>
          <Text category="h6" style={styles.sectionTitle}>
            Appearance
          </Text>
          <RadioGroup
            selectedIndex={Math.max(
              THEMES.findIndex((t) => t.value === appTheme),
              0,
            )}
            onChange={(index) => setTheme(THEMES[index].value)}
          >
            {THEMES.map((t) => (
              <Radio key={t.value} style={styles.radioItem}>
                {() => (
                  <View style={styles.radioLabelRow}>
                    <t.icon
                      size={20}
                      color={uiTheme['text-hint-color']}
                      style={styles.radioIcon}
                    />
                    <Text>{t.label}</Text>
                  </View>
                )}
              </Radio>
            ))}
          </RadioGroup>
        </Layout>

        {/* Currency */}
        <Layout level="1" style={styles.sectionCard}>
          <Text category="h6" style={styles.sectionTitle}>
            Currency
          </Text>
          <RadioGroup
            selectedIndex={Math.max(
              CURRENCIES.findIndex((c) => c.value === currency),
              0,
            )}
            onChange={(index) => setCurrency(CURRENCIES[index].value)}
          >
            {CURRENCIES.map((c) => (
              <Radio key={c.value} style={styles.radioItem}>
                {() => (
                  <View style={styles.radioLabelRow}>
                    <c.icon
                      size={20}
                      color={uiTheme['text-hint-color']}
                      style={styles.radioIcon}
                    />
                    <Text>{c.label}</Text>
                  </View>
                )}
              </Radio>
            ))}
          </RadioGroup>
        </Layout>

        {/* Unit System */}
        <Layout level="1" style={styles.sectionCard}>
          <Text category="h6" style={styles.sectionTitle}>
            Unit System
          </Text>
          <RadioGroup
            selectedIndex={Math.max(
              UNITS.findIndex((u) => u.value === units),
              0,
            )}
            onChange={(index) => setUnits(UNITS[index].value)}
          >
            {UNITS.map((u) => (
              <Radio key={u.value} style={styles.radioItem}>
                {() => (
                  <View style={styles.radioLabelRow}>
                    <u.icon
                      size={20}
                      color={uiTheme['text-hint-color']}
                      style={styles.radioIcon}
                    />
                    <Text style={{ flex: 1 }}>{u.label}</Text>
                  </View>
                )}
              </Radio>
            ))}
          </RadioGroup>
          <Text category="c1" appearance="hint" style={{ marginTop: 10 }}>
            All distances, volumes, fuel efficiency, and OBD readings are stored in canonical
            metric units and converted automatically when you switch.
          </Text>
        </Layout>

        {/* Maintenance & Document Reminders */}
        <Layout level="1" style={styles.sectionCard}>
          <View style={styles.rowBetween}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 12 }}>
              <Bell size={20} color={uiTheme['color-primary-500']} style={{ marginRight: 10 }} />
              <View style={{ flex: 1 }}>
                <Text category="h6" style={{ fontWeight: '700' }}>
                  Maintenance Reminders
                </Text>
                <Text category="c1" appearance="hint" style={{ marginTop: 2 }}>
                  Local alerts 30 days, 7 days, and day-of for time-based services, insurance,
                  MOT/inspection, and registration renewals.
                </Text>
              </View>
            </View>
            <Toggle
              checked={notificationsEnabled}
              onChange={(checked) => setNotificationsEnabled(checked)}
            />
          </View>
        </Layout>

        {/* Gemini AI Configuration */}
        <Layout level="1" style={styles.sectionCard}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
            <Sparkles size={20} color={uiTheme['color-primary-500']} style={{ marginRight: 8 }} />
            <Text category="h6" style={{ fontWeight: '700' }}>
              Gemini AI Configuration
            </Text>
          </View>

          <Text category="c1" appearance="hint" style={{ marginBottom: 14 }}>
            {aiConfig.proxyUrl
              ? 'Active mode: Custom Proxy URL'
              : hasCustomApiKey
                ? 'Active mode: Personal API Key (stored in SecureStore)'
                : hasEnvKey
                  ? 'Active mode: Local Dev Environment Key'
                  : 'No API key or proxy configured yet.'}
          </Text>

          <Input
            label="Gemini API Key (Google AI Studio — Stored Securely)"
            placeholder="Paste your real Gemini API key (AIza...)"
            value={apiKeyInput}
            onChangeText={setApiKeyInput}
            secureTextEntry={!showApiKey}
            autoCapitalize="none"
            autoCorrect={false}
            accessoryLeft={<Key size={16} color={uiTheme['text-hint-color']} />}
            accessoryRight={() => (
              <TouchableOpacity onPress={() => setShowApiKey((v) => !v)} style={{ padding: 4 }}>
                {showApiKey ? (
                  <EyeOff size={18} color={uiTheme['text-hint-color']} />
                ) : (
                  <Eye size={18} color={uiTheme['text-hint-color']} />
                )}
              </TouchableOpacity>
            )}
            style={{ marginBottom: 12 }}
          />
          {hasCustomApiKey ? (
            <Button
              size="tiny"
              appearance="ghost"
              status="danger"
              onPress={handleClearApiKey}
              style={{ alignSelf: 'flex-end', marginTop: -8, marginBottom: 8 }}
            >
              Remove Saved Key
            </Button>
          ) : null}

          <Input
            label="Optional Backend Proxy URL (Overrides API Key)"
            placeholder="https://your-worker.example.com/gemini"
            value={proxyUrlInput}
            onChangeText={setProxyUrlInput}
            autoCapitalize="none"
            keyboardType="url"
            style={{ marginBottom: 16 }}
          />

          <Text category="label" appearance="hint" style={{ marginBottom: 6 }}>
            Default AI Model
          </Text>
          <RadioGroup
            selectedIndex={MODEL_TIERS.findIndex((m) => m.value === aiConfig.modelTier)}
            onChange={(index) => setAiConfig({ modelTier: MODEL_TIERS[index].value })}
          >
            {MODEL_TIERS.map((m) => (
              <Radio key={m.value} style={{ marginVertical: 4 }}>
                {m.label}
              </Radio>
            ))}
          </RadioGroup>

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
            <Button style={{ flex: 1 }} size="small" onPress={handleSaveAiConfig}>
              Save AI Settings
            </Button>
            <Button
              style={{ flex: 1 }}
              size="small"
              appearance="outline"
              disabled={testingAi}
              accessoryLeft={testingAi ? () => <Spinner size="tiny" /> : undefined}
              onPress={handleTestAi}
            >
              {testingAi ? 'Testing...' : 'Test Connection'}
            </Button>
          </View>
        </Layout>

        {/* Full Garage Backup & Restore */}
        <Layout level="1" style={styles.sectionCard}>
          <Text category="h6" style={styles.sectionTitle}>
            Full Garage Backup & Restore
          </Text>
          <Text category="c1" appearance="hint" style={{ marginBottom: 14 }}>
            Export all {vehicles.length} vehicle(s), service & fuel logs, OBD sessions, and app
            settings into a single JSON backup.
          </Text>

          <View style={[styles.rowBetween, { marginBottom: 16 }]}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text category="s2">Include Vehicle & Receipt Photos</Text>
              <Text category="c2" appearance="hint">
                Embeds local images as base64 for device-to-device migration (larger file).
              </Text>
            </View>
            <Toggle
              checked={includeMediaInBackup}
              onChange={(checked) => setIncludeMediaInBackup(checked)}
            />
          </View>

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button
              style={{ flex: 1 }}
              size="small"
              disabled={backupBusy}
              accessoryLeft={<Download size={16} color="white" />}
              onPress={handleExportGarage}
            >
              Export Garage
            </Button>
            <Button
              style={{ flex: 1 }}
              size="small"
              appearance="outline"
              disabled={backupBusy}
              accessoryLeft={<Upload size={16} color={uiTheme['color-primary-500']} />}
              onPress={handleRestoreGarage}
            >
              Restore Backup
            </Button>
          </View>
        </Layout>

        <Text category="c1" appearance="hint" style={styles.versionText}>
          CarTracker v{Constants.expoConfig?.version || '2.0.0'}
        </Text>
      </ScrollView>
    </Layout>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 20, paddingBottom: 48 },
  sectionCard: {
    padding: 20,
    borderRadius: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  sectionTitle: { marginBottom: 14, fontWeight: '700' },
  radioItem: { marginVertical: 6 },
  radioLabelRow: { flexDirection: 'row', alignItems: 'center', marginLeft: 8, flex: 1 },
  radioIcon: { marginRight: 12 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  versionText: { textAlign: 'center', marginTop: 8, marginBottom: 32 },
});
