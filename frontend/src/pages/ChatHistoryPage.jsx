import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageSquare, Pin, Star, Archive, RotateCcw, Trash2, Search } from 'lucide-react';
import api from '../api/client';
import { useApp } from '../context/AppContext';

export default function ChatHistoryPage() {
  const navigate = useNavigate();
  const { showToast } = useApp();
  const [tab, setTab] = useState('all');
  const [query, setQuery] = useState('');
  const [list, setList] = useState([]);

  const load = async () => {
    try {
      const res = await api.get(`/api/chat/conversations?filter=${tab}&q=${encodeURIComponent(query)}`);
      setList(res.data || []);
    } catch (_) {}
  };

  useEffect(() => {
    load();
  }, [tab, query]);

  const act = async (id, action) => {
    try {
      if (action === 'delete') {
        if (!window.confirm('Delete this conversation permanently?')) return;
        await api.delete(`/api/chat/conversations/${id}`);
      } else {
        await api.patch(`/api/chat/conversations/${id}/${action}`);
      }
      showToast(`Conversation updated`, 'success');
      load();
    } catch (_) {}
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">Chat History</h1>
          <p className="text-xs text-slate-500 mt-1">Manage active, pinned, favorite, and archived AI conversations</p>
        </div>
        <div className="flex gap-2">
          {['all', 'pinned', 'favorites', 'archived'].map((tName) => (
            <button
              key={tName}
              onClick={() => setTab(tName)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold capitalize transition ${
                tab === tName
                  ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
              }`}
            >
              {tName}
            </button>
          ))}
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="h-4 w-4 absolute left-3.5 top-2.5 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search chat history..."
          className="w-full pl-10 pr-4 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
        />
      </div>

      <div className="space-y-3">
        {list.length === 0 ? (
          <div className="p-10 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-sm text-slate-500">
            No conversations found in this view.
          </div>
        ) : (
          list.map((c) => (
            <div
              key={c.id}
              className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4"
            >
              <button
                onClick={() => navigate(`/assistant?conv=${c.id}`)}
                className="flex items-center gap-3 text-left min-w-0 flex-1"
              >
                <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600">
                  <MessageSquare className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">{c.title}</p>
                  <p className="text-xs text-slate-500">Language: {c.responseLanguage}</p>
                </div>
              </button>

              <div className="flex items-center gap-1.5">
                <button onClick={() => act(c.id, 'pin')} className={`p-2 rounded-lg ${c.isPinned ? 'text-blue-600 bg-blue-50 dark:bg-blue-950' : 'text-slate-400'}`}>
                  <Pin className="h-4 w-4" />
                </button>
                <button onClick={() => act(c.id, 'favorite')} className={`p-2 rounded-lg ${c.isFavorite ? 'text-amber-500 bg-amber-50 dark:bg-amber-950' : 'text-slate-400'}`}>
                  <Star className="h-4 w-4" />
                </button>
                {c.isArchived ? (
                  <button onClick={() => act(c.id, 'restore')} className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-50">
                    <RotateCcw className="h-4 w-4" />
                  </button>
                ) : (
                  <button onClick={() => act(c.id, 'archive')} className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
                    <Archive className="h-4 w-4" />
                  </button>
                )}
                <button onClick={() => act(c.id, 'delete')} className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
