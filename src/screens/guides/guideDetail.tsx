import React, { useState } from 'react';
import { ScrollView, View, Image, StyleSheet, TouchableOpacity, Linking, Alert } from 'react-native';
import { Layout, Text, Card, TopNavigation, TopNavigationAction, Divider, useTheme, Input } from '@ui-kitten/components';
import { ArrowLeft, FileText, DownloadCloud, Trash2, Edit3, Save, Lightbulb } from 'lucide-react-native';
import { useVehicles } from '@/context/vehicleContext';

export default function GuideDetailScreen({ route, navigation }) {
    const { guide: paramGuide } = route.params;
    const { updateVehicle, vehicles } = useVehicles();
    const theme = useTheme();

    // Find vehicle and live guide object to ensure updates are reflected
    const vehicle = vehicles.find(v => v.savedGuides && v.savedGuides.find(g => g.id === paramGuide.id));
    const guide = vehicle ? vehicle.savedGuides.find(g => g.id === paramGuide.id) : paramGuide;

    const [isEditing, setIsEditing] = useState(false);
    const [editedTitle, setEditedTitle] = useState(guide.title);

    const handleDelete = () => {
        Alert.alert(
            "Delete Guide",
            "Are you sure you want to delete this guide?",
            [
                { text: "Cancel", style: "cancel" },
                { 
                    text: "Delete", 
                    style: "destructive", 
                    onPress: () => {
                        if (vehicle) {
                            const updatedGuides = vehicle.savedGuides.filter(g => g.id !== guide.id);
                            updateVehicle(vehicle.id, { savedGuides: updatedGuides });
                            navigation.goBack();
                        }
                    }
                }
            ]
        );
    };

    const handleSave = () => {
        if (vehicle && editedTitle.trim()) {
            const updatedGuides = vehicle.savedGuides.map(g => 
                g.id === guide.id ? { ...g, title: editedTitle.trim() } : g
            );
            updateVehicle(vehicle.id, { savedGuides: updatedGuides });
            setIsEditing(false);
        }
    };

    const renderBackAction = () => (
        <TopNavigationAction icon={<ArrowLeft color="black" />} onPress={() => navigation.goBack()} />
    );

    const renderRightActions = () => (
        <View style={{ flexDirection: 'row' }}>
            {isEditing ? (
                <TopNavigationAction icon={<Save color={theme['color-success-500']} />} onPress={handleSave} />
            ) : (
                <>
                    <TopNavigationAction icon={<Edit3 color={theme['color-primary-500']} />} onPress={() => setIsEditing(true)} />
                    <TopNavigationAction icon={<Trash2 color={theme['color-danger-500']} />} onPress={handleDelete} />
                </>
            )}
        </View>
    );

    const openPdf = (uri) => {
        Linking.openURL(uri).catch(err => console.error("Couldn't load page", err));
    };

    return (
        <Layout style={{ flex: 1 }}>
            <TopNavigation 
                title={isEditing ? "Edit Guide" : "Guide Details"}
                alignment="center" 
                accessoryLeft={renderBackAction} 
                accessoryRight={renderRightActions}
            />
            <Divider />
            <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
                <Image source={{ uri: guide.image }} style={{ width: '100%', height: 200 }} />
                <View style={{ padding: 24 }}>
                    {isEditing ? (
                        <Input
                            value={editedTitle}
                            onChangeText={setEditedTitle}
                            placeholder="Guide Title"
                            style={{ marginBottom: 16 }}
                            label="Title"
                        />
                    ) : (
                        <Text category="h4">{guide.title}</Text>
                    )}
                    
                    <Text category="s1" appearance="hint" style={{ marginBottom: 16 }}>{guide.vehicle}</Text>

                    {/* PDF Section */}
                    {guide.pdfs && guide.pdfs.length > 0 && (
                        <View style={{ marginBottom: 24 }}>
                            <Text category="h6" style={{ marginBottom: 8 }}>Attached Documents</Text>
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                                {guide.pdfs.map((pdf, index) => (
                                    <TouchableOpacity 
                                        key={index} 
                                        onPress={() => openPdf(pdf.uri)}
                                        style={styles.pdfChip}
                                    >
                                        <FileText size={16} color={theme['color-primary-600']} />
                                        <Text category="c1" style={{ marginLeft: 6, color: theme['color-primary-700'] }}>
                                            {pdf.name}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </View>
                    )}

                    {guide.tools?.length > 0 && guide.parts?.length > 0 ? (
                        <Card style={{ marginBottom: 24, backgroundColor: theme['color-primary-100'], borderColor: theme['color-primary-200'] }}>
                            <Text category="h6" style={{ marginBottom: 8, color: theme['color-primary-700'] }}>Requirements</Text>
                            <Text category="s2" style={{ fontWeight: 'bold' }}>Tools:</Text>
                            <Text category="p2" style={{ marginBottom: 8 }}>-  {guide.tools?.join('\n-  ')}</Text>
                            <Text category="s2" style={{ fontWeight: 'bold' }}>Parts:</Text>
                            <Text category="p2">- {guide.parts?.join(',\n-  ')}</Text>
                        </Card>
                    ) : null}

                    <Text category="h5" style={{ marginBottom: 16 }}>Steps</Text>
                    {guide.steps?.map((step, index) => (
                        <View key={index} style={{ flexDirection: 'row', marginBottom: 16 }}>
                            <View style={styles.stepBadge}>
                                <Text category="c2" style={{ color: 'white', fontWeight: 'bold' }}>{index + 1}</Text>
                            </View>
                            <Text category="p1" style={{ flex: 1, lineHeight: 24 }}>{step}</Text>
                        </View>
                    ))}

                    {/* Recommendations Section */}
                    {guide.recommendations && guide.recommendations.length > 0 && (
                        <View style={{ marginTop: 24 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
                                <Lightbulb size={24} color={theme['color-warning-500']} />
                                <Text category="h5" style={{ marginLeft: 8 }}>Recommendations</Text>
                            </View>
                            {guide.recommendations.map((rec, index) => (
                                <Card key={index} style={{ marginBottom: 12, backgroundColor: theme['color-warning-100'], borderColor: theme['color-warning-200'] }}>
                                    <Text category="p1" style={{ color: theme['color-warning-900'] }}>{rec}</Text>
                                </Card>
                            ))}
                        </View>
                    )}
                </View>
            </ScrollView>
        </Layout>
    );
}

const styles = StyleSheet.create({
  stepBadge: { 
    width: 24, height: 24, borderRadius: 12, backgroundColor: '#3366FF', 
    alignItems: 'center', justifyContent: 'center', marginRight: 12, marginTop: 2 
  },
  pdfChip: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#EEF2FF',
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: '#C7D2FE'
  }
});