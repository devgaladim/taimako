import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, Image, StyleSheet,
  ActivityIndicator, RefreshControl, useWindowDimensions,
} from 'react-native';
import { listCampaigns } from '../api/client';

export default function HomeScreen({ navigation }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { width } = useWindowDimensions();
  const columns = width >= 900 ? 3 : width >= 600 ? 2 : 1;

  const load = useCallback(async () => {
    try {
      const { data } = await listCampaigns();
      // NestJS renvoie { items, total, page, pageSize }
      setItems(data.items || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <ActivityIndicator style={{ flex: 1 }} color="#059669" />;

  return (
    <FlatList
      data={items}
      key={columns}
      numColumns={columns}
      columnWrapperStyle={columns > 1 ? { gap: 12 } : undefined}
      keyExtractor={(i) => String(i.id)}
      contentContainerStyle={{ padding: 12 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => { setRefreshing(true); load(); }}
        />
      }
      renderItem={({ item }) => (
        <TouchableOpacity
          style={[s.card, columns > 1 && { flex: 1, maxWidth: `${96 / columns}%` }]}
          onPress={() => navigation.navigate('Campaign', { shortId: item.shortId })}
        >
          {item.coverUrl ? (
            <Image source={{ uri: item.coverUrl }} style={s.cover} />
          ) : (
            <View style={[s.cover, s.coverEmpty]}>
              <Text style={{ color: '#065f46', fontWeight: '600' }}>Taimako</Text>
            </View>
          )}
          <View style={{ padding: 12 }}>
            <Text style={s.title}>{item.title}</Text>
            <View style={s.barBg}>
              <View style={[s.barFg, { width: `${item.progressPercent}%` }]} />
            </View>
            <Text style={s.sub}>
              {item.collectedAmount} / {item.goalAmount} FCFA · {item.donorsCount} don(s)
            </Text>
          </View>
        </TouchableOpacity>
      )}
      ListEmptyComponent={
        <Text style={{ textAlign: 'center', color: '#6b7280', marginTop: 40 }}>
          Aucune cagnotte.
        </Text>
      }
    />
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: 12, marginBottom: 12, overflow: 'hidden', elevation: 1 },
  cover: { width: '100%', height: 140 },
  coverEmpty: { backgroundColor: '#d1fae5', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 16, fontWeight: '600', marginBottom: 8 },
  barBg: { height: 6, backgroundColor: '#f1f5f9', borderRadius: 4, overflow: 'hidden' },
  barFg: { height: 6, backgroundColor: '#059669' },
  sub: { fontSize: 12, color: '#6b7280', marginTop: 6 },
});
