import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import { API_URL, apiFetch, getToken } from "./api";

const PREVIEW_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
];

export function formatDocumentSize(value) {
  const size = Number(value);
  if (!Number.isFinite(size) || size < 0) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function getDocumentFormat(document) {
  const extension = String(document?.name || "").split(".").pop();
  if (extension && extension !== document.name && extension.length <= 5) {
    return extension.toUpperCase();
  }
  const subtype = String(document?.mime_type || "").split("/").pop();
  return subtype ? subtype.toUpperCase().slice(0, 12) : "ARQUIVO";
}

// Abre (PDF/imagem no navegador) ou baixa um documento autenticado.
// Deve ser chamada diretamente do toque do usuário para o navegador permitir a nova aba.
// `path` é o endpoint do arquivo, ex.: /users/me/documents/3
export async function openDocumentFile({ path, document, action }) {
  let previewWindow = null;
  if (Platform.OS === "web" && action === "view" && PREVIEW_TYPES.includes(document.mime_type)) {
    previewWindow = globalThis.open("", "_blank");
    if (previewWindow) previewWindow.opener = null;
  }

  try {
    if (Platform.OS === "web") {
      const content = await apiFetch(path, {
        responseType: "blob",
        timeoutMs: 120000,
      });
      const blob = new Blob([content], {
        type: document.mime_type || "application/octet-stream",
      });
      const objectUrl = URL.createObjectURL(blob);

      if (
        action === "view" &&
        PREVIEW_TYPES.includes(document.mime_type) &&
        previewWindow
      ) {
        previewWindow.addEventListener(
          "load",
          () => previewWindow.addEventListener(
            "beforeunload",
            () => URL.revokeObjectURL(objectUrl),
            { once: true },
          ),
          { once: true },
        );
        previewWindow.location.replace(objectUrl);
      } else {
        previewWindow?.close();
        const link = globalThis.document.createElement("a");
        link.href = objectUrl;
        link.download = document.name;
        globalThis.document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
      }
      return;
    }

    if (!(await Sharing.isAvailableAsync())) {
      throw new Error(
        "Não há um aplicativo disponível para abrir ou compartilhar este arquivo.",
      );
    }
    const token = await getToken();
    if (!token || !FileSystem.cacheDirectory) {
      throw new Error(
        "Não foi possível acessar a sessão ou o armazenamento temporário.",
      );
    }
    const localName =
      document.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").slice(0, 180) ||
      "documento";
    const localUri = `${FileSystem.cacheDirectory}document-${document.id}-${localName}`;
    const result = await FileSystem.downloadAsync(
      `${API_URL}${path}`,
      localUri,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (result.status < 200 || result.status >= 300) {
      await FileSystem.deleteAsync(result.uri, { idempotent: true });
      throw new Error(
        "Não foi possível baixar o documento. Entre novamente e tente de novo.",
      );
    }
    await Sharing.shareAsync(result.uri, {
      mimeType: document.mime_type || "application/octet-stream",
      dialogTitle: document.name,
    });
  } catch (error) {
    previewWindow?.close();
    throw error;
  }
}
