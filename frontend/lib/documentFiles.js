import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { API_URL, apiFetch, getSession } from './api';

const previewTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'image/webp'];

export async function openDocumentFile(path, item, action) {
  let previewWindow = null;
  if (Platform.OS === 'web' && action === 'view' && previewTypes.includes(item.mime_type)) {
    previewWindow = globalThis.open('', '_blank');
    if (previewWindow) previewWindow.opener = null;
  }
  try {
    if (Platform.OS === 'web') {
      const content = await apiFetch(path, { responseType: 'blob' });
      const objectUrl = URL.createObjectURL(new Blob([content], { type: item.mime_type || 'application/octet-stream' }));
      if (previewWindow) {
        previewWindow.addEventListener('load', () => {
          previewWindow.addEventListener('beforeunload', () => URL.revokeObjectURL(objectUrl), { once: true });
        }, { once: true });
        previewWindow.location.replace(objectUrl);
      } else {
        const link = globalThis.document.createElement('a');
        link.href = objectUrl;
        link.download = item.name;
        globalThis.document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
      }
      return;
    }

    if (!(await Sharing.isAvailableAsync())) {
      throw new Error('Não há um aplicativo disponível para abrir ou compartilhar este arquivo.');
    }
    const { token } = await getSession();
    if (!token || !FileSystem.cacheDirectory) {
      throw new Error('Não foi possível acessar a sessão ou o armazenamento temporário.');
    }
    const localName = item.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').slice(0, 180) || 'documento';
    const result = await FileSystem.downloadAsync(
      `${API_URL}${path}`,
      `${FileSystem.cacheDirectory}document-${item.id}-${localName}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (result.status < 200 || result.status >= 300) {
      await FileSystem.deleteAsync(result.uri, { idempotent: true });
      throw new Error('Não foi possível baixar o documento. Entre novamente e tente de novo.');
    }
    await Sharing.shareAsync(result.uri, {
      mimeType: item.mime_type || 'application/octet-stream',
      dialogTitle: item.name,
    });
  } catch (error) {
    previewWindow?.close();
    throw error;
  }
}
