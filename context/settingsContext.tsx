import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform, useColorScheme } from 'react-native';
import {
  AiConfig,
  CurrencyCode,
  ThemePreference,
  UnitSystem,
} from '@/src/types/vehicle';
import {
  formatCurrency,
  getCurrencySymbol,
  getUnitLabels,
} from '@/src/utils/units';

const SECURE_GEMINI_KEY = 'cartracker_gemini_api_key';
const ASYNC_GEMINI_KEY_WEB = 'cartracker_gemini_api_key_web';

export interface SettingsContextValue {
  theme: ThemePreference;
  setTheme: (newTheme: ThemePreference) => Promise<void>;
  isDarkMode: boolean;
  currency: CurrencyCode;
  setCurrency: (newCurrency: CurrencyCode) => Promise<void>;
  currencySymbol: string;
  formatMoney: (amount: number, decimals?: number) => string;
  units: UnitSystem;
  setUnits: (newUnits: UnitSystem) => Promise<void>;
  distUnit: string;
  volUnit: string;
  effUnit: string;
  speedUnit: string;
  tempUnit: string;
  pressureUnit: string;
  notificationsEnabled: boolean;
  setNotificationsEnabled: (enabled: boolean) => Promise<void>;
  aiConfig: AiConfig;
  setAiConfig: (updates: Partial<AiConfig>) => Promise<void>;
  hasCustomApiKey: boolean;
  getStoredApiKey: () => Promise<string | null>;
  setStoredApiKey: (key: string) => Promise<void>;
  restoreSettings: (settings: {
    theme?: ThemePreference;
    currency?: CurrencyCode;
    units?: UnitSystem;
    notificationsEnabled?: boolean;
  }) => Promise<void>;
}

const DEFAULT_AI_CONFIG: AiConfig = {
  proxyUrl: '',
  modelTier: 'balanced',
};

export const SettingsContext = createContext<SettingsContextValue>({
  theme: 'system',
  setTheme: async () => {},
  isDarkMode: false,
  currency: 'EUR',
  setCurrency: async () => {},
  currencySymbol: '€',
  formatMoney: (amount) => `€${amount}`,
  units: 'metric',
  setUnits: async () => {},
  distUnit: 'km',
  volUnit: 'L',
  effUnit: 'L/100km',
  speedUnit: 'km/h',
  tempUnit: '°C',
  pressureUnit: 'bar',
  notificationsEnabled: true,
  setNotificationsEnabled: async () => {},
  aiConfig: DEFAULT_AI_CONFIG,
  setAiConfig: async () => {},
  hasCustomApiKey: false,
  getStoredApiKey: async () => null,
  setStoredApiKey: async () => {},
  restoreSettings: async () => {},
});

export const useSettings = (): SettingsContextValue => useContext(SettingsContext);

async function readSecureApiKey(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      return await AsyncStorage.getItem(ASYNC_GEMINI_KEY_WEB);
    }
    return await SecureStore.getItemAsync(SECURE_GEMINI_KEY);
  } catch {
    return null;
  }
}

async function writeSecureApiKey(key: string): Promise<void> {
  const trimmed = key.trim();
  if (Platform.OS === 'web') {
    if (!trimmed) {
      await AsyncStorage.removeItem(ASYNC_GEMINI_KEY_WEB);
    } else {
      await AsyncStorage.setItem(ASYNC_GEMINI_KEY_WEB, trimmed);
    }
    return;
  }
  if (!trimmed) {
    await SecureStore.deleteItemAsync(SECURE_GEMINI_KEY);
  } else {
    await SecureStore.setItemAsync(SECURE_GEMINI_KEY, trimmed);
  }
}

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemColorScheme = useColorScheme();

  const [theme, setThemeState] = useState<ThemePreference>('system');
  const [currency, setCurrencyState] = useState<CurrencyCode>('EUR');
  const [units, setUnitsState] = useState<UnitSystem>('metric');
  const [notificationsEnabled, setNotificationsEnabledState] = useState<boolean>(true);
  const [aiConfig, setAiConfigState] = useState<AiConfig>(DEFAULT_AI_CONFIG);
  const [hasCustomApiKey, setHasCustomApiKey] = useState<boolean>(false);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const [
          storedTheme,
          storedCurrency,
          storedUnits,
          storedNotifications,
          storedAiConfig,
          storedKey,
        ] = await Promise.all([
          AsyncStorage.getItem('app_theme'),
          AsyncStorage.getItem('app_currency'),
          AsyncStorage.getItem('app_units'),
          AsyncStorage.getItem('app_notifications_enabled'),
          AsyncStorage.getItem('app_ai_config'),
          readSecureApiKey(),
        ]);

        if (storedTheme === 'light' || storedTheme === 'dark' || storedTheme === 'system') {
          setThemeState(storedTheme);
        }
        if (
          storedCurrency === 'EUR' ||
          storedCurrency === 'USD' ||
          storedCurrency === 'GBP' ||
          storedCurrency === 'CZK'
        ) {
          setCurrencyState(storedCurrency);
        }
        if (storedUnits === 'metric' || storedUnits === 'imperial') {
          setUnitsState(storedUnits);
        }
        if (storedNotifications !== null) {
          setNotificationsEnabledState(storedNotifications === 'true');
        }
        if (storedAiConfig) {
          try {
            const parsed = JSON.parse(storedAiConfig) as Partial<AiConfig>;
            setAiConfigState({
              proxyUrl: typeof parsed.proxyUrl === 'string' ? parsed.proxyUrl : '',
              modelTier: parsed.modelTier === 'fast' ? 'fast' : 'balanced',
            });
          } catch {
            // Ignore malformed AI config
          }
        }
        setHasCustomApiKey(Boolean(storedKey && storedKey.trim().length > 0));
      } catch (e) {
        console.error('Failed to load settings', e);
      } finally {
        setIsLoaded(true);
      }
    };
    loadSettings();
  }, []);

  const setTheme = async (newTheme: ThemePreference) => {
    setThemeState(newTheme);
    await AsyncStorage.setItem('app_theme', newTheme);
  };

  const setCurrency = async (newCurrency: CurrencyCode) => {
    setCurrencyState(newCurrency);
    await AsyncStorage.setItem('app_currency', newCurrency);
  };

  const setUnits = async (newUnits: UnitSystem) => {
    setUnitsState(newUnits);
    await AsyncStorage.setItem('app_units', newUnits);
  };

  const setNotificationsEnabled = async (enabled: boolean) => {
    setNotificationsEnabledState(enabled);
    await AsyncStorage.setItem('app_notifications_enabled', String(enabled));
  };

  const setAiConfig = async (updates: Partial<AiConfig>) => {
    const next: AiConfig = {
      ...aiConfig,
      ...updates,
    };
    setAiConfigState(next);
    await AsyncStorage.setItem('app_ai_config', JSON.stringify(next));
  };

  const getStoredApiKey = async (): Promise<string | null> => {
    return readSecureApiKey();
  };

  const setStoredApiKey = async (key: string): Promise<void> => {
    await writeSecureApiKey(key);
    setHasCustomApiKey(Boolean(key.trim().length > 0));
  };

  const restoreSettings = async (settings: {
    theme?: ThemePreference;
    currency?: CurrencyCode;
    units?: UnitSystem;
    notificationsEnabled?: boolean;
  }) => {
    if (settings.theme) await setTheme(settings.theme);
    if (settings.currency) await setCurrency(settings.currency);
    if (settings.units) await setUnits(settings.units);
    if (typeof settings.notificationsEnabled === 'boolean') {
      await setNotificationsEnabled(settings.notificationsEnabled);
    }
  };

  const isDarkMode = theme === 'system' ? systemColorScheme === 'dark' : theme === 'dark';
  const currencySymbol = getCurrencySymbol(currency);
  const unitLabels = useMemo(() => getUnitLabels(units), [units]);

  const value = useMemo<SettingsContextValue>(
    () => ({
      theme,
      setTheme,
      isDarkMode,
      currency,
      setCurrency,
      currencySymbol,
      formatMoney: (amount: number, decimals = 0) => formatCurrency(amount, currency, decimals),
      units,
      setUnits,
      ...unitLabels,
      notificationsEnabled,
      setNotificationsEnabled,
      aiConfig,
      setAiConfig,
      hasCustomApiKey,
      getStoredApiKey,
      setStoredApiKey,
      restoreSettings,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [theme, isDarkMode, currency, currencySymbol, units, unitLabels, notificationsEnabled, aiConfig, hasCustomApiKey],
  );

  if (!isLoaded) return null;

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
};
