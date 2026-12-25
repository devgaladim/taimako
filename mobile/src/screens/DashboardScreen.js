import React, { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet, RefreshControl,
} from 'react-native';
import { myCampaigns, kycStatus } from '../api/client';

export default function DashboardScreen({ navigation }) {
  const [items, setItems] = useState([]);
  const [kyc, setKyc] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [c, k] = await Promise.all([
        myCampaigns(),
        kycStatus().catch(() => ({ data: null })),
      ]);
      setItems(c.data || []);
      setKyc(k.data);
    } catch {
      setItems([]);
    } finally {
      setRefreshing(false);
    }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const totalCollected = items.reduce((sum, c) => sum + Number(c.collectedAmount || 0), 0);

  return (
    <View style={{ flex: 1, backgroundColor: '#f8fafc' }}>
      <View style={s.summary}>
        <Text style={s.summaryLabel}>Total collecté</Text>
        <Text style={s.summaryValue}>{totalCollected} FCFA</Text>
        <Text style={s.summarySub}>{items.length} cagnotte(s)</Text>
      </View>

      {/* Bandeau KYC */}
      {kyc && kyc.status !== 'approved' && (
        <View style={[s.kycBanner, s['kyc_' + kyc.status]]}>
          <Text style={s.kycTitle}>
            {kyc.status === 'not_submitted' && 'Vérification d\'identité recommandée'}
            {kyc.status === 'pending' && 'KYC en cours d\'examen'}
            {kyc.status === 'rejected' && 'KYC refusé'}
          </Text>
          <Text style={s.kycText}>
            Vous pouvez retirer jusqu'à {kyc.threshold} FCFA sans KYC.
          </Text>
        </View>
      )}

      <TouchableOpacity style={s.create} onPress={() => navigation.navigate('Create')}>
        <Text style={{ color: '#fff', textAlign: 'center', fontWeight: '700' }}>+ Nouvelle cagnotte</Text>
      </TouchableOpacity>

      <FlatList
        data={items}
        keyExtractor={(i) => String(i.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
        contentContainerStyle={{ padding: 12 }}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={s.card}
            onPress={() => navigation.navigate('DashboardCampaign', { shortId: item.shortId })}
          >
            <View style={{ flex: 1 }}>
              <Text style={s.title}>{item.title}</Text>
              <Text style={s.sub}>
                {item.donorsCount} don(s) · {item.collectedAmount} / {item.goalAmount} FCFA
              </Text>
              <View style={s.barBg}>
                <View style={[s.barFg, { width: `${item.progressPercent}%` }]} />
              </View>
            </View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <Text style={{ textAlign: 'center', color: '#64748b', marginTop: 40 }}>
            Aucune cagnotte pour le moment.
          </Text>
        }
      />
    </View>
  );
}

const s = StyleSheet.create({
  summary: { backgroundColor: '#059669', padding: 20 },
  summaryLabel: { color: '#a7f3d0', fontSize: 12 },
  summaryValue: { color: '#fff', fontSize: 28, fontWeight: '800', marginTop: 4 },
  summarySub: { color: '#d1fae5', fontSize: 12, marginTop: 2 },

  kycBanner: { margin: 12, padding: 12, borderRadius: 10 },
  kyc_not_submitted: { backgroundColor: '#fef3c7', borderWidth: 1, borderColor: '#fde68a' },
  kyc_pending: { backgroundColor: '#dbeafe', borderWidth: 1, borderColor: '#bfdbfe' },
  kyc_rejected: { backgroundColor: '#fee2e2', borderWidth: 1, borderColor: '#fecaca' },
  kycTitle: { fontWeight: '700', fontSize: 13, marginBottom: 2 },
  kycText: { fontSize: 11, color: '#475569' },

  create: { backgroundColor: '#0f172a', padding: 14, borderRadius: 10, marginHorizontal: 12, marginTop: 12 },
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 12, marginBottom: 10, elevation: 1 },
  title: { fontWeight: '600' },
  sub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  barBg: { height: 6, backgroundColor: '#f1f5f9', borderRadius: 4, overflow: 'hidden', marginTop: 8 },
  barFg: { height: 6, backgroundColor: '#059669' },
});
