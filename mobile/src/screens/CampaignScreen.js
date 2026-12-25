import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, Image, TouchableOpacity, StyleSheet, ActivityIndicator,
} from 'react-native';
import { getCampaign, listCampaignUpdates } from '../api/client';

export default function CampaignScreen({ route, navigation }) {
  const { shortId } = route.params;
  const [c, setC] = useState(null);
  const [updates, setUpdates] = useState([]);

  useEffect(() => {
    Promise.all([getCampaign(shortId), listCampaignUpdates(shortId)])
      .then(([campaignRes, updatesRes]) => {
        setC(campaignRes.data);
        setUpdates(updatesRes.data || []);
      })
      .catch(() => {});
  }, [shortId]);

  if (!c) return <ActivityIndicator style={{ flex: 1 }} color="#059669" />;

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      {c.coverUrl && (
        <Image source={{ uri: c.coverUrl }}
               style={{ width: '100%', height: 200, borderRadius: 12, marginBottom: 12 }} />
      )}
      <Text style={{ fontSize: 22, fontWeight: '700' }}>{c.title}</Text>
      <Text style={{ color: '#6b7280', marginBottom: 8 }}>
        Bénéficiaire : {c.beneficiaryName}
      </Text>

      <View style={s.progressCard}>
        <Text style={s.amount}>{c.collectedAmount} FCFA</Text>
        <Text style={s.sub}>sur {c.goalAmount} FCFA</Text>
        <View style={s.barBg}>
          <View style={[s.barFg, { width: `${c.progressPercent}%` }]} />
        </View>
        <Text style={s.donors}>{c.donorsCount} donateur(s)</Text>
      </View>

      <Text style={{ lineHeight: 20 }}>{c.description}</Text>

      {updates.length > 0 && (
        <View style={{ marginTop: 20 }}>
          <Text style={{ fontSize: 16, fontWeight: '600', marginBottom: 8 }}>
            Actualités ({updates.length})
          </Text>
          {updates.map((u) => (
            <View key={u.id} style={s.updateCard}>
              <Text style={s.updateMeta}>
                {new Date(u.createdAt).toLocaleDateString('fr-FR')} · {u.author?.fullName || 'Créateur'}
              </Text>
              <Text style={s.updateTitle}>{u.title}</Text>
              {u.imageUrl && (
                <Image source={{ uri: u.imageUrl }} style={s.updateImg} />
              )}
              <Text style={{ fontSize: 13, color: '#334155' }}>{u.body}</Text>
            </View>
          ))}
        </View>
      )}

      <TouchableOpacity style={s.btn} onPress={() => navigation.navigate('Donate', { shortId: c.shortId })}>
        <Text style={s.btnText}>Faire un don</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  progressCard: { backgroundColor: '#fff', padding: 14, borderRadius: 12, marginVertical: 12 },
  amount: { fontSize: 24, color: '#047857', fontWeight: '700' },
  sub: { color: '#6b7280' },
  barBg: { height: 6, backgroundColor: '#f1f5f9', borderRadius: 4, marginVertical: 8, overflow: 'hidden' },
  barFg: { height: 6, backgroundColor: '#059669' },
  donors: { color: '#6b7280', fontSize: 12 },
  updateCard: { backgroundColor: '#fff', padding: 12, borderRadius: 10, marginBottom: 8 },
  updateMeta: { fontSize: 10, color: '#94a3b8', marginBottom: 2 },
  updateTitle: { fontWeight: '600', marginBottom: 4 },
  updateImg: { width: '100%', height: 160, borderRadius: 8, marginVertical: 6 },
  btn: { backgroundColor: '#059669', padding: 14, borderRadius: 10, marginTop: 20 },
  btnText: { color: '#fff', textAlign: 'center', fontWeight: '700', fontSize: 16 },
});
