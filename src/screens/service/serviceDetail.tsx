import { useSettings } from "@/context/settingsContext";
import { useVehicles } from "@/context/vehicleContext";
import {
    Button,
    Layout,
    Text,
    TopNavigation,
    TopNavigationAction,
    useTheme
} from "@ui-kitten/components";
import {
    ArrowLeft,
    Calendar,
    Coins,
    DollarSign,
    Euro,
    FileText,
    Gauge,
    PoundSterling,
    Trash2,
    Wrench,
} from "lucide-react-native";
import React from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";

export default function ServiceDetailScreen({ route, navigation }) {
  const { vehicleId, logId } = route.params;
  const { vehicles, deleteServiceLog } = useVehicles();
  const { currency, units } = useSettings();
  const theme = useTheme();

  const vehicle = vehicles.find((v) => v.id === vehicleId);
  const log = vehicle?.logs?.find((l) => l.id === logId);

  if (!vehicle || !log) return null;

  const currencySymbol =
    currency === "USD"
      ? "$"
      : currency === "GBP"
        ? "£"
        : currency === "CZK"
          ? "Kč"
          : "€";
  const distUnit = units === "imperial" ? "mi" : "km";
  const CurrencyIcon =
    currency === "USD"
      ? DollarSign
      : currency === "GBP"
        ? PoundSterling
        : currency === "CZK"
          ? Coins
          : Euro;

  const handleDelete = () => {
    Alert.alert("Delete Record", "This action cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          deleteServiceLog(vehicleId, logId);
          navigation.goBack();
        },
      },
    ]);
  };

  const renderBackAction = () => (
    <TopNavigationAction
      icon={<ArrowLeft color={theme["text-basic-color"]} />}
      onPress={() => navigation.goBack()}
    />
  );

  return (
    <Layout style={styles.container} level="2">
      <TopNavigation
        alignment="center"
        accessoryLeft={renderBackAction}
        style={{ backgroundColor: "transparent" }}
      />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Header Card */}
        <View style={styles.headerContainer}>
          <View
            style={[
              styles.iconCircle,
              { backgroundColor: theme["color-success-100"] },
            ]}
          >
            <Wrench size={32} color={theme["color-success-600"]} />
          </View>
          <Text category="h4" style={styles.title}>
            {log.type}
          </Text>
          <View style={styles.dateChip}>
            <Calendar size={14} color={theme["text-hint-color"]} />
            <Text category="c1" appearance="hint" style={{ marginLeft: 6 }}>
              {new Date(log.date).toLocaleDateString(undefined, {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </Text>
          </View>
        </View>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <Layout level="1" style={styles.statCard}>
            <View
              style={[
                styles.statIcon,
                { backgroundColor: theme["color-primary-100"] },
              ]}
            >
              <Gauge size={20} color={theme["color-primary-600"]} />
            </View>
            <View>
              <Text category="c2" appearance="hint">
                Mileage
              </Text>
              <Text category="h6">
                {log.mileage.toLocaleString()}{" "}
                <Text category="c1">{distUnit}</Text>
              </Text>
            </View>
          </Layout>

          <Layout level="1" style={styles.statCard}>
            <View
              style={[
                styles.statIcon,
                { backgroundColor: theme["color-warning-100"] },
              ]}
            >
              <CurrencyIcon size={20} color={theme["color-warning-600"]} />
            </View>
            <View>
              <Text category="c2" appearance="hint">
                Cost
              </Text>
              <Text category="h6">
                {currencySymbol}
                {log.cost}
              </Text>
            </View>
          </Layout>
        </View>

        {/* Notes Section */}
        <Layout level="1" style={styles.notesCard}>
          <View style={styles.sectionHeader}>
            <FileText size={18} color={theme["text-hint-color"]} />
            <Text
              category="s1"
              style={{ marginLeft: 8, color: theme["text-hint-color"] }}
            >
              Service Notes
            </Text>
          </View>
          <Text category="p1" style={styles.notesText}>
            {log.notes || "No additional notes provided for this service."}
          </Text>
        </Layout>

        <Button
          appearance="ghost"
          status="danger"
          accessoryLeft={<Trash2 size={20} color={theme["color-danger-500"]} />}
          onPress={handleDelete}
          style={styles.deleteBtn}
        >
          Delete Record
        </Button>
      </ScrollView>
    </Layout>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 24, paddingBottom: 40 },
  headerContainer: { alignItems: "center", marginBottom: 32 },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  title: { fontWeight: "800", marginBottom: 8, textAlign: "center" },
  dateChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(143, 155, 179, 0.24)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statsRow: { flexDirection: "row", gap: 16, marginBottom: 24 },
  statCard: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  notesCard: { padding: 24, borderRadius: 24, minHeight: 150 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  notesText: { lineHeight: 24,},
  deleteBtn: { marginTop: 32 },
});
