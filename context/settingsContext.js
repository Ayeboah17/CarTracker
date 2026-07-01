import React, { createContext, useState, useEffect, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useColorScheme } from 'react-native';

export const SettingsContext = createContext({
  theme: 'system',
  setTheme: () => {},
  isDarkMode: false,
  currency: 'EUR',
  setCurrency: () => {},
  units: 'metric',
  setUnits: () => {},
});

export const useSettings = () => useContext(SettingsContext);

export const SettingsProvider = ({ children }) => {
  const systemColorScheme = useColorScheme();
  
  const [theme, setThemeState] = useState('system'); // 'light', 'dark', 'system'
  const [currency, setCurrencyState] = useState('EUR');
  const [units, setUnitsState] = useState('metric'); // 'metric' (km, L), 'imperial' (mi, gal)
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const storedTheme = await AsyncStorage.getItem('app_theme');
        const storedCurrency = await AsyncStorage.getItem('app_currency');
        const storedUnits = await AsyncStorage.getItem('app_units');

        if (storedTheme) setThemeState(storedTheme);
        if (storedCurrency) setCurrencyState(storedCurrency);
        if (storedUnits) setUnitsState(storedUnits);
      } catch (e) {
        console.error("Failed to load settings", e);
      } finally {
        setIsLoaded(true);
      }
    };
    loadSettings();
  }, []);

  const setTheme = async (newTheme) => {
    setThemeState(newTheme);
    await AsyncStorage.setItem('app_theme', newTheme);
  };

  const setCurrency = async (newCurrency) => {
    setCurrencyState(newCurrency);
    await AsyncStorage.setItem('app_currency', newCurrency);
  };

  const setUnits = async (newUnits) => {
    setUnitsState(newUnits);
    await AsyncStorage.setItem('app_units', newUnits);
  };

  const isDarkMode = theme === 'system' ? systemColorScheme === 'dark' : theme === 'dark';

  if (!isLoaded) return null; // Wait for settings to load before rendering the app

  return (
    <SettingsContext.Provider value={{
      theme,
      setTheme,
      isDarkMode,
      currency,
      setCurrency,
      units,
      setUnits
    }}>
      {children}
    </SettingsContext.Provider>
  );
};