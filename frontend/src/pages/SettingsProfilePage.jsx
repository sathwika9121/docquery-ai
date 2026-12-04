import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { User, Lock, Sun, Moon, Monitor, Globe, Volume2, Bell } from 'lucide-react';
import api from '../api/client';
import { useApp } from '../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../i18n';

export default function SettingsProfilePage() {
  const { t } = useTranslation();
  const { user, setUser, preferences, updatePreferences, showToast } = useApp();

  const [profile, setProfile] = useState({
    fullName: user?.fullName || '',
    department: user?.department || '',
    jobTitle: user?.jobTitle || '',
    avatarUrl: user?.avatarUrl || ''
  });
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });

  const saveProfile = async (e) => {
    e.preventDefault();
    try {
      const res = await api.put('/api/auth/profile', profile);
      setUser(res.data.user);
      showToast('Employee profile updated!', 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update profile', 'error');
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    try {
      await api.put('/api/auth/password', passwords);
      setPasswords({ currentPassword: '', newPassword: '' });
      showToast('Password updated successfully!', 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Password change failed', 'error');
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">{t('profileSettings')}</h1>
        <p className="text-xs text-slate-500 mt-1">Manage your employee account, appearance, multilingual AI, voice, and alerts</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Employee Profile */}
        <form onSubmit={saveProfile} className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <User className="h-4 w-4 text-blue-600" /> Employee Profile
          </h2>
          <div>
            <label className="text-xs font-semibold text-slate-500">Full Name</label>
            <input
              type="text"
              value={profile.fullName}
              onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
              className="mt-1 w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500">Work Email (Role: EMPLOYEE)</label>
            <input
              type="email"
              disabled
              value={user?.email || ''}
              className="mt-1 w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/50 text-slate-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-500">Department</label>
              <input
                type="text"
                value={profile.department}
                onChange={(e) => setProfile({ ...profile, department: e.target.value })}
                className="mt-1 w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500">Job Title</label>
              <input
                type="text"
                value={profile.jobTitle}
                onChange={(e) => setProfile({ ...profile, jobTitle: e.target.value })}
                className="mt-1 w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>
          <button type="submit" className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs font-bold">
            {t('saveChanges')}
          </button>
        </form>

        {/* Security / Password Change */}
        <form onSubmit={changePassword} className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Lock className="h-4 w-4 text-violet-600" /> Password & Account Security
          </h2>
          <div>
            <label className="text-xs font-semibold text-slate-500">Current Password</label>
            <input
              type="password"
              required
              value={passwords.currentPassword}
              onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
              className="mt-1 w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500">New Password (min 8 characters)</label>
            <input
              type="password"
              minLength={8}
              required
              value={passwords.newPassword}
              onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
              className="mt-1 w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <button type="submit" className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-bold">
            Update Password
          </button>
        </form>

        {/* Appearance & Languages */}
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Globe className="h-4 w-4 text-blue-600" /> Appearance & Multilingual Preferences
          </h2>

          <div>
            <label className="text-xs font-semibold text-slate-500 block mb-2">Theme Mode</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'light', label: 'Light', icon: Sun },
                { id: 'dark', label: 'Dark', icon: Moon },
                { id: 'system', label: 'System', icon: Monitor }
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => updatePreferences({ theme: item.id })}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                      preferences.theme === item.id
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" /> {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-500">{t('appLanguage')}</label>
            <select
              value={preferences.applicationLanguage}
              onChange={(e) => updatePreferences({ applicationLanguage: e.target.value })}
              className="mt-1 w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.name} ({l.nativeName})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-500">{t('aiLanguage')}</label>
            <select
              value={preferences.aiResponseLanguage}
              onChange={(e) => updatePreferences({ aiResponseLanguage: e.target.value })}
              className="mt-1 w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.name}>{l.name} ({l.nativeName})</option>
              ))}
            </select>
          </div>
        </div>

        {/* Voice & Notification Preferences */}
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Volume2 className="h-4 w-4 text-emerald-600" /> Voice & Notification Preferences
          </h2>

          <div>
            <label className="text-xs font-semibold text-slate-500">{t('voiceLanguage')}</label>
            <select
              value={preferences.voiceLanguage}
              onChange={(e) => updatePreferences({ voiceLanguage: e.target.value })}
              className="mt-1 w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.voiceCode} value={l.voiceCode}>{l.name} ({l.voiceCode})</option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5 pt-2 text-xs">
            {[
              { key: 'voiceEnabled', label: 'Enable spoken AI voice responses automatically' },
              { key: 'notifySharing', label: 'Notify me when documents are shared or permissions change' },
              { key: 'notifyProcessing', label: 'Notify me when document extraction & RAG indexing completes' },
              { key: 'notifyActivity', label: 'Notify me on workspace document activity' }
            ].map((toggle) => (
              <label key={toggle.key} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
                <span className="font-medium">{toggle.label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(preferences[toggle.key])}
                  onChange={(e) => updatePreferences({ [toggle.key]: e.target.checked })}
                  className="h-4 w-4 accent-blue-600"
                />
              </label>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
