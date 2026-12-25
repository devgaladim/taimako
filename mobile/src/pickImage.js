import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';

/** Ouvre la galerie (ou le sélecteur de fichiers sur le web). Renvoie null si annulé. */
export async function pickImage() {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    allowsEditing: true,
    aspect: [16, 9],
    quality: 0.7,          // réduit le poids pour les connexions lentes
  });
  return result.canceled ? null : result.assets[0];
}

/** Ajoute l'image au formulaire, au format attendu par le navigateur ou par le téléphone. */
export async function appendImage(form, field, asset) {
  if (Platform.OS === 'web') {
    const blob = await (await fetch(asset.uri)).blob();
    form.append(field, blob, 'photo');
  } else {
    form.append(field, { uri: asset.uri, name: 'photo.jpg', type: asset.mimeType || 'image/jpeg' });
  }
}
