import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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

const LIMIT = 25;
const FILTERS = [
  { id: 'all', label: 'Todas' },
  { id: 'CANDIDATE', label: 'Candidatos', param: 'account_type' },
  { id: 'RECRUITER', label: 'Empresas', param: 'account_type' },
  { id: 'REGISTER', label: 'Cadastros', param: 'category' },
  { id: 'LOGIN', label: 'Logins', param: 'category' },
  { id: 'PROFILE', label: 'Edições de perfil', param: 'category' },
  { id: 'VACANCY_CREATE', label: 'Publicações de vagas', param: 'category' },
  { id: 'VACANCY_EDIT', label: 'Edições de vagas', param: 'category' },
  { id: 'VACANCY_DEACTIVATE', label: 'Desativações de vagas', param: 'category' },
  { id: 'MESSAGE', label: 'Mensagens', param: 'category' },
  { id: 'FEEDBACK', label: 'Feedbacks', param: 'category' },
  { id: 'OTHER', label: 'Outras', param: 'category' },
];
const SOURCE_LABELS = { MOBILE: 'Mobile', WEB: 'Web', UNKNOWN: '—' };
const typeLabel = (type) => ({ RECRUITER: 'Empresa', CANDIDATE: 'Candidato', ADMIN: 'Administrador' }[type] || type);
const formatDateTime = (value) => new Date(value).toLocaleString('pt-BR');
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export default function HistoricoAtividades() {
  const [authorized, setAuthorized] = useState(false);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ data: [], summary: null, pagination: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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
    const timer = setTimeout(() => { setQuery(search.trim()); setPage(1); }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const validFrom = DATE_PATTERN.test(dateFrom) ? dateFrom : '';
  const validTo = DATE_PATTERN.test(dateTo) ? dateTo : '';

  useEffect(() => {
    if (!authorized) return undefined;
    let active = true;
    const current = FILTERS.find((item) => item.id === filter);
    const params = new URLSearchParams({ limit: String(LIMIT), page: String(page) });
    if (current?.param) params.set(current.param, current.id);
    if (query) params.set('search', query);
    if (validFrom) params.set('date_from', validFrom);
    if (validTo) params.set('date_to', validTo);
    apiFetch(`/admin/activity-logs?${params}`)
      .then((data) => { if (active) { setResult(data); setError(''); } })
      .catch((e) => { if (active) setError(e.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [authorized, filter, query, validFrom, validTo, page]);

  const changeFilter = (id) => { setFilter(id); setPage(1); setLoading(true); };

  if (!authorized) {
    return <View style={styles.center}><ActivityIndicator color={colors.primary} /></View>;
  }

  const summary = result.summary;
  const pagination = result.pagination;
  const cards = [
    ['Total de atividades', summary?.total],
    ['Por candidatos', summary?.candidates],
    ['Por empresas', summary?.companies],
  ];

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.flex}>
            <Text style={styles.title}>Histórico de Atividades</Text>
            <Text style={styles.subtitle}>Ações registradas automaticamente pelo servidor</Text>
          </View>
          <Pressable style={styles.ghostButton} onPress={() => router.push('/gerenciar-feedbacks')} accessibilityRole="button">
            <Feather name="message-square" size={16} color={colors.textSecondary} />
            <Text style={styles.ghostText}>Feedbacks</Text>
          </Pressable>
          <Pressable
            style={styles.ghostButton}
            onPress={async () => { await clearSession(); router.replace('/'); }}
            accessibilityRole="button"
          >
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

        <View style={styles.searchRow}>
          <View style={[styles.searchBox, styles.flex]}>
            <Feather name="search" size={17} color={colors.textMuted} />
            <TextInput
              style={styles.searchInput}
              value={search}
              onChangeText={setSearch}
              placeholder="Buscar por usuário ou tipo de atividade"
              placeholderTextColor={colors.textMuted}
              accessibilityLabel="Buscar atividades"
            />
          </View>
          <View style={styles.dateBox}>
            <TextInput
              style={styles.dateInput}
              value={dateFrom}
              onChangeText={(value) => { setDateFrom(value); setPage(1); }}
              placeholder="De (AAAA-MM-DD)"
              placeholderTextColor={colors.textMuted}
              maxLength={10}
              accessibilityLabel="Data inicial"
            />
          </View>
          <View style={styles.dateBox}>
            <TextInput
              style={styles.dateInput}
              value={dateTo}
              onChangeText={(value) => { setDateTo(value); setPage(1); }}
              placeholder="Até (AAAA-MM-DD)"
              placeholderTextColor={colors.textMuted}
              maxLength={10}
              accessibilityLabel="Data final"
            />
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {FILTERS.map((item) => {
            const active = filter === item.id;
            return (
              <Pressable key={item.id} onPress={() => changeFilter(item.id)} style={[styles.filter, active && styles.filterActive]} accessibilityRole="button">
                <Text style={[styles.filterText, active && styles.filterTextActive]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {loading ? <ActivityIndicator color={colors.primary} style={styles.loader} /> : null}
        {!loading && !error && result.data.length === 0 ? <Text style={styles.empty}>Nenhuma atividade encontrada.</Text> : null}

        {result.data.map((item, index) => (
          <FadeIn key={item.id} index={index}>
          <View style={styles.row}>
            <View style={styles.rowTop}>
              <Text style={styles.rowAction} numberOfLines={1}>{item.action_label}</Text>
              <View style={styles.badge}><Text style={styles.badgeText}>{SOURCE_LABELS[item.source]}</Text></View>
            </View>
            <Text style={styles.rowDescription}>{item.description}</Text>
            <Text style={styles.rowMeta}>
              {item.user_name} · {typeLabel(item.account_type)} · {formatDateTime(item.created_at)}
            </Text>
          </View>
          </FadeIn>
        ))}

        {pagination && pagination.pages > 1 ? (
          <View style={styles.pager}>
            <Pressable
              style={[styles.ghostButton, page <= 1 && styles.disabled]}
              disabled={page <= 1}
              onPress={() => { setPage(page - 1); setLoading(true); }}
              accessibilityRole="button"
            >
              <Text style={styles.ghostText}>Anterior</Text>
            </Pressable>
            <Text style={styles.pagerText}>Página {pagination.page} de {pagination.pages}</Text>
            <Pressable
              style={[styles.ghostButton, page >= pagination.pages && styles.disabled]}
              disabled={page >= pagination.pages}
              onPress={() => { setPage(page + 1); setLoading(true); }}
              accessibilityRole="button"
            >
              <Text style={styles.ghostText}>Próxima</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: theme.spacing[6], gap: theme.spacing[3], width: '100%', maxWidth: 1000, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing[3], flexWrap: 'wrap' },
  title: { color: colors.textPrimary, fontSize: theme.typography.subtitle + 4, fontWeight: '800' },
  subtitle: { color: colors.textSecondary, fontSize: theme.typography.body, marginTop: 4 },
  ghostButton: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10, borderRadius: theme.radii.medium, borderWidth: 1, borderColor: colors.border },
  ghostText: { color: colors.textSecondary, fontWeight: '700' },
  summaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing[3] },
  summaryFade: { flexGrow: 1, flexBasis: 180 },
  summaryCard: { flexGrow: 1, flexBasis: 180, backgroundColor: colors.surface, borderRadius: theme.radii.large, borderWidth: 1, borderColor: colors.border, padding: theme.spacing[4] },
  summaryValue: { color: colors.primary, fontSize: 28, fontWeight: '800' },
  summaryLabel: { color: colors.textSecondary, fontSize: theme.typography.caption, marginTop: 4 },
  searchRow: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing[2] },
  searchBox: { flexBasis: 260, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: theme.radii.medium, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14 },
  searchInput: { flex: 1, color: colors.textPrimary, paddingVertical: 12, fontSize: theme.typography.body, outlineStyle: 'none' },
  dateBox: { flexBasis: 150, backgroundColor: colors.surface, borderRadius: theme.radii.medium, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, flexGrow: 1 },
  dateInput: { color: colors.textPrimary, paddingVertical: 12, fontSize: theme.typography.body, outlineStyle: 'none' },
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
  rowAction: { flex: 1, color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  rowDescription: { color: colors.textPrimary, fontSize: theme.typography.body, marginTop: 6 },
  rowMeta: { color: colors.textSecondary, fontSize: theme.typography.caption, marginTop: 6 },
  badge: { backgroundColor: colors.surfaceElevated, borderRadius: theme.radii.pill, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { color: colors.primary, fontSize: 11, fontWeight: '800' },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: theme.spacing[3] },
  pagerText: { color: colors.textSecondary },
  disabled: { opacity: 0.4 },
});
