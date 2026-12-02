import { Feather } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useContext, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Image,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AnimatedScreen from "../components/layout/AnimatedScreen";
import { useAppPreferences } from "../context/PreferencesContext";
import { SessionContext } from "../context/SessionContext";
import { apiFetch, getAssetUrl } from "../lib/api";
import { formatDocumentSize, openDocumentFile } from "../lib/documentFiles";

export default function PerfilScreen() {
  const { sessionData, setSessionData } = useContext(SessionContext);
  const { colors, preferences } = useAppPreferences();
  const styles = makeStyles(colors, preferences.large_text);
  const user = sessionData?.user;
  const profile = sessionData?.profile;
  const [nome, setNome] = useState(profile?.full_name || user?.full_name || "");
  const [telefone, setTelefone] = useState(profile?.phone || user?.phone || "");
  const [curso, setCurso] = useState(profile?.course || user?.course || "");
  const [companyName, setCompanyName] = useState(profile?.company_name || user?.company_name || "");
  const [companyDescription, setCompanyDescription] = useState(profile?.company_description || "");
  const [companySector, setCompanySector] = useState(profile?.company_sector || "");
  const [companyLocation, setCompanyLocation] = useState(profile?.company_location || "");
  const [companyLogoUri, setCompanyLogoUri] = useState(getAssetUrl(profile?.company_logo_url || user?.company_logo_url));
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingCompany, setIsSavingCompany] = useState(false);
  const [isUploadingCompanyLogo, setIsUploadingCompanyLogo] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isUploadingDocument, setIsUploadingDocument] = useState(false);
  const [documentsLoadedForUser, setDocumentsLoadedForUser] = useState(null);
  const [documentsReloadKey, setDocumentsReloadKey] = useState(0);
  const [documentsError, setDocumentsError] = useState("");
  const [documentActionId, setDocumentActionId] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState("");
  const [profileReload, setProfileReload] = useState(0);
  const [avatarUri, setAvatarUri] = useState(
    getAssetUrl(profile?.avatar_url || user?.avatar_url),
  );
  const router = useRouter();
  const isCandidate = user?.user_type === "CANDIDATE";
  const isRecruiter = user?.user_type === "RECRUITER";
  const loadingDocuments = Boolean(
    user?.id && documentsLoadedForUser !== user.id,
  );

  useFocusEffect(useCallback(() => {
    if (!user?.id || !["CANDIDATE", "RECRUITER"].includes(user.user_type)) {
      setProfileLoading(false);
      return undefined;
    }
    let active = true;
    setProfileLoading(true);
    setProfileError("");
    const path = user.user_type === "CANDIDATE" ? "/candidates/profile" : "/recruiters/profile";
    apiFetch(path).then((result) => {
      if (!active) return;
      const currentProfile = result.candidate || result.recruiter;
      if (!currentProfile || String(currentProfile.id) !== String(user.id)) {
        throw new Error("O perfil recebido não corresponde à sessão atual.");
      }
      setNome(currentProfile.full_name || "");
      setTelefone(currentProfile.phone || "");
      setCurso(currentProfile.course || "");
      setCompanyName(currentProfile.company_name || "");
      setCompanyDescription(currentProfile.company_description || "");
      setCompanySector(currentProfile.company_sector || "");
      setCompanyLocation(currentProfile.company_location || "");
      setAvatarUri(getAssetUrl(currentProfile.avatar_url));
      setCompanyLogoUri(getAssetUrl(currentProfile.company_logo_url));
      setSessionData((current) => current && String(current.user?.id) === String(user.id)
        ? { ...current, profile: currentProfile, user: { ...current.user, full_name: currentProfile.full_name, avatar_url: currentProfile.avatar_url } }
        : current);
    }).catch((error) => {
      if (active) setProfileError(error.message || "Não foi possível carregar o perfil.");
    }).finally(() => {
      if (active) setProfileLoading(false);
    });
    return () => { active = false; };
  // profileReload explicitly retries the focused request after an error.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?.user_type, setSessionData, profileReload]));

  useEffect(() => {
    let active = true;
    if (!user?.id)
      return () => {
        active = false;
      };
    apiFetch("/users/me/documents")
      .then((result) => {
        if (active) {
          setDocuments(result.documents || []);
          setDocumentsError("");
        }
      })
      .catch((error) => {
        if (active) {
          setDocumentsError(
            error.message || "Não foi possível carregar os documentos.",
          );
        }
      })
      .finally(() => {
        if (active) setDocumentsLoadedForUser(user.id);
      });

    return () => {
      active = false;
    };
  }, [user?.id, documentsReloadKey]);

  const changeAvatar = async () => {
    if (isUploadingAvatar) return;

    try {
      const selection = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (selection.canceled || !selection.assets?.length) return;

      const asset = selection.assets[0];
      const formData = new FormData();
      if (Platform.OS === "web" && asset.file) {
        formData.append("avatar", asset.file, asset.fileName || "avatar.jpg");
      } else {
        formData.append("avatar", {
          uri: asset.uri,
          name: asset.fileName || "avatar.jpg",
          type: asset.mimeType || "image/jpeg",
        });
      }

      setIsUploadingAvatar(true);
      const result = await apiFetch("/users/me/avatar", {
        method: "POST",
        body: formData,
      });
      const updatedAvatarUrl = result.user?.avatar_url;
      if (!updatedAvatarUrl)
        throw new Error("O servidor não retornou a nova foto do perfil.");
      const updatedAvatarUri = getAssetUrl(updatedAvatarUrl);
      setAvatarUri(updatedAvatarUri);
      setSessionData((current) => ({
        ...current,
        user: { ...current.user, avatar_url: updatedAvatarUrl },
        profile: { ...current.profile, avatar_url: updatedAvatarUrl },
      }));
      Alert.alert("Foto atualizada", "Sua foto foi salva no perfil.");
    } catch (error) {
      Alert.alert(
        "Não foi possível atualizar a foto",
        error.message || "Tente novamente.",
      );
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const changeCompanyLogo = async () => {
    if (isUploadingCompanyLogo) return;
    try {
      const selection = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (selection.canceled || !selection.assets?.length) return;
      const asset = selection.assets[0];
      const formData = new FormData();
      if (Platform.OS === "web" && asset.file) {
        formData.append("company_logo", asset.file, asset.fileName || "company-logo.jpg");
      } else {
        formData.append("company_logo", {
          uri: asset.uri,
          name: asset.fileName || "company-logo.jpg",
          type: asset.mimeType || "image/jpeg",
        });
      }
      setIsUploadingCompanyLogo(true);
      const result = await apiFetch("/recruiters/company/logo", { method: "POST", body: formData });
      const logoUrl = result.company_logo_url;
      if (!logoUrl) throw new Error("O servidor não retornou o logo da empresa.");
      setCompanyLogoUri(getAssetUrl(logoUrl));
      setSessionData((current) => ({
        ...current,
        user: { ...current.user, company_logo_url: logoUrl },
        profile: { ...current.profile, company_logo_url: logoUrl },
      }));
      Alert.alert("Logo atualizado", result.message || "A imagem da empresa foi atualizada.");
    } catch (error) {
      Alert.alert("Não foi possível atualizar o logo", error.message || "Tente novamente.");
    } finally {
      setIsUploadingCompanyLogo(false);
    }
  };

  const saveCompanyProfile = async () => {
    if (isSavingCompany || isSaving) return;
    if (companyName.trim().length < 2) {
      Alert.alert("Nome da empresa obrigatório", "Informe o nome da empresa.");
      return;
    }
    setIsSavingCompany(true);
    try {
      const result = await apiFetch("/recruiters/company", {
        method: "PUT",
        body: JSON.stringify({
          company_name: companyName.trim(),
          company_description: companyDescription.trim(),
          company_sector: companySector.trim(),
          location: companyLocation.trim(),
          phone: telefone.trim() || null,
        }),
      });
      if (!result.recruiter) throw new Error("O servidor não retornou o perfil atualizado.");
      const nextCompany = result.recruiter;
      setSessionData((current) => ({
        ...current,
        user: { ...current.user, ...nextCompany },
        profile: { ...current.profile, ...nextCompany },
      }));
      Alert.alert("Empresa atualizada", `${result.message} ${result.updated_vacancies} vaga(s) sincronizada(s).`);
    } catch (error) {
      Alert.alert("Não foi possível salvar", error.message || "Tente novamente.");
    } finally {
      setIsSavingCompany(false);
    }
  };

  const handlePickDocument = async (replacing = null) => {
    if (isUploadingDocument) return;

    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.length) return;

      const fileAsset = result.assets[0];
      const formData = new FormData();
      if (Platform.OS === "web") {
        if (!fileAsset.file) throw new Error("Não foi possível ler o arquivo selecionado.");
        formData.append(
          "document",
          fileAsset.file,
          fileAsset.name || "documento",
        );
      } else {
        formData.append("document", {
          uri: fileAsset.uri,
          name: fileAsset.name || "documento",
          type: fileAsset.mimeType || "application/octet-stream",
        });
      }

      setIsUploadingDocument(true);
      const response = await apiFetch(replacing ? `/users/me/documents/${replacing.id}` : "/users/me/documents", {
        method: replacing ? "PUT" : "POST",
        body: formData,
        timeoutMs: 120000,
      });
      setDocuments((current) => replacing
        ? current.map((item) => item.id === replacing.id ? response.document : item)
        : [response.document, ...current]);
      Alert.alert("Documento salvo", "O arquivo está privado. Compartilhe-o para que recrutadores das suas candidaturas possam acessá-lo.");
    } catch (error) {
      Alert.alert(
        "Não foi possível anexar o documento",
        error.message || "Tente novamente.",
      );
    } finally {
      setIsUploadingDocument(false);
    }
  };

  const openDocument = async (document, action) => {
    if (documentActionId) return;
    setDocumentActionId(document.id);
    try {
      await openDocumentFile({
        path: `/users/me/documents/${document.id}`,
        document,
        action,
      });
    } catch (error) {
      Alert.alert(
        "Não foi possível abrir o documento",
        error.message || "Tente novamente.",
      );
    } finally {
      setDocumentActionId(null);
    }
  };

  const toggleDocumentSharing = async (document) => {
    if (documentActionId !== null) return;
    setDocumentActionId(document.id);
    try {
      const response = await apiFetch(`/users/me/documents/${document.id}`, {
        method: "PATCH",
        body: JSON.stringify({ shared_with_recruiters: !document.shared_with_recruiters }),
      });
      setDocuments((current) => current.map((item) =>
        item.id === document.id ? response.document : item,
      ));
    } catch (error) {
      Alert.alert("Não foi possível alterar o compartilhamento", error.message || "Tente novamente.");
    } finally {
      setDocumentActionId(null);
    }
  };

  const removeDocument = async (document) => {
    try {
      await apiFetch(`/users/me/documents/${document.id}`, {
        method: "DELETE",
      });
      setDocuments((current) =>
        current.filter((item) => item.id !== document.id),
      );
      Alert.alert(
        "Documento excluído",
        "O arquivo foi removido do seu perfil.",
      );
    } catch (error) {
      Alert.alert(
        "Não foi possível excluir o documento",
        error.message || "Tente novamente.",
      );
    }
  };

  const confirmRemoveDocument = (document) => {
    if (Platform.OS === "web") {
      if (globalThis.confirm(`Excluir "${document.name}" do seu perfil?`)) {
        removeDocument(document);
      }
      return;
    }
    Alert.alert(
      "Excluir documento?",
      `Deseja remover "${document.name}" do seu perfil?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: () => removeDocument(document),
        },
      ],
    );
  };

  const handleSave = async () => {
    if (isSaving || isSavingCompany) return;
    if (!nome.trim() || nome.trim().length < 2) {
      Alert.alert(
        "Nome obrigatório",
        "Informe seu nome completo (pelo menos 2 caracteres).",
      );
      return;
    }
    if (!user) {
      Alert.alert(
        "Sessão não encontrada",
        "Entre novamente para atualizar seu perfil.",
      );
      return;
    }

    const profilePath = isCandidate
      ? "/candidates/profile"
      : user.user_type === "RECRUITER"
        ? "/recruiters/profile"
        : `/admin/users/${user.id}`;
    const updates = {
      full_name: nome.trim(),
      phone: telefone.trim() || null,
      ...(isCandidate ? { course: curso.trim() || null } : {}),
    };

    setIsSaving(true);
    try {
      const result = await apiFetch(profilePath, {
        method: "PUT",
        body: JSON.stringify(updates),
      });
      const updatedProfile =
        result.candidate || result.recruiter || result.user || updates;
      setSessionData((current) => ({
        ...current,
        user: { ...current.user, ...updates },
        profile: { ...current.profile, ...updatedProfile, ...updates },
      }));
      Alert.alert("Perfil atualizado", "Seus dados foram salvos na sua conta.");
    } catch (error) {
      Alert.alert(
        "Não foi possível salvar",
        error instanceof TypeError
          ? "Não foi possível conectar ao servidor."
          : error.message,
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (profileLoading || profileError) {
    return (
      <SafeAreaView style={styles.container}>
        {profileLoading ? <ActivityIndicator color={colors.tint} /> : (
          <View style={styles.documentError}>
            <Text style={styles.documentEmpty}>{profileError}</Text>
            <TouchableOpacity onPress={() => setProfileReload((value) => value + 1)} accessibilityRole="button">
              <Text style={styles.documentRetryText}>Tentar novamente</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => router.back()} accessibilityRole="button">
              <Text style={styles.documentRetryText}>Voltar</Text>
            </TouchableOpacity>
          </View>
        )}
      </SafeAreaView>
    );
  }

  return (
    <AnimatedScreen>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <SafeAreaView style={styles.container}>
          <StatusBar
            barStyle={
              colors.background === "#0D1117" || colors.background === "#000000"
                ? "light-content"
                : "dark-content"
            }
            backgroundColor={colors.background}
          />
          <View style={styles.header}>
            <TouchableOpacity
              onPress={() => router.back()}
              style={styles.backButton}
              accessibilityRole="button"
              accessibilityLabel="Voltar"
            >
              <Feather name="arrow-left" size={21} color={colors.text} />
            </TouchableOpacity>
            <View style={styles.headerCopy}>
              <Text style={styles.title}>Editar perfil</Text>
              <Text style={styles.subtitle}>
                Atualize os dados da sua conta
              </Text>
            </View>
          </View>

          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.avatarSection}>
              <View style={styles.avatar}>
                {avatarUri ? (
                  <Image
                    source={{ uri: avatarUri }}
                    style={styles.avatarImage}
                    onError={() => setAvatarUri(null)}
                  />
                ) : (
                  <Feather name="user" size={38} color={colors.tint} />
                )}
              </View>
              <TouchableOpacity
                style={styles.photoButton}
                onPress={changeAvatar}
                disabled={isUploadingAvatar}
                accessibilityRole="button"
                accessibilityLabel="Alterar foto do perfil"
              >
                {isUploadingAvatar ? (
                  <ActivityIndicator size="small" color={colors.surface} />
                ) : (
                  <Feather name="camera" size={15} color={colors.surface} />
                )}
                <Text style={styles.photoButtonText}>Alterar foto</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.formCard}>
              <Text style={styles.sectionTitle}>Dados pessoais</Text>
              <Field
                colors={colors}
                styles={styles}
                label="Nome completo"
                value={nome}
                onChangeText={setNome}
                placeholder="Seu nome completo"
                editable={!isSaving}
              />
              <Field
                colors={colors}
                styles={styles}
                label="E-mail"
                value={profile?.email || user?.email || ""}
                editable={false}
              />
              {profile?.document_number || user?.document_number ? (
                <Field
                  colors={colors}
                  styles={styles}
                  label={
                    (profile?.document_type || user?.document_type) === "CNPJ"
                      ? "CNPJ"
                      : "CPF"
                  }
                  value={profile?.document_number || user?.document_number}
                  editable={false}
                />
              ) : null}
              {!isRecruiter ? (
                <Field
                  colors={colors}
                  styles={styles}
                  label="Telefone"
                  value={telefone}
                  onChangeText={setTelefone}
                  placeholder="(00) 00000-0000"
                  keyboardType="phone-pad"
                  editable={!isSaving}
                />
              ) : null}
              {isCandidate ? (
                <Field
                  colors={colors}
                  styles={styles}
                  label="Curso"
                  value={curso}
                  onChangeText={setCurso}
                  placeholder="Seu curso"
                  editable={!isSaving}
                />
              ) : null}
            </View>

            {isRecruiter ? (
              <View style={styles.formCard}>
                <Text style={styles.sectionTitle}>Perfil empresarial</Text>
                <Text style={styles.documentHint}>O perfil, o e-mail da conta e o telefone de contato são visíveis para candidatos e outras empresas. Nome, descrição, segmento e localização também são refletidos nas vagas existentes.</Text>
                <View style={styles.companyLogoRow}>
                  <View style={styles.companyLogoPreview}>
                    {companyLogoUri ? <Image source={{ uri: companyLogoUri }} style={styles.companyLogoImage} /> : <Feather name="briefcase" size={24} color={colors.tint} />}
                  </View>
                  <TouchableOpacity style={styles.photoButton} onPress={changeCompanyLogo} disabled={isUploadingCompanyLogo} accessibilityRole="button" accessibilityLabel="Alterar logo da empresa">
                    {isUploadingCompanyLogo ? <ActivityIndicator size="small" color={colors.surface} /> : <Feather name="image" size={15} color={colors.surface} />}
                    <Text style={styles.photoButtonText}>{isUploadingCompanyLogo ? "Enviando…" : "Alterar logo"}</Text>
                  </TouchableOpacity>
                </View>
                <Field colors={colors} styles={styles} label="Nome da empresa" value={companyName} onChangeText={setCompanyName} placeholder="Nome da empresa" editable={!isSavingCompany} />
                <Field colors={colors} styles={styles} label="Segmento" value={companySector} onChangeText={setCompanySector} placeholder="Ex.: Tecnologia" editable={!isSavingCompany} />
                <Field colors={colors} styles={styles} label="Localização" value={companyLocation} onChangeText={setCompanyLocation} placeholder="Cidade ou região" editable={!isSavingCompany} />
                <Field colors={colors} styles={styles} label="Descrição" value={companyDescription} onChangeText={setCompanyDescription} placeholder="Apresente brevemente a empresa" multiline maxLength={1000} editable={!isSavingCompany} />
                <Field colors={colors} styles={styles} label="E-mail de contato (conta)" value={profile?.email || user?.email || ""} editable={false} />
                <Field colors={colors} styles={styles} label="Telefone de contato" value={telefone} onChangeText={setTelefone} placeholder="(00) 00000-0000" keyboardType="phone-pad" maxLength={20} editable={!isSavingCompany && !isSaving} />
                <TouchableOpacity style={[styles.saveButton, (isSavingCompany || isSaving) && styles.disabledButton]} onPress={saveCompanyProfile} disabled={isSavingCompany || isSaving} accessibilityRole="button">
                  {isSavingCompany ? <ActivityIndicator color={colors.buttonText} /> : <Feather name="save" size={16} color={colors.buttonText} />}
                  <Text style={styles.saveButtonText}>{isSavingCompany ? "Salvando…" : "Salvar perfil empresarial"}</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            <View style={styles.formCard}>
              <View style={styles.documentHeading}>
                <View style={styles.documentHeadingCopy}>
                  <Text style={styles.sectionTitle}>Documentos do perfil</Text>
                  <Text style={styles.documentHint}>
                    Anexe PDF, DOC, DOCX, ODT, TXT, JPG ou PNG, respeitando o limite
                    definido pelo servidor. PDFs e imagens podem ser
                    visualizados; outros formatos podem ser abertos em
                    aplicativos compatíveis. Arquivos são privados até você
                    compartilhá-los com recrutadores das suas candidaturas.
                    Ao substituir um arquivo, compartilhe-o novamente.
                  </Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.documentUploadButton,
                    isUploadingDocument && styles.disabledButton,
                  ]}
                  onPress={() => handlePickDocument()}
                  disabled={isUploadingDocument}
                  accessibilityRole="button"
                  accessibilityLabel="Anexar documento"
                >
                  {isUploadingDocument ? (
                    <ActivityIndicator size="small" color={colors.surface} />
                  ) : (
                    <Feather name="upload" size={16} color={colors.surface} />
                  )}
                </TouchableOpacity>
              </View>

              {loadingDocuments ? (
                <ActivityIndicator color={colors.tint} />
              ) : documentsError ? (
                <View style={styles.documentError}>
                  <Text style={styles.documentEmpty}>{documentsError}</Text>
                  <TouchableOpacity
                    onPress={() => {
                      setDocumentsError("");
                      setDocumentsReloadKey((current) => current + 1);
                    }}
                    style={styles.documentRetryButton}
                    accessibilityRole="button"
                  >
                    <Text style={styles.documentRetryText}>
                      Tentar novamente
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : documents.length ? (
                <View style={styles.documentList}>
                  {documents.map((document) => (
                    <View key={document.id} style={styles.documentItem}>
                      <Feather name="file" size={20} color={colors.tint} />
                      <View style={styles.documentDetails}>
                        <Text style={styles.documentName} numberOfLines={1}>
                          {document.name}
                        </Text>
                        <Text style={styles.documentMeta}>
                          {formatDocumentSize(document.size)} ·{" "}
                          {new Date(document.created_at).toLocaleDateString(
                            "pt-BR",
                          )}
                        </Text>
                        {isCandidate ? (
                          <TouchableOpacity
                            onPress={() => toggleDocumentSharing(document)}
                            disabled={documentActionId !== null}
                            accessibilityRole="button"
                            accessibilityLabel={`${document.shared_with_recruiters ? "Parar de compartilhar" : "Compartilhar"} ${document.name}`}
                          >
                            <Text style={styles.documentRetryText}>
                              {document.shared_with_recruiters ? "Compartilhado · Tornar privado" : "Privado · Compartilhar"}
                            </Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                      <View style={styles.documentActions}>
                        <TouchableOpacity
                          onPress={() => handlePickDocument(document)}
                          disabled={documentActionId !== null || isUploadingDocument}
                          accessibilityRole="button"
                          accessibilityLabel={`Substituir ${document.name}`}
                          style={styles.documentAction}
                        >
                          <Feather name="refresh-cw" size={17} color={colors.tint} />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => openDocument(document, "view")}
                          disabled={documentActionId !== null}
                          accessibilityRole="button"
                          accessibilityLabel={`Visualizar ${document.name}`}
                          style={styles.documentAction}
                        >
                          {documentActionId === document.id ? (
                            <ActivityIndicator
                              size="small"
                              color={colors.tint}
                            />
                          ) : (
                            <Feather name="eye" size={17} color={colors.tint} />
                          )}
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => openDocument(document, "download")}
                          disabled={documentActionId !== null}
                          accessibilityRole="button"
                          accessibilityLabel={`Baixar ${document.name}`}
                          style={styles.documentAction}
                        >
                          <Feather
                            name="download"
                            size={17}
                            color={colors.tint}
                          />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => confirmRemoveDocument(document)}
                          disabled={documentActionId !== null}
                          accessibilityRole="button"
                          accessibilityLabel={`Excluir ${document.name}`}
                          style={styles.documentAction}
                        >
                          <Feather
                            name="trash-2"
                            size={17}
                            color={colors.error}
                          />
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={styles.documentEmpty}>
                  Nenhum documento anexado.
                </Text>
              )}
            </View>

            <TouchableOpacity
              style={[styles.saveButton, isSaving && styles.disabledButton]}
              onPress={handleSave}
              disabled={isSaving || isSavingCompany}
              accessibilityRole="button"
            >
              {isSaving ? (
                <ActivityIndicator color={colors.surface} />
              ) : (
                <Feather name="check" size={18} color={colors.surface} />
              )}
              <Text style={styles.saveText}>
                {isSaving ? "Salvando..." : "Salvar alterações"}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </AnimatedScreen>
  );
}

function Field({ colors, styles, label, ...inputProps }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        {...inputProps}
        style={[
          styles.input,
          inputProps.multiline && styles.multilineInput,
          inputProps.editable === false && styles.readOnlyInput,
        ]}
        placeholderTextColor={colors.muted}
        accessibilityLabel={label}
      />
    </View>
  );
}

function makeStyles(colors, largeText) {
  const scale = largeText ? 1.15 : 1;
  return StyleSheet.create({
    container: { backgroundColor: colors.background, flex: 1 },
    header: {
      alignItems: "center",
      borderBottomColor: colors.line,
      borderBottomWidth: StyleSheet.hairlineWidth,
      flexDirection: "row",
      gap: 12,
      padding: 16,
    },
    backButton: { padding: 8 },
    headerCopy: { flex: 1 },
    title: { color: colors.text, fontSize: 20 * scale, fontWeight: "800" },
    subtitle: { color: colors.muted, fontSize: 12 * scale, marginTop: 3 },
    content: { gap: 16, padding: 18, paddingBottom: 34 },
    avatarSection: { alignItems: "center", paddingVertical: 8 },
    avatar: {
      alignItems: "center",
      backgroundColor: colors.primaryWash,
      borderColor: colors.line,
      borderRadius: 52,
      borderWidth: 2,
      height: 104,
      justifyContent: "center",
      overflow: "hidden",
      width: 104,
    },
    avatarImage: { height: "100%", width: "100%" },
    photoButton: {
      alignItems: "center",
      backgroundColor: colors.tint,
      borderRadius: 20,
      flexDirection: "row",
      gap: 7,
      marginTop: 10,
      paddingHorizontal: 14,
      paddingVertical: 8,
    },
    photoButtonText: {
      color: colors.surface,
      fontSize: 12 * scale,
      fontWeight: "700",
    },
    companyLogoRow: { alignItems: "center", flexDirection: "row", gap: 12, marginBottom: 4 },
    companyLogoPreview: {
      alignItems: "center",
      backgroundColor: colors.primaryWash,
      borderColor: colors.line,
      borderRadius: 14,
      borderWidth: 1,
      height: 58,
      justifyContent: "center",
      overflow: "hidden",
      width: 58,
    },
    companyLogoImage: { height: "100%", width: "100%" },
    formCard: {
      backgroundColor: colors.surface,
      borderColor: colors.line,
      borderRadius: 17,
      borderWidth: 1,
      gap: 13,
      padding: 16,
    },
    sectionTitle: {
      color: colors.text,
      fontSize: 16 * scale,
      fontWeight: "800",
      marginBottom: 2,
    },
    field: { gap: 6 },
    label: { color: colors.text, fontSize: 12 * scale, fontWeight: "700" },
    input: {
      backgroundColor: colors.background,
      borderColor: colors.line,
      borderRadius: 11,
      borderWidth: 1,
      color: colors.text,
      fontSize: 14 * scale,
      minHeight: 46,
      paddingHorizontal: 13,
      paddingVertical: 10,
    },
    readOnlyInput: { color: colors.muted, opacity: 0.85 },
    multilineInput: { minHeight: 100, textAlignVertical: "top" },
    documentHeading: {
      alignItems: "center",
      flexDirection: "row",
      gap: 12,
    },
    documentHeadingCopy: { flex: 1 },
    documentHint: { color: colors.muted, fontSize: 11 * scale, lineHeight: 16 },
    documentUploadButton: {
      alignItems: "center",
      backgroundColor: colors.tint,
      borderRadius: 9,
      height: 40,
      justifyContent: "center",
      width: 42,
    },
    documentList: { gap: 9 },
    documentItem: {
      alignItems: "center",
      backgroundColor: colors.background,
      borderColor: colors.line,
      borderRadius: 11,
      borderWidth: 1,
      flexDirection: "row",
      gap: 10,
      paddingHorizontal: 11,
      paddingVertical: 9,
    },
    documentDetails: { flex: 1, minWidth: 0 },
    documentName: {
      color: colors.text,
      fontSize: 13 * scale,
      fontWeight: "700",
    },
    documentMeta: { color: colors.muted, fontSize: 10 * scale, marginTop: 3 },
    documentActions: { flexDirection: "row", alignItems: "center" },
    documentAction: { padding: 6 },
    documentEmpty: { color: colors.muted, fontSize: 12 * scale },
    documentError: { gap: 10, alignItems: "flex-start" },
    documentRetryButton: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 9,
      backgroundColor: colors.primaryWash,
    },
    documentRetryText: {
      color: colors.tint,
      fontSize: 12 * scale,
      fontWeight: "700",
    },
    saveButton: {
      alignItems: "center",
      backgroundColor: colors.tint,
      borderRadius: 13,
      flexDirection: "row",
      gap: 10,
      justifyContent: "center",
      minHeight: 50,
    },
    disabledButton: { opacity: 0.7 },
    saveText: {
      color: colors.surface,
      fontSize: 14 * scale,
      fontWeight: "800",
    },
    saveButtonText: { color: colors.buttonText, fontSize: 13 * scale, fontWeight: "800" },
  });
}
