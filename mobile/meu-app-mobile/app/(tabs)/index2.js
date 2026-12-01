import { Feather } from "@expo/vector-icons";
import { Redirect, useFocusEffect } from "expo-router";
import { useCallback, useContext, useMemo, useRef, useState } from "react";
import {
    FlatList,
    Image,
    Linking,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppPreferences } from "../../context/PreferencesContext";
import { SessionContext } from "../../context/SessionContext";
import { apiFetch, getAssetUrl } from "../../lib/api";
import { formatBrasiliaDateTime } from "../../lib/dateTime";
import FadeInView from "../../components/ui/FadeInView";
import SkeletonList from "../../components/ui/Skeleton";

const normalizarTexto = (valor) =>
  String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export default function EmpresasScreen() {
  const { colors, preferences } = useAppPreferences();
  const { sessionData } = useContext(SessionContext);
  const styles = makeStyles(colors, preferences.large_text);
  const [empresas, setEmpresas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState("");
  const [empresaSelecionada, setEmpresaSelecionada] = useState(null);
  const [busca, setBusca] = useState("");
  const hasLoadedCompanies = useRef(false);
  const currentUserId = sessionData?.user?.id;

  const carregarEmpresas = useCallback(async () => {
    setErro("");
    if (hasLoadedCompanies.current) setAtualizando(true);
    else setCarregando(true);
    try {
      const dados = await apiFetch("/companies");
      setEmpresas(
        (dados.companies || [])
          .filter((company) => company.id !== currentUserId)
          .map((company) => ({
            id: company.id,
            nome: company.company_name || "Empresa",
            descricao: company.company_description || "",
            segmento: company.company_sector || "",
            endereco: company.company_location || "Localização não informada",
            email: company.email || "",
            telefone: company.phone || "",
            logoUri: getAssetUrl(company.company_logo_url),
            applications: company.applications || [],
          })),
      );
    } catch (error) {
      setErro(error.message || "Não foi possível conectar ao servidor.");
    } finally {
      hasLoadedCompanies.current = true;
      setCarregando(false);
      setAtualizando(false);
    }
  }, [currentUserId]);

  useFocusEffect(
    useCallback(() => {
      if (!currentUserId) return undefined;
      carregarEmpresas();
      return undefined;
    }, [carregarEmpresas, currentUserId]),
  );

  const abrirEmpresa = (empresa) => {
    setEmpresaSelecionada(empresa);
  };

  const abrirContato = (url) => {
    Linking.openURL(url).catch(() => {});
  };

  const termoBusca = normalizarTexto(busca.trim());
  const empresasFiltradas = useMemo(
    () =>
      termoBusca
        ? empresas.filter((empresa) =>
            normalizarTexto(
              [empresa.nome, empresa.descricao, empresa.segmento, empresa.endereco].join(" "),
            ).includes(termoBusca),
          )
        : empresas,
    [empresas, termoBusca],
  );

  if (!sessionData?.user) return <Redirect href="/" />;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Empresas</Text>
        <Text style={styles.subtitle}>
          Conheça as empresas cadastradas no Conecta Fácil
        </Text>
        <View style={styles.searchBar}>
          <Feather name="search" size={18} color={colors.muted} />
          <TextInput
            value={busca}
            onChangeText={setBusca}
            placeholder="Buscar empresa, segmento ou local..."
            placeholderTextColor={colors.placeholder || colors.muted}
            style={styles.searchInput}
            returnKeyType="search"
            autoCorrect={false}
            accessibilityLabel="Buscar empresas"
          />
          {busca ? (
            <TouchableOpacity
              onPress={() => setBusca("")}
              accessibilityLabel="Limpar busca"
            >
              <Feather name="x" size={18} color={colors.muted} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
      {carregando ? (
        <SkeletonList count={5} />
      ) : (
        <FlatList
          data={empresasFiltradas}
          keyboardShouldPersistTaps="handled"
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            erro ? (
              <View style={styles.errorBox}>
                <Feather
                  name="wifi-off"
                  size={20}
                  color={colors.danger || colors.tint}
                />
                <Text style={styles.errorText}>{erro}</Text>
                <TouchableOpacity
                  onPress={carregarEmpresas}
                  style={styles.retryButton}
                >
                  <Text style={styles.retryText}>Tentar novamente</Text>
                </TouchableOpacity>
              </View>
            ) : null
          }
          renderItem={({ item, index }) => (
            <FadeInView index={index}>
            <TouchableOpacity
              style={styles.companyCard}
              onPress={() => abrirEmpresa(item)}
              activeOpacity={0.8}
            >
              <View style={styles.companyIcon}>
                {item.logoUri ? (
                  <Image
                    source={{ uri: item.logoUri }}
                    style={styles.companyLogoImage}
                    resizeMode="cover"
                  />
                ) : (
                  <Feather name="briefcase" size={22} color={colors.text} />
                )}
              </View>
              <View style={styles.companyInfo}>
                <Text style={styles.companyName}>{item.nome}</Text>
                {item.descricao ? (
                  <Text style={styles.companyDescription} numberOfLines={2}>
                    {item.descricao}
                  </Text>
                ) : null}
                <Text style={styles.companyAddress}>{item.endereco}</Text>
                <Text style={styles.companyAction}>Ver empresa</Text>
              </View>
              <Feather name="chevron-right" size={21} color={colors.muted} />
            </TouchableOpacity>
            </FadeInView>
          )}
          ListEmptyComponent={
            !erro ? (
              <View style={styles.center}>
                <Feather name="briefcase" size={42} color={colors.line} />
                <Text style={styles.emptyTitle}>
                  {busca.trim()
                    ? "Nenhuma empresa encontrada"
                    : "Nenhuma empresa cadastrada ainda"}
                </Text>
                <Text style={styles.emptyText}>
                  {busca.trim()
                    ? "Tente buscar por outro nome, segmento ou local."
                    : "As empresas aparecerão aqui assim que forem cadastradas."}
                </Text>
              </View>
            ) : null
          }
          onRefresh={carregarEmpresas}
          refreshing={atualizando}
        />
      )}
      <Modal
        visible={Boolean(empresaSelecionada)}
        transparent
        animationType="fade"
        onRequestClose={() => setEmpresaSelecionada(null)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.modalBackdrop}
            onPress={() => setEmpresaSelecionada(null)}
            accessibilityLabel="Fechar detalhes da empresa"
          />
          <View style={styles.detailModal}>
            <View style={styles.detailHeader}>
              <View style={styles.detailIcon}>
                {empresaSelecionada?.logoUri ? (
                  <Image
                    source={{ uri: empresaSelecionada.logoUri }}
                    style={styles.detailLogo}
                    resizeMode="cover"
                  />
                ) : (
                  <Feather
                    name="briefcase"
                    size={22}
                    color={colors.primaryDark}
                  />
                )}
              </View>
              <TouchableOpacity
                onPress={() => setEmpresaSelecionada(null)}
                accessibilityLabel="Fechar detalhes"
              >
                <Feather name="x" size={22} color={colors.muted} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.detailTitle}>{empresaSelecionada?.nome}</Text>
              {empresaSelecionada?.segmento ? (
                <Text style={styles.detailSector}>
                  {empresaSelecionada.segmento}
                </Text>
              ) : null}
              <Text style={styles.detailSectionTitle}>Sobre a empresa</Text>
              <Text style={styles.detailDescription}>
                {empresaSelecionada?.descricao ||
                  "Esta empresa ainda não adicionou uma apresentação."}
              </Text>
              <View style={styles.detailLocation}>
                <Feather name="map-pin" size={16} color={colors.primaryDark} />
                <Text style={styles.detailLocationText}>
                  {empresaSelecionada?.endereco}
                </Text>
              </View>
              {empresaSelecionada?.email ? (
                <TouchableOpacity
                  style={styles.detailContact}
                  onPress={() => abrirContato(`mailto:${empresaSelecionada.email}`)}
                  accessibilityRole="link"
                >
                  <Feather name="mail" size={16} color={colors.primaryDark} />
                  <Text style={styles.detailLocationText}>
                    {empresaSelecionada.email}
                  </Text>
                </TouchableOpacity>
              ) : null}
              {empresaSelecionada?.telefone ? (
                <TouchableOpacity
                  style={styles.detailContact}
                  onPress={() => abrirContato(`tel:${empresaSelecionada.telefone}`)}
                  accessibilityRole="link"
                >
                  <Feather name="phone" size={16} color={colors.primaryDark} />
                  <Text style={styles.detailLocationText}>
                    {empresaSelecionada.telefone}
                  </Text>
                </TouchableOpacity>
              ) : null}
              {empresaSelecionada?.applications?.length ? (
                <Text style={styles.detailSectionTitle}>
                  Oportunidades de interesse
                </Text>
              ) : null}
              {(empresaSelecionada?.applications || []).map((application) => (
                <View
                  key={String(application.id)}
                  style={styles.applicationCard}
                >
                  <Text style={styles.applicationTitle}>
                    {application.job_title}
                  </Text>
                  <Text style={styles.applicationMeta}>
                    Interesse enviado em{" "}
                    {formatBrasiliaDateTime(application.interested_at)}
                  </Text>
                  <Text style={styles.applicationMeta}>
                    Status:{" "}
                    {{
                      PENDING: "Em análise",
                      ACCEPTED: "Aceita",
                      REJECTED: "Não selecionada",
                    }[application.status] || application.status}
                  </Text>
                  {application.location ? (
                    <Text style={styles.applicationMeta}>
                      Local: {application.location}
                    </Text>
                  ) : null}
                  <Text style={styles.applicationMeta}>
                    Contrato: {application.contract_type || "Não informado"}
                  </Text>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function makeStyles(colors, largeText) {
  const scale = largeText ? 1.12 : 1;
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      paddingHorizontal: 20,
      paddingTop: 20,
      paddingBottom: 14,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.line,
    },
    title: { color: colors.text, fontSize: 27 * scale, fontWeight: "800" },
    subtitle: { color: colors.muted, fontSize: 14 * scale, marginTop: 5 },
    searchBar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      minHeight: 46,
      marginTop: 14,
      paddingHorizontal: 14,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.background,
    },
    searchInput: {
      flex: 1,
      minWidth: 0,
      paddingVertical: 10,
      color: colors.text,
      fontSize: 14 * scale,
    },
    list: { padding: 16, paddingBottom: 30 },
    companyCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surface,
      borderRadius: 18,
      padding: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.line,
      shadowColor: "#1E1D25",
      shadowOpacity: 0.06,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 3 },
      elevation: 2,
    },
    companyDescription: {
      color: colors.muted,
      fontSize: 13 * scale,
      lineHeight: 18 * scale,
      marginTop: 4,
    },
    companyIcon: {
      width: 48,
      height: 48,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primaryWash,
      marginRight: 13,
    },
    companyLogoImage: { width: "100%", height: "100%", borderRadius: 14 },
    companyInfo: { flex: 1 },
    companyName: {
      color: colors.text,
      fontSize: 16 * scale,
      fontWeight: "800",
    },
    companyAddress: { color: colors.muted, fontSize: 12 * scale, marginTop: 4 },
    companyAction: {
      color: colors.primaryDark,
      fontSize: 12 * scale,
      fontWeight: "700",
      marginTop: 7,
    },
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: 30,
    },
    emptyTitle: {
      color: colors.muted,
      fontSize: 16 * scale,
      fontWeight: "700",
      marginTop: 14,
    },
    emptyText: { color: colors.muted, fontSize: 13 * scale, marginTop: 5 },
    errorBox: {
      padding: 14,
      marginBottom: 14,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surface,
      gap: 8,
    },
    errorText: { color: colors.text, fontSize: 13 * scale },
    retryButton: {
      alignSelf: "flex-start",
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 9,
      backgroundColor: colors.primaryWash,
    },
    retryText: {
      color: colors.primaryDark,
      fontSize: 12 * scale,
      fontWeight: "700",
    },
    modalOverlay: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: 22,
      backgroundColor: "rgba(0,0,0,0.35)",
    },
    modalBackdrop: { ...StyleSheet.absoluteFillObject },
    detailModal: {
      width: "100%",
      maxWidth: 440,
      maxHeight: "80%",
      padding: 20,
      borderRadius: 16,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.line,
    },
    detailHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 14,
    },
    detailIcon: {
      width: 44,
      height: 44,
      borderRadius: 13,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: colors.primaryWash,
    },
    detailLogo: { width: "100%", height: "100%", borderRadius: 13 },
    detailTitle: {
      color: colors.text,
      fontSize: 21 * scale,
      fontWeight: "800",
    },
    detailSector: {
      color: colors.primaryDark,
      fontSize: 13 * scale,
      fontWeight: "700",
      marginTop: 4,
    },
    detailSectionTitle: {
      color: colors.text,
      fontSize: 14 * scale,
      fontWeight: "700",
      marginTop: 21,
      marginBottom: 6,
    },
    detailDescription: {
      color: colors.muted,
      fontSize: 14 * scale,
      lineHeight: 21 * scale,
    },
    detailLocation: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginTop: 20,
      paddingTop: 14,
      borderTopWidth: 1,
      borderTopColor: colors.line,
    },
    detailContact: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginTop: 12,
    },
    detailLocationText: { flex: 1, color: colors.muted, fontSize: 13 * scale },
    applicationCard: {
      padding: 12,
      marginTop: 9,
      borderRadius: 11,
      backgroundColor: colors.primaryWash,
    },
    applicationTitle: {
      color: colors.text,
      fontSize: 14 * scale,
      fontWeight: "700",
    },
    applicationMeta: {
      color: colors.muted,
      fontSize: 12 * scale,
      lineHeight: 18 * scale,
      marginTop: 4,
    },
  });
}
