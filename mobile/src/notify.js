import { Alert, Platform } from 'react-native';

// Alert.alert ne fait rien dans un navigateur : on passe par window.alert sur le web.
export function notify(title, message) {
  if (Platform.OS === 'web') window.alert(message ? `${title}\n\n${message}` : title);
  else Alert.alert(title, message);
}
