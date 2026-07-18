import { Card, Layout, Modal, Spinner, Text } from "@ui-kitten/components";
import { X } from "lucide-react-native";
import { TouchableOpacity, View } from "react-native";

export default function TutorialModal({ navigation,tutorialLoading,tutorialContent,styles,tutorialVisible,selectedFeature,theme,setTutorialVisible }: 
    { navigation: any, tutorialLoading: boolean, tutorialContent: any, styles: any, tutorialVisible: boolean, selectedFeature: string, theme: any, setTutorialVisible: (visible: boolean) => void }) {
    return(
              <Modal visible={tutorialVisible} backdropStyle={styles.backdrop} onBackdropPress={() => setTutorialVisible(false)} style={{ width: '90%' }}>
        <Card disabled={true}>
          <View style={{flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginBottom:12}}>
             <Text category="h6">{selectedFeature}</Text>
             <TouchableOpacity onPress={() => setTutorialVisible(false)}>
                <X size={24} color={theme['text-basic-color']} />
             </TouchableOpacity>
          </View>
          
          {tutorialLoading ? (
            <View style={{ alignItems: 'center', padding: 24 }}>
              <Spinner />
              <Text style={{ marginTop: 12 }}>Asking AI...</Text>
            </View>
          ) : tutorialContent ? (
            <View>
              <Text category="p1" style={{ marginBottom: 16 }}>{tutorialContent.description}</Text>
              <Text category="s1" style={{ marginBottom: 8 }}>How to use:</Text>
              {tutorialContent.usage?.map((step, idx) => (
                <View key={idx} style={{flexDirection:'row', marginBottom: 8}}>
                   <View style={{width: 6, height: 6, borderRadius: 3, backgroundColor: theme['color-success-500'], marginTop: 8, marginRight: 8}} />
                   <Text category="p2" style={{flex:1}}>{step}</Text>
                </View>
              ))}
              <Layout level="4" style={{ marginTop: 16, padding: 12, borderRadius: 8 }}>
                 <Text category="s2" style={{color: theme['color-warning-500'], marginBottom: 4}}>Troubleshooting</Text>
                 <Text category="c1">{tutorialContent.troubleshooting}</Text>
              </Layout>
            </View>
          ) : ( <Text>Error loading.</Text> )}
        </Card>
      </Modal>
    )
}