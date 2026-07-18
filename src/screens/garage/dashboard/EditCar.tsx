import { useSettings } from "@/context/settingsContext";
import { useVehicles } from "@/context/vehicleContext";
import {
  Button,
  Divider,
  Input,
  Layout,
  Text,
  TopNavigation,
  TopNavigationAction,
  useTheme,
} from "@ui-kitten/components";
import { ArrowLeft, Plus, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { ScrollView, View } from "react-native";

export default function EditCarScreen({ route, navigation }) {
  const { vehicleId } = route.params;
  const { vehicles, updateVehicle } = useVehicles();
  const vehicle = vehicles.find((v) => v.id === vehicleId);
  const theme = useTheme();

  // State for vehicle details
  const [make, setMake] = useState(vehicle?.make || "");
  const [model, setModel] = useState(vehicle?.model || "");
  const [year, setYear] = useState(vehicle?.year?.toString() || "");
  const [trim, setTrim] = useState(vehicle?.trim || "");
  const [engine, setEngine] = useState(vehicle?.engine || "");

  // State for specs and features
  const [mileage, setMileage] = useState(vehicle?.mileage?.toString() || "");
  const [tankSize, setTankSize] = useState(
    vehicle?.fuelTankSize?.toString() || "55",
  );
  const [features, setFeatures] = useState(vehicle?.features || []);
  const [newFeature, setNewFeature] = useState("");

  const handleSave = () => {
    updateVehicle(vehicleId, {
      make,
      model,
      year,
      trim,
      engine,
      mileage: parseInt(mileage) || vehicle.mileage,
      fuelTankSize: parseInt(tankSize) || 55,
      features: features,
    });
    navigation.goBack();
  };

  const removeFeature = (feat) => {
    setFeatures((prev) => prev.filter((f) => f !== feat));
  };

  const addFeature = () => {
    if (newFeature.trim() && !features.includes(newFeature)) {
      setFeatures((prev) => [...prev, newFeature.trim()]);
      setNewFeature("");
    }
  };

  const renderBack = () => (
    <TopNavigationAction
      icon={<ArrowLeft color="black" />}
      onPress={() => navigation.goBack()}
    />
  );

  const { currency, units } = useSettings();

  const currencySymbol =
    currency === "USD"
      ? "$"
      : currency === "GBP"
        ? "£"
        : currency === "CZK"
          ? "Kč"
          : "€";
  const distUnit = units === "imperial" ? "mi" : "km";
  const volUnit = units === "imperial" ? "gal" : "L";
  const effUnit = units === "imperial" ? "mpg" : "L/100km";

  if (!vehicle) return null;

  return (
    <Layout style={{ flex: 1 }}>
      <TopNavigation
        title="Edit Details"
        alignment="center"
        accessoryLeft={renderBack}
        style={{ marginTop: 30 }}
      />
      <Divider />

      <ScrollView contentContainerStyle={{ padding: 24 }}>
        <Text category="h6" style={{ marginBottom: 16 }}>
          Vehicle Details
        </Text>

        <Input
          label="Make"
          value={make}
          onChangeText={setMake}
          style={{ marginBottom: 16 }}
        />

        <Input
          label="Model"
          value={model}
          onChangeText={setModel}
          style={{ marginBottom: 16 }}
        />

        <View style={{ flexDirection: "row", gap: 16, marginBottom: 16 }}>
          <Input
            label="Year"
            value={year}
            onChangeText={setYear}
            keyboardType="numeric"
            style={{ flex: 1 }}
          />
          <Input
            label="Trim"
            value={trim}
            onChangeText={setTrim}
            style={{ flex: 1 }}
          />
        </View>

        <Input
          label="Engine"
          value={engine}
          onChangeText={setEngine}
          style={{ marginBottom: 24 }}
        />

        <Divider style={{ marginBottom: 24 }} />

        <Text category="h6" style={{ marginBottom: 16 }}>
          Specs & Stats
        </Text>

        <Input
          label={`Odometer (${distUnit})`}
          value={mileage}
          onChangeText={setMileage}
          keyboardType="numeric"
          style={{ marginBottom: 16 }}
        />

        <Input
          label={`Fuel Tank Size (${volUnit})`}
          value={tankSize}
          onChangeText={setTankSize}
          keyboardType="numeric"
          style={{ marginBottom: 24 }}
        />

        <Divider style={{ marginBottom: 24 }} />

        <Text category="h6" style={{ marginBottom: 16 }}>
          Features/Notes
        </Text>
        <View style={{ flexDirection: "row", marginBottom: 16 }}>
          <Input
            placeholder="Add custom feature or note..."
            value={newFeature}
            onChangeText={setNewFeature}
            style={{ flex: 1, marginRight: 8 }}
          />
          <Button
            size="small"
            accessoryLeft={<Plus color="white" />}
            onPress={addFeature}
          />
        </View>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {features.map((item, index) => (
            <Button
              key={index}
              status="basic"
              size="small"
              accessoryRight={() => (
                <Trash2 size={14} color={theme["color-danger-500"]} />
              )}
              onPress={() => removeFeature(item)}
            >
              {item}
            </Button>
          ))}
        </View>

        <Button
          style={{ marginTop: 32, marginBottom: 40 }}
          onPress={handleSave}
        >
          Save Changes
        </Button>
      </ScrollView>
    </Layout>
  );
}
