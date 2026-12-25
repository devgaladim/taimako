import React, { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, RefreshControl,
} from 'react-native';
import { getCampaign, campaignDonations, campaignPayouts, campaignBalance } from '../api/client';

const statusColors = {
  success: { bg: '#d1fae5', fg: '#065f46' },
  failed: { bg: '#fee2e2', fg: '#991b1b' },
  processing: { bg: '#dbeafe', fg: '#1e40af' },
  pending: { bg: '#f1f5f9', fg: '#475569' },
  cancelled: { bg: '#f1f5f9', fg: '#475569' },
};

export default function DashboardCampaignScreen({ route, navigation }) {
  const { shortId } = route.params;
  const [campaign, setCampaign] = useState(null);
  const [donations, setDonations] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [balance, setBalance] = useState(0);
  const [tab, setTab] = useState('donations');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [c, d, p, b] = await Promise.all([
        getCampaign(shortId),
        campaignDonations(shortId),
        campaignPayouts(shortId),
        campaignBalance(shortId),
      ]);
      setCampaign(c.data);
      setDonations(d.data || []);
      setPayouts(p.data || []);
      setBalance(b.data.availableBalance || 0);
    } finally {
      setRefreshing(false);
    }
  }, [shortId]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!campaign) return <ActivityIndicator style={{ flex: 1 }} color="#059669" />;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: '#f8fafc' }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
    >
      <View style={s.hero}>
        <Text style={s.heroTitle} numberOfLines={2}>{campaign.title}</Text>
        <Text style={s.heroAmount}>{campaign.collectedAmount} FCFA</Text>
        <Text style={s.heroSub}>collectés sur {campaign.goalAmount}</Text>
      </View>

      <View style={s.kpis}>
        <Kpi label="Donateurs" value={campaign.donorsCount} />
        <Kpi label="Progression" value={`${campaign.progressPercent}%`} />
        <Kpi label="Disponible" value={`${balance}`} accent />
      </View>

      <TouchableOpacity
        style={s.withdrawBtn}
        onPress={() => navigation.navigate('Withdraw', { shortId })}
      >
        <Text style={s.withdrawText}>Retirer les fonds</Text>
      </TouchableOpacity>

      <View style={s.tabs}>
        <TabBtn label={`Dons (${donations.length})`} active={tab === 'donations'} onPress={() => setTab('donations')} />
        <TabBtn label={`Retraits (${payouts.length})`} active={tab === 'payouts'} onPress={() => setTab('payouts')} />
      </View>

      <View style={{ padding: 12 }}>
        {tab === 'donations'
          ? donations.map((d) => (
              <View key={d.id} style={s.row}>
                <View style={{ flex: 1 }}>
                  <Text style={s.rowTitle}>{d.displayName}</Text>
                  {!!d.message && <Text style={s.rowSub}>{d.message}</Text>}
                  <Text style={s.rowMeta}>
                    {new Date(d.createdAt).toLocaleString('fr-FR')} · {d.providerCode}
                  </Text>
                </View>
                <Text style={s.rowAmount}>{d.amount}</Text>
              </View>
            ))
          : payouts.map((p) => {
              const c = statusColors[p.status] || statusColors.pending;
              return (
                <View key={p.id} style={s.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.rowTitle}>{p.destinationPhone}</Text>
                    <Text style={s.rowMeta}>
                      {new Date(p.createdAt).toLocaleString('fr-FR')} · {p.providerCode}
                    </Text>
                    {!!p.failureReason && (
                      <Text style={{ color: '#dc2626', fontSize: 11, marginTop: 2 }}>{p.failureReason}</Text>
                    )}
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={s.rowAmount}>{p.amount}</Text>
                    <View style={[s.badge, { backgroundColor: c.bg }]}>
                      <Text style={{ color: c.fg, fontSize: 10, fontWeight: '600' }}>{p.status}</Text>
                    </View>
                  </View>
                </View>
              );
            })}
        {((tab === 'donations' && donations.length === 0) || (tab === 'payouts' && payouts.length === 0)) && (
          <Text style={{ textAlign: 'center', color: '#94a3b8', padding: 30 }}>Rien pour le moment.</Text>
        )}
      </View>
    </ScrollView>
  );
}

const Kpi = ({ label, value, accent }) => (
  <View style={s.kpi}>
    <Text style={s.kpiLabel}>{label}</Text>
    <Text style={[s.kpiValue, accent && { color: '#059669' }]}>{value}</Text>
  </View>
);

const TabBtn = ({ label, active, onPress }) => (
  <TouchableOpacity onPress={onPress} style={[s.tabBtn, active && s.tabBtnActive]}>
    <Text style={{ color: active ? '#059669' : '#64748b', fontWeight: '600' }}>{label}</Text>
  </TouchableOpacity>
);

const s = StyleSheet.create({
  hero: { backgroundColor: '#059669', padding: 20 },
  heroTitle: { color: '#d1fae5', fontSize: 14 },
  heroAmount: { color: '#fff', fontSize: 28, fontWeight: '800', marginTop: 8 },
  heroSub: { color: '#a7f3d0', fontSize: 12 },

  kpis: { flexDirection: 'row', gap: 8, padding: 12 },
  kpi: { flex: 1, backgroundColor: '#fff', padding: 12, borderRadius: 10 },
  kpiLabel: { fontSize: 10, color: '#64748b', textTransform: 'uppercase' },
  kpiValue: { fontSize: 18, fontWeight: '700', marginTop: 4 },

  withdrawBtn: { marginHorizontal: 12, backgroundColor: '#0f172a', padding: 14, borderRadius: 10 },
  withdrawText: { color: '#fff', textAlign: 'center', fontWeight: '700' },

  tabs: { flexDirection: 'row', backgroundColor: '#fff', marginTop: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#e2e8f0' },
  tabBtn: { flex: 1, padding: 12, alignItems: 'center', borderBottomWidth: 2, borderColor: 'transparent' },
  tabBtnActive: { borderColor: '#059669' },

  row: { flexDirection: 'row', gap: 8, backgroundColor: '#fff', padding: 12, borderRadius: 10, marginBottom: 8 },
  rowTitle: { fontWeight: '600' },
  rowSub: { color: '#64748b', fontSize: 12, marginTop: 2 },
  rowMeta: { color: '#94a3b8', fontSize: 11, marginTop: 2 },
  rowAmount: { fontWeight: '700', color: '#065f46' },
  badge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999, marginTop: 4 },
});
