import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import CandidateProfileModal from '../components/CandidateProfileModal';
import { Skeleton } from '../components/ui/Primitives';
import { API_URL, apiFetch } from '../lib/api';
import { colors } from '../lib/theme';
import { useHydratedWidth } from '../lib/useHydratedWidth';

function formatTime(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export default function MensagensScreen() {
  const routeParams = useLocalSearchParams();
  const width = useHydratedWidth();
  const isWide = width >= 760;
  const [userId, setUserId] = useState(null);
  const [userType, setUserType] = useState(null);
  const [conversationsData, setConversationsData] = useState([]);
  const [messagesData, setMessagesData] = useState([]);
  const [activeApplicationId, setActiveApplicationId] = useState(null);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');
  const [profileCandidateId, setProfileCandidateId] = useState(null);

  const loadMessages = useCallback(async () => {
    try {
      const response = await apiFetch('/messages');
      if (response.viewer?.id == null || !response.viewer?.user_type) throw new Error('Não foi possível identificar a sessão das mensagens.');
      const nextConversations = response.conversations || [];
      setUserId(response.viewer.id);
      setUserType(response.viewer.user_type);
      setConversationsData(nextConversations);
      setMessagesData(response.messages || []);
      setError('');
      const requestedApplicationId = Array.isArray(routeParams.application_id)
        ? routeParams.application_id[0]
        : routeParams.application_id;
      setActiveApplicationId((current) => requestedApplicationId || current || nextConversations[0]?.application_id || null);
    } catch (loadError) {
      setError(loadError.message || 'Não foi possível carregar as mensagens.');
    } finally {
      setIsLoading(false);
    }
  }, [routeParams.application_id]);

  useFocusEffect(useCallback(() => {
    setIsLoading(true);
    loadMessages();
    const interval = setInterval(loadMessages, 5000);
    return () => clearInterval(interval);
  }, [loadMessages]));

  const conversations = useMemo(() => {
    const grouped = new Map(conversationsData.map((conversation) => {
      const id = String(conversation.application_id);
      return [id, {
        id,
        applicationId: conversation.application_id,
        candidateId: userType === 'RECRUITER' ? conversation.candidate_id : null,
        avatar: userType === 'RECRUITER' ? conversation.candidate_avatar_url : null,
        candidate: userType === 'CANDIDATE'
          ? conversation.recruiter_name || conversation.company_name || 'Empresa'
          : conversation.candidate_name || 'Candidato',
        jobTitle: conversation.job_title || 'Vaga',
        messages: [],
      }];
    }));

    for (const message of messagesData) {
      grouped.get(String(message.application_id))?.messages.push(message);
    }

    return [...grouped.values()].map((conversation) => ({
      ...conversation,
      lastMessage: conversation.messages.at(-1)?.body || 'Conversa iniciada pela candidatura',
      lastTime: formatTime(conversation.messages.at(-1)?.created_at),
    }));
  }, [userType, conversationsData, messagesData]);

  const activeChat = conversations.find((item) => item.id === String(activeApplicationId)) || null;

  const sendMessage = async () => {
    const body = inputText.trim();
    if (!body || !activeChat || isSending) return;

    setIsSending(true);
    setError('');
    try {
      await apiFetch('/messages', {
        method: 'POST',
        body: JSON.stringify({ application_id: activeChat.applicationId, body }),
      });
      setInputText('');
      await loadMessages();
    } catch (sendError) {
      setError(sendError.message || 'Não foi possível enviar a mensagem.');
    } finally {
      setIsSending(false);
    }
  };

  const showList = isWide || !activeChat;
  const showChat = isWide || Boolean(activeChat);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.page}>
        <View style={styles.heading}>
          <View style={styles.headingCopy}>
            <Text style={styles.eyebrow}>{userType === 'CANDIDATE' ? 'ÁREA DO CANDIDATO' : 'ÁREA EMPRESARIAL'}</Text>
          </View>
          <Pressable onPress={() => loadMessages()} style={styles.refreshButton} accessibilityRole="button" accessibilityLabel="Atualizar mensagens" title="Atualizar mensagens">
            <Feather name="refresh-cw" size={17} color={colors.primaryDark} />
          </Pressable>
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <View style={styles.inbox}>
          {showList ? (
            <View style={[styles.conversationPane, isWide && styles.conversationPaneWide]}>
              <Text style={styles.paneTitle}>Candidaturas</Text>
              {isLoading && conversations.length === 0 ? (
                <View style={styles.loadingConversations} accessibilityLabel="Carregando conversas">
                  {[0, 1, 2].map((item) => (
                    <View key={item} style={styles.loadingConversation}>
                      <Skeleton style={styles.loadingAvatar} />
                      <View style={styles.loadingConversationCopy}>
                        <Skeleton style={styles.loadingName} />
                        <Skeleton style={styles.loadingPreview} />
                      </View>
                    </View>
                  ))}
                </View>
              ) : conversations.length === 0 ? (
                <View style={styles.center}>
                  <Feather name="message-circle" size={30} color={colors.muted} />
                  <Text style={styles.emptyTitle}>Nenhuma conversa ainda</Text>
                  <Text style={styles.mutedText}>{userType === 'CANDIDATE' ? 'As conversas sobre suas candidaturas aparecerão aqui.' : 'As candidaturas e conversas com candidatos aparecerão aqui.'}</Text>
                </View>
              ) : (
                <ScrollView contentContainerStyle={styles.conversationList}>
                  {conversations.map((conversation) => {
                    const selected = conversation.id === String(activeApplicationId);
                    return (
                      <Pressable
                        key={conversation.id}
                        onPress={() => setActiveApplicationId(conversation.applicationId)}
                        style={[styles.conversationItem, selected && styles.conversationSelected]}
                        accessibilityRole="button"
                        accessibilityLabel={`Conversa com ${conversation.candidate} sobre ${conversation.jobTitle}`}
                        accessibilityState={{ selected }}
                      >
                        <View style={styles.avatar}><Text style={styles.avatarText}>{conversation.candidate.charAt(0).toUpperCase()}</Text></View>
                        <View style={styles.conversationCopy}>
                          <View style={styles.conversationTopline}>
                            <Text style={styles.candidateName} numberOfLines={1}>{conversation.candidate}</Text>
                            <Text style={styles.timestamp}>{conversation.lastTime}</Text>
                          </View>
                          <Text style={styles.jobTitle} numberOfLines={1}>{conversation.jobTitle}</Text>
                          <Text style={styles.preview} numberOfLines={1}>{conversation.lastMessage}</Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}
            </View>
          ) : null}

          {showChat ? (
            <View style={styles.chatPane}>
              {activeChat ? (
                <>
                  <View style={styles.chatHeader}>
                    {!isWide ? (
                      <Pressable onPress={() => setActiveApplicationId(null)} style={styles.mobileBack} accessibilityRole="button" accessibilityLabel="Voltar para conversas">
                        <Feather name="arrow-left" size={19} color={colors.ink} />
                      </Pressable>
                    ) : null}
                    <Pressable
                      style={styles.profileArea}
                      disabled={activeChat.candidateId == null}
                      onPress={() => setProfileCandidateId(activeChat.candidateId)}
                      accessibilityRole={activeChat.candidateId != null ? 'button' : undefined}
                      accessibilityLabel={activeChat.candidateId != null ? `Ver perfil de ${activeChat.candidate}` : undefined}
                    >
                      <View style={styles.chatAvatar}>
                        {activeChat.avatar ? <Image style={styles.chatAvatarImage} source={{ uri: `${API_URL.replace(/\/api$/, '')}${activeChat.avatar.startsWith('/') ? activeChat.avatar : `/uploads/${activeChat.avatar}`}` }} /> : <Text style={styles.avatarText}>{activeChat.candidate.charAt(0).toUpperCase()}</Text>}
                      </View>
                      <View style={styles.chatHeadingCopy}>
                        <Text style={styles.candidateName}>{activeChat.candidate}</Text>
                        <Text style={styles.jobTitle}>{activeChat.jobTitle}</Text>
                        {activeChat.candidateId != null ? <Text style={styles.profileHint}>Ver perfil do candidato</Text> : null}
                      </View>
                      {activeChat.candidateId != null ? <Feather name="chevron-right" size={18} color={colors.muted} /> : null}
                    </Pressable>
                  </View>
                  {profileCandidateId != null ? <CandidateProfileModal candidateId={profileCandidateId} onClose={() => setProfileCandidateId(null)} /> : null}

                  <ScrollView style={styles.messageScroll} contentContainerStyle={styles.messageList}>
                    {activeChat.messages.length === 0 ? (
                      <View style={styles.chatEmpty}><Text style={styles.mutedText}>Envie uma mensagem para iniciar a conversa.</Text></View>
                    ) : activeChat.messages.map((message) => {
                      const isCurrentUser = String(message.sender_id) === String(userId);
                      return (
                        <View key={message.id} style={[styles.bubble, isCurrentUser ? styles.ownBubble : styles.otherBubble]}>
                          <Text style={[styles.messageText, isCurrentUser && styles.ownMessageText]}>{message.body}</Text>
                          <Text style={[styles.timestamp, isCurrentUser && styles.ownTimestamp]}>{formatTime(message.created_at)}</Text>
                        </View>
                      );
                    })}
                  </ScrollView>

                  <View style={styles.composer}>
                    <TextInput
                      value={inputText}
                      onChangeText={setInputText}
                      placeholder="Escreva uma mensagem..."
                      placeholderTextColor={colors.muted}
                      multiline
                      maxLength={2000}
                      style={styles.input}
                      onSubmitEditing={sendMessage}
                    />
                    <Pressable onPress={sendMessage} disabled={!inputText.trim() || isSending} style={({ pressed }) => [styles.sendButton, (!inputText.trim() || isSending) && styles.sendDisabled, pressed && styles.sendPressed]} accessibilityRole="button" accessibilityLabel="Enviar mensagem">
                      {isSending ? <ActivityIndicator size="small" color={colors.onPrimary} /> : <Feather name="send" size={17} color={colors.onPrimary} />}
                    </Pressable>
                  </View>
                </>
              ) : (
                <View style={styles.center}><Feather name="message-square" size={34} color={colors.muted} /><Text style={styles.mutedText}>Selecione uma candidatura para conversar.</Text></View>
              )}
            </View>
          ) : null}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  page: { flex: 1, width: '100%', maxWidth: 1120, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 24, paddingBottom: 24 },
  heading: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  headingCopy: { flex: 1 },
  eyebrow: { color: colors.primaryDark, fontSize: 9, fontWeight: '800', marginBottom: 3 },
  refreshButton: { width: 44, height: 44, borderRadius: 10, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  errorText: { color: colors.danger, paddingVertical: 9, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.line, marginBottom: 10 },
  inbox: { flex: 1, minHeight: 440, flexDirection: 'row', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 12, overflow: 'hidden' },
  conversationPane: { flex: 1, minWidth: 0, padding: 15 },
  conversationPaneWide: { flex: 0.9, maxWidth: 360, borderRightWidth: 1, borderRightColor: colors.line },
  paneTitle: { color: colors.ink, fontSize: 14, fontWeight: '700', paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  conversationList: { paddingTop: 7 },
  loadingConversations: { gap: 14, paddingTop: 14 },
  loadingConversation: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  loadingAvatar: { width: 42, height: 42, borderRadius: 21 },
  loadingConversationCopy: { flex: 1, gap: 9 },
  loadingName: { width: '54%' },
  loadingPreview: { width: '82%', height: 10 },
  conversationItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  conversationSelected: { backgroundColor: colors.primaryWash },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.accentWash, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.primaryDark, fontSize: 16, fontWeight: '800' },
  conversationCopy: { flex: 1, minWidth: 0, marginLeft: 10 },
  conversationTopline: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  candidateName: { color: colors.ink, fontSize: 13, fontWeight: '700', flexShrink: 1 },
  timestamp: { color: colors.muted, fontSize: 10 },
  jobTitle: { color: colors.primaryDark, fontSize: 11, fontWeight: '700', marginTop: 3 },
  preview: { color: colors.muted, fontSize: 12, marginTop: 4 },
  chatPane: { flex: 1, minWidth: 0 },
  chatHeader: { minHeight: 67, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: colors.line },
  mobileBack: { marginRight: 10 },
  chatAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.accentWash, alignItems: 'center', justifyContent: 'center' },
  chatAvatarImage: { width: 40, height: 40, borderRadius: 20 },
  profileArea: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  profileHint: { color: colors.primaryDark, fontSize: 10, marginTop: 3 },
  chatHeadingCopy: { flex: 1, marginLeft: 10 },
  messageScroll: { flex: 1 },
  messageList: { flexGrow: 1, justifyContent: 'flex-end', padding: 16, gap: 9 },
  bubble: { maxWidth: '82%', paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12 },
  ownBubble: { alignSelf: 'flex-end', backgroundColor: colors.primary },
  otherBubble: { alignSelf: 'flex-start', backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.line },
  messageText: { color: colors.ink, fontSize: 13, lineHeight: 19 },
  ownMessageText: { color: colors.onPrimary },
  ownTimestamp: { color: colors.onPrimary, textAlign: 'right' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 9, padding: 12, borderTopWidth: 1, borderTopColor: colors.line },
  input: { flex: 1, minHeight: 42, maxHeight: 110, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: colors.line, borderRadius: 10, color: colors.ink, fontSize: 13 },
  sendButton: { width: 44, height: 44, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { opacity: 0.5 },
  sendPressed: { opacity: 0.78 },
  center: { flex: 1, minHeight: 200, alignItems: 'center', justifyContent: 'center', padding: 20, gap: 9 },
  emptyTitle: { color: colors.ink, fontSize: 14, fontWeight: '700', textAlign: 'center', marginTop: 6 },
  mutedText: { color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: 'center' },
  chatEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});