import React from 'react';
import { ScrollView, View, Image, StyleSheet, TouchableOpacity, Linking } from 'react-native';
import { Layout, Text, Card, TopNavigation, TopNavigationAction, Divider, useTheme } from '@ui-kitten/components';
import { ArrowLeft, FileText, DownloadCloud } from 'lucide-react-native';

export default function GuideDetailScreen({ route, navigation }) {
    const { guide } = route.params;
    const theme = useTheme();

    const renderBackAction = () => (
        <TopNavigationAction icon={<ArrowLeft color="black" />} onPress={() => navigation.goBack()} />
    );

    const openPdf = (uri) => {
        Linking.openURL(uri).catch(err => console.error("Couldn't load page", err));
    };

    return (
        <Layout style={{ flex: 1 }}>
            <TopNavigation title="Guide Details" alignment="center" accessoryLeft={renderBackAction} />
            <Divider />
            <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
                <Image source={{ uri: guide.image }} style={{ width: '100%', height: 200 }} />
                <View style={{ padding: 24 }}>
                    <Text category="h4">{guide.title}</Text>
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

                    <Card style={{ marginBottom: 24, backgroundColor: theme['color-primary-100'], borderColor: theme['color-primary-200'] }}>
                        <Text category="h6" style={{ marginBottom: 8, color: theme['color-primary-700'] }}>Requirements</Text>
                        <Text category="s2" style={{ fontWeight: 'bold' }}>Tools:</Text>
                        <Text category="p2" style={{ marginBottom: 8 }}>{guide.tools?.join(', ')}</Text>
                        <Text category="s2" style={{ fontWeight: 'bold' }}>Parts:</Text>
                        <Text category="p2">{guide.parts?.join(', ')}</Text>
                    </Card>

                    <Text category="h5" style={{ marginBottom: 16 }}>Steps</Text>
                    {guide.steps?.map((step, index) => (
                        <View key={index} style={{ flexDirection: 'row', marginBottom: 16 }}>
                            <View style={styles.stepBadge}>
                                <Text category="c2" style={{ color: 'white', fontWeight: 'bold' }}>{index + 1}</Text>
                            </View>
                            <Text category="p1" style={{ flex: 1, lineHeight: 24 }}>{step}</Text>
                        </View>
                    ))}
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