import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAppPreferences } from '../context/PreferencesContext';
import { apiFetch } from '../lib/api';
import AnimatedScreen from '../components/layout/AnimatedScreen';

const STATUSES = [
  { id: 'PENDING', label: 'Pendente' },
  { id: 'IN_REVIEW', label: 'Em análise' },
  { id: 'ANSWERED', label: 'Respondido' },
  { id: 'DONE', label: 'Concluído' },
];
const CATEGORY_LABELS = {
  SUGGESTION: 'Sugestão', CRITICISM: 'Crítica', PROBLEM: 'Problema', PRAISE: 'Elogio', OTHER: 'Outro',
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

const statusLabel = (id) => STATUSES.find((item) => item.id === id)?.label || id;
const typeLabel = (type) => (type === 'RECRUITER' ? 'Empresa' : 'Candidato');
const formatDateTime = (value) => (value ? new Date(value).toLocaleString('pt-BR') : '—');
const errorText = (error) => (error instanceof TypeError ? 'Não foi possível conectar ao servidor.' : error.message);

export default function AdminFeedbacksScreen() {
  const router = useRouter();
  const { colors, isDark } = useAppPreferences();
  const styles = makeStyles(colors);

  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [result, setResult] = useState({ data: [], summary: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [openId, setOpenId] = useState(null);
  const [reply, setReply] = useState('');
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    const current = FILTERS.find((item) => item.id === filter);
    const params = new URLSearchParams({ limit: '100' });
    if (current?.param) params.set(current.param, current.id);
    if (query) params.set('search', query);
    apiFetch(`/admin/feedbacks?${params}`)
      .then((data) => { if (active) { setResult(data); setError(''); } })
      .catch((e) => { if (active) setError(errorText(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [filter, query, reload]);

  const toggle = (item) => {
    if (openId === item.id) { setOpenId(null); return; }
    setOpenId(item.id);
    setReply(item.admin_response || '');
    setActionError('');
  };

  const run = useCallback(async (path, method, body) => {
    setSaving(true);
    setActionError('');
    try {
      await apiFetch(path, { method, body: JSON.stringify(body) });
      setReload((n) => n + 1);
    } catch (e) {
      setActionError(errorText(e));
    } finally {
      setSaving(false);
    }
  }, []);

  const sendReply = (item) => {
    if (reply.trim().length < 2) { setActionError('Escreva uma resposta antes de enviar.'); return; }
    run(`/admin/feedbacks/${item.id}/response`, 'PUT', { response: reply.trim() });
  };

  const summary = result.summary;
  const cards = [
    ['Total', summary?.total], ['Pendentes', summary?.PENDING], ['Em análise', summary?.IN_REVIEW],
    ['Respondidos', summary?.ANSWERED], ['Concluídos', summary?.DONE],
  ];

  return (
    <AnimatedScreen>
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.background} />
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton} accessibilityRole="button" accessibilityLabel="Voltar">
            <Feather name="arrow-left" size={22} color={colors.text} />
          </TouchableOpacity>
          <View>
            <Text style={styles.title}>Gerenciar feedbacks</Text>
            <Text style={styles.subtitle}>Mensagens de candidatos e empresas</Text>
          </View>
        </View>

        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={styles.summaryRow}>
              {cards.map(([label, value]) => (
                <View key={label} style={styles.summaryCard}>
                  <Text style={styles.summaryValue}>{value ?? '–'}</Text>
                  <Text style={styles.summaryLabel}>{label}</Text>
                </View>
              ))}
            </View>

            <View style={styles.searchBox}>
              <Feather name="search" size={17} color={colors.muted} />
              <TextInput
                style={styles.searchInput}
                value={search}
                onChangeText={setSearch}
                placeholder="Buscar por nome, assunto ou conteúdo"
                placeholderTextColor={colors.muted}
              />
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {FILTERS.map((item) => {
                const active = filter === item.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => { setFilter(item.id); setLoading(true); }}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{item.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {error ? <Text style={styles.error}>{error}</Text> : null}
            {loading ? <ActivityIndicator color={colors.tint} style={styles.loader} /> : null}
            {!loading && !error && result.data.length === 0 ? <Text style={styles.empty}>Nenhum feedback encontrado.</Text> : null}

            {result.data.map((item) => {
              const open = openId === item.id;
              return (
                <View key={item.id} style={styles.card}>
                  <TouchableOpacity onPress={() => toggle(item)} activeOpacity={0.8} accessibilityRole="button" accessibilityState={{ expanded: open }}>
                    <View style={styles.rowTop}>
                      <Text style={styles.subject} numberOfLines={open ? undefined : 1}>{item.subject}</Text>
                      <View style={styles.badge}><Text style={styles.badgeText}>{statusLabel(item.status)}</Text></View>
                    </View>
                    <Text style={styles.meta}>
                      {item.user_name} · {typeLabel(item.user_type)} · {CATEGORY_LABELS[item.category] || item.category} · {formatDateTime(item.created_at)}
                    </Text>
                  </TouchableOpacity>

                  {open ? (
                    <View>
                      {item.user_email ? <Text style={styles.meta}>{item.user_email}</Text> : null}
                      <Text style={styles.message}>{item.message}</Text>

                      <Text style={styles.label}>Status</Text>
                      <View style={styles.chips}>
                        {STATUSES.map((s) => (
                          <TouchableOpacity
                            key={s.id}
                            disabled={saving}
                            style={[styles.chip, item.status === s.id && styles.chipActive]}
                            onPress={() => run(`/admin/feedbacks/${item.id}/status`, 'PATCH', { status: s.id })}
                            accessibilityRole="button"
                          >
                            <Text style={[styles.chipText, item.status === s.id && styles.chipTextActive]}>{s.label}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>

                      <Text style={styles.label}>
                        Resposta{item.responded_at ? ` (${formatDateTime(item.responded_at)})` : ''}
                      </Text>
                      <TextInput
                        style={styles.input}
                        value={reply}
                        onChangeText={setReply}
                        multiline
                        textAlignVertical="top"
                        placeholder="Escreva a resposta ao usuário"
                        placeholderTextColor={colors.muted}
                        maxLength={3000}
                      />
                      {actionError ? <Text style={styles.error}>{actionError}</Text> : null}
                      <TouchableOpacity style={[styles.submit, saving && styles.disabled]} disabled={saving} onPress={() => sendReply(item)} accessibilityRole="button">
                        {saving
                          ? <ActivityIndicator color={colors.buttonText} />
                          : <Text style={styles.submitText}>{item.admin_response ? 'Atualizar resposta' : 'Enviar resposta'}</Text>}
                      </TouchableOpacity>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </AnimatedScreen>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    flex: { flex: 1 },
    container: { backgroundColor: colors.background, flex: 1 },
    header: {
      alignItems: 'center',
      borderBottomColor: colors.line,
      borderBottomWidth: StyleSheet.hairlineWidth,
      flexDirection: 'row',
      gap: 14,
      paddingHorizontal: 20,
      paddingVertical: 16,
    },
    backButton: { padding: 7 },
    title: { color: colors.text, fontSize: 22, fontWeight: '800' },
    subtitle: { color: colors.muted, fontSize: 12, marginTop: 3 },
    content: { gap: 12, padding: 18, paddingBottom: 40, width: '100%', maxWidth: 720, alignSelf: 'center' },
    summaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    summaryCard: {
      backgroundColor: colors.surface, borderColor: colors.line, borderRadius: 14, borderWidth: 1,
      flexBasis: 100, flexGrow: 1, padding: 12,
    },
    summaryValue: { color: colors.tint, fontSize: 24, fontWeight: '800' },
    summaryLabel: { color: colors.muted, fontSize: 12, marginTop: 2 },
    searchBox: {
      alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.line, borderRadius: 12,
      borderWidth: 1, flexDirection: 'row', gap: 10, paddingHorizontal: 14,
    },
    searchInput: { color: colors.text, flex: 1, fontSize: 14, paddingVertical: 12 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: { borderColor: colors.line, borderRadius: 999, borderWidth: 1, paddingHorizontal: 13, paddingVertical: 8 },
    chipActive: { backgroundColor: colors.tint, borderColor: colors.tint },
    chipText: { color: colors.muted, fontSize: 12, fontWeight: '700' },
    chipTextActive: { color: colors.buttonText },
    loader: { marginVertical: 20 },
    empty: { color: colors.muted, fontSize: 13, textAlign: 'center', marginVertical: 20 },
    error: { color: colors.error, fontSize: 12, lineHeight: 17, marginTop: 6 },
    card: { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: 14, borderWidth: 1, padding: 14 },
    rowTop: { alignItems: 'center', flexDirection: 'row', gap: 10, justifyContent: 'space-between' },
    subject: { color: colors.text, flex: 1, fontSize: 14, fontWeight: '700' },
    badge: { backgroundColor: colors.primaryWash, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
    badgeText: { color: colors.tint, fontSize: 11, fontWeight: '800' },
    meta: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 6 },
    message: { color: colors.text, fontSize: 14, lineHeight: 21, marginTop: 12 },
    label: { color: colors.text, fontSize: 13, fontWeight: '800', marginBottom: 8, marginTop: 16 },
    input: {
      backgroundColor: colors.background, borderColor: colors.line, borderRadius: 12, borderWidth: 1,
      color: colors.text, fontSize: 14, minHeight: 100, padding: 12,
    },
    submit: {
      alignItems: 'center', backgroundColor: colors.tint, borderRadius: 12, justifyContent: 'center',
      marginTop: 12, minHeight: 46,
    },
    disabled: { opacity: 0.6 },
    submitText: { color: colors.buttonText, fontSize: 14, fontWeight: '800' },
  });
}
