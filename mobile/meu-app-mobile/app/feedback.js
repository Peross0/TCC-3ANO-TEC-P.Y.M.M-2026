import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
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
import FadeInView from '../components/ui/FadeInView';
import SkeletonList from '../components/ui/Skeleton';
import useShake from '../components/ui/useShake';

const CATEGORIES = [
  { id: 'SUGGESTION', label: 'Sugestão', icon: 'zap' },
  { id: 'CRITICISM', label: 'Crítica', icon: 'alert-circle' },
  { id: 'PROBLEM', label: 'Problema', icon: 'tool' },
  { id: 'PRAISE', label: 'Elogio', icon: 'heart' },
  { id: 'OTHER', label: 'Outro', icon: 'more-horizontal' },
];

const STATUS_LABELS = {
  PENDING: 'Pendente',
  IN_REVIEW: 'Em análise',
  ANSWERED: 'Respondido',
  DONE: 'Concluído',
};

const MIN_MESSAGE = 10;
const MAX_MESSAGE = 3000;

const categoryLabel = (id) => CATEGORIES.find((item) => item.id === id)?.label || id;
const formatDate = (value) => (value ? new Date(value).toLocaleDateString('pt-BR') : '');

export default function FeedbackScreen() {
  const router = useRouter();
  const { colors, isDark } = useAppPreferences();
  const styles = makeStyles(colors);
  const { style: shakeStyle, shake } = useShake();
  const [category, setCategory] = useState('SUGGESTION');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [historyError, setHistoryError] = useState('');
  const [expandedId, setExpandedId] = useState(null);

  const loadHistory = useCallback(async () => {
    try {
      const result = await apiFetch('/feedback/mine');
      setHistory(result.data || []);
      setHistoryError('');
    } catch (error) {
      setHistoryError(error instanceof TypeError ? 'Não foi possível conectar ao servidor.' : error.message);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    apiFetch('/feedback/mine')
      .then((result) => { setHistory(result.data || []); setHistoryError(''); })
      .catch((error) => setHistoryError(error instanceof TypeError ? 'Não foi possível conectar ao servidor.' : error.message))
      .finally(() => setLoadingHistory(false));
  }, []);

  const validate = () => {
    const next = {};
    if (subject.trim().length < 3) next.subject = 'Informe um assunto com pelo menos 3 caracteres.';
    if (message.trim().length < MIN_MESSAGE) next.message = `Descreva seu feedback com pelo menos ${MIN_MESSAGE} caracteres.`;
    setErrors(next);
    if (Object.keys(next).length) shake();
    return Object.keys(next).length === 0;
  };

  const submit = async () => {
    if (sending || !validate()) return;
    setSending(true);
    setSubmitError('');
    try {
      await apiFetch('/feedback', {
        method: 'POST',
        body: JSON.stringify({ category, subject: subject.trim(), message: message.trim() }),
      });
      setSent(true);
      setSubject('');
      setMessage('');
      setCategory('SUGGESTION');
      loadHistory();
    } catch (error) {
      setSubmitError(error instanceof TypeError ? 'Não foi possível conectar ao servidor.' : error.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <AnimatedScreen>
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.background} />
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton} accessibilityRole="button" accessibilityLabel="Voltar">
            <Feather name="arrow-left" size={22} color={colors.text} />
          </TouchableOpacity>
          <View>
            <Text style={styles.title}>Enviar feedback</Text>
            <Text style={styles.subtitle}>Sua opinião ajuda a melhorar o Conecta Fácil</Text>
          </View>
        </View>

        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {sent ? (
              <FadeInView>
              <View style={styles.successBox} accessibilityRole="alert">
                <Feather name="check-circle" size={20} color={colors.tint} />
                <View style={styles.flex}>
                  <Text style={styles.successTitle}>Feedback recebido!</Text>
                  <Text style={styles.successText}>Obrigado por contribuir. Acompanhe abaixo o andamento e a resposta da equipe.</Text>
                </View>
              </View>
              </FadeInView>
            ) : null}

            <Animated.View style={[styles.card, shakeStyle]}>
              <Text style={styles.label}>Categoria <Text style={styles.required}>*</Text></Text>
              <View style={styles.chips}>
                {CATEGORIES.map((item) => {
                  const active = category === item.id;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setCategory(item.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                    >
                      <Feather name={item.icon} size={14} color={active ? colors.buttonText : colors.muted} />
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{item.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.label, styles.gap]}>Assunto <Text style={styles.required}>*</Text></Text>
              <TextInput
                style={[styles.input, errors.subject && styles.inputError]}
                value={subject}
                onChangeText={(value) => { setSubject(value); setSent(false); }}
                placeholder="Resumo em poucas palavras"
                placeholderTextColor={colors.muted}
                maxLength={150}
              />
              {errors.subject ? <Text style={styles.error}>{errors.subject}</Text> : null}

              <Text style={[styles.label, styles.gap]}>Mensagem <Text style={styles.required}>*</Text></Text>
              <TextInput
                style={[styles.input, styles.textarea, errors.message && styles.inputError]}
                value={message}
                onChangeText={(value) => { setMessage(value); setSent(false); }}
                placeholder="Descreva sua sugestão, crítica, elogio ou o problema encontrado"
                placeholderTextColor={colors.muted}
                multiline
                textAlignVertical="top"
                maxLength={MAX_MESSAGE}
              />
              <View style={styles.counterRow}>
                {errors.message ? <Text style={[styles.error, styles.flex]}>{errors.message}</Text> : <View style={styles.flex} />}
                <Text style={styles.counter}>{message.length}/{MAX_MESSAGE}</Text>
              </View>

              {submitError ? <Text style={styles.error} accessibilityRole="alert">{submitError}</Text> : null}

              <TouchableOpacity
                style={[styles.submit, sending && styles.submitDisabled]}
                onPress={submit}
                disabled={sending}
                accessibilityRole="button"
                accessibilityLabel="Enviar feedback"
              >
                {sending
                  ? <ActivityIndicator color={colors.buttonText} />
                  : (
                    <>
                      <Feather name="send" size={17} color={colors.buttonText} />
                      <Text style={styles.submitText}>Enviar feedback</Text>
                    </>
                  )}
              </TouchableOpacity>
            </Animated.View>

            <Text style={styles.sectionTitle}>Meus feedbacks</Text>
            {loadingHistory ? <SkeletonList count={2} style={{ paddingHorizontal: 0 }} /> : null}
            {historyError ? <Text style={styles.error}>{historyError}</Text> : null}
            {!loadingHistory && !historyError && history.length === 0 ? (
              <Text style={styles.empty}>Você ainda não enviou nenhum feedback.</Text>
            ) : null}
            {history.map((item, index) => {
              const open = expandedId === item.id;
              return (
                <FadeInView key={item.id} index={index}>
                <TouchableOpacity
                  style={styles.historyCard}
                  onPress={() => setExpandedId(open ? null : item.id)}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: open }}
                >
                  <View style={styles.historyTop}>
                    <Text style={styles.historySubject} numberOfLines={open ? undefined : 1}>{item.subject}</Text>
                    <View style={styles.statusBadge}><Text style={styles.statusText}>{STATUS_LABELS[item.status] || item.status}</Text></View>
                  </View>
                  <Text style={styles.historyMeta}>{categoryLabel(item.category)} · {formatDate(item.created_at)}</Text>
                  {open ? (
                    <>
                      <Text style={styles.historyMessage}>{item.message}</Text>
                      {item.admin_response ? (
                        <View style={styles.responseBox}>
                          <Text style={styles.responseTitle}>Resposta da equipe · {formatDate(item.responded_at)}</Text>
                          <Text style={styles.historyMessage}>{item.admin_response}</Text>
                        </View>
                      ) : <Text style={styles.historyMeta}>Ainda sem resposta da equipe.</Text>}
                    </>
                  ) : null}
                </TouchableOpacity>
                </FadeInView>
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
    content: { gap: 12, padding: 18, paddingBottom: 40, width: '100%', maxWidth: 640, alignSelf: 'center' },
    card: {
      backgroundColor: colors.surface,
      borderColor: colors.line,
      borderRadius: 18,
      borderWidth: 1,
      padding: 16,
    },
    label: { color: colors.text, fontSize: 13, fontWeight: '700', marginBottom: 8 },
    required: { color: colors.error },
    gap: { marginTop: 14 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      alignItems: 'center',
      borderColor: colors.line,
      borderRadius: 999,
      borderWidth: 1,
      flexDirection: 'row',
      gap: 6,
      paddingHorizontal: 13,
      paddingVertical: 9,
    },
    chipActive: { backgroundColor: colors.tint, borderColor: colors.tint },
    chipText: { color: colors.muted, fontSize: 13, fontWeight: '600' },
    chipTextActive: { color: colors.buttonText },
    input: {
      backgroundColor: colors.background,
      borderColor: colors.line,
      borderRadius: 12,
      borderWidth: 1,
      color: colors.text,
      fontSize: 14,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    textarea: { minHeight: 140 },
    inputError: { borderColor: colors.error },
    error: { color: colors.error, fontSize: 12, lineHeight: 17, marginTop: 6 },
    counterRow: { alignItems: 'flex-start', flexDirection: 'row' },
    counter: { color: colors.muted, fontSize: 11, marginTop: 6 },
    submit: {
      alignItems: 'center',
      backgroundColor: colors.tint,
      borderRadius: 14,
      flexDirection: 'row',
      gap: 8,
      justifyContent: 'center',
      marginTop: 18,
      minHeight: 50,
    },
    submitDisabled: { opacity: 0.6 },
    submitText: { color: colors.buttonText, fontSize: 15, fontWeight: '800' },
    successBox: {
      alignItems: 'flex-start',
      backgroundColor: colors.primaryWash,
      borderColor: colors.tint,
      borderRadius: 14,
      borderWidth: 1,
      flexDirection: 'row',
      gap: 12,
      padding: 14,
    },
    successTitle: { color: colors.text, fontSize: 14, fontWeight: '800' },
    successText: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 3 },
    sectionTitle: { color: colors.text, fontSize: 15, fontWeight: '800', marginTop: 10 },
    empty: { color: colors.muted, fontSize: 13 },
    historyCard: {
      backgroundColor: colors.surface,
      borderColor: colors.line,
      borderRadius: 14,
      borderWidth: 1,
      padding: 14,
    },
    historyTop: { alignItems: 'center', flexDirection: 'row', gap: 10, justifyContent: 'space-between' },
    historySubject: { color: colors.text, flex: 1, fontSize: 14, fontWeight: '700' },
    statusBadge: { backgroundColor: colors.primaryWash, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
    statusText: { color: colors.tint, fontSize: 11, fontWeight: '800' },
    historyMeta: { color: colors.muted, fontSize: 12, marginTop: 6 },
    historyMessage: { color: colors.text, fontSize: 13, lineHeight: 19, marginTop: 10 },
    responseBox: {
      backgroundColor: colors.background,
      borderLeftColor: colors.tint,
      borderLeftWidth: 3,
      borderRadius: 8,
      marginTop: 12,
      padding: 12,
    },
    responseTitle: { color: colors.tint, fontSize: 12, fontWeight: '800' },
  });
}
