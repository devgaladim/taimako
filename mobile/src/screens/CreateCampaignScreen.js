import React, { useState } from 'react';
import { Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator, Image } from 'react-native';
import { createCampaign, errorMessage } from '../api/client';
import { notify } from '../notify';
import { pickImage, appendImage } from '../pickImage';

export default function CreateCampaignScreen({ navigation }) {
  const [form, setForm] = useState({ title: '', description: '', goalAmount: '', beneficiaryName: '' });
  const [loading, setLoading] = useState(false);
  const [image, setImage] = useState(null);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async () => {
    setLoading(true);
    try {
      const body = new FormData();
      Object.entries(form).forEach(([key, value]) => body.append(key, value));
      if (image) await appendImage(body, 'cover', image);
      const { data } = await createCampaign(body);
      navigation.replace('DashboardCampaign', { shortId: data.shortId });
    } catch (e) {
      notify('Erreur', errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={{ backgroundColor: '#fff' }} contentContainerStyle={{ padding: 16 }}>
      <Text style={s.label}>Photo de la cagnotte (facultative)</Text>
      <TouchableOpacity style={s.photo} onPress={async () => { const a = await pickImage(); if (a) setImage(a); }}>
        {image
          ? <Image source={{ uri: image.uri }} style={s.preview} />
          : <Text style={s.photoText}>+ Ajouter une photo</Text>}
      </TouchableOpacity>
      {image && (
        <TouchableOpacity onPress={() => setImage(null)}>
          <Text style={{ color: '#dc2626', marginTop: 6 }}>Retirer la photo</Text>
        </TouchableOpacity>
      )}
      <Text style={s.label}>Titre</Text>
      <TextInput style={s.input} value={form.title} onChangeText={set('title')} />
      <Text style={s.label}>Description (20 caractères au moins)</Text>
      <TextInput style={[s.input, { height: 120 }]} multiline value={form.description} onChangeText={set('description')} />
      <Text style={s.label}>Objectif en FCFA (1000 au moins)</Text>
      <TextInput
        style={s.input} keyboardType="numeric" value={form.goalAmount}
        onChangeText={(v) => set('goalAmount')(v.replace(/[^0-9]/g, ''))}
      />
      <Text style={s.label}>Nom du bénéficiaire</Text>
      <TextInput style={s.input} value={form.beneficiaryName} onChangeText={set('beneficiaryName')} />
      <TouchableOpacity style={s.btn} onPress={submit} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Créer la cagnotte</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  label: { fontSize: 13, color: '#475569', marginTop: 12, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 10, backgroundColor: '#fff', textAlignVertical: 'top' },
  photo: { height: 180, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: '#94a3b8', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  preview: { width: '100%', height: '100%' },
  photoText: { color: '#059669', fontWeight: '600' },
  btn: { backgroundColor: '#059669', padding: 14, borderRadius: 10, marginTop: 20 },
  btnText: { color: '#fff', textAlign: 'center', fontWeight: '700', fontSize: 16 },
});
