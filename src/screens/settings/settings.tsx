import React from 'react';
import { ScrollView, View, StyleSheet, AppRegistry } from 'react-native';
import { Layout, Text, TopNavigation, TopNavigationAction, Divider, Radio, RadioGroup, useTheme } from '@ui-kitten/components';
import { ArrowLeft, Moon, Sun, Smartphone, Euro, DollarSign, PoundSterling, Coins, Ruler, Scale } from 'lucide-react-native';
import { useSettings } from '@/context/settingsContext';
import Constants from 'expo-constants'



const CURRENCIES = [
    { value: 'EUR', label: 'Euro (€)', icon: Euro },
    { value: 'USD', label: 'US Dollar ($)', icon: DollarSign },
    { value: 'GBP', label: 'British Pound (£)', icon: PoundSterling },
    { value: 'CZK', label: 'Czech Koruna (CZK)', icon: Coins }
];

const THEMES = [
    { value: 'system', label: 'System Default', icon: Smartphone },
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon }
];

const UNITS = [
    { value: 'metric', label: 'Metric (km, Liters)', icon: Ruler },
    { value: 'imperial', label: 'Imperial (miles, Gallons)', icon: Scale }
];

export default function SettingsScreen({ navigation }) {
    const { theme: appTheme, setTheme, currency, setCurrency, units, setUnits } = useSettings();
    const uiTheme = useTheme();

    const renderBackAction = () => (
        <TopNavigationAction icon={<ArrowLeft color={uiTheme['text-basic-color']} />} onPress={() => navigation.goBack()} />
    );

    return (
        <Layout style={styles.container} level="2">
            <TopNavigation 
                title="Settings" 
                alignment="center" 
                accessoryLeft={renderBackAction} 
                style={{ backgroundColor: 'transparent', marginTop:30 }}
            />
            <Divider />
            
            <ScrollView contentContainerStyle={styles.content}>
                
                {/* Theme Settings */}
                <Layout level="1" style={styles.sectionCard}>
                    <Text category="h6" style={styles.sectionTitle}>Appearance</Text>
                    <RadioGroup
                        selectedIndex={THEMES.findIndex(t => t.value === appTheme)}
                        onChange={index => setTheme(THEMES[index].value)}
                    >
                        {THEMES.map(t => (
                            <Radio key={t.value} style={styles.radioItem}>
                                <View style={styles.radioLabelRow}>
                                    <t.icon size={20} color={uiTheme['text-hint-color']} style={styles.radioIcon} />
                                    <Text>{t.label}</Text>
                                </View>
                            </Radio>
                        ))}
                    </RadioGroup>
                </Layout>

                {/* Currency Settings */}
                <Layout level="1" style={styles.sectionCard}>
                    <Text category="h6" style={styles.sectionTitle}>Currency</Text>
                    <RadioGroup
                        selectedIndex={CURRENCIES.findIndex(c => c.value === currency)}
                        onChange={index => setCurrency(CURRENCIES[index].value)}
                    >
                        {CURRENCIES.map(c => (
                            <Radio key={c.value} style={styles.radioItem}>
                                <View style={styles.radioLabelRow}>
                                    <c.icon size={20} color={uiTheme['text-hint-color']} style={styles.radioIcon} />
                                    <Text>{c.label}</Text>
                                </View>
                            </Radio>
                        ))}
                    </RadioGroup>
                </Layout>

                {/* Unit Settings */}
                <Layout level="1" style={styles.sectionCard}>
                    <Text category="h6" style={styles.sectionTitle}>Unit System</Text>
                    <RadioGroup
                        selectedIndex={UNITS.findIndex(u => u.value === units)}
                        onChange={index => setUnits(UNITS[index].value)}
                    >
                        {UNITS.map(u => (
                            <Radio key={u.value} style={styles.radioItem}>
                                <View style={styles.radioLabelRow}>
                                    <u.icon size={20} color={uiTheme['text-hint-color']} style={styles.radioIcon} />
                                    <Text>{u.label}</Text>
                                </View>
                            </Radio>
                        ))}
                    </RadioGroup>
                    <Text category="c1" appearance="hint" style={{ marginTop: 12 }}>
                        Note: Changing units currently affects labels. Existing logged numbers are not converted automatically.
                    </Text>
                </Layout>

                <Text category="c1" appearance="hint" style={styles.versionText}>App Version {Constants.expoConfig?.version}</Text>

            </ScrollView>
        </Layout>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    content: { padding: 20 },
    sectionCard: {
        padding: 20,
        borderRadius: 20,
        marginBottom: 20,
        shadowColor: "#000", 
        shadowOffset: { width: 0, height: 2 }, 
        shadowOpacity: 0.05, 
        shadowRadius: 5, 
        elevation: 2 
    },
    sectionTitle: { marginBottom: 16, fontWeight: '700' },
    radioItem: { marginVertical: 8 },
    radioLabelRow: { flexDirection: 'row', alignItems: 'center', marginLeft: 8 },
    radioIcon: { marginRight: 12 },
    versionText: { textAlign: 'center', marginTop: 20, marginBottom: 40 }
});