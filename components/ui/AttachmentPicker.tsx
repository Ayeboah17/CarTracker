import React, { useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { Button, Card, Modal, Text, useTheme } from '@ui-kitten/components';
import { Camera, Image as ImageIcon, Trash2, X } from 'lucide-react-native';
import { MediaAttachment } from '@/src/types/vehicle';

export interface AttachmentPickerProps {
  label?: string;
  attachments: MediaAttachment[];
  onChange?: (next: MediaAttachment[]) => void;
  readOnly?: boolean;
  maxItems?: number;
}

export async function persistPickedImage(uri: string, prefix = 'media'): Promise<string> {
  try {
    if (!FileSystem.documentDirectory) return uri;
    const extMatch = uri.match(/\.([a-zA-Z0-9]+)(?:\?|$)/);
    const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg';
    const dir = `${FileSystem.documentDirectory}cartracker_media/`;
    const dirInfo = await FileSystem.getInfoAsync(dir);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
    }
    const dest = `${dir}${prefix}_${Date.now()}_${Math.floor(Math.random() * 1000)}.${ext}`;
    await FileSystem.copyAsync({ from: uri, to: dest });
    return dest;
  } catch (e) {
    console.warn('Could not persist image copy, keeping original URI:', e);
    return uri;
  }
}

export async function pickVehiclePhoto(source: 'camera' | 'library'): Promise<string | null> {
  try {
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission Required', 'Camera access is needed to take a photo.');
        return null;
      }
      const res = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.75,
        allowsEditing: true,
        aspect: [16, 10],
      });
      if (res.canceled || !res.assets?.[0]?.uri) return null;
      return persistPickedImage(res.assets[0].uri, 'car');
    } else {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission Required', 'Photo library access is needed to pick an image.');
        return null;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.75,
        allowsEditing: true,
        aspect: [16, 10],
      });
      if (res.canceled || !res.assets?.[0]?.uri) return null;
      return persistPickedImage(res.assets[0].uri, 'car');
    }
  } catch (e) {
    console.error('Image pick failed:', e);
    Alert.alert('Error', 'Could not select image.');
    return null;
  }
}

export default function AttachmentPicker({
  label = 'Photos & Receipts',
  attachments,
  onChange,
  readOnly = false,
  maxItems = 6,
}: AttachmentPickerProps) {
  const theme = useTheme();
  const [previewUri, setPreviewUri] = useState<string | null>(null);

  const handlePick = async (source: 'camera' | 'library') => {
    if (!onChange || attachments.length >= maxItems) return;
    try {
      const perm =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Permission Required',
          `Please grant ${source === 'camera' ? 'camera' : 'photo library'} permission.`,
        );
        return;
      }

      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({
              mediaTypes: ['images'],
              quality: 0.75,
            })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images'],
              quality: 0.75,
            });

      if (result.canceled || !result.assets?.[0]?.uri) return;
      const asset = result.assets[0];
      const persistedUri = await persistPickedImage(asset.uri, 'attachment');
      const next: MediaAttachment = {
        id: `${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        uri: persistedUri,
        name: asset.fileName || `Photo ${attachments.length + 1}`,
        mimeType: asset.mimeType || 'image/jpeg',
        createdAt: Date.now(),
      };
      onChange([...attachments, next]);
    } catch (e) {
      console.error('Attachment pick failed:', e);
      Alert.alert('Error', 'Could not attach photo.');
    }
  };

  const handleRemove = (id: string) => {
    if (!onChange) return;
    onChange(attachments.filter((a) => a.id !== id));
  };

  if (readOnly && attachments.length === 0) return null;

  return (
    <View style={styles.wrapper}>
      <Text category="label" style={{ marginBottom: 8, color: theme['text-hint-color'] }}>
        {label}
      </Text>

      {!readOnly && attachments.length < maxItems ? (
        <View style={styles.btnRow}>
          <Button
            size="small"
            appearance="outline"
            accessoryLeft={<Camera size={16} color={theme['color-primary-500']} />}
            onPress={() => handlePick('camera')}
            style={{ flex: 1 }}
          >
            Camera
          </Button>
          <Button
            size="small"
            appearance="outline"
            accessoryLeft={<ImageIcon size={16} color={theme['color-primary-500']} />}
            onPress={() => handlePick('library')}
            style={{ flex: 1 }}
          >
            Gallery
          </Button>
        </View>
      ) : null}

      {attachments.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
          {attachments.map((item) => (
            <View key={item.id} style={styles.thumbWrap}>
              <TouchableOpacity onPress={() => setPreviewUri(item.uri)} activeOpacity={0.85}>
                <Image source={{ uri: item.uri }} style={styles.thumb} />
              </TouchableOpacity>
              {!readOnly ? (
                <TouchableOpacity
                  style={styles.removeBadge}
                  onPress={() => handleRemove(item.id)}
                >
                  <Trash2 size={12} color="white" />
                </TouchableOpacity>
              ) : null}
            </View>
          ))}
        </ScrollView>
      ) : null}

      <Modal
        visible={Boolean(previewUri)}
        backdropStyle={styles.backdrop}
        onBackdropPress={() => setPreviewUri(null)}
        style={styles.previewModal}
      >
        <Card disabled={true} style={styles.previewCard}>
          <View style={styles.previewHeader}>
            <Text category="s1">Attachment Preview</Text>
            <TouchableOpacity onPress={() => setPreviewUri(null)}>
              <X size={22} color={theme['text-basic-color']} />
            </TouchableOpacity>
          </View>
          {previewUri ? (
            <Image
              source={{ uri: previewUri }}
              style={styles.previewImage}
              resizeMode="contain"
            />
          ) : null}
        </Card>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: 16 },
  btnRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  strip: { marginTop: 4 },
  thumbWrap: { marginRight: 10, position: 'relative' },
  thumb: { width: 84, height: 84, borderRadius: 12 },
  removeBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(220,38,38,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.75)' },
  previewModal: { width: '92%' },
  previewCard: { borderRadius: 16 },
  previewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  previewImage: { width: '100%', height: 340, borderRadius: 10 },
});
