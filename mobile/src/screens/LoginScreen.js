import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator,
} from 'react-native';
import { login, register, errorMessage } from '../api/client';
import { notify } from '../notify';

export default function LoginScreen({ onLogin }) {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [signup, setSignup] = useState(false);
  const [fullName, setFullName] = useState('');

  const submit = async () => {
    if (!phone || !password || (signup && !fullName)) { notify('Champs manquants'); return; }
    setLoading(true);
    try {
      const number = '+227' + phone.replace(/\D/g, '');
      if (signup) await register(number, password, fullName);
      else await login(number, password);
      onLogin?.();
    } catch (e) {
      notify('Erreur', errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={s.wrap}>
      <Text style={s.title}>{signup ? 'Créer un compte' : 'Se connecter'}</Text>

      {signup && (
        <>
          <Text style={s.label}>Nom complet</Text>
          <TextInput style={s.input} value={fullName} onChangeText={setFullName} />
        </>
      )}

      <Text style={s.label}>Téléphone</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={s.cc}><Text>🇳🇪 +227</Text></View>
        <TextInput
          style={[s.input, { flex: 1 }]} keyboardType="phone-pad"
          value={phone} onChangeText={setPhone} placeholder="90 00 00 00"
        />
      </View>

      <Text style={s.label}>Mot de passe</Text>
      <TextInput style={s.input} secureTextEntry value={password} onChangeText={setPassword} />

      <TouchableOpacity style={s.btn} onPress={submit} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>{signup ? 'Créer mon compte' : 'Connexion'}</Text>}
      </TouchableOpacity>
      <TouchableOpacity onPress={() => setSignup(!signup)}>
        <Text style={{ textAlign: 'center', color: '#059669', marginTop: 12 }}>
          {signup ? 'J’ai déjà un compte' : 'Créer un compte'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, padding: 20, backgroundColor: '#fff', gap: 8 },
  title: { fontSize: 22, fontWeight: '700', marginBottom: 16 },
  label: { fontSize: 13, color: '#475569', marginTop: 8 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 10, backgroundColor: '#fff' },
  cc: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 10, justifyContent: 'center' },
  btn: { backgroundColor: '#059669', padding: 14, borderRadius: 10, marginTop: 20 },
  btnText: { color: '#fff', textAlign: 'center', fontWeight: '700', fontSize: 16 },
});
