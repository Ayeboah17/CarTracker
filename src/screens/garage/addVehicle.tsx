import SimpleSelect from "@/components/ui/SimpleSelect";
import { useSettings } from "@/context/settingsContext";
import { useVehicles } from "@/context/vehicleContext";
import { callGemini } from "@/src/AI/callGemini";
import {
  Button,
  Card,
  Divider,
  Input,
  Layout,
  Modal,
  Spinner,
  Text,
  TopNavigation,
  TopNavigationAction,
  useTheme,
} from "@ui-kitten/components";
import { ArrowLeft, CheckSquare } from "lucide-react-native";
import React, { useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";

const COMMON_FEATURES = [
  "Quickclear Windscreen",
  "Cruise Control",
  "Adaptive Cruise Control",
  "Active City Stop",
  "Bi-Xenon/Xenon Headlights",
  "LED Headlights",
  "Keyless Entry",
  "Rear Parking Sensors",
  "Front Parking Sensors",
  "Rear View Camera",
  "Sat Nav",
  "Heated Seats",
  "Heated Steering Wheel",
  "Leather Upholstery",
  "Blind Spot Info",
  "Lane Keeping Aid",
  "Sunroof",
  "Premium Sound",
  "AdBlue",
  "Adaptive Lights",
  "Android Auto/Apple CarPlay",
  "DAB",
  "Digital Instrument Cluster",
  "Hands-Free Tailgate",
  "Head-Up Display",
  "Hill-start Assist",
  "Intelligent Park Assist",
  "Isofix",
  "Massaging Seats",
  "Remote Start",
  "Surround View Camera System",
  "Tire Pressure Monitoring System",
  "Wireless Phone Charging",
  "Traffic Sign Recognition",
  "Driver Alert System",
  "Electric Parking Brake",
  "Start/Stop System",
  "Paddle Shifters",
  "Tow Bar",
];

const CAR_IMAGES = [
  "https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1542362567-b07e54358753?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1503376763036-066120622c74?auto=format&fit=crop&w=800&q=80",
];


export default function AddVehicleScreen({ navigation }:any) {
  const { addVehicle, updateVehicle } = useVehicles();
  const { units } = useSettings();
  const [form, setForm] = useState({
    year: "2015",
    make: "",
    model: "",
    mileage: "",
    engine: "",
    trim: "",
    fuelTankSize: "55",
    features: [],
  });
  const [availableEngines, setAvailableEngines] = useState([]);
  const [availableTrims, setAvailableTrims] = useState([]);

  // Loading Modal States
  const [loadingModalVisible, setLoadingModalVisible] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("");

  const theme = useTheme();

  // Dynamic Units
  const distUnit = units === "imperial" ? "mi" : "km";
  const volUnit = units === "imperial" ? "gal" : "L";


  const handleFetchOptions = async () => {
    if (!form.year || !form.make || !form.model) {
      Alert.alert("Missing Info", "Please enter Year, Make, and Model.");
      return;
    }

    setLoadingMessage("Identifying trims & engines...");
    setLoadingModalVisible(true);

    const prompt = `Identify engine options & trims ${form.year} ${form.make} ${form.model}. JSON: { "engines": ["..."], "trims": ["..."] }`;
    const res = await callGemini(prompt, true);

    setLoadingModalVisible(false);

    if (res) {
      try {
        const data = JSON.parse(res);
        setAvailableEngines(data.engines.map((e) => ({ value: e, label: e })));
        setAvailableTrims(data.trims.map((t) => ({ value: t, label: t })));
        setTimeout(
          () => Alert.alert("Success", "Options loaded successfully."),
          500,
        );
      } catch (e) {
        Alert.alert("Error", "Could not parse options.");
      }
    } else {
      Alert.alert("Error", "AI connection failed.");
    }
  };


  const handleTrimChange = async (trim) => {
    setForm((prev) => ({ ...prev, trim }));

    if (!form.make || !form.model) return;

    setLoadingMessage("Detecting standard features...");
    setLoadingModalVisible(true);

    const prompt = `For a ${form.year} ${form.make} ${form.model} ${trim} list the standard features.
    Return ONLY a JSON object with:
    1. "standardFeatures": an array of strings listing standard equipment.
    2. "commonMatches": an array of strings that EXACTLY match items from this list if they are standard: ${JSON.stringify(COMMON_FEATURES)}.
    `;

    const res = await callGemini(prompt, true);
    setLoadingModalVisible(false);

    if (res) {
      try {
        const data = JSON.parse(res);
        const currentFeatures = new Set(form.features || []);

        if (data.commonMatches)
          data.commonMatches.forEach((f) => currentFeatures.add(f));

        setForm((prev) => ({ ...prev, features: Array.from(currentFeatures) }));
        setTimeout(
          () =>
            Alert.alert("Success", "Standard features selected for this trim."),
          500,
        );
      } catch (err) {
        console.error("Failed to parse features", err);
      }
    }
  };


  const toggleFeature = (feature) => {
    const current = form.features;
    if (current.includes(feature)) {
      setForm({ ...form, features: current.filter((f) => f !== feature) });
    } else {
      setForm({ ...form, features: [...current, feature] });
    }
  };


  const handleAdd = () => {
    if (!form.make || !form.model) return;
    const newVehicleId = Date.now().toString();
    const newVehicle = {
      id: newVehicleId,
      ...form,
      mileage: parseInt(form.mileage) || 0,
      fuelTankSize: parseInt(form.fuelTankSize) || 55, // Default to 55L if empty
      image: CAR_IMAGES[Math.floor(Math.random() * CAR_IMAGES.length)],
      logs: [],
      serviceStatus: {},
      commonIssues: [],
      featureTutorials: {},
      issueLogs: [],
      customServices: [],
      chatHistory: [],
      fuelLogs: [],
      fuelEfficiency: 0,
    };

    addVehicle(newVehicle);

    // Background enrichment for common issues
    const issuePrompt = `Identify 3 common technical issues for a ${newVehicle.year} ${newVehicle.make} ${newVehicle.model}. JSON array: [{"title": "...", "symptoms": "...", "fix": "..."}]`;
    callGemini(issuePrompt, true).then((res) => {
      if (res) {
        try {
          const issues = JSON.parse(res);
          updateVehicle(newVehicleId, { commonIssues: issues });
        } catch (e) {}
      }
    });

    navigation.goBack();
  };

  const renderBackAction = () => (
    <TopNavigationAction
      icon={<ArrowLeft color={theme["text-basic-color"]} />}
      onPress={() => navigation.goBack()}
    />
  );


  return (
    <Layout style={{ flex: 1 }}>
      <TopNavigation
        title="Add Vehicle"
        alignment="center"
        accessoryLeft={renderBackAction}
        style={{marginTop:30}}
      />
      <Divider />
      <ScrollView contentContainerStyle={styles.content}>
        <Input
          label="Make"
          placeholder="e.g. Ford"
          value={form.make}
          onChangeText={(t) => setForm({ ...form, make: t })}
          style={styles.input}
        />
        <Input
          label="Model"
          placeholder="e.g. Focus"
          value={form.model}
          onChangeText={(t) => setForm({ ...form, model: t })}
          style={styles.input}
        />
        <View style={styles.row}>
          <Input
            label="Year"
            placeholder="2015"
            keyboardType="numeric"
            value={form.year}
            onChangeText={(t) => setForm({ ...form, year: t })}
            style={[styles.input, { flex: 1, marginRight: 8 }]}
          />
          <Input
            label={`Mileage (${distUnit})`}
            placeholder="0"
            keyboardType="numeric"
            value={form.mileage}
            onChangeText={(t) => setForm({ ...form, mileage: t })}
            style={[styles.input, { flex: 1, marginLeft: 8 }]}
          />
        </View>

        {/* STREAMING_CHUNK:Rendering options loader block... */}
        <Layout
          level="2"
          style={[
            styles.optionsContainer,
            { borderColor: theme["border-basic-color-3"] },
          ]}
        >
          <View style={styles.rowBetween}>
            <Text category="s1">Vehicle Details</Text>
            <Button size="tiny" appearance="ghost" onPress={handleFetchOptions}>
              Load Options
            </Button>
          </View>
          <SimpleSelect
            label="Engine"
            value={form.engine}
            options={availableEngines}
            onSelect={(v) => setForm({ ...form, engine: v })}
          />
          <SimpleSelect
            label="Trim"
            value={form.trim}
            options={availableTrims}
            onSelect={handleTrimChange}
          />

          <Input
            label={`Fuel Tank Size (${volUnit})`}
            placeholder="e.g. 55"
            keyboardType="numeric"
            value={form.fuelTankSize}
            onChangeText={(t) => setForm({ ...form, fuelTankSize: t })}
            style={{ marginTop: 8 }}
          />
        </Layout>

        {/* STREAMING_CHUNK:Rendering feature selector chips... */}
        <Text category="s1" style={{ marginTop: 16, marginBottom: 8 }}>
          Features
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {COMMON_FEATURES.map((feature) => {
            const isSelected = form.features.includes(feature);
            return (
              <TouchableOpacity
                key={feature}
                onPress={() => toggleFeature(feature)}
                style={[
                  styles.featureChip,
                  {
                    backgroundColor: isSelected
                      ? theme["color-primary-100"]
                      : theme["background-basic-color-1"],
                    borderColor: isSelected
                      ? theme["color-primary-500"]
                      : theme["border-basic-color-3"],
                  },
                ]}
              >
                <Text
                  category="c1"
                  style={{
                    color: isSelected
                      ? theme["color-primary-700"]
                      : theme["text-basic-color"],
                  }}
                >
                  {feature}
                </Text>
                {isSelected && (
                  <CheckSquare
                    size={14}
                    color={theme["color-primary-700"]}
                    style={{ marginLeft: 6 }}
                  />
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        <Button style={{ marginTop: 24 }} onPress={handleAdd}>
          Save Vehicle
        </Button>
      </ScrollView>

      <Modal
        visible={loadingModalVisible}
        backdropStyle={{ backgroundColor: "rgba(0,0,0,0.5)" }}
        style={{ width: "80%" }}
      >
        <Card disabled={true}>
          <View style={{ alignItems: "center", padding: 16 }}>
            <Spinner size="large" />
            <Text category="h6" style={{ marginTop: 16, textAlign: "center" }}>
              {loadingMessage}
            </Text>
            <Text appearance="hint" style={{ marginTop: 8 }}>
              Powered by Gemini AI
            </Text>
          </View>
        </Card>
      </Modal>
    </Layout>
  );
}

const styles = StyleSheet.create({
  content: { padding: 24, paddingBottom: 48 },
  input: { marginBottom: 16 },
  row: { flexDirection: "row" },
  optionsContainer: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 16,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  featureChip: {
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
    marginBottom: 8,
    flexDirection: "row",
    alignItems: "center",
  },
});
