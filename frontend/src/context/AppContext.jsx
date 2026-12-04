import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api, { API_BASE_URL } from '../api/client';
import i18n from '../i18n';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [preferences, setPreferences] = useState({
    theme: localStorage.getItem('docquery_theme') || 'system',
    applicationLanguage: localStorage.getItem('docquery_app_lang') || 'en',
    aiResponseLanguage: localStorage.getItem('docquery_ai_lang') || 'English',
    voiceLanguage: localStorage.getItem('docquery_voice_lang') || 'en-US',
    voiceEnabled: true,
    speechRate: 1.0,
    notifySharing: true,
    notifyProcessing: true,
    notifyActivity: true
  });
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const applyTheme = useCallback((themeValue) => {
    const root = document.documentElement;
    localStorage.setItem('docquery_theme', themeValue);
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (themeValue === 'dark' || (themeValue === 'system' && systemDark)) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, []);

  useEffect(() => {
    applyTheme(preferences.theme);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = () => {
      if ((localStorage.getItem('docquery_theme') || 'system') === 'system') {
        applyTheme('system');
      }
    };
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, [preferences.theme, applyTheme]);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await api.get('/api/notifications');
      setNotifications(res.data.items || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch (_) {}
  }, []);

  const loadSession = useCallback(async () => {
    const token = localStorage.getItem('docquery_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/api/auth/me');
      setUser(res.data.user);
      if (res.data.preferences) {
        setPreferences(res.data.preferences);
        applyTheme(res.data.preferences.theme || 'system');
        if (res.data.preferences.applicationLanguage) {
          i18n.changeLanguage(res.data.preferences.applicationLanguage);
          localStorage.setItem('docquery_app_lang', res.data.preferences.applicationLanguage);
        }
      }
      await fetchNotifications();
    } catch (_) {
      localStorage.removeItem('docquery_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [applyTheme, fetchNotifications]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  // Real-time Server-Sent Events (SSE) for Notifications
  useEffect(() => {
    const token = localStorage.getItem('docquery_token');
    if (!user || !token) return;

    const es = new EventSource(`${API_BASE_URL}/api/notifications/stream?token=${encodeURIComponent(token)}`);
    es.addEventListener('notification', (event) => {
      try {
        const data = JSON.parse(event.data);
        setNotifications((prev) => [data, ...prev]);
        setUnreadCount((c) => c + 1);
        showToast(`${data.title}: ${data.message}`, 'info');
      } catch (_) {}
    });
    return () => es.close();
  }, [user, showToast]);

  const updatePreferences = async (patch) => {
    const updated = { ...preferences, ...patch };
    setPreferences(updated);
    if (patch.theme) applyTheme(patch.theme);
    if (patch.applicationLanguage) {
      i18n.changeLanguage(patch.applicationLanguage);
      localStorage.setItem('docquery_app_lang', patch.applicationLanguage);
    }
    if (patch.aiResponseLanguage) {
      localStorage.setItem('docquery_ai_lang', patch.aiResponseLanguage);
    }
    if (patch.voiceLanguage) {
      localStorage.setItem('docquery_voice_lang', patch.voiceLanguage);
    }
    if (user) {
      try {
        const res = await api.put('/api/settings', updated);
        setPreferences(res.data);
      } catch (_) {}
    }
  };

  const logout = async () => {
    try { await api.post('/api/auth/logout'); } catch (_) {}
    localStorage.removeItem('docquery_token');
    setUser(null);
  };

  return (
    <AppContext.Provider
      value={{
        user,
        setUser,
        preferences,
        updatePreferences,
        loading,
        notifications,
        unreadCount,
        fetchNotifications,
        showToast,
        toasts,
        logout,
        reloadSession: loadSession
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => useContext(AppContext);
