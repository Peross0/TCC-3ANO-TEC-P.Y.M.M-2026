import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";
import { apiFetch } from "./api";

export async function selectAndUploadCompanyLogo() {
  const selection = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.85,
  });
  if (selection.canceled) return null;
  const asset = selection.assets?.[0];
  if (!asset?.uri) throw new Error("Não foi possível obter a imagem selecionada.");

  const formData = new FormData();
  if (Platform.OS === "web") {
    if (!asset.file) throw new Error("Não foi possível acessar o arquivo selecionado.");
    formData.append("company_logo", asset.file, asset.fileName || "company-logo.jpg");
  } else {
    formData.append("company_logo", {
      uri: asset.uri,
      name: asset.fileName || "company-logo.jpg",
      type: asset.mimeType || "image/jpeg",
    });
  }
  const result = await apiFetch("/recruiters/company/logo", {
    method: "POST",
    body: formData,
  });
  if (!result.company_logo_url) {
    throw new Error("O servidor não retornou o logo da empresa.");
  }
  return result.company_logo_url;
}
