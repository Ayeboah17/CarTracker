import React, { useState, useRef } from 'react';
import { ScrollView, View, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { Layout, Text, Button, Input, TopNavigation, TopNavigationAction, Divider, Spinner, useTheme } from '@ui-kitten/components';
import { MessageSquare, Send, ArrowLeft } from 'lucide-react-native';
import { callGemini } from '@/app/AI/callGemini';
import { useVehicles } from '@/context/vehicleContext';


export default function MechanicScreen({ route, navigation }) {
  // Safe destructuring in case accessed via Tab without params
  const params = route.params || {};
  const { vehicleId } = params;
  
  const { vehicles } = useVehicles();
  const vehicle = vehicles.find(v => v.id === vehicleId);
  
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const theme = useTheme();
  const flatListRef = useRef(null);

  const handleSend = async () => {
    if (!input.trim()) return;
    const userMsg = { role: 'user', text: input };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    const vehicleContext = vehicle 
      ? `Car: ${vehicle.year} ${vehicle.make} ${vehicle.model} ${vehicle.engine}.`
      : "";

    const prompt = `Expert mechanic AI. ${vehicleContext} User: "${userMsg.text}"`;
    const response = await callGemini(prompt);
    setLoading(false);
    
    setMessages(prev => [...prev, { role: 'ai', text: response || "Sorry, I couldn't reach the server." }]);
  };

  const renderBack = () => (
    navigation.canGoBack() ? <TopNavigationAction icon={<ArrowLeft color="black" />} onPress={() => navigation.goBack()} /> : null
  );

  return (
    <Layout style={{ flex: 1 }}>
      <TopNavigation title="AI Mechanic" alignment="center" accessoryLeft={renderBack} />
      <Divider />
      <Layout level="2" style={{ flex: 1 }}>
        <ScrollView 
          contentContainerStyle={{ padding: 16, paddingBottom: 20 }}
          ref={flatListRef}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        >
          {messages.length === 0 && (
            <View style={styles.emptyState}>
              <MessageSquare size={64} color={theme['color-primary-500']} />
              <Text category="h6" style={{ marginTop: 16 }}>How can I help?</Text>
              <Text appearance="hint">Ask about noises, lights, or repairs.</Text>
              {vehicle && <Text category="c1" appearance="hint" style={{ marginTop: 8 }}>Context: {vehicle.model}</Text>}
            </View>
          )}
          {messages.map((msg, i) => (
            <View key={i} style={[
              styles.bubble, 
              { 
                alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                backgroundColor: msg.role === 'user' ? theme['color-primary-500'] : 'white',
                borderBottomRightRadius: msg.role === 'user' ? 0 : 16,
                borderBottomLeftRadius: msg.role === 'ai' ? 0 : 16,
              }
            ]}>
              <Text style={{ color: msg.role === 'user' ? 'white' : theme['text-basic-color'] }}>
                {msg.text}
              </Text>
            </View>
          ))}
          {loading && (
            <View style={[styles.bubble, { alignSelf: 'flex-start', backgroundColor: 'white', borderBottomLeftRadius: 0 }]}>
              <Spinner size='tiny' />
            </View>
          )}
        </ScrollView>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={100}>
          <Layout level="1" style={styles.inputBar}>
            <Input
              placeholder="Describe the issue..."
              value={input}
              onChangeText={setInput}
              style={{ flex: 1, marginRight: 8 }}
            />
            <Button size="small" onPress={handleSend} accessoryLeft={<Send color="white" size={18} />} />
          </Layout>
        </KeyboardAvoidingView>
      </Layout>
    </Layout>
  );
}

const styles = StyleSheet.create({
  emptyState: { alignItems: 'center', marginTop: 100, opacity: 0.5 },
  bubble: { padding: 12, borderRadius: 16, marginBottom: 12, maxWidth: '85%', shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 2, elevation: 1 },
  inputBar: { flexDirection: 'row', padding: 16, borderTopWidth: 1, borderTopColor: '#E4E9F2' }
});