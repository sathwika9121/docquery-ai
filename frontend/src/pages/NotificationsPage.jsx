import React from 'react';
import { Bell, CheckCheck, Check } from 'lucide-react';
import api from '../api/client';
import { useApp } from '../context/AppContext';

export default function NotificationsPage() {
  const { notifications, fetchNotifications, showToast } = useApp();

  const markRead = async (id) => {
    try {
      await api.patch(`/api/notifications/${id}/read`);
      await fetchNotifications();
    } catch (_) {}
  };

  const markAllRead = async () => {
    try {
      await api.patch('/api/notifications/read-all');
      await fetchNotifications();
      showToast('All notifications marked as read', 'success');
    } catch (_) {}
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold">Real-Time Notifications</h1>
          <p className="text-xs text-slate-500 mt-1">Instant updates for shared documents, permissions, and RAG indexing</p>
        </div>
        <button
          onClick={markAllRead}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
        >
          <CheckCheck className="h-4 w-4" /> Mark All Read
        </button>
      </div>

      <div className="space-y-3">
        {notifications.length === 0 ? (
          <div className="p-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
            <Bell className="h-10 w-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm text-slate-500">No notifications yet.</p>
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n.id}
              className={`p-4 rounded-2xl border flex items-start justify-between gap-4 transition ${
                n.read || n.isRead
                  ? 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 opacity-75'
                  : 'bg-blue-50/60 dark:bg-blue-950/30 border-blue-300 dark:border-blue-800'
              }`}
            >
              <div>
                <p className="text-sm font-bold">{n.title}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{n.message}</p>
                <p className="text-[11px] text-slate-400 mt-1.5">{new Date(n.createdAt).toLocaleString()}</p>
              </div>
              {!(n.read || n.isRead) && (
                <button
                  onClick={() => markRead(n.id)}
                  className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-blue-600"
                  title="Mark as read"
                >
                  <Check className="h-4 w-4" />
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
