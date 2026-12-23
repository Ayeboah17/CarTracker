import React, { useRef, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Button,
  Input,
  Layout,
  Spinner,
  Text,
  useTheme,
} from '@ui-kitten/components';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Camera,
  Image as ImageIcon,
  MessageSquare,
  Send,
  Trash2,
  X,
} from 'lucide-react-native';
import { useVehicles } from '@/context/vehicleContext';
import { useSettings } from '@/context/settingsContext';
import { callGeminiDetailed } from '@/src/AI/callGemini';
import { ChatMessage } from '@/src/types/vehicle';
import { formatDistance } from '@/src/utils/units';
import { persistPickedImage } from '@/components/ui/AttachmentPicker';
import { nowTimestamp } from '@/src/utils/id';

const QUICK_PROMPTS = [
  'Explain my active OBD fault codes',
  'What maintenance is due next for my mileage?',
  'Check engine light came on — what should I check first?',
  'Rough idle or vibration when cold starting',
];

export default function MechanicScreen({
  route,
  navigation,
}: {
  route: { params?: { vehicleId?: string; prefillPrompt?: string } };
  navigation: any;
}) {
  const params = route.params || {};
  const { vehicleId, prefillPrompt } = params;

  const { vehicles, addChatMessage, clearChatHistory } = useVehicles();
  const { units, distUnit } = useSettings();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const scrollViewRef = useRef<ScrollView>(null);

  const vehicle = vehicles.find((v) => v.id === vehicleId);

  const [localMessages, setLocalMessages] = useState<ChatMessage[]>([]);
  const messages = vehicle?.chatHistory ?? localMessages;
  const [input, setInput] = useState(prefillPrompt || '');
  const [lastPrefill, setLastPrefill] = useState(prefillPrompt);
  const [attachedImageUri, setAttachedImageUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (prefillPrompt && prefillPrompt !== lastPrefill) {
    setLastPrefill(prefillPrompt);
    setInput(prefillPrompt);
  }

  const handleAttachPhoto = async (source: 'camera' | 'library') => {
    try {
      const perm =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission Required', 'Allow camera/photo access to diagnose images.');
        return;
      }
      const res =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 })
          : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });

      if (!res.canceled && res.assets?.[0]?.uri) {
        const persisted = await persistPickedImage(res.assets[0].uri, 'mechanic');
        setAttachedImageUri(persisted);
      }
    } catch {
      Alert.alert('Error', 'Could not attach image.');
    }
  };

  const handleClearChat = () => {
    if (!vehicleId || messages.length === 0) return;
    Alert.alert('Clear Chat', 'Delete the conversation history for this vehicle?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear',
        style: 'destructive',
        onPress: () => {
          clearChatHistory(vehicleId);
          setLocalMessages([]);
        },
      },
    ]);
  };

  const handleSend = async (overrideText?: string) => {
    const messageText = (overrideText ?? input).trim();
    if (!messageText && !attachedImageUri) return;

    const finalPromptText =
      messageText || 'Please inspect this vehicle photo and tell me what warning light or issue you see.';

    const imageToSend = attachedImageUri || undefined;

    const userMsg: ChatMessage = {
      role: 'user',
      text: finalPromptText,
      timestamp: nowTimestamp(),
      imageUri: imageToSend,
    };
    if (vehicleId) addChatMessage(vehicleId, userMsg);
    else setLocalMessages((prev) => [...prev, userMsg]);

    setInput('');
    setAttachedImageUri(null);
    setLoading(true);

    const activeDtcsText =
      vehicle?.activeDtcs && vehicle.activeDtcs.length > 0
        ? vehicle.activeDtcs
            .map(
              (d) =>
                `${d.code}${d.ftb ? `:${d.ftb}` : ''} (${
                  d.statusFlags?.join('/') || d.status
                }${d.moduleName ? `, ${d.moduleName}` : ''})`,
            )
            .join('; ')
        : 'None recorded';

    const latestObd = vehicle?.obdSessions?.[0];
    const latestSnap = vehicle?.latestObdTelemetry?.sample;
    const liveSnapSummary = latestSnap
      ? `Latest ECU Snapshot: Battery ${latestSnap.batteryVoltage?.toFixed(1) ?? 'N/A'}V, Coolant ${latestSnap.coolantTempC ?? 'N/A'}°C, Fuel Level ${latestSnap.fuelLevelPct ?? 'N/A'}%, STFT ${latestSnap.stftPct ?? 'N/A'}%, LTFT ${latestSnap.ltftPct ?? 'N/A'}%${
          latestSnap.extended && Object.keys(latestSnap.extended).length > 0
            ? `, Extended: ${JSON.stringify(latestSnap.extended)}`
            : ''
        }.`
      : '';
    const recentEventNotes = latestObd?.events?.length
      ? ` Recent OBD Event Notes: ${latestObd.events
          .slice(0, 4)
          .map((e) => `[${e.tag}] ${e.note}`)
          .join('; ')}.`
      : '';
    const obdSummary = latestObd
      ? `Last OBD session (${new Date(latestObd.endedAt).toLocaleDateString()}): avg ${latestObd.trip.avgConsumptionLPer100km.toFixed(1)} L/100km, max coolant ${latestObd.trip.maxCoolantTempC ?? 'N/A'}°C, min battery ${latestObd.trip.minBatteryVoltage?.toFixed(1) ?? 'N/A'}V.${recentEventNotes} ${liveSnapSummary}`
      : liveSnapSummary;

    const vehicleContext = vehicle
      ? `Vehicle: ${vehicle.year} ${vehicle.make} ${vehicle.model} ${vehicle.trim || ''} (${vehicle.engine || 'Unknown engine'}, fuel: ${vehicle.fuelType || 'gasoline'}). VIN: ${vehicle.vin || 'N/A'}. Odometer: ${formatDistance(vehicle.mileage, units)} ${distUnit}. Active OBD DTCs: ${activeDtcsText}. ${obdSummary}`
      : 'General automotive consultation.';

    const recentHistory = messages
      .slice(-4)
      .map((m) => `${m.role === 'user' ? 'User' : 'Mechanic'}: ${m.text}`)
      .join('\n');

    const prompt = `Context: ${vehicleContext}
Recent Conversation:
${recentHistory}

User: "${finalPromptText}"`;

    const response = await callGeminiDetailed({
      prompt,
      imageUri: imageToSend,
      modelTier: 'balanced',
      systemInstruction:
        'You are an expert master automotive technician and OBD-II diagnostician. Provide concise, practical, safety-first advice in plain text. Do not use Markdown syntax (no **bold**, ## headers, or tables). Use simple dashes (-) for steps and blank lines for spacing. Mention when a fault is unsafe to drive.',
    });

    setLoading(false);

    const aiMsg: ChatMessage = {
      role: 'ai',
      text:
        response.text ||
        response.error ||
        'Sorry, I could not reach Gemini. Check your API key or proxy in Settings.',
      timestamp: nowTimestamp(),
    };

    if (vehicleId) addChatMessage(vehicleId, aiMsg);
    else setLocalMessages((prev) => [...prev, aiMsg]);
  };

  // Account for the floating VehicleTabBar height (~88px + safe area bottom)
  const bottomBarOffset = Math.max(insets.bottom, 20) + 74;

  return (
    <Layout level="2" style={{ flex: 1 }}>
      {/* Hero Header */}
      <View style={styles.heroContainer}>
        <Image source={{ uri: vehicle?.image }} style={styles.heroImage} />
        <LinearGradient
          colors={['rgba(0,0,0,0.2)', 'rgba(0,0,0,0.82)']}
          style={styles.heroOverlay}
        />
        <View style={[styles.heroNav, { top: Math.max(insets.top + 8, 44) }]}>
          <TouchableOpacity
            style={styles.roundButton}
            onPress={() => navigation.navigate('Garage')}
          >
            <ArrowLeft color="white" size={22} />
          </TouchableOpacity>
          {messages.length > 0 ? (
            <TouchableOpacity style={styles.roundButton} onPress={handleClearChat}>
              <Trash2 color="white" size={20} />
            </TouchableOpacity>
          ) : null}
        </View>
        <View style={styles.heroContent}>
          <Text category="h4" style={{ color: 'white', fontWeight: '800' }}>
            AI Mechanic
          </Text>
          <Text category="s2" style={{ color: 'rgba(255,255,255,0.85)' }}>
            {vehicle ? `${vehicle.year} ${vehicle.make} ${vehicle.model}` : 'Consultation'}
            {vehicle?.activeDtcs && vehicle.activeDtcs.length > 0
              ? ` • ${vehicle.activeDtcs.length} OBD DTC(s)`
              : ''}
          </Text>
        </View>
      </View>

      {/* Chat Body */}
      <KeyboardAvoidingView
        style={styles.bodyContent}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        <Layout level="1" style={[styles.chatContainer, { paddingBottom: bottomBarOffset }]}>
          <ScrollView
            contentContainerStyle={{ padding: 18, paddingBottom: 20 }}
            ref={scrollViewRef}
            onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
            showsVerticalScrollIndicator={false}
          >
            {messages.length === 0 ? (
              <View style={styles.emptyState}>
                <View
                  style={[
                    styles.iconCircle,
                    { backgroundColor: theme['color-primary-100'] },
                  ]}
                >
                  <MessageSquare size={30} color={theme['color-primary-500']} />
                </View>
                <Text category="h6" style={{ marginTop: 12 }}>
                  Multimodal Diagnostics Ready
                </Text>
                <Text appearance="hint" style={{ textAlign: 'center', marginTop: 6 }}>
                  Describe a symptom, ask about OBD fault codes, or snap a photo of a warning
                  light.
                </Text>

                <View style={styles.quickPromptsWrap}>
                  {QUICK_PROMPTS.map((q) => (
                    <TouchableOpacity
                      key={q}
                      style={[
                        styles.quickChip,
                        {
                          borderColor: theme['border-basic-color-3'],
                          backgroundColor: theme['background-basic-color-2'],
                        },
                      ]}
                      onPress={() => handleSend(q)}
                    >
                      <Text category="c1">{q}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ) : null}

            {messages.map((msg, i) => (
              <View
                key={`${msg.timestamp}-${i}`}
                style={[
                  styles.bubble,
                  {
                    alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                    backgroundColor:
                      msg.role === 'user'
                        ? theme['color-primary-500']
                        : theme['background-basic-color-2'],
                    borderBottomRightRadius: msg.role === 'user' ? 4 : 18,
                    borderBottomLeftRadius: msg.role === 'ai' ? 4 : 18,
                  },
                ]}
              >
                {msg.imageUri ? (
                  <Image source={{ uri: msg.imageUri }} style={styles.chatImage} />
                ) : null}
                <Text
                  style={{
                    color: msg.role === 'user' ? 'white' : theme['text-basic-color'],
                    lineHeight: 22,
                    fontSize: 15,
                  }}
                >
                  {msg.text}
                </Text>
              </View>
            ))}

            {loading ? (
              <View
                style={[
                  styles.bubble,
                  {
                    alignSelf: 'flex-start',
                    backgroundColor: theme['background-basic-color-2'],
                    borderBottomLeftRadius: 4,
                    flexDirection: 'row',
                    alignItems: 'center',
                  },
                ]}
              >
                <Spinner size="tiny" />
                <Text appearance="hint" style={{ marginLeft: 8 }}>
                  Analyzing...
                </Text>
              </View>
            ) : null}
          </ScrollView>

          {attachedImageUri ? (
            <View
              style={[
                styles.attachmentPreviewBar,
                { borderTopColor: theme['border-basic-color-3'] },
              ]}
            >
              <Image source={{ uri: attachedImageUri }} style={styles.previewThumb} />
              <Text category="c1" appearance="hint" style={{ flex: 1, marginLeft: 10 }}>
                Photo attached for visual diagnosis
              </Text>
              <TouchableOpacity onPress={() => setAttachedImageUri(null)}>
                <X size={20} color={theme['text-hint-color']} />
              </TouchableOpacity>
            </View>
          ) : null}

          <Layout
            level="1"
            style={[
              styles.inputBar,
              { borderTopColor: theme['border-basic-color-3'] },
            ]}
          >
            <TouchableOpacity
              style={styles.mediaIconBtn}
              onPress={() => handleAttachPhoto('camera')}
            >
              <Camera size={22} color={theme['text-hint-color']} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.mediaIconBtn}
              onPress={() => handleAttachPhoto('library')}
            >
              <ImageIcon size={22} color={theme['text-hint-color']} />
            </TouchableOpacity>
            <Input
              placeholder="Ask or describe a symptom..."
              value={input}
              onChangeText={setInput}
              style={{ flex: 1, marginHorizontal: 8 }}
              size="medium"
              onSubmitEditing={() => handleSend()}
            />
            <Button
              size="small"
              disabled={loading}
              onPress={() => handleSend()}
              accessoryLeft={<Send color="white" size={18} />}
              style={styles.sendBtn}
            />
          </Layout>
        </Layout>
      </KeyboardAvoidingView>
    </Layout>
  );
}

const styles = StyleSheet.create({
  heroContainer: { height: 175, width: '100%', position: 'relative' },
  heroImage: { width: '100%', height: '100%' },
  heroOverlay: { ...StyleSheet.absoluteFill },
  heroNav: {
    position: 'absolute',
    left: 18,
    right: 18,
    zIndex: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  roundButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroContent: { position: 'absolute', bottom: 32, left: 22, right: 22 },
  bodyContent: { flex: 1, marginTop: -22 },
  chatContainer: {
    flex: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickPromptsWrap: {
    width: '100%',
    marginTop: 18,
    gap: 8,
  },
  quickChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  bubble: {
    maxWidth: '84%',
    padding: 13,
    borderRadius: 18,
    marginBottom: 12,
  },
  chatImage: {
    width: 210,
    height: 150,
    borderRadius: 10,
    marginBottom: 8,
  },
  attachmentPreviewBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: 1,
  },
  previewThumb: {
    width: 44,
    height: 44,
    borderRadius: 8,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  mediaIconBtn: {
    padding: 6,
  },
  sendBtn: {
    borderRadius: 22,
    width: 42,
    height: 42,
    paddingHorizontal: 0,
  },
});
