import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Sparkles, FileText, ArrowLeft, Share2, Check } from 'lucide-react';
import api from '../api/client';

export default function SharedChatPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api.get(`/api/chat/shared/${id}`)
      .then((res) => setData(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Shared conversation not found.'));
  }, [id]);

  const copyLink = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="sticky top-0 z-20 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white flex items-center justify-center shrink-0">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-violet-600">DOCQUERY AI · Shared Chat</p>
              <h1 className="text-sm font-bold truncate">{data?.conversation?.title || 'Shared Conversation'}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={copyLink}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Share2 className="h-3.5 w-3.5" />}
              {copied ? 'Link Copied' : 'Copy Link'}
            </button>
            <Link
              to="/assistant"
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Open Workspace
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-6 space-y-6">
        {error ? (
          <div className="p-6 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-300 text-center">
            {error}
          </div>
        ) : !data ? (
          <div className="py-16 text-center text-sm text-slate-500">Loading shared conversation...</div>
        ) : (
          data.messages.map((m) => (
            <div key={m.id} className="space-y-3 animate-fadeIn">
              <div className="flex justify-end">
                <div className="max-w-[80%] px-4 py-2.5 rounded-2xl rounded-tr-sm bg-gradient-to-r from-blue-600 to-violet-600 text-white text-sm shadow-sm">
                  {m.question}
                </div>
              </div>
              <div className="flex justify-start">
                <div className="max-w-[88%] space-y-2">
                  <div className="px-4 py-3 rounded-2xl rounded-tl-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm leading-relaxed whitespace-pre-wrap shadow-sm">
                    <div className="text-[11px] font-semibold text-violet-600 dark:text-violet-400 mb-1">
                      DOCQUERY AI · {m.responseLanguage || 'English'}
                    </div>
                    {m.answer}
                  </div>
                  {Array.isArray(m.sources) && m.sources.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {m.sources.map((s, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-[11px] font-medium text-blue-700 dark:text-blue-300"
                        >
                          <FileText className="h-3 w-3" /> {s.documentName}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </main>
    </div>
  );
}
