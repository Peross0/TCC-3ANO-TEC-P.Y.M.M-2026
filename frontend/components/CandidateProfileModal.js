import { Feather } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';

import { API_URL, apiFetch } from '../lib/api';
import { openDocumentFile } from '../lib/documentFiles';
import { colors } from '../lib/theme';

export default function CandidateProfileModal({ candidateId, onClose }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [actionId, setActionId] = useState(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch(`/recruiters/candidates/${candidateId}`)
      .then((data) => { if (active) setResult(data); })
      .catch((err) => { if (active) setError(err.message || 'Não foi possível carregar o perfil.'); });
    return () => { active = false; };
  }, [candidateId, attempt]);

  const open = async (document, action) => {
    if (actionId !== null) return;
    setActionId(`${document.id}-${action}`);
    setError('');
    try {
      await openDocumentFile(`/recruiters/candidates/${candidateId}/documents/${document.id}`, document, action);
    } catch (err) {
      setError(err.message || 'Não foi possível abrir o documento.');
    } finally {
      setActionId(null);
    }
  };

  const candidate = result?.candidate;
  const avatar = candidate?.avatar_url;
  const avatarUri = avatar ? `${API_URL.replace(/\/api$/, '')}${avatar.startsWith('/') ? avatar : `/uploads/${avatar}`}` : null;
  const details = candidate ? [
    ['E-mail', candidate.email],
    ['Telefone', candidate.phone],
    ['Curso / formação', candidate.course],
  ].filter(([, value]) => value) : [];

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Pressable onPress={onClose} style={styles.back} accessibilityRole="button" accessibilityLabel="Voltar para a conversa">
            <Feather name="arrow-left" size={20} color={colors.ink} />
            <Text style={styles.name}>Voltar à conversa</Text>
          </Pressable>
        </View>
        {!result && !error ? <ActivityIndicator style={styles.loading} color={colors.primaryDark} /> : null}
        {error ? (
          <View style={styles.notice}>
            <Text style={styles.error}>{error}</Text>
            {!result ? <Pressable onPress={() => { setError(''); setAttempt((value) => value + 1); }}><Text style={styles.action}>Tentar novamente</Text></Pressable> : null}
          </View>
        ) : null}
        {candidate ? (
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.card}>
              <View style={styles.avatar}>
                {avatarUri && !avatarFailed ? <Image source={{ uri: avatarUri }} style={styles.image} onError={() => setAvatarFailed(true)} /> : <Feather name="user" size={32} color={colors.primaryDark} />}
              </View>
              <Text style={styles.title}>{candidate.full_name}</Text>
              <Text style={styles.muted}>Candidato</Text>
            </View>
            {details.length ? <View style={styles.card}>
              <Text style={styles.title}>Informações</Text>
              {details.map(([label, value]) => <View key={label} style={styles.detail}><Text style={styles.muted}>{label}</Text><Text style={styles.name}>{value}</Text></View>)}
            </View> : null}
            <View style={styles.card}>
              <Text style={styles.title}>Currículo e Documentos</Text>
              {result.documents.length ? result.documents.map((document) => {
                const extension = document.name.includes('.') ? document.name.split('.').pop().toUpperCase() : document.mime_type;
                return <View style={styles.document} key={document.id}>
                  <Feather name="file-text" size={20} color={colors.primaryDark} />
                  <View style={styles.documentCopy}><Text style={styles.name}>{document.name}</Text><Text style={styles.muted}>{extension} · Enviado em {new Date(document.created_at).toLocaleDateString('pt-BR')}</Text></View>
                  {['view', 'download'].map((action) => <Pressable key={action} style={styles.documentAction} disabled={actionId !== null} onPress={() => open(document, action)} accessibilityRole="button" accessibilityLabel={`${action === 'view' ? 'Visualizar' : 'Baixar'} ${document.name}`}>
                    {actionId === `${document.id}-${action}` ? <ActivityIndicator size="small" color={colors.primaryDark} /> : <Feather name={action === 'view' ? 'eye' : 'download'} size={18} color={colors.primaryDark} />}
                    <Text style={styles.action}>{action === 'view' ? 'Visualizar' : 'Baixar'}</Text>
                  </Pressable>)}
                </View>;
              }) : <Text style={styles.muted}>Nenhum documento disponibilizado pelo candidato.</Text>}
            </View>
          </ScrollView>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  header: { padding: 16, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.line },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  loading: { margin: 30 },
  notice: { padding: 16, gap: 8 },
  error: { color: colors.danger },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: 16, gap: 14 },
  card: { padding: 18, backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: colors.line, gap: 12 },
  avatar: { width: 70, height: 70, borderRadius: 35, backgroundColor: colors.accentWash, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
  title: { color: colors.ink, fontSize: 18, fontWeight: '700' },
  name: { color: colors.ink, fontSize: 14, fontWeight: '600' },
  muted: { color: colors.muted, fontSize: 12 },
  detail: { gap: 3 },
  document: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 },
  documentCopy: { flexGrow: 1, flexShrink: 1, minWidth: 100 },
  documentAction: { padding: 6, alignItems: 'center', gap: 3 },
  action: { color: colors.primaryDark, fontSize: 11, fontWeight: '700' },
});
