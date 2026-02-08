import React, { useState, useRef, useEffect } from 'react';
import { ScrollView, View, KeyboardAvoidingView, Platform, StyleSheet, Image, TouchableOpacity } from 'react-native';
import { Layout, Text, Button, Input, Spinner, useTheme, TopNavigation, TopNavigationAction, Divider } from '@ui-kitten/components';
import { MessageSquare, Send, ArrowLeft } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { callGemini } from '@/src/AI/callGemini';
import { useVehicles } from '@/context/vehicleContext';
import { Collapsible } from '@/components/ui/collapsible';

export default function MechanicScreen({ route, navigation }) {
  const params = route.params || {};
  const { vehicleId } = params;
  
  const { vehicles, addChatMessage } = useVehicles();
  const vehicle = vehicles.find(v => v.id === vehicleId);
  
  const [messages, setMessages] = useState(vehicle?.chatHistory || []);
  const [input, setInput] = useState('');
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
    
    const userMsg = { role: 'user', text: input, timestamp: Date.now() };
    setMessages(prev => [...prev, userMsg]);
    if (vehicleId) addChatMessage(vehicleId, userMsg);
    
    setInput('');
    setLoading(true);

    const vehicleContext = vehicle 
      ? `[Car: ${vehicle.year} ${vehicle.make} ${vehicle.model} ${vehicle.engine}.
       Features: ${vehicle.features?.join(', ') || 'None'}.
       Current Issues: ${vehicle.issueLogs?.map((log)=>(`notes/symptoms: ${log.notes}, estimated cost: ${log.cost} czk, at around ${log.mileage} km`))}
      Service History: ${vehicle.logs?.map((log)=>(`type: ${log.type}, notes/symptoms: ${log.notes}, estimated cost: ${log.cost} czk, at around ${log.mileage} km`))}]`
      : "";
    
    const recentHistory = messages.slice(-3).map(m => `${m.role === 'user' ? 'User' : 'Mechanic'}: ${m.text}`).join('\n');

    const prompt = `You are a car mechanic AI. 
    Vehicle Context: ${vehicleContext}
    Chat History with you: ${recentHistory}
    User: "${userMsg.text}"
    Provide a helpful answer in plain text. Do not use Markdown syntax (no **bold**, ## headers, or tables). Use simple dashes (-) for lists and new lines for spacing.`;
    
    console.log(prompt)
    const responseText = await callGemini(prompt);
    setLoading(false);

    
    const aiMsg = { 
        role: 'ai', 
        text: responseText || "Sorry, I couldn't reach the server.", 
        timestamp: Date.now() 
    };

    setMessages(prev => [...prev, aiMsg]);
    if (vehicleId) addChatMessage(vehicleId, aiMsg);
  };

  {
    /*const renderBack = () => (
    <TouchableOpacity 
      style={styles.roundButton} 
      onPress={() => navigation.goBack()}
    >
      <ArrowLeft color="white" size={24} />
    </TouchableOpacity>
  );
  */}
    const renderBack = () => <TopNavigationAction icon={<ArrowLeft color="black"/>} onPress={() => navigation.goBack()} />;
  

  return (
    <View style={{ flex: 1, backgroundColor: '#F2F6FF' }}>
      {/* Hero Header */}


 <View style={styles.headerContainer}>
                      <Text category="h4" style={{marginTop: 20, marginLeft: 0}}>AI Mechanic</Text>
                      <Text category="s3" appearance='hint' style={{marginTop: 0, marginLeft: 0}}>{vehicle ? `${vehicle.year} ${vehicle.make} ${vehicle.model}` : 'Consultation'}</Text>
                  </View>

<Divider/>

      {/* Chat Body */}
      <View style={styles.bodyContent}>
        <Layout level="1" style={styles.chatContainer}>
            <ScrollView 
              contentContainerStyle={{ padding: 20, paddingBottom: 20 }}
              ref={flatListRef}
              onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
              showsVerticalScrollIndicator={false}
            >
              {messages.length === 0 && (
                <View style={styles.emptyState}>
                  <View style={[styles.iconCircle, { backgroundColor: theme['color-primary-100'] }]}>
                      <MessageSquare size={32} color={theme['color-primary-500']} />
                  </View>
                  <Text category="h6" style={{ marginTop: 16 }}>Diagnostics Ready</Text>
                  <Text appearance="hint" style={{ textAlign: 'center', marginTop: 8 }}>
                      Describe a sound, warning light, or issue you're experiencing.
                  </Text>
                </View>
              )}
              
              {messages.map((msg, i) => (
                <View key={i} style={[
                  styles.bubble, 
                  { 
                    alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                    backgroundColor: msg.role === 'user' ? theme['color-primary-500'] : '#F7F9FC',
                    borderBottomRightRadius: msg.role === 'user' ? 4 : 20,
                    borderBottomLeftRadius: msg.role === 'ai' ? 4 : 20,
                  }
                ]}>
                  <Text style={{ color: msg.role === 'user' ? 'white' : theme['text-basic-color'], lineHeight: 24, fontSize: 15 }}>
                    {msg.text}
                  </Text>
                </View>
              ))}
              
              {loading && (
                <View style={[styles.bubble, { alignSelf: 'flex-start', backgroundColor: '#F7F9FC', borderBottomLeftRadius: 4, flexDirection: 'row', alignItems: 'center' }]}>
                  <Spinner size='tiny' />
                  <Text appearance="hint" style={{ marginLeft: 8 }}>Analyzing...</Text>
                </View>
              )}
            </ScrollView>

            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} >
              <Layout level="1" style={styles.inputBar}>
                <Input
                  placeholder="Type a message..."
                  value={input}
                  onChangeText={setInput}
                  style={{ flex: 1, marginRight: 12 }}
                  size='large'
                />
                <Button 
                    size="medium" 
                    onPress={handleSend} 
                    accessoryLeft={<Send color="white" size={20} />} 
                    style={{ borderRadius: 24, width: 48, height: 48, paddingHorizontal: 0 }}
                />
              </Layout>
            </KeyboardAvoidingView>
        </Layout>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerContainer: { backgroundColor: 'white', paddingBottom: 20, alignItems: 'center' },
  heroContainer: { height: 200, width: '100%', position: 'relative' },
  heroImage: { width: '100%', height: '100%' },
  heroOverlay: { ...StyleSheet.absoluteFillObject },
  heroNav: { position: 'absolute', top: 50, left: 20, zIndex: 10 },
  roundButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.3)', alignItems: 'center', justifyContent: 'center' },
  heroContent: { position: 'absolute', bottom: 30, left: 24 },
  
  bodyContent: { flex: 1, marginTop: 0 },
  chatContainer: { flex: 1, overflow: 'hidden' },
  
  emptyState: { alignItems: 'center', marginTop: 60, opacity: 0.8 },
  iconCircle: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  
  bubble: { padding: 16, borderRadius: 20, marginBottom: 12, maxWidth: '85%', shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 2, elevation: 1 },
  
  inputBar: { flexDirection: 'row', padding: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#EDF1F7', paddingBottom: Platform.OS === 'ios' ? 32 : 16 }
});