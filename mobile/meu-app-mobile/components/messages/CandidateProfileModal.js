import { Feather } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAppPreferences } from "../../context/PreferencesContext";
import { apiFetch, getAssetUrl } from "../../lib/api";
import {
  formatDocumentSize,
  getDocumentFormat,
  openDocumentFile,
} from "../../lib/documentFiles";

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("pt-BR");
}

// Perfil do candidato exibido sobre a conversa (Modal), sem desmontar o chat.
export default function CandidateProfileModal({ candidateId, visible, onClose }) {
  const { colors, preferences } = useAppPreferences();
  const styles = makeStyles(colors, preferences.large_text);
  const [result, setResult] = useState({ key: null });
  const [reloadCount, setReloadCount] = useState(0);
  const [actionId, setActionId] = useState(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const requestKey = visible && candidateId != null ? `${candidateId}:${reloadCount}` : null;
  const loading = requestKey !== null && result.key !== requestKey;
  const candidate = result.key === requestKey ? result.candidate : null;
  const documents = result.key === requestKey ? result.documents || [] : [];
  const error = result.key === requestKey ? result.error || "" : "";
  const load = () => setReloadCount((count) => count + 1);

  useEffect(() => {
    if (requestKey === null) return undefined;
    let active = true;
    apiFetch(`/recruiters/candidates/${candidateId}`)
      .then((response) => {
        if (!active) return;
        setAvatarFailed(false);
        setResult({ 
          key: requestKey, 
          candidate: response.candidate, 
          documents: Array.isArray(response.documents) ? response.documents : [] 
        });
      })
      .catch((err) => {
        if (active) {
          setResult({
            key: requestKey,
            error: err.message || "Não foi possível carregar o perfil.",
          });
        }
      });
    return () => {
      active = false;
    };
  }, [requestKey, candidateId]);

  const openDocument = async (document, action) => {
    if (actionId) return;
    setActionId(`${document.id}-${action}`);
    try {
      await openDocumentFile({
        path: `/recruiters/candidates/${candidateId}/documents/${document.id}`,
        document,
        action,
      });
    } catch (err) {
      Alert.alert(
        "Não foi possível abrir o documento",
        err.message || "Tente novamente.",
      );
    } finally {
      setActionId(null);
    }
  };

  const avatarUri = candidate ? getAssetUrl(candidate.avatar_url) : null;
  const details = candidate
    ? [
        ["mail", "E-mail", candidate.email],
        ["phone", "Telefone", candidate.phone],
        ["book-open", "Curso / formação", candidate.course],
        ["calendar", "Na plataforma desde", formatDate(candidate.created_at)],
      ].filter(([, , value]) => Boolean(value))
    : [];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={onClose}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel="Voltar para a conversa"
          >
            <Feather name="arrow-left" size={20} color={colors.text} />
            <Text style={styles.backText}>Voltar à conversa</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.tint} />
          </View>
        ) : error ? (
          <View style={styles.center}>
            <Text style={styles.muted}>{error}</Text>
            <TouchableOpacity
              onPress={load}
              style={styles.retryButton}
              accessibilityRole="button"
            >
              <Text style={styles.retryText}>Tentar novamente</Text>
            </TouchableOpacity>
          </View>
        ) : candidate ? (
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.card}>
              <View style={styles.avatar}>
                {avatarUri && !avatarFailed ? (
                  <Image
                    source={{ uri: avatarUri }}
                    style={styles.avatarImage}
                    onError={() => setAvatarFailed(true)}
                  />
                ) : (
                  <Feather name="user" size={36} color={colors.primaryDark} />
                )}
              </View>
              <Text style={styles.name}>{candidate.full_name}</Text>
              <Text style={styles.badge}>Candidato</Text>
            </View>

            {details.length ? (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Informações</Text>
                {details.map(([icon, label, value]) => (
                  <View key={label} style={styles.detailRow}>
                    <Feather name={icon} size={16} color={colors.tint} />
                    <View style={styles.detailText}>
                      <Text style={styles.detailLabel}>{label}</Text>
                      <Text style={styles.detailValue}>{value}</Text>
                    </View>
                  </View>
                ))}
              </View>
            ) : null}

            <View style={styles.card}>
              <View style={styles.documentHeading}>
                <Text style={styles.sectionTitle}>Currículo e Documentos</Text>
                <TouchableOpacity onPress={load} disabled={loading} style={styles.reloadButton}>
                  <Feather name="refresh-cw" size={16} color={colors.tint} />
                </TouchableOpacity>
              </View>
              {documents.length ? (
                documents.map((document) => (
                  <View key={document.id} style={styles.documentItem}>
                    <Feather name="file-text" size={20} color={colors.tint} />
                    <View style={styles.documentDetails}>
                      <Text style={styles.documentName} numberOfLines={1}>
                        {document.name}
                      </Text>
                      <Text style={styles.documentMeta}>
                        {getDocumentFormat(document)} ·{" "}
                        {formatDocumentSize(document.size)} ·{" "}
                        {formatDate(document.created_at)}
                      </Text>
                    </View>
                    {[
                      ["view", "eye", "Visualizar"],
                      ["download", "download", "Baixar"],
                    ].map(([action, icon, label]) => (
                      <TouchableOpacity
                        key={action}
                        onPress={() => openDocument(document, action)}
                        disabled={actionId !== null}
                        accessibilityRole="button"
                        accessibilityLabel={`${label} ${document.name}`}
                        style={styles.documentAction}
                      >
                        {actionId === `${document.id}-${action}` ? (
                          <ActivityIndicator size="small" color={colors.tint} />
                        ) : (
                          <Feather name={icon} size={17} color={colors.tint} />
                        )}
                        <Text style={styles.documentActionLabel}>{label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                ))
              ) : (
                <Text style={styles.muted}>
                  O candidato não compartilhou documentos. Ele pode compartilhar seu currículo durante o processo de candidatura.
                </Text>
              )}
            </View>
          </ScrollView>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}

function makeStyles(colors, largeText) {
  const scale = largeText ? 1.12 : 1;
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.line,
    },
    backButton: { flexDirection: "row", alignItems: "center", gap: 8 },
    backText: { color: colors.text, fontSize: 15 * scale, fontWeight: "700" },
    center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 12 },
    content: { padding: 16, gap: 14, width: "100%", maxWidth: 640, alignSelf: "center" },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.line,
      padding: 16,
      gap: 12,
    },
    avatar: {
      width: 84,
      height: 84,
      borderRadius: 42,
      alignSelf: "center",
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      backgroundColor: colors.background,
    },
    avatarImage: { width: "100%", height: "100%" },
    name: {
      textAlign: "center",
      color: colors.text,
      fontSize: 20 * scale,
      fontWeight: "800",
    },
    badge: { textAlign: "center", color: colors.tint, fontSize: 12 * scale, fontWeight: "700" },
    sectionTitle: { color: colors.text, fontSize: 16 * scale, fontWeight: "800" },
    detailRow: { flexDirection: "row", alignItems: "center", gap: 12 },
    detailText: { flex: 1 },
    detailLabel: { color: colors.muted, fontSize: 11 * scale },
    detailValue: { color: colors.text, fontSize: 14 * scale },
    documentItem: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 },
    documentDetails: { flex: 1, minWidth: 100 },
    documentName: { color: colors.text, fontSize: 14 * scale, fontWeight: "600" },
    documentMeta: { color: colors.muted, fontSize: 11 * scale },
    documentAction: {
      minWidth: 50,
      minHeight: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    documentActionLabel: { color: colors.tint, fontSize: 10 * scale },
    muted: { color: colors.muted, fontSize: 13 * scale, textAlign: "center" },
    documentHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    reloadButton: { padding: 8 },
    retryButton: {
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.tint,
    },
    retryText: { color: colors.tint, fontWeight: "700" },
  });
}
