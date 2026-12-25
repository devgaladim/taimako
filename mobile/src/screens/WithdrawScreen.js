import React, { useEffect, useState, useMemo } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet,
  ActivityIndicator,
} from 'react-native';
import {
  listProviders, requestPayout, payoutQuote, getCampaign, campaignBalance, errorMessage,
} from '../api/client';
import { notify } from '../notify';

export default function WithdrawScreen({ route, navigation }) {
  const { shortId } = route.params;
  const [balance, setBalance] = useState(0);
  const [providers, setProviders] = useState([]);
  const [form, setForm] = useState({
    amount: '',
    destinationPhone: '',
    destinationName: '',
    providerCode: '',
  });
  const [fee, setFee] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    listProviders().then((r) => setProviders(r.data)).catch(() => {});
    campaignBalance(shortId).then((r) => setBalance(r.data.availableBalance || 0)).catch(() => {});
    getCampaign(shortId)
      .then((r) => setForm((f) => ({ ...f, destinationName: f.destinationName || r.data.beneficiaryName })))
      .catch(() => {});
  }, [shortId]);

  // Recalcul des frais serveur (debounced) — actuellement 0 %, prévu pour l'avenir
  useEffect(() => {
    const a = Number(form.amount) || 0;
    if (a <= 0) { setFee(0); return; }
    const t = setTimeout(() => {
      payoutQuote(a)
        .then(({ data }) => setFee(data.fee || 0))
        .catch(() => setFee(0));
    }, 300);
    return () => clearTimeout(t);
  }, [form.amount]);

  const total = useMemo(() => (Number(form.amount) || 0) + fee, [form.amount, fee]);

  const submit = async () => {
    if (!form.amount || !form.destinationPhone || !form.providerCode) {
      notify('Champs manquants');
      return;
    }
    setLoading(true);
    try {
      await requestPayout(shortId, {
        amount: Number(form.amount),
        destinationPhone: '+227' + form.destinationPhone.replace(/\D/g, ''),
        destinationName: form.destinationName,
        providerCode: form.providerCode,
      });
      notify('Retrait demandé', 'Le retrait est en cours de traitement.');
      navigation.goBack();
    } catch (e) {
      notify('Erreur', errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={{ backgroundColor: '#fff' }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Text style={s.title}>Retirer les fonds</Text>
      <Text style={s.sub}>
        Solde disponible : <Text style={{ color: '#059669', fontWeight: '700' }}>{balance} FCFA</Text>
      </Text>

      <Text style={s.label}>Montant (FCFA)</Text>
      <TextInput
        style={s.input} keyboardType="numeric" value={form.amount}
        onChangeText={(v) => setForm({ ...form, amount: v.replace(/[^0-9]/g, '') })}
      />

      {/* Encart frais/total — n'apparaît que si des frais sont applicables */}
      {fee > 0 && (
        <View style={s.quote}>
          <Text style={{ fontSize: 13 }}>Frais plateforme : <Text style={{ fontWeight: '700' }}>{fee} FCFA</Text></Text>
          <Text style={{ fontSize: 13 }}>Débité du solde : <Text style={{ fontWeight: '700' }}>{total} FCFA</Text></Text>
        </View>
      )}

      <Text style={s.label}>Numéro qui reçoit</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={s.cc}><Text>🇳🇪 +227</Text></View>
        <TextInput
          style={[s.input, { flex: 1, marginTop: 0 }]} keyboardType="phone-pad"
          value={form.destinationPhone}
          onChangeText={(v) => setForm({ ...form, destinationPhone: v })}
        />
      </View>

      <Text style={s.label}>Nom du destinataire</Text>
      <TextInput
        style={s.input} value={form.destinationName}
        onChangeText={(v) => setForm({ ...form, destinationName: v })}
      />

      <Text style={s.label}>Opérateur</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {providers.map((p) => {
          const active = form.providerCode === p.code;
          return (
            <TouchableOpacity
              key={p.code} onPress={() => setForm({ ...form, providerCode: p.code })}
              style={[s.pcard, active && s.pcardActive, !p.supportsPayout && { opacity: 0.7 }]}
            >
              <View style={[s.picon, { backgroundColor: p.bg }]}>
                <Text style={{ color: p.color, fontWeight: '700' }}>{p.initials}</Text>
              </View>
              <Text style={s.plabel} numberOfLines={2}>{p.label}</Text>
              {!p.supportsPayout && <Text style={{ fontSize: 9, color: '#d97706' }}>manuel (24h)</Text>}
            </TouchableOpacity>
          );
        })}
      </View>

      <TouchableOpacity style={s.btn} onPress={submit} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Confirmer le retrait</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  title: { fontSize: 20, fontWeight: '700' },
  sub: { color: '#64748b', marginTop: 4, marginBottom: 16 },
  label: { fontSize: 13, color: '#475569', marginTop: 12, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 10, backgroundColor: '#fff', marginTop: 4 },
  cc: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 10, justifyContent: 'center' },
  quote: { backgroundColor: '#f8fafc', padding: 10, borderRadius: 8, marginTop: 10, gap: 4 },
  pcard: { width: '31%', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, padding: 8, alignItems: 'center', gap: 4 },
  pcardActive: { borderColor: '#059669', borderWidth: 2, backgroundColor: '#ecfdf5' },
  picon: { width: 32, height: 32, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  plabel: { fontSize: 10, textAlign: 'center' },
  btn: { backgroundColor: '#059669', padding: 14, borderRadius: 10, marginTop: 20 },
  btnText: { color: '#fff', textAlign: 'center', fontWeight: '700', fontSize: 16 },
});
