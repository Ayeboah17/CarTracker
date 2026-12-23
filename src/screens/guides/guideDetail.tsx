import { useVehicles } from "@/context/vehicleContext";
import {
    Button,
    Divider,
    Input,
    Layout,
    Text,
    TopNavigationAction,
    useTheme
} from "@ui-kitten/components";
import { LinearGradient } from "expo-linear-gradient";
import * as Sharing from "expo-sharing";
import {
    ArrowLeft,
    DownloadCloud,
    Edit3,
    FileText,
    Lightbulb,
    Save,
    Trash2,
    X
} from "lucide-react-native";
import { useState } from "react";
import {
    Alert,
    Image,
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    View
} from "react-native";

import { SavedGuide } from "@/src/types/vehicle";

export default function GuideDetailScreen({
  route,
  navigation,
}: {
  route: { params: { guide: SavedGuide } };
  navigation: any;
}) {
  const { guide: paramGuide } = route.params;
  const { updateVehicle, vehicles } = useVehicles();
  const theme = useTheme();

  // Find vehicle and live guide object to ensure updates are reflected
  const vehicle = vehicles.find(
    (v) => v.savedGuides && v.savedGuides.find((g) => g.id === paramGuide.id),
  );
  const guide: SavedGuide =
    (vehicle?.savedGuides?.find((g) => g.id === paramGuide.id)) || paramGuide;

  const [isEditing, setIsEditing] = useState(false);

  // Edit States
  const [editedTitle, setEditedTitle] = useState<string>(guide.title);
  const [editedTime, setEditedTime] = useState<string>(guide.time);
  const [editedDifficulty, setEditedDifficulty] = useState<string>(guide.difficulty);
  const [editedTools, setEditedTools] = useState<string[]>(guide.tools || []);
  const [editedParts, setEditedParts] = useState<string[]>(guide.parts || []);
  const [editedSteps, setEditedSteps] = useState<string[]>(guide.steps || []);
  const [editedRecommendations, setEditedRecommendations] = useState<string[]>(
    guide.recommendations || [],
  );

  const handleDelete = () => {
    Alert.alert("Delete Guide", "Are you sure you want to delete this guide?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          if (vehicle) {
            const updatedGuides = (vehicle.savedGuides || []).filter(
              (g) => g.id !== guide.id,
            );
            updateVehicle(vehicle.id, { savedGuides: updatedGuides });
            navigation.goBack();
          }
        },
      },
    ]);
  };

  const handleSave = () => {
    if (vehicle && editedTitle.trim()) {
      const updatedGuide = {
        ...guide,
        title: editedTitle.trim(),
        difficulty: editedDifficulty.trim(),
        time: editedTime.trim(),
        tools: editedTools.filter((t) => t.trim() !== ""),
        parts: editedParts.filter((p) => p.trim() !== ""),
        steps: editedSteps.filter((s) => s.trim() !== ""),
        recommendations: editedRecommendations.filter((r) => r.trim() !== ""),
      };

      const updatedGuides = (vehicle.savedGuides || []).map((g) =>
        g.id === guide.id ? updatedGuide : g,
      );
      updateVehicle(vehicle.id, { savedGuides: updatedGuides });
      setIsEditing(false);
    }
  };

  // Helper to update array state at index
  const updateItem = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    items: string[],
    index: number,
    text: string,
  ) => {
    const newItems = [...items];
    newItems[index] = text;
    setter(newItems);
  };

  // Helper to remove item
  const removeItem = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    items: string[],
    index: number,
  ) => {
    const newItems = [...items];
    newItems.splice(index, 1);
    setter(newItems);
  };

  const renderBackAction = () => (
    <TopNavigationAction
      icon={<ArrowLeft color="white" />}
      onPress={() => (isEditing ? setIsEditing(false) : navigation.goBack())}
    />
  );

  const renderRightActions = () => (
    <View style={{ flexDirection: "row", gap: 8 }}>
      {isEditing ? (
        <TouchableOpacity onPress={handleSave} style={styles.headerBtn}>
          <Save color="white" size={20} />
        </TouchableOpacity>
      ) : (
        <>
          <TouchableOpacity
            onPress={() => setIsEditing(true)}
            style={styles.headerBtn}
          >
            <Edit3 color="white" size={20} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleDelete}
            style={[
              styles.headerBtn,
              { backgroundColor: "rgba(255,59,48,0.3)" },
            ]}
          >
            <Trash2 color="#FF3B30" size={20} />
          </TouchableOpacity>
        </>
      )}
    </View>
  );

  const openPdf = async (uri: string) => {
    try {
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri);
      } else {
        Alert.alert(
          "Error",
          "PDF viewing/sharing is not supported on this device.",
        );
      }
    } catch (err) {
      Alert.alert("Error", "Could not open the PDF.");
    }
  };

  return (
    <Layout style={{ flex: 1 }}>
      {/* Hero Header */}
      <View style={styles.heroContainer}>
        {isEditing ? (
          <>
            <LinearGradient
              colors={["rgba(0,0,0,0.3)", "rgba(0,0,0,0.8)"]}
              style={styles.heroOverlay}
            />
          </>
        ) : (
          <>
            <Image source={{ uri: guide.image }} style={styles.heroImage} />
            <LinearGradient
              colors={["rgba(0,0,0,0.3)", "rgba(0,0,0,0.8)"]}
              style={styles.heroOverlay}
            />
          </>
        )}
        <View style={styles.heroNav}>
          {renderBackAction()}
          {renderRightActions()}
        </View>

        <View style={styles.heroContent}>
          {isEditing ? (
            <Input
              value={editedTitle}
              onChangeText={setEditedTitle}
              style={styles.titleInput}
              textStyle={{ color: "white", fontWeight: "bold", fontSize: 20 }}
              status="control"
              placeholder="Guide Title"
            />
          ) : (
            <Text category="h3" style={{ color: "white" }}>
              {guide.title}
            </Text>
          )}

          {isEditing ? (
            <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
              <Input
                value={editedTime}
                onChangeText={setEditedTime}
                style={{ flex: 1, backgroundColor: "transparent" }}
                textStyle={{ color: "white", fontWeight: "bold" }}
                status="control"
                placeholder="Time"
              />

              <Input
                value={editedDifficulty}
                onChangeText={setEditedDifficulty}
                style={{ flex: 1, backgroundColor: "transparent" }}
                textStyle={{ color: "white", fontWeight: "bold" }}
                status="control"
                placeholder="Difficulty"
              />
            </View>
          ) : (
            <Text
              category="s1"
              style={{ color: "rgba(255,255,255,0.8)", marginTop: 4 }}
            >
              {guide.time || ""} • {guide.difficulty || "Difficulty N/A"}
            </Text>
          )}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* PDF Section */}
        {guide.pdfs && guide.pdfs.length > 0 && (
          <View style={styles.section}>
            <Text category="h6" style={styles.sectionHeader}>
              Documents
            </Text>
            <View style={styles.pdfGrid}>
              {guide.pdfs.map((pdf, index) => (
                <TouchableOpacity
                  key={index}
                  onPress={() => openPdf(pdf.uri)}
                  style={styles.pdfChip}
                >
                  <View
                    style={[styles.iconBox, { backgroundColor: "#E3F2FD" }]}
                  >
                    <FileText size={18} color="#1565C0" />
                  </View>
                  <Text
                    category="s2"
                    style={{ marginLeft: 12, flex: 1, color: "#1565C0" }}
                  >
                    {pdf.name}
                  </Text>
                  <DownloadCloud size={16} color="#90A4AE" />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Requirements (Tools & Parts) */}
        <View style={styles.section}>
          <View style={styles.rowBetween}>
            <Text category="h6" style={styles.sectionHeader}>
              Requirements
            </Text>
            {isEditing && (
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Button
                  size="tiny"
                  appearance="ghost"
                  onPress={() => setEditedTools([...editedTools, ""])}
                >
                  + Tool
                </Button>
                <Button
                  size="tiny"
                  appearance="ghost"
                  onPress={() => setEditedParts([...editedParts, ""])}
                >
                  + Part
                </Button>
              </View>
            )}
          </View>

          <Layout level="1" style={styles.card}>
            <Text
              category="s2"
              appearance="hint"
              style={{ marginBottom: 8, fontWeight: "700" }}
            >
              TOOLS
            </Text>
            {isEditing ? (
              editedTools.map((tool, i) => (
                <View key={i} style={styles.editRow}>
                  <Input
                    value={tool}
                    onChangeText={(t) =>
                      updateItem(setEditedTools, editedTools, i, t)
                    }
                    style={{ flex: 1 }}
                    placeholder="Tool name"
                  />
                  <TouchableOpacity
                    onPress={() => removeItem(setEditedTools, editedTools, i)}
                    style={styles.removeBtn}
                  >
                    <X size={16} color="#FF3B30" />
                  </TouchableOpacity>
                </View>
              ))
            ) : (
              <Text category="p1" style={{ lineHeight: 24 }}>
                {guide.tools?.length ? guide.tools.join(" • ") : "None listed"}
              </Text>
            )}

            <Divider style={{ marginVertical: 16 }} />

            <Text
              category="s2"
              appearance="hint"
              style={{ marginBottom: 8, fontWeight: "700" }}
            >
              PARTS
            </Text>
            {isEditing ? (
              editedParts.map((part, i) => (
                <View key={i} style={styles.editRow}>
                  <Input
                    value={part}
                    onChangeText={(t) =>
                      updateItem(setEditedParts, editedParts, i, t)
                    }
                    style={{ flex: 1 }}
                    placeholder="Part name"
                  />
                  <TouchableOpacity
                    onPress={() => removeItem(setEditedParts, editedParts, i)}
                    style={styles.removeBtn}
                  >
                    <X size={16} color="#FF3B30" />
                  </TouchableOpacity>
                </View>
              ))
            ) : (
              <Text category="p1" style={{ lineHeight: 24 }}>
                {guide.parts?.length ? guide.parts.join(" • ") : "None listed"}
              </Text>
            )}
          </Layout>
        </View>

        {/* Steps */}
        <View style={styles.section}>
          <View style={styles.rowBetween}>
            <Text category="h6" style={styles.sectionHeader}>
              Procedure
            </Text>
            {isEditing && (
              <Button
                size="tiny"
                appearance="ghost"
                onPress={() => setEditedSteps([...editedSteps, ""])}
              >
                + Step
              </Button>
            )}
          </View>

          {isEditing
            ? editedSteps.map((step, index) => (
                <Layout
                  key={index}
                  level="1"
                  style={[styles.stepEditCard, { marginBottom: 12 }]}
                >
                  <View style={styles.editHeader}>
                    <Text
                      category="c2"
                      style={{
                        color: theme["color-primary-500"],
                        fontWeight: "bold",
                      }}
                    >
                      Step {index + 1}
                    </Text>
                    <TouchableOpacity
                      onPress={() =>
                        removeItem(setEditedSteps, editedSteps, index)
                      }
                    >
                      <X size={16} color="#90A4AE" />
                    </TouchableOpacity>
                  </View>
                  <Input
                    multiline
                    value={step}
                    onChangeText={(t) =>
                      updateItem(setEditedSteps, editedSteps, index, t)
                    }
                    placeholder="Describe this step..."
                  />
                </Layout>
              ))
            : guide.steps?.map((step, index) => (
                <View key={index} style={styles.stepContainer}>
                  <View style={styles.timeline}>
                    <View
                      style={[
                        styles.timelineDot,
                        { backgroundColor: theme["color-primary-500"] },
                      ]}
                    >
                      <Text
                        category="c2"
                        style={{ color: "white", fontWeight: "bold" }}
                      >
                        {index + 1}
                      </Text>
                    </View>
                    {index !== guide.steps.length - 1 && (
                      <View
                        style={[
                          styles.timelineLine,
                          { backgroundColor: "#E4E9F2" },
                        ]}
                      />
                    )}
                  </View>
                  <Layout level="1" style={styles.stepCard}>
                    <Text category="p1" style={{ lineHeight: 22 }}>
                      {step}
                    </Text>
                  </Layout>
                </View>
              ))}
        </View>

        {/* Recommendations */}
        <View style={styles.section}>
          <View style={styles.rowBetween}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Lightbulb size={20} color={theme["color-warning-500"]} />
              <Text
                category="h6"
                style={[
                  styles.sectionHeader,
                  { marginLeft: 8, marginBottom: 0 },
                ]}
              >
                Pro Tips
              </Text>
            </View>
            {isEditing && (
              <Button
                size="tiny"
                appearance="ghost"
                status="warning"
                onPress={() =>
                  setEditedRecommendations([...editedRecommendations, ""])
                }
              >
                + Tip
              </Button>
            )}
          </View>

          {isEditing
            ? editedRecommendations.map((rec, index) => (
                <View key={index} style={styles.editRow}>
                  <Input
                    value={rec}
                    onChangeText={(t) =>
                      updateItem(
                        setEditedRecommendations,
                        editedRecommendations,
                        index,
                        t,
                      )
                    }
                    style={{ flex: 1 }}
                    placeholder="Add recommendation..."
                    status="warning"
                  />
                  <TouchableOpacity
                    onPress={() =>
                      removeItem(
                        setEditedRecommendations,
                        editedRecommendations,
                        index,
                      )
                    }
                    style={styles.removeBtn}
                  >
                    <X size={16} color="#FF3B30" />
                  </TouchableOpacity>
                </View>
              ))
            : guide.recommendations &&
              guide.recommendations.length > 0 &&
              guide.recommendations.map((rec, index) => (
                <Layout key={index} level="2" style={styles.tipCard}>
                  <Text
                    category="p2"
                    style={{ color: theme["color-warning-900"] }}
                  >
                    {rec}
                  </Text>
                </Layout>
              ))}
        </View>
      </ScrollView>
    </Layout>
  );
}

const styles = StyleSheet.create({
  heroContainer: { height: 200, width: "100%", position: "relative" },
  heroImage: { width: "100%", height: "100%" },
  heroOverlay: { ...StyleSheet.absoluteFill },
  heroNav: {
    position: "absolute",
    top: 35,
    left: 20,
    right: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    zIndex: 10,
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },

  heroContent: { position: "absolute", bottom: 30, left: 24, right: 24 },
  titleInput: { backgroundColor: "transparent" },

  content: { padding: 20, paddingBottom: 60, marginTop: 20 },
  section: { marginBottom: 24 },
  sectionHeader: { marginBottom: 12, fontWeight: "700" },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },

  card: {
    padding: 20,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },

  // PDF
  pdfGrid: { gap: 10 },
  pdfChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    padding: 12,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    elevation: 1,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },

  // Edit Mode
  editRow: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  removeBtn: { marginLeft: 8, padding: 8 },
  stepEditCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E4E9F2",
  },
  editHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },

  // Timeline Steps
  stepContainer: { flexDirection: "row", minHeight: 80 },
  timeline: { alignItems: "center", width: 40, marginRight: 8 },
  timelineDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  timelineLine: { width: 2, flex: 1, marginTop: -2, marginBottom: -2 },
  stepCard: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOpacity: 0.03,
    elevation: 1,
  },

  // Tips
  tipCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderLeftColor: "#FFA726",
    backgroundColor: "#FFF8E1",
  },
});
