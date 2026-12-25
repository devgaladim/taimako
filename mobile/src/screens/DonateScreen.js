import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet,
  Switch, ActivityIndicator,
} from 'react-native';
import { getCampaign, listProviders, createDonation, errorMessage } from '../api/client';
import { notify } from '../notify';

// --- Soutien à Taimako (identique au serveur, cf. donations/tip.ts) ---
const TIP_PERCENTS = [2, 3, 5, 10, 30];
const computeTip = (amount, percent) => Math.round((amount * percent) / 100);

export default function DonateScreen({ route }) {
  const { shortId } = route.params;   // l’adresse web ne porte que l’identifiant
  const [campaign, setCampaign] = useState(null);
  const [providers, setProviders] = useState([]);
  const [form, setForm] = useState({
    amount: '2000',
    tipPercent: 3,
    donorName: '',
    donorPhone: '',
    providerCode: '',
    message: '',
    isAnonymous: false,
  });
  const [tipOpen, setTipOpen] = useState(false);
  const [showComment, setShowComment] = useState(false);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [phoneError, setPhoneError] = useState(false);

  useEffect(() => {
    getCampaign(shortId).then((r) => setCampaign(r.data)).catch(() => {});
    listProviders().then((r) => setProviders(r.data)).catch(() => {});
  }, [shortId]);

  const tip = computeTip(Number(form.amount) || 0, form.tipPercent);
  const total = (Number(form.amount) || 0) + tip;

  const submit = async () => {
    if (!form.donorPhone) { setPhoneError(true); return; }
    if (!form.providerCode) { notify('Choisissez un moyen de paiement'); return; }
    setPhoneError(false);
    setLoading(true);
    try {
      const { data } = await createDonation({
        campaignShortId: shortId,
        amount: Number(form.amount),
        tipPercent: form.tipPercent,
        donorName: form.donorName,
        donorPhone: '+227' + String(form.donorPhone).replace(/\D/g, ''),
        providerCode: form.providerCode,
        message: showComment ? form.message : '',
        isAnonymous: form.isAnonymous,
      });
      setResult(data.payment);
    } catch (e) {
      notify('Erreur', errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  if (!campaign) return <ActivityIndicator style={{ flex: 1 }} color="#059669" />;

  return (
    <ScrollView style={{ backgroundColor: '#fff' }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>

      {/* Header badge */}
      <View style={s.header}>
        <View style={s.badge}><Text style={s.badgeText}>taimako</Text></View>
        <Text style={s.headerTitle} numberOfLines={1}>{campaign.title}</Text>
      </View>

      {/* Montant du don */}
      <Text style={s.label}>Entrez votre montant</Text>
      <View style={s.amountBox}>
        <TextInput
          style={s.amountInput} keyboardType="numeric"
          value={form.amount}
          onChangeText={(v) => setForm({ ...form, amount: v.replace(/[^0-9]/g, '') })}
        />
        <Text style={s.amountSuffix}>FCFA</Text>
      </View>

      {/* Soutien à Taimako : liste déroulante 2, 3, 5, 10 ou 30 % */}
      <View style={s.tipContainer}>
        <View style={s.tipRow}>
          <Text style={s.tipLabel}>❤️ Soutenir Taimako</Text>
          <TouchableOpacity
            style={s.tipSelect} onPress={() => setTipOpen(!tipOpen)}
            accessibilityRole="button" accessibilityLabel="Choisir le pourcentage de soutien"
          >
            <Text style={s.tipValue}>{form.tipPercent} %  ▾</Text>
          </TouchableOpacity>
        </View>
        {tipOpen && (
          <View style={s.tipMenu}>
            {TIP_PERCENTS.map((p) => (
              <TouchableOpacity
                key={p} style={[s.tipOption, p === form.tipPercent && s.tipOptionActive]}
                onPress={() => { setForm({ ...form, tipPercent: p }); setTipOpen(false); }}
              >
                <Text style={s.tipValue}>{p} %</Text>
                <Text style={s.tipHint}>{computeTip(Number(form.amount) || 0, p)} FCFA</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
        <Text style={s.tipHint}>{tip} FCFA ajoutés à votre don.</Text>
      </View>

      {/* Nom */}
      <TextInput
        style={[s.input, s.inputBlue]} placeholder="Votre nom"
        value={form.donorName} onChangeText={(v) => setForm({ ...form, donorName: v })}
      />

      {/* Téléphone */}
      <View style={s.phoneRow}>
        <View style={s.cc}><Text>🇳🇪 +227</Text></View>
        <TextInput
          style={[s.input, { flex: 1 }]} keyboardType="phone-pad" placeholder="Téléphone"
          value={form.donorPhone}
          onChangeText={(v) => { setForm({ ...form, donorPhone: v }); setPhoneError(false); }}
        />
      </View>
      {phoneError && <Text style={s.error}>Veuillez saisir votre numéro de téléphone</Text>}

      {/* Providers */}
      <View style={s.providerGrid}>
        {providers.map((p) => {
          const active = form.providerCode === p.code;
          return (
            <TouchableOpacity
              key={p.code} onPress={() => setForm({ ...form, providerCode: p.code })}
              style={[s.providerCard, active && s.providerCardActive]}
            >
              <View style={[s.providerIcon, { backgroundColor: p.bg || '#f3f4f6' }]}>
                <Text style={{ color: p.color || '#111', fontWeight: '700' }}>{p.initials || '?'}</Text>
              </View>
              <Text style={s.providerLabel} numberOfLines={2}>{p.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Toggles */}
      <View style={s.toggleRow}>
        <Text>Anonyme</Text>
        <Switch
          value={form.isAnonymous}
          onValueChange={(v) => setForm({ ...form, isAnonymous: v })}
          trackColor={{ true: '#059669' }}
        />
      </View>
      <View style={s.toggleRow}>
        <Text>Commentaire</Text>
        <Switch value={showComment} onValueChange={setShowComment} trackColor={{ true: '#059669' }} />
      </View>
      {showComment && (
        <TextInput
          style={[s.input, { height: 70 }]} multiline placeholder="Commentaire (facultatif)..."
          value={form.message} onChangeText={(v) => setForm({ ...form, message: v })}
        />
      )}

      {/* Bouton total */}
      <TouchableOpacity style={s.submit} onPress={submit} disabled={loading}>
        {loading
          ? <ActivityIndicator color="#fff" />
          : <Text style={s.submitText}>Valider ({total} FCFA)</Text>}
      </TouchableOpacity>

      {/* Résultat */}
      {result && (
        <View style={s.result}>
          <Text style={{ fontWeight: '700', marginBottom: 4 }}>Statut : {result.status}</Text>
          <Text>{result.instructions?.message}</Text>
          {result.instructions?.type === 'ussd' && (
            <Text style={{ fontSize: 22, fontWeight: '700', marginTop: 6 }}>{result.instructions.code}</Text>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 12, borderBottomWidth: 1, borderColor: '#e5e7eb', marginBottom: 16 },
  badge: { backgroundColor: '#7c3aed', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  headerTitle: { flex: 1, fontWeight: '600' },

  label: { fontSize: 13, color: '#475569', marginBottom: 6 },

  amountBox: { position: 'relative', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
  amountInput: { fontSize: 22, fontWeight: '700' },
  amountSuffix: { position: 'absolute', right: 14, top: 16, color: '#065f46', fontWeight: '700' },

  // Pourboire (nouveau design)
  tipContainer: { backgroundColor: '#fef2f2', borderRadius: 10, padding: 12, marginTop: 12 },
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tipLabel: { flex: 1, fontSize: 13, fontWeight: '600', color: '#7f1d1d' },
  tipSelect: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#fecaca', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8, minWidth: 90, alignItems: 'center' },
  tipValue: { fontSize: 14, fontWeight: '600', color: '#111' },
  tipMenu: { alignSelf: 'flex-end', width: 160, backgroundColor: '#fff', borderWidth: 1, borderColor: '#fecaca', borderRadius: 8, marginTop: 6 },
  tipOption: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 10 },
  tipOptionActive: { backgroundColor: '#fee2e2' },
  tipHint: { fontSize: 11, color: '#991b1b', marginTop: 4 },

  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 10, backgroundColor: '#fff', marginTop: 12 },
  inputBlue: { backgroundColor: '#eff6ff', borderColor: '#dbeafe' },
  phoneRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  cc: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 10, justifyContent: 'center', backgroundColor: '#fff' },
  error: { color: '#dc2626', fontSize: 12, marginTop: 4 },

  providerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  providerCard: { width: '31%', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, padding: 8, alignItems: 'center', gap: 4 },
  providerCardActive: { borderColor: '#059669', borderWidth: 2, backgroundColor: '#ecfdf5' },
  providerIcon: { width: 36, height: 36, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  providerLabel: { fontSize: 10, textAlign: 'center' },

  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 },

  submit: { backgroundColor: '#334155', padding: 14, borderRadius: 10, marginTop: 16 },
  submitText: { color: '#fff', textAlign: 'center', fontWeight: '700', fontSize: 16 },

  result: { marginTop: 16, padding: 14, borderRadius: 10, backgroundColor: '#ecfdf5', borderWidth: 1, borderColor: '#a7f3d0' },
});
