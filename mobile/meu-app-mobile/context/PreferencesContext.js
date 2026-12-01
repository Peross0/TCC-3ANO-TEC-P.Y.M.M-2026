import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ColorVisionPalettes, Colors } from '../constants/theme';
import { apiFetch, getStoredTheme, saveStoredTheme } from '../lib/api';

const DEFAULT_PREFERENCES = {
  theme: 'dark',
  large_text: false,
  high_contrast: false,
  reduce_motion: false,
  color_vision_mode: 'none',
};

const PreferencesContext = createContext({
  preferences: DEFAULT_PREFERENCES,
  colors: Colors.dark,
  isDark: true,
  loading: false,
  saving: false,
  syncError: '',
  refreshPreferences: async () => false,
  updatePreferences: async () => {},
});

export function PreferencesProvider({ userId, initialPreferences, children }) {
  const [savedPreferences, setSavedPreferences] = useState({
    userId,
    value: { ...DEFAULT_PREFERENCES, ...initialPreferences },
  });
  const [localTheme, setLocalTheme] = useState('dark');
  const preferences = useMemo(() => {
    if (!userId) return { ...DEFAULT_PREFERENCES, theme: localTheme };
    if (savedPreferences.userId === userId) return savedPreferences.value;
    return initialPreferences
      ? { ...DEFAULT_PREFERENCES, ...initialPreferences }
      : DEFAULT_PREFERENCES;
  }, [savedPreferences, userId, initialPreferences, localTheme]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncError, setSyncError] = useState('');

  useEffect(() => {
    getStoredTheme().then(setLocalTheme).catch(() => {});
  }, []);

  useEffect(() => {
    if (!userId) return;
    const theme = preferences.theme === 'light' ? 'light' : 'dark';
    Promise.resolve().then(() => setLocalTheme(theme));
    saveStoredTheme(theme).catch(() => {});
  }, [userId, preferences.theme]);

  const refreshPreferences = useCallback(async () => {
    if (!userId) {
      setSavedPreferences({ userId: null, value: DEFAULT_PREFERENCES });
      setSyncError('');
      return false;
    }

    setLoading(true);
    setSyncError('');
    try {
      const result = await apiFetch('/users/me/preferences');
      setSavedPreferences({
        userId,
        value: { ...DEFAULT_PREFERENCES, ...result.preferences },
      });
      return true;
    } catch (error) {
      setSyncError(error.message || 'Não foi possível sincronizar suas preferências.');
      return false;
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (initialPreferences) return;
    Promise.resolve().then(refreshPreferences);
  }, [initialPreferences, refreshPreferences]);

  const updatePreferences = useCallback(async (updates) => {
    if (!userId) throw new Error('Entre na sua conta para salvar as preferências.');

    setSaving(true);
    setSyncError('');
    try {
      const result = await apiFetch('/users/me/preferences', {
        method: 'PUT',
        body: JSON.stringify(updates),
      });
      setSavedPreferences({
        userId,
        value: { ...DEFAULT_PREFERENCES, ...result.preferences },
      });
      return result.preferences;
    } catch (error) {
      setSyncError(error.message || 'Não foi possível salvar suas preferências.');
      throw error;
    } finally {
      setSaving(false);
    }
  }, [userId]);

  // O tema claro só é usado quando o usuário o escolhe; qualquer outro valor mantém o escuro.
  const activeTheme = preferences.theme === 'light' ? 'light' : 'dark';
  const isDark = activeTheme === 'dark';
  const baseColors = activeTheme === 'dark' ? Colors.dark : Colors.light;
  const colors = useMemo(() => {
    const visionPalette = ColorVisionPalettes[preferences.color_vision_mode]?.[activeTheme] || {};
    const adaptedColors = { ...baseColors, ...visionPalette };
    return preferences.high_contrast
      ? {
        ...adaptedColors,
        background: activeTheme === 'dark' ? '#000000' : '#FFFFFF',
        surface: activeTheme === 'dark' ? '#080808' : '#FFFFFF',
        text: activeTheme === 'dark' ? '#FFFFFF' : '#000000',
        muted: activeTheme === 'dark' ? '#FFFFFF' : '#111111',
        line: activeTheme === 'dark' ? '#FFFFFF' : '#111111',
      }
      : adaptedColors;
  }, [activeTheme, baseColors, preferences.color_vision_mode, preferences.high_contrast]);
  const contextValue = useMemo(() => ({
    preferences,
    colors,
    isDark,
    loading,
    saving,
    syncError,
    refreshPreferences,
    updatePreferences,
  }), [preferences, colors, isDark, loading, saving, syncError, refreshPreferences, updatePreferences]);

  return (
    <PreferencesContext.Provider value={contextValue}>
      {children}
    </PreferencesContext.Provider>
  );
}

export const useAppPreferences = () => useContext(PreferencesContext);
