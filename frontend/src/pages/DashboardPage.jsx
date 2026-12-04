import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import {
  FileText, MessagesSquare, RefreshCw, Sparkles, ArrowRight,
  Pin, Archive
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell
} from 'recharts';
import api from '../api/client';
import { useApp } from '../context/AppContext';

const COLORS = ['#2563eb', '#7c3aed', '#0d9488', '#d97706', '#e11d48'];
const PINNED_STORAGE_KEY = 'docquery_pinned_convs_v1';
const ARCHIVED_STORAGE_KEY = 'docquery_archived_convs_v1';

function readIds(key) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

export default function DashboardPage() {
  const { showToast } = useApp();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [range, setRange] = useState('30d');
  const [loading, setLoading] = useState(true);
  const [pinnedIds, setPinnedIds] = useState(() => readIds(PINNED_STORAGE_KEY));
  const [archivedIds, setArchivedIds] = useState(() => readIds(ARCHIVED_STORAGE_KEY));

  const loadDashboard = async (selectedRange = range) => {
    setLoading(true);
    try {
      const res = await api.get(`/api/dashboard?range=${selectedRange}`);
      setData(res.data);
      setPinnedIds(readIds(PINNED_STORAGE_KEY));
      setArchivedIds(readIds(ARCHIVED_STORAGE_KEY));
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to refresh dashboard metrics', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard(range);
  }, [range]);

  const togglePin = (id) => {
    setPinnedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev];
      localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  };

  const toggleArchive = (id) => {
    setArchivedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev];
      localStorage.setItem(ARCHIVED_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  };

  const stats = data?.stats || {};
  const recentConvs = Array.isArray(data?.recentConversations) ? data.recentConversations : [];
  const pinnedConvs = recentConvs.filter((c) => pinnedIds.includes(c.id));
  const archivedConvs = recentConvs.filter((c) => archivedIds.includes(c.id));

  const statCards = [
    {
      label: t('totalUploaded'),
      value: stats.totalUploadedDocuments ?? 0,
      icon: FileText,
      color: 'from-blue-600 to-blue-700',
      link: '/documents/my'
    },
    {
      label: t('conversationsStat'),
      value: stats.totalConversations ?? 0,
      icon: MessagesSquare,
      color: 'from-emerald-600 to-teal-600',
      link: '/assistant'
    },
    {
      label: 'Pinned Chats',
      value: pinnedConvs.length,
      icon: Pin,
      color: 'from-amber-500 to-orange-600',
      link: '/assistant'
    },
    {
      label: 'Archived Chats',
      value: archivedConvs.length,
      icon: Archive,
      color: 'from-violet-600 to-purple-700',
      link: '/assistant'
    }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">{t('dashboard')}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Workspace overview, pinned &amp; archived chats, and document analytics
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={range}
            onChange={(e) => setRange(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
          </select>

          <button
            onClick={() => loadDashboard(range)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold flex items-center gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            {t('refresh')}
          </button>

          <button
            onClick={() => navigate('/assistant')}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {t('aiAssistant')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              onClick={() => navigate(card.link)}
              className="text-left p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-blue-400/60 transition shadow-sm group"
            >
              <div className="flex items-center justify-between">
                <div className={`h-10 w-10 rounded-xl bg-gradient-to-br ${card.color} text-white flex items-center justify-center shadow-sm`}>
                  <Icon className="h-5 w-5" />
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 group-hover:translate-x-0.5 transition" />
              </div>
              <p className="text-2xl font-extrabold mt-4">{card.value}</p>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">{card.label}</p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Pin className="h-4 w-4 text-amber-500" /> Pinned Chats
            </h2>
            <button onClick={() => navigate('/assistant')} className="text-xs font-semibold text-blue-600 hover:underline">
              Open Assistant
            </button>
          </div>
          {pinnedConvs.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No pinned chats yet. Pin a chat in AI Assistant.</p>
          ) : (
            <div className="space-y-2">
              {pinnedConvs.map((c) => (
                <div
                  key={c.id}
                  onClick={() => navigate(`/assistant?conv=${c.id}`)}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{c.title}</p>
                    <p className="text-[11px] text-slate-500">{c.responseLanguage || 'English'}</p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePin(c.id);
                    }}
                    className="text-[11px] px-2 py-1 rounded-lg bg-amber-100 text-amber-800 font-semibold"
                  >
                    Unpin
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Archive className="h-4 w-4 text-violet-600" /> Archived Chats
            </h2>
            <button onClick={() => navigate('/assistant')} className="text-xs font-semibold text-blue-600 hover:underline">
              Open Assistant
            </button>
          </div>
          {archivedConvs.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No archived chats yet. Archive a chat when needed.</p>
          ) : (
            <div className="space-y-2">
              {archivedConvs.map((c) => (
                <div
                  key={c.id}
                  onClick={() => navigate(`/assistant?conv=${c.id}`)}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{c.title}</p>
                    <p className="text-[11px] text-slate-500">{c.responseLanguage || 'English'}</p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleArchive(c.id);
                    }}
                    className="text-[11px] px-2 py-1 rounded-lg bg-violet-100 text-violet-800 font-semibold"
                  >
                    Unarchive
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
          <h2 className="text-sm font-bold mb-4">Questions &amp; Document Activity</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.weeklyQuestions || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="questions" name="Questions Asked" fill="#2563eb" radius={[6, 6, 0, 0]} />
                
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
          <h2 className="text-sm font-bold mb-4">Document Types</h2>
          <div className="h-64">
            {(data?.documentTypes || []).every((item) => !item.count) ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                No documents uploaded yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={(data?.documentTypes || []).filter((item) => item.count > 0)} dataKey="count" nameKey="type" cx="50%" cy="50%" innerRadius={50} outerRadius={80}>
                    {(data?.documentTypes || []).filter((item) => item.count > 0).map((_, idx) => (
                      <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
