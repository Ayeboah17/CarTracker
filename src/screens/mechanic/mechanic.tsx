import { useVehicles } from "@/context/vehicleContext";
import { callGemini } from "@/src/AI/callGemini";
import {
    Button,
    Input,
    Layout,
    Spinner,
    Text,
    useTheme,
} from "@ui-kitten/components";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowLeft, MessageSquare, Send } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
    Image,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    View,
} from "react-native";

export default function MechanicScreen({ route, navigation }) {
  const params = route.params || {};
  const { vehicleId } = params;

  const { vehicles, addChatMessage } = useVehicles();
  const vehicle = vehicles.find((v) => v.id === vehicleId);

  const [messages, setMessages] = useState(vehicle?.chatHistory || []);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const theme = useTheme();
  const flatListRef = useRef(null);

  useEffect(() => {
    if (vehicle?.chatHistory) {
      setMessages(vehicle.chatHistory);
    }
  }, [vehicle]);

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMsg = { role: "user", text: input, timestamp: Date.now() };
    setMessages((prev) => [...prev, userMsg]);
    if (vehicleId) addChatMessage(vehicleId, userMsg);

    setInput("");
    setLoading(true);

    const vehicleContext = vehicle
      ? `Car: ${vehicle.year} ${vehicle.make} ${vehicle.model} ${vehicle.engine}. Features: ${vehicle.features?.join(", ") || "None"}.`
      : "";

    const recentHistory = messages
      .slice(-3)
      .map((m) => `${m.role === "user" ? "User" : "Mechanic"}: ${m.text}`)
      .join("\n");

    const prompt = `You are an expert car mechanic AI. 
    Context: ${vehicleContext}
    History: ${recentHistory}
    User: "${userMsg.text}"
    Provide a concise, helpful answer in plain text. Do not use Markdown syntax (no **bold**, ## headers, or tables). Use simple dashes (-) for lists and new lines for spacing.`;

    const responseText = await callGemini(prompt);
    setLoading(false);

    const aiMsg = {
      role: "ai",
      text: responseText || "Sorry, I couldn't reach the server.",
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, aiMsg]);
    if (vehicleId) addChatMessage(vehicleId, aiMsg);
  };

  const renderBack = () => (
    <TouchableOpacity
      style={styles.roundButton}
      onPress={() => navigation.goBack()}
    >
      <ArrowLeft color="white" size={24} />
    </TouchableOpacity>
  );

  return (
    <Layout level="2" style={{ flex: 1 }}>
      {/* Hero Header */}
      <View style={styles.heroContainer}>
        <Image source={{ uri: vehicle?.image }} style={styles.heroImage} />
        <LinearGradient
          colors={["rgba(0,0,0,0.1)", "rgba(0,0,0,0.8)"]}
          style={styles.heroOverlay}
        />
        <View style={styles.heroNav}>{renderBack()}</View>
        <View style={styles.heroContent}>
          <Text category="h3" style={{ color: "white" }}>
            AI Mechanic
          </Text>
          <Text category="s1" style={{ color: "rgba(255,255,255,0.8)" }}>
            {vehicle ? `${vehicle.make} ${vehicle.model}` : "Consultation"}
          </Text>
        </View>
      </View>

      {/* Chat Body */}
      <View style={styles.bodyContent}>
        <Layout level="1" style={styles.chatContainer}>
          <ScrollView
            contentContainerStyle={{ padding: 20, paddingBottom: 20 }}
            ref={flatListRef}
            onContentSizeChange={() =>
              flatListRef.current?.scrollToEnd({ animated: true })
            }
            showsVerticalScrollIndicator={false}
          >
            {messages.length === 0 && (
              <View style={styles.emptyState}>
                <View
                  style={[
                    styles.iconCircle,
                    { backgroundColor: theme["color-primary-100"] },
                  ]}
                >
                  <MessageSquare size={32} color={theme["color-primary-500"]} />
                </View>
                <Text category="h6" style={{ marginTop: 16 }}>
                  Diagnostics Ready
                </Text>
                <Text
                  appearance="hint"
                  style={{ textAlign: "center", marginTop: 8 }}
                >
                  Describe a sound, warning light, or issue you're experiencing.
                </Text>
              </View>
            )}

            {messages.map((msg, i) => (
              <View
                key={i}
                style={[
                  styles.bubble,
                  {
                    alignSelf: msg.role === "user" ? "flex-end" : "flex-start",
                    backgroundColor:
                      msg.role === "user"
                        ? theme["color-primary-500"]
                        : theme["background-basic-color-1"],
                    borderBottomRightRadius: msg.role === "user" ? 4 : 20,
                    borderBottomLeftRadius: msg.role === "ai" ? 4 : 20,
                  },
                ]}
              >
                <Text
                  style={{
                    color:
                      msg.role === "user" ? "white" : theme["text-basic-color"],
                    lineHeight: 24,
                    fontSize: 15,
                  }}
                >
                  {msg.text}
                </Text>
              </View>
            ))}

            {loading && (
              <View
                style={[
                  styles.bubble,
                  {
                    alignSelf: "flex-start",
                    backgroundColor: theme["background-basic-color-1"],
                    borderBottomLeftRadius: 4,
                    flexDirection: "row",
                    alignItems: "center",
                  },
                ]}
              >
                <Spinner size="tiny" />
                <Text appearance="hint" style={{ marginLeft: 8 }}>
                  Analyzing...
                </Text>
              </View>
            )}
          </ScrollView>

          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            keyboardVerticalOffset={0}
          >
            <Layout
              level="1"
              style={[
                styles.inputBar,
                { borderTopColor: theme["border-basic-color-3"] },
              ]}
            >
              <Input
                placeholder="Type a message..."
                value={input}
                onChangeText={setInput}
                style={{ flex: 1, marginRight: 12 }}
                size="large"
              />
              <Button
                size="medium"
                onPress={handleSend}
                accessoryLeft={<Send color="white" size={20} />}
                style={{
                  borderRadius: 24,
                  width: 48,
                  height: 48,
                  paddingHorizontal: 0,
                }}
              />
            </Layout>
          </KeyboardAvoidingView>
        </Layout>
      </View>
    </Layout>
  );
}

const styles = StyleSheet.create({
  heroContainer: { height: 200, width: "100%", position: "relative" },
  heroImage: { width: "100%", height: "100%" },
  heroOverlay: { ...StyleSheet.absoluteFill },
  heroNav: { position: "absolute", top: 50, left: 20, zIndex: 10 },
  roundButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(0,0,0,0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroContent: { position: "absolute", bottom: 30, left: 24 },

  bodyContent: { flex: 1, marginTop: -24 },
  chatContainer: {
    flex: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: "hidden",
  },

  emptyState: { alignItems: "center", marginTop: 60, opacity: 0.8 },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },

  bubble: {
    padding: 16,
    borderRadius: 20,
    marginBottom: 12,
    maxWidth: "85%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },

  inputBar: {
    flexDirection: "row",
    padding: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#EDF1F7",
    paddingBottom: Platform.OS === "ios" ? 32 : 100,
  },
});
