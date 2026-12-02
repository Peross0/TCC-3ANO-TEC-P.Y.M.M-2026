import { Feather } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import {
    useCallback,
    useMemo,
    useRef,
    useState,
} from "react";
import {
    Alert,
    AppState,
    FlatList,
    Image,
    KeyboardAvoidingView,
    Platform,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AnimatedScreen from "../../components/layout/AnimatedScreen";
import MessageHeader from "../../components/messages/MessageHeader";
import CandidateProfileModal from "../../components/messages/CandidateProfileModal";
import MessageInput from "../../components/messages/MessageInput";
import { useAppPreferences } from "../../context/PreferencesContext";
import { apiFetch, getAssetUrl } from "../../lib/api";
import { formatBrasiliaTime } from "../../lib/dateTime";

function formatTime(value) {
  return formatBrasiliaTime(value);
}

export default function MessagesScreen() {
  const { colors, preferences, isDark } = useAppPreferences();
  const styles = makeStyles(colors, preferences.large_text);
  const router = useRouter();
  const { applicationId: requestedApplicationId } = useLocalSearchParams();
  const [viewer, setViewer] = useState(null);
  const currentUserId = viewer?.id;
  const [activeApplicationId, setActiveApplicationId] = useState(null);
  const [dismissedRequestedApplicationId, setDismissedRequestedApplicationId] =
    useState(null);
  const [conversationsData, setConversationsData] = useState([]);
  const [messagesData, setMessagesData] = useState([]);
  const [inputText, setInputText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [profileCandidateId, setProfileCandidateId] = useState(null);
  const isPollingMessages = useRef(false);
  const messagesListRef = useRef(null);
  const isNearLatestMessage = useRef(true);
  const isRecruiter = viewer?.user_type === "RECRUITER";

  const conversations = useMemo(() => {
    const grouped = new Map(
      conversationsData.map((conversation) => {
        const id = String(conversation.application_id);
        return [
          id,
          {
            id,
            applicationId: conversation.application_id,
            company: isRecruiter
              ? conversation.candidate_name
              : conversation.company_name || conversation.recruiter_name,
            companyLogoUri: getAssetUrl(
              isRecruiter
                ? conversation.candidate_avatar_url
                : conversation.company_logo_url,
            ),
            candidateId: isRecruiter ? conversation.candidate_id : null,
            contactType: isRecruiter ? "Candidato" : null,
            candidateInitial: isRecruiter
              ? (conversation.candidate_name || "C")
                  .trim()
                  .charAt(0)
                  .toUpperCase()
              : null,
            jobTitle: conversation.job_title,
            messages: [],
          },
        ];
      }),
    );
    for (const message of messagesData) {
      const id = String(message.application_id);
      grouped.get(id)?.messages.push(message);
    }
    return [...grouped.values()].map((conversation) => ({
      ...conversation,
      lastMessage: conversation.messages.at(-1)?.body || "",
      timeAgo: formatTime(conversation.messages.at(-1)?.created_at),
    }));
  }, [isRecruiter, conversationsData, messagesData]);

  const loadMessages = useCallback(
    async (showError = false, showLoading = false) => {
      if (isPollingMessages.current) return;
      isPollingMessages.current = true;
      if (showLoading) setIsLoading(true);
      try {
        const response = await apiFetch("/messages");
        if (response.viewer?.id == null || !response.viewer?.user_type) {
          throw new Error("Não foi possível identificar a sessão das mensagens.");
        }
        setViewer(response.viewer);
        setConversationsData(response.conversations || []);
        setMessagesData(response.messages || []);
      } catch (error) {
        if (showError) {
          Alert.alert(
            "Erro ao carregar mensagens",
            error.message || "Não foi possível conectar ao servidor.",
          );
        }
      } finally {
        isPollingMessages.current = false;
        setIsLoading(false);
      }
    },
    [],
  );

  useFocusEffect(
    useCallback(() => {
      setIsLoading(true);
      loadMessages(true);
      const refreshInterval = setInterval(() => {
        if (AppState.currentState === "active") loadMessages();
      }, 5000);
      return () => clearInterval(refreshInterval);
    }, [loadMessages]),
  );

  const selectedApplicationId =
    activeApplicationId ||
    (String(requestedApplicationId) !== String(dismissedRequestedApplicationId)
      ? requestedApplicationId
      : null);
  const activeChat =
    conversations.find(
      (item) => String(item.applicationId) === String(selectedApplicationId),
    ) || null;
  const filteredConversations = conversations.filter((item) =>
    `${item.company} ${item.jobTitle}`
      .toLowerCase()
      .includes(searchQuery.toLowerCase()),
  );

  const handleSendMessage = async () => {
    const body = inputText.trim();
    if (!body || !activeChat || isSending) return;

    setIsSending(true);
    try {
      const response = await apiFetch("/messages", {
        method: "POST",
        body: JSON.stringify({
          application_id: activeChat.applicationId,
          body,
        }),
      });
      if (response.message) {
        setMessagesData((current) =>
          current.some(
            (message) => String(message.id) === String(response.message.id),
          )
            ? current
            : [...current, response.message],
        );
      }
      setInputText("");
      isNearLatestMessage.current = true;
      loadMessages();
    } catch (error) {
      Alert.alert(
        "Mensagem não enviada",
        error instanceof TypeError
          ? "Não foi possível conectar ao servidor."
          : error.message,
      );
    } finally {
      setIsSending(false);
    }
  };

  if (activeChat) {
    return (
      <AnimatedScreen>
        <SafeAreaView style={styles.container}>
          <StatusBar
            barStyle={isDark ? "light-content" : "dark-content"}
            backgroundColor={colors.background}
          />
          <MessageHeader
            activeChat={activeChat}
            onRefresh={() => loadMessages(true, true)}
            onOpenProfile={
              activeChat.candidateId != null
                ? () => setProfileCandidateId(activeChat.candidateId)
                : undefined
            }
            onBack={() => {
              setActiveApplicationId(null);
              setDismissedRequestedApplicationId(
                String(requestedApplicationId || ""),
              );
            }}
          />
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={styles.chatBody}
          >
            <FlatList
              ref={messagesListRef}
              data={activeChat.messages}
              keyExtractor={(item) => String(item.id)}
              contentContainerStyle={styles.messagesList}
              onContentSizeChange={() => {
                if (isNearLatestMessage.current) {
                  requestAnimationFrame(() =>
                    messagesListRef.current?.scrollToEnd({ animated: true }),
                  );
                }
              }}
              onScroll={({ nativeEvent }) => {
                const distanceFromEnd =
                  nativeEvent.contentSize.height -
                  nativeEvent.layoutMeasurement.height -
                  nativeEvent.contentOffset.y;
                isNearLatestMessage.current = distanceFromEnd < 96;
              }}
              scrollEventThrottle={100}
              renderItem={({ item }) => {
                const isUser =
                  currentUserId != null &&
                  String(item.sender_id) === String(currentUserId);
                return (
                  <View
                    style={[
                      styles.messageBubble,
                      isUser ? styles.userBubble : styles.companyBubble,
                    ]}
                  >
                    <Text style={[styles.senderLabel, isUser && styles.userMessageText]}>
                      {isUser ? "Você" : item.sender_name} · {item.sender_type === "RECRUITER" ? "Recrutador" : "Candidato"}
                    </Text>
                    <Text
                      style={[
                        styles.messageText,
                        isUser && styles.userMessageText,
                      ]}
                    >
                      {item.body}
                    </Text>
                    <Text
                      style={[
                        styles.messageTime,
                        isUser && styles.userMessageTime,
                      ]}
                    >
                      {formatTime(item.created_at)}
                    </Text>
                  </View>
                );
              }}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Text style={styles.emptyTitle}>
                    Nenhuma mensagem nesta conversa.
                  </Text>
                  <Text style={styles.emptySubText}>
                    Envie a primeira mensagem sobre esta candidatura.
                  </Text>
                </View>
              }
            />
            <MessageInput
              value={inputText}
              onChangeText={setInputText}
              onSend={handleSendMessage}
              disabled={!inputText.trim() || isSending}
              isSending={isSending}
            />
            {isSending && (
              <Text style={styles.sendingText}>Enviando mensagem...</Text>
            )}
          </KeyboardAvoidingView>
          {profileCandidateId != null ? (
            <CandidateProfileModal
              visible
              candidateId={profileCandidateId}
              onClose={() => setProfileCandidateId(null)}
            />
          ) : null}
        </SafeAreaView>
      </AnimatedScreen>
    );
  }

  return (
    <AnimatedScreen>
      <SafeAreaView style={styles.container}>
        <StatusBar
          barStyle={isDark ? "light-content" : "dark-content"}
          backgroundColor={colors.background}
        />
        <View style={styles.header}>
          <Text style={styles.title}>Mensagens</Text>
        </View>
        <View style={styles.searchContainer}>
          <View style={styles.searchBar}>
            <Feather name="search" size={18} color={colors.muted} />
            <TextInput
              placeholder="Pesquisar conversa..."
              placeholderTextColor={colors.muted}
              style={styles.searchInput}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>
        </View>
        <FlatList
          data={filteredConversations}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.conversationsList}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.conversationItem}
              onPress={() => setActiveApplicationId(String(item.applicationId))}
              activeOpacity={0.7}
            >
              <View style={styles.avatar}>
                {item.companyLogoUri ? (
                  <Image
                    source={{ uri: item.companyLogoUri }}
                    style={styles.companyLogoImage}
                    resizeMode="cover"
                  />
                ) : item.candidateInitial ? (
                  <Text style={styles.candidateInitial}>
                    {item.candidateInitial}
                  </Text>
                ) : (
                  <Feather name="briefcase" size={19} color={colors.tint} />
                )}
              </View>
              <View style={styles.conversationContent}>
                <View style={styles.conversationHeader}>
                  <Text style={styles.companyName}>{item.company}</Text>
                  <Text style={styles.timeAgo}>{item.timeAgo}</Text>
                </View>
                <Text style={styles.jobTitleTag}>{item.jobTitle}</Text>
                <Text style={styles.lastMessage} numberOfLines={1}>
                  {item.lastMessage}
                </Text>
              </View>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Feather name="message-square" size={40} color={colors.line} />
              <Text style={styles.emptyTitle}>
                {isLoading
                  ? "Carregando conversas..."
                  : "Sua caixa de entrada está vazia"}
              </Text>
              <Text style={styles.emptySubText}>
                {isLoading
                  ? "Buscando mensagens do servidor."
                  : isRecruiter
                    ? "As conversas aparecem quando um candidato se interessa por uma das suas vagas."
                    : "As conversas aparecem depois que você se candidata a uma vaga."}
              </Text>
              {!isLoading && !isRecruiter && (
                <TouchableOpacity
                  style={styles.jobsButton}
                  onPress={() => router.navigate("/(tabs)/home")}
                  accessibilityRole="button"
                >
                  <Text style={styles.jobsButtonText}>Ver vagas</Text>
                </TouchableOpacity>
              )}
            </View>
          }
          onRefresh={() => loadMessages(true, true)}
          refreshing={isLoading}
        />
      </SafeAreaView>
    </AnimatedScreen>
  );
}

function makeStyles(colors, largeText) {
  const scale = largeText ? 1.12 : 1;
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
    title: { fontSize: 24 * scale, fontWeight: "800", color: colors.text },
    searchContainer: { paddingHorizontal: 16, marginBottom: 12 },
    searchBar: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surface,
      borderRadius: 20,
      paddingHorizontal: 14,
      height: 42,
      borderWidth: 1,
      borderColor: colors.line,
    },
    searchInput: {
      flex: 1,
      marginLeft: 8,
      fontSize: 14 * scale,
      color: colors.text,
    },
    conversationsList: { paddingHorizontal: 16, paddingBottom: 20 },
    conversationItem: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surface,
      padding: 14,
      borderRadius: 16,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: colors.line,
    },
    avatar: {
      width: 48,
      height: 48,
      borderRadius: 24,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: colors.primaryWash,
      overflow: "hidden",
    },
    companyLogoImage: { width: "100%", height: "100%" },
    candidateInitial: {
      color: colors.primaryDark,
      fontSize: 18 * scale,
      fontWeight: "800",
    },
    conversationContent: { flex: 1, marginLeft: 12 },
    conversationHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    companyName: {
      fontSize: 15 * scale,
      fontWeight: "700",
      color: colors.text,
    },
    timeAgo: { fontSize: 11 * scale, color: colors.muted },
    jobTitleTag: {
      fontSize: 11 * scale,
      fontWeight: "700",
      color: colors.primaryDark,
      marginVertical: 2,
    },
    lastMessage: { fontSize: 13 * scale, color: colors.muted },
    chatBody: { flex: 1 },
    messagesList: { padding: 16, gap: 10, flexGrow: 1 },
    messageBubble: {
      maxWidth: "80%",
      padding: 12,
      borderRadius: 16,
      marginBottom: 4,
    },
    userBubble: {
      alignSelf: "flex-end",
      backgroundColor: colors.messageBubble,
      borderBottomRightRadius: 2,
    },
    companyBubble: {
      alignSelf: "flex-start",
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.line,
      borderBottomLeftRadius: 2,
    },
    messageText: {
      fontSize: 14 * scale,
      color: colors.text,
      lineHeight: 18 * scale,
    },
    userMessageText: { color: colors.messageBubbleText },
    senderLabel: { color: colors.muted, fontSize: 11 * scale, fontWeight: "700", marginBottom: 4 },
    messageTime: {
      fontSize: 10,
      color: colors.muted,
      alignSelf: "flex-end",
      marginTop: 4,
    },
    userMessageTime: { color: colors.messageBubbleTime },
    sendingText: {
      textAlign: "center",
      color: colors.muted,
      fontSize: 12 * scale,
      paddingBottom: 5,
    },
    emptyContainer: {
      flex: 1,
      paddingVertical: 60,
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    emptyTitle: {
      fontSize: 16 * scale,
      fontWeight: "700",
      color: colors.text,
      textAlign: "center",
    },
    emptySubText: {
      fontSize: 13 * scale,
      color: colors.muted,
      textAlign: "center",
      paddingHorizontal: 12,
    },
    jobsButton: {
      marginTop: 8,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 18,
      backgroundColor: colors.tint,
    },
    jobsButtonText: {
      fontSize: 13 * scale,
      fontWeight: "700",
      color: colors.buttonText,
    },
  });
}
