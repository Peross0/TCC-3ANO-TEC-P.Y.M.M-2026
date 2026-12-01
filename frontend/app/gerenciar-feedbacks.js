import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import FadeIn from '../components/ui/FadeIn';
import { apiFetch, clearSession, getSession } from '../lib/api';
import { colors, theme } from '../lib/theme';

const STATUSES = [
  { id: 'PENDING', label: 'Pendente' },
  { id: 'IN_REVIEW', label: 'Em análise' },
  { id: 'ANSWERED', label: 'Respondido' },
  { id: 'DONE', label: 'Concluído' },
];
const CATEGORY_LABELS = {
  SUGGESTION: 'Sugestão',
  CRITICISM: 'Crítica',
  PROBLEM: 'Problema',
  PRAISE: 'Elogio',
  OTHER: 'Outro',
};
const FILTERS = [
  { id: 'all', label: 'Todos' },
  { id: 'CANDIDATE', label: 'Candidatos', param: 'user_type' },
  { id: 'RECRUITER', label: 'Empresas', param: 'user_type' },
  { id: 'PENDING', label: 'Pendentes', param: 'status' },
  { id: 'IN_REVIEW', label: 'Em análise', param: 'status' },
  { id: 'ANSWERED', label: 'Respondidos', param: 'status' },
  { id: 'DONE', label: 'Concluídos', param: 'status' },
];
const statusLabel = (id) => STATUSES.find((s) => s.id === id)?.label || id;
const typeLabel = (type) => (type === 'RECRUITER' ? 'Empresa' : 'Candidato');
const formatDateTime = (value) => (value ? new Date(value).toLocaleString('pt-BR') : '—');

export default function GerenciarFeedbacks() {
  const [authorized, setAuthorized] = useState(null);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [data, setData] = useState({ data: [], summary: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [reply, setReply] = useState('');
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    getSession().then(({ token, user }) => {
      if (!token || user?.user_type !== 'ADMIN') {
        router.replace('/login');
        return;
      }
      setAuthorized(true);
    });
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!authorized) return undefined;
    let active = true;
    const active_filter = FILTERS.find((f) => f.id === filter);
    const params = new URLSearchParams({ limit: '100' });
    if (active_filter?.param) params.set(active_filter.param, active_filter.id);
    if (query) params.set('search', query);
    apiFetch(`/admin/feedbacks?${params}`)
      .then((result) => { if (active) { setData(result); setError(''); } })
      .catch((e) => { if (active) setError(e.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [authorized, filter, query, reload]);

  const open = (item) => {
    setSelected(item);
    setReply(item.admin_response || '');
    setModalError('');
  };

  const apply = (updated) => {
    setSelected(updated);
    setReload((n) => n + 1);
  };

  const changeStatus = async (status) => {
    setSaving(true);
    setModalError('');
    try {
      apply(await apiFetch(`/admin/feedbacks/${selected.id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }));
    } catch (e) {
      setModalError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const sendReply = async () => {
    if (reply.trim().length < 2) {
      setModalError('Escreva uma resposta antes de enviar.');
      return;
    }
    setSaving(true);
    setModalError('');
    try {
      apply(await apiFetch(`/admin/feedbacks/${selected.id}/response`, {
        method: 'PUT',
        body: JSON.stringify({ response: reply.trim() }),
      }));
    } catch (e) {
      setModalError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const signOut = async () => {
    await clearSession();
    router.replace('/');
  };

  if (!authorized) {
    return <View style={styles.center}><ActivityIndicator color={colors.primary} /></View>;
  }

  const summary = data.summary;
  const cards = [
    ['Total', summary?.total], ['Pendentes', summary?.PENDING], ['Em análise', summary?.IN_REVIEW],
    ['Respondidos', summary?.ANSWERED], ['Concluídos', summary?.DONE],
  ];

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.flex}>
            <Text style={styles.title}>Gerenciar Feedbacks</Text>
            <Text style={styles.subtitle}>Mensagens enviadas por candidatos e empresas</Text>
          </View>
          <Pressable style={styles.ghostButton} onPress={() => router.push('/historico-atividades')} accessibilityRole="button">
            <Feather name="activity" size={16} color={colors.textSecondary} />
            <Text style={styles.ghostText}>Histórico de Atividades</Text>
          </Pressable>
          <Pressable style={styles.ghostButton} onPress={signOut} accessibilityRole="button">
            <Feather name="log-out" size={16} color={colors.textSecondary} />
            <Text style={styles.ghostText}>Sair</Text>
          </Pressable>
        </View>

        <View style={styles.summaryRow}>
          {cards.map(([label, value], index) => (
            <FadeIn key={label} index={index} style={styles.summaryFade}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryValue}>{value ?? '–'}</Text>
              <Text style={styles.summaryLabel}>{label}</Text>
            </View>
            </FadeIn>
          ))}
        </View>

        <View style={styles.searchBox}>
          <Feather name="search" size={17} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Buscar por nome, assunto ou conteúdo"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Buscar feedbacks"
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <Pressable key={f.id} onPress={() => { setFilter(f.id); setLoading(true); }} style={[styles.filter, active && styles.filterActive]} accessibilityRole="button">
                <Text style={[styles.filterText, active && styles.filterTextActive]}>{f.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {loading ? <ActivityIndicator color={colors.primary} style={styles.loader} /> : null}
        {!loading && !error && data.data.length === 0 ? <Text style={styles.empty}>Nenhum feedback encontrado.</Text> : null}

        {data.data.map((item, index) => (
          <FadeIn key={item.id} index={index}>
          <Pressable style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]} onPress={() => open(item)} accessibilityRole="button">
            <View style={styles.rowTop}>
              <Text style={styles.rowSubject} numberOfLines={1}>{item.subject}</Text>
              <View style={styles.badge}><Text style={styles.badgeText}>{statusLabel(item.status)}</Text></View>
            </View>
            <Text style={styles.rowMeta} numberOfLines={1}>
              {item.user_name} · {typeLabel(item.user_type)} · {CATEGORY_LABELS[item.category] || item.category} · {formatDateTime(item.created_at)}
            </Text>
          </Pressable>
          </FadeIn>
        ))}
      </ScrollView>

      <Modal visible={Boolean(selected)} transparent animationType="fade" onRequestClose={() => setSelected(null)}>
        <View style={styles.overlay}>
          <View style={styles.modal}>
            {selected ? (
              <ScrollView>
                <View style={styles.rowTop}>
                  <Text style={[styles.title, styles.flex]}>{selected.subject}</Text>
                  <Pressable onPress={() => setSelected(null)} accessibilityRole="button" accessibilityLabel="Fechar">
                    <Feather name="x" size={22} color={colors.textSecondary} />
                  </Pressable>
                </View>
                <Text style={styles.rowMeta}>
                  {selected.user_name} · {typeLabel(selected.user_type)}{selected.user_email ? ` · ${selected.user_email}` : ''}
                </Text>
                <Text style={styles.rowMeta}>
                  {CATEGORY_LABELS[selected.category] || selected.category} · Enviado em {formatDateTime(selected.created_at)}
                </Text>
                <Text style={styles.message}>{selected.message}</Text>

                <Text style={styles.sectionLabel}>Status</Text>
                <View style={styles.statusRow}>
                  {STATUSES.map((s) => (
                    <Pressable
                      key={s.id}
                      disabled={saving}
                      onPress={() => changeStatus(s.id)}
                      style={[styles.filter, selected.status === s.id && styles.filterActive]}
                      accessibilityRole="button"
                    >
                      <Text style={[styles.filterText, selected.status === s.id && styles.filterTextActive]}>{s.label}</Text>
                    </Pressable>
                  ))}
                </View>

                <Text style={styles.sectionLabel}>
                  Resposta administrativa{selected.responded_at ? ` (${formatDateTime(selected.responded_at)})` : ''}
                </Text>
                <TextInput
                  style={styles.replyInput}
                  value={reply}
                  onChangeText={setReply}
                  multiline
                  placeholder="Escreva a resposta ao usuário"
                  placeholderTextColor={colors.textMuted}
                  maxLength={3000}
                />
                {modalError ? <Text style={styles.error}>{modalError}</Text> : null}
                <Pressable style={[styles.primaryButton, saving && styles.disabled]} disabled={saving} onPress={sendReply} accessibilityRole="button">
                  {saving ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={styles.primaryText}>{selected.admin_response ? 'Atualizar resposta' : 'Enviar resposta'}</Text>}
                </Pressable>
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: theme.spacing[6], gap: theme.spacing[3], width: '100%', maxWidth: 1000, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing[3] },
  title: { color: colors.textPrimary, fontSize: theme.typography.subtitle + 4, fontWeight: '800' },
  subtitle: { color: colors.textSecondary, fontSize: theme.typography.body, marginTop: 4 },
  ghostButton: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10, borderRadius: theme.radii.medium, borderWidth: 1, borderColor: colors.border },
  ghostText: { color: colors.textSecondary, fontWeight: '700' },
  summaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing[3] },
  summaryFade: { flexGrow: 1, flexBasis: 140 },
  summaryCard: { flexGrow: 1, flexBasis: 140, backgroundColor: colors.surface, borderRadius: theme.radii.large, borderWidth: 1, borderColor: colors.border, padding: theme.spacing[4] },
  summaryValue: { color: colors.primary, fontSize: 28, fontWeight: '800' },
  summaryLabel: { color: colors.textSecondary, fontSize: theme.typography.caption, marginTop: 4 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: theme.radii.medium, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14 },
  searchInput: { flex: 1, color: colors.textPrimary, paddingVertical: 12, fontSize: theme.typography.body, outlineStyle: 'none' },
  filters: { gap: 8, paddingVertical: 4 },
  filter: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: theme.radii.pill, borderWidth: 1, borderColor: colors.border },
  filterActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterText: { color: colors.textSecondary, fontWeight: '700', fontSize: theme.typography.caption },
  filterTextActive: { color: colors.onPrimary },
  loader: { marginVertical: theme.spacing[6] },
  empty: { color: colors.textSecondary, textAlign: 'center', marginVertical: theme.spacing[6] },
  error: { color: colors.danger, marginVertical: 6 },
  row: { backgroundColor: colors.surface, borderRadius: theme.radii.large, borderWidth: 1, borderColor: colors.border, padding: theme.spacing[4] },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing[3] },
  rowSubject: { flex: 1, color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  rowMeta: { color: colors.textSecondary, fontSize: theme.typography.caption, marginTop: 6 },
  badge: { backgroundColor: colors.surfaceElevated, borderRadius: theme.radii.pill, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { color: colors.primary, fontSize: 11, fontWeight: '800' },
  overlay: { flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', padding: theme.spacing[4] },
  modal: { width: '100%', maxWidth: 640, maxHeight: '90%', backgroundColor: colors.surface, borderRadius: theme.radii.extraLarge, borderWidth: 1, borderColor: colors.border, padding: theme.spacing[6] },
  message: { color: colors.textPrimary, fontSize: 15, lineHeight: 22, marginTop: theme.spacing[4] },
  sectionLabel: { color: colors.textPrimary, fontWeight: '800', marginTop: theme.spacing[4], marginBottom: 8 },
  statusRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  replyInput: { minHeight: 110, color: colors.textPrimary, backgroundColor: colors.background, borderRadius: theme.radii.medium, borderWidth: 1, borderColor: colors.border, padding: 12, textAlignVertical: 'top' },
  primaryButton: { marginTop: theme.spacing[3], backgroundColor: colors.primary, borderRadius: theme.radii.medium, paddingVertical: 13, alignItems: 'center' },
  primaryText: { color: colors.onPrimary, fontWeight: '800' },
  disabled: { opacity: 0.6 },
});
