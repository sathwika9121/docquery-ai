import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Send, Sparkles, Mic, MicOff, Volume2, VolumeX, Plus,
  FileText, Copy, Check, RotateCcw, ThumbsUp, ThumbsDown,
  Globe, Pin, Archive, MessageSquare, Trash2, Paperclip,
  HardDrive, MoreHorizontal, ChevronRight, Share2, Link as LinkIcon
} from 'lucide-react';
import api from '../api/client';
import { useApp } from '../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../i18n';

const VOICE_STORAGE_KEY = 'docquery_voice_enabled_v1';
const PINNED_STORAGE_KEY = 'docquery_pinned_convs_v1';
const ARCHIVED_STORAGE_KEY = 'docquery_archived_convs_v1';
const DELETED_STORAGE_KEY = 'docquery_deleted_convs_v1';

function readJsonList(key) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function getFileBadge(name = '') {
  const lower = name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'PDF';
  if (lower.endsWith('.docx') || lower.endsWith('.doc')) return 'DOCX';
  return 'TXT';
}

export default function AIAssistantPage() {
  const { preferences, updatePreferences, showToast } = useApp();
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const [conversations, setConversations] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [uploadedCards, setUploadedCards] = useState([]);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showDriveModal, setShowDriveModal] = useState(false);
  const [driveDocTitle, setDriveDocTitle] = useState('');
  const [driveDocContent, setDriveDocContent] = useState('');
  const [pinnedIds, setPinnedIds] = useState(() => readJsonList(PINNED_STORAGE_KEY));
  const [archivedIds, setArchivedIds] = useState(() => readJsonList(ARCHIVED_STORAGE_KEY));
  const [deletedIds, setDeletedIds] = useState(() => readJsonList(DELETED_STORAGE_KEY));
  const [historyFilter, setHistoryFilter] = useState('active');
  const [historyDock, setHistoryDock] = useState('left');
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voicePreview, setVoicePreview] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [speakingMsgId, setSpeakingMsgId] = useState(null);
  const [voiceActive, setVoiceActive] = useState(() => {
    const saved = localStorage.getItem(VOICE_STORAGE_KEY);
    if (saved === 'true') return true;
    if (saved === 'false') return false;
    return Boolean(preferences.voiceEnabled);
  });

  const bottomRef = useRef(null);
  const recognitionRef = useRef(null);
  const fileInputRef = useRef(null);

  const loadDocuments = async () => {
    try {
      const res = await api.get('/api/documents/my');
      const list = Array.isArray(res.data) ? res.data : [];
      setDocuments(list);
    } catch (_) {}
  };

  const loadConversations = async () => {
    try {
      const res = await api.get('/api/chat/conversations');
      const list = Array.isArray(res.data) ? res.data : [];
      setConversations(list);
      return list;
    } catch (_) {
      return [];
    }
  };

  useEffect(() => {
    loadDocuments();
    loadConversations().then((list) => {
      const convParam = searchParams.get('conv');
      if (convParam) {
        setActiveConvId(Number(convParam));
      } else if (list.length > 0 && !activeConvId) {
        const firstVisible = list.find((c) => !archivedIds.includes(c.id) && !deletedIds.includes(c.id));
        if (firstVisible) setActiveConvId(firstVisible.id);
      }
    });
    api.get('/api/chat/suggestions').then((r) => setSuggestions(Array.isArray(r.data) ? r.data : (r.data?.suggestions || []))).catch(() => {});
  }, []);

  useEffect(() => {
    const convParam = searchParams.get('conv');
    if (convParam) {
      setActiveConvId(Number(convParam));
    }
  }, [searchParams]);

  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      return;
    }
    api.get(`/api/chat/conversations/${activeConvId}`)
      .then((r) => {
        setMessages(Array.isArray(r.data?.messages) ? r.data.messages : []);
      })
      .catch(() => {});
  }, [activeConvId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText, uploadedCards]);

  const appendUploadedCard = (fileName) => {
    const cleanBase = fileName.replace(/\.[^/.]+$/, '');
    setUploadedCards((prev) => [
      ...prev,
      {
        id: 'doc-card-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        badge: getFileBadge(fileName),
        title: cleanBase || fileName,
        fileName
      }
    ]);
  };

  const handleDirectUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingDoc(true);
    try {
      for (const file of files) {
        const fd = new FormData();
        fd.append('file', file);
        await api.post('/api/documents/upload', fd, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        appendUploadedCard(file.name);
      }
      await loadDocuments();
      showToast(
        files.length === 1
          ? `Uploaded "${files[0].name}" — ready to answer from this document only!`
          : `Uploaded ${files.length} files — ready to answer from your documents only!`,
        'success'
      );
    } catch (err) {
      showToast(err.response?.data?.message || err.response?.data?.error || 'Upload failed', 'error');
    } finally {
      setUploadingDoc(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveDriveText = async (e) => {
    e.preventDefault();
    if (!driveDocContent.trim()) return;
    setUploadingDoc(true);
    try {
      const safeName = (driveDocTitle.trim() || 'Drive_Document_2026').replace(/[^a-zA-Z0-9._-]/g, '_') + '.txt';
      const blob = new Blob([driveDocContent], { type: 'text/plain;charset=utf-8' });
      const file = new File([blob], safeName, { type: 'text/plain' });
      const fd = new FormData();
      fd.append('file', file);
      await api.post('/api/documents/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      appendUploadedCard(safeName);
      await loadDocuments();
      setDriveDocTitle('');
      setDriveDocContent('');
      setShowDriveModal(false);
      showToast(`Added "${safeName}" from Drive!`, 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to add document', 'error');
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleShareChatLink = () => {
    if (!activeConvId) {
      showToast('Send a message first to generate a shareable chat link!', 'info');
      return;
    }
    const shareUrl = `${window.location.origin}/shared/${activeConvId}`;
    navigator.clipboard?.writeText(shareUrl);
    setShareCopied(true);
    showToast(`Shareable chat link copied: ${shareUrl}`, 'success');
    setTimeout(() => setShareCopied(false), 2500);
  };

  const stopSpeaking = () => {
    window.speechSynthesis?.cancel();
    setSpeakingMsgId(null);
  };

  const toggleVoiceMode = async () => {
    const next = !voiceActive;
    setVoiceActive(next);
    localStorage.setItem(VOICE_STORAGE_KEY, String(next));
    if (!next) {
      stopSpeaking();
    }
    try {
      await updatePreferences({ voiceEnabled: next });
    } catch (_) {}
    showToast(next ? 'Voice ON' : 'Voice OFF', 'info');
  };

  const togglePinConversation = (convId, e) => {
    e?.stopPropagation();
    setPinnedIds((prev) => {
      const exists = prev.includes(convId);
      const updated = exists ? prev.filter((id) => id !== convId) : [convId, ...prev];
      localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(updated));
      showToast(exists ? 'Unpinned chat' : 'Pinned chat', 'success');
      return updated;
    });
  };

  const toggleArchiveConversation = (convId, e) => {
    e?.stopPropagation();
    setArchivedIds((prev) => {
      const exists = prev.includes(convId);
      const updated = exists ? prev.filter((id) => id !== convId) : [convId, ...prev];
      localStorage.setItem(ARCHIVED_STORAGE_KEY, JSON.stringify(updated));
      showToast(exists ? 'Unarchived chat' : 'Archived chat', 'success');
      return updated;
    });
  };

  const deleteConversation = async (convId, e) => {
    e?.stopPropagation();
    try {
      await api.delete(`/api/chat/conversations/${convId}`);
    } catch (_) {}
    setDeletedIds((prev) => {
      const updated = prev.includes(convId) ? prev : [convId, ...prev];
      localStorage.setItem(DELETED_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    if (activeConvId === convId) {
      setActiveConvId(null);
      setMessages([]);
    }
    showToast('Chat deleted', 'success');
  };

  const startNewChat = () => {
    setActiveConvId(null);
    setMessages([]);
    setUploadedCards([]);
    setStreamingText('');
    setQuestion('');
    setVoicePreview('');
    setVoiceError('');
    stopSpeaking();
  };

  const speakText = (text, msgId) => {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const clean = text.replace(/[#>*_`]/g, '').trim();
    if (!clean) return;
    const utter = new SpeechSynthesisUtterance(clean);
    const targetLang = preferences.voiceLanguage || 'en-US';
    utter.lang = targetLang;
    const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
    const prefix = targetLang.split('-')[0].toLowerCase();
    const matchedVoice =
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(targetLang.toLowerCase())) ||
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(prefix));
    if (matchedVoice) {
      utter.voice = matchedVoice;
      utter.lang = matchedVoice.lang;
    }
    utter.rate = preferences.speechRate || 1.0;
    utter.onstart = () => setSpeakingMsgId(msgId);
    utter.onend = () => setSpeakingMsgId(null);
    utter.onerror = () => setSpeakingMsgId(null);
    window.speechSynthesis.speak(utter);
  };

  const askQuestion = async (overrideQuestion) => {
    const q = (typeof overrideQuestion === 'string' ? overrideQuestion : question).trim();
    if (!q || sending) return;

    setSending(true);
    setStreamingText('');
    setVoicePreview('');
    setVoiceError('');
    if (typeof overrideQuestion !== 'string') setQuestion('');

    const optimisticId = 'temp-' + Date.now();
    const selectedLang = preferences.aiResponseLanguage || 'English';
    setMessages((prev) => [
      ...prev,
      { id: optimisticId, question: q, answer: '', sources: [], responseLanguage: selectedLang, optimistic: true }
    ]);

    try {
      const token = localStorage.getItem('docquery_token');
      const baseUrl = api.defaults.baseURL || 'http://localhost:8080';
      const resp = await fetch(`${baseUrl}/api/chat/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          question: q,
          conversationId: activeConvId,
          responseLanguage: selectedLang
        })
      });

      if (!resp.ok || !resp.body) {
        const errText = await resp.text().catch(() => '');
        throw new Error(errText || `Request failed (${resp.status})`);
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';
      let finalPayload = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const evt of events) {
          const lines = evt.split('\n');
          let eventName = 'message';
          let dataStr = '';
          for (const line of lines) {
            if (line.startsWith('event:')) eventName = line.slice(6).trim();
            else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
          }
          if (!dataStr) continue;
          const parsed = JSON.parse(dataStr);

          if (eventName === 'meta') {
            if (parsed.conversationId) setActiveConvId(parsed.conversationId);
          } else if (eventName === 'token' || eventName === 'chunk') {
            accumulated += parsed.chunk || parsed.delta || '';
            setStreamingText(accumulated);
          } else if (eventName === 'done') {
            finalPayload = parsed;
          } else if (eventName === 'error') {
            throw new Error(parsed.message || 'Failed to fetch AI backend');
          }
        }
      }

      const finalAnswer = finalPayload?.answer ?? accumulated;
      const finalSources = finalPayload?.sources ?? [];
      if (finalPayload?.conversationId) {
        setActiveConvId(finalPayload.conversationId);
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === optimisticId
            ? {
                id: finalPayload?.messageId || Date.now(),
                question: q,
                answer: finalAnswer,
                sources: finalSources,
                responseLanguage: finalPayload?.responseLanguage || selectedLang,
                feedback: null
              }
            : m
        )
      );
      setStreamingText('');
      await loadConversations();

      if (voiceActive && window.speechSynthesis && finalAnswer) {
        speakText(finalAnswer, finalPayload?.messageId || optimisticId);
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
      setStreamingText('');
      showToast(err.message || 'Failed to fetch AI backend', 'error');
    } finally {
      setSending(false);
    }
  };

  const toggleVoiceInput = () => {
    setVoiceError('');
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError('Speech recognition is not supported in this browser. Please use Chrome or Edge.');
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = preferences.voiceLanguage || 'en-US';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setVoicePreview(transcript);
      setQuestion(transcript);
    };
    recognition.onerror = (event) => {
      setVoiceError(`Microphone error: ${event.error}`);
      setIsListening(false);
    };
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    recognition.start();
  };

  const sendFeedback = async (msgId, fb) => {
    try {
      await api.patch(`/api/chat/messages/${msgId}/feedback`, { feedback: fb });
      setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, feedback: fb } : m)));
      showToast('Feedback saved', 'success');
    } catch (_) {}
  };

  const visibleConversations = conversations.filter((c) => !deletedIds.includes(c.id));
  const filteredConversations = visibleConversations.filter((c) => {
    const isPinned = pinnedIds.includes(c.id);
    const isArchived = archivedIds.includes(c.id);
    if (historyFilter === 'pinned') return isPinned && !isArchived;
    if (historyFilter === 'archived') return isArchived;
    return !isArchived;
  });

  const inputPlaceholder =
    (preferences.aiResponseLanguage || '').toLowerCase() === 'telugu'
      ? 'మీ డాక్యుమెంట్ గురించి ప్రశ్న అడగండి...'
      : 'Ask only about your uploaded document...';

  const historyPanelEl = (
    <div className="lg:col-span-3 flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm transition-all duration-300">
      <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 rounded-t-2xl">
        <div className="flex items-center gap-2 font-bold text-sm">
          <MessageSquare className="h-4 w-4 text-violet-600" />
          <span>Chat History</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setHistoryDock(historyDock === 'left' ? 'right' : 'left')}
            title="Move Chat History panel"
            className="text-[10px] px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            {historyDock === 'left' ? 'Move →' : '← Move'}
          </button>
          <button
            type="button"
            onClick={() => setHistoryDock('hidden')}
            title="Hide Chat History panel"
            className="text-[10px] px-1.5 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            ✕
          </button>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-semibold">
            {visibleConversations.length}
          </span>
        </div>
      </div>

      <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1 text-xs">
        {[
          { id: 'active', label: 'All' },
          { id: 'pinned', label: 'Pinned' },
          { id: 'archived', label: 'Archived' }
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setHistoryFilter(tab.id)}
            className={`px-2.5 py-1 rounded-lg font-semibold transition ${
              historyFilter === tab.id
                ? 'bg-violet-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
        {filteredConversations.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-8 px-3">
            No chats in this view yet. Ask a question to save chat history.
          </p>
        ) : (
          filteredConversations.map((c) => {
            const isSelected = activeConvId === c.id;
            const isPinned = pinnedIds.includes(c.id);
            const isArchived = archivedIds.includes(c.id);
            return (
              <div
                key={c.id}
                onClick={() => setActiveConvId(c.id)}
                className={`group p-2.5 rounded-xl cursor-pointer border transition-all duration-200 flex items-start justify-between gap-2 animate-fadeIn ${
                  isSelected
                    ? 'border-violet-500 bg-violet-50/70 dark:bg-violet-950/30 shadow-sm'
                    : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/70'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold truncate">{c.title || 'Untitled Chat'}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{c.responseLanguage || 'English'}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => togglePinConversation(c.id, e)}
                    title={isPinned ? 'Unpin chat' : 'Pin chat'}
                    className={`p-1 rounded-lg transition ${
                      isPinned ? 'text-amber-600 bg-amber-50 dark:bg-amber-950/40' : 'text-slate-400 hover:text-slate-700'
                    }`}
                  >
                    <Pin className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => toggleArchiveConversation(c.id, e)}
                    title={isArchived ? 'Unarchive chat' : 'Archive chat'}
                    className={`p-1 rounded-lg transition ${
                      isArchived ? 'text-blue-600 bg-blue-50 dark:bg-blue-950/40' : 'text-slate-400 hover:text-slate-700'
                    }`}
                  >
                    <Archive className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => deleteConversation(c.id, e)}
                    title="Delete chat"
                    className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  const mainPanelEl = (
    <div className={`${historyDock === 'hidden' ? 'lg:col-span-12' : 'lg:col-span-9'} flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm transition-all duration-300`}>
      <div className="px-5 py-3 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/60 dark:bg-slate-900 rounded-t-2xl">
        <div className="flex items-center gap-2 min-w-0">
          {historyDock === 'hidden' && (
            <button
              type="button"
              onClick={() => setHistoryDock('left')}
              className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              Show History
            </button>
          )}
          <Sparkles className="h-4 w-4 text-violet-600 shrink-0 animate-pulse" />
          <span className="text-sm font-bold shrink-0">{t('aiAssistant')}</span>
          <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold truncate">
            Docs Saved: {documents.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
            <Globe className="h-3.5 w-3.5 text-violet-600" />
            <span className="text-slate-500">Answer Language:</span>
            <select
              value={preferences.aiResponseLanguage || 'English'}
              onChange={(e) => {
                const found = SUPPORTED_LANGUAGES.find((l) => l.name === e.target.value);
                updatePreferences({
                  aiResponseLanguage: e.target.value,
                  ...(found ? { voiceLanguage: found.voiceCode } : {})
                });
              }}
              className="font-bold bg-transparent focus:outline-none cursor-pointer"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.name} className="bg-white dark:bg-slate-900">
                  {l.name} ({l.nativeName})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleShareChatLink}
            title="Copy shareable link for this chat"
            className="px-2.5 py-1.5 rounded-xl border border-violet-200 dark:border-violet-800 bg-violet-50/80 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 font-semibold flex items-center gap-1.5 hover:bg-violet-100 transition"
          >
            {shareCopied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Share2 className="h-3.5 w-3.5" />}
            {shareCopied ? 'Link Copied' : 'Share Chat'}
          </button>

          <button
            type="button"
            onClick={toggleVoiceMode}
            className={`px-2.5 py-1 rounded-xl border font-semibold transition ${
              voiceActive
                ? 'border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-500'
            }`}
          >
            Voice: {voiceActive ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={startNewChat}
            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white font-bold flex items-center gap-1.5 shadow-sm hover:opacity-95 transition"
          >
            <Plus className="h-3.5 w-3.5" /> {t('newChat')}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {messages.length === 0 && uploadedCards.length === 0 ? (
          <div className="max-w-2xl mx-auto py-8 text-center space-y-5 animate-fadeIn">
            <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-blue-600 to-violet-600 text-white flex items-center justify-center mx-auto shadow-lg">
              <Sparkles className="h-7 w-7" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Ask questions from your uploaded document</h2>
              <p className="text-xs text-slate-500 mt-1">
                Click + below to upload a document or add from Drive. Answers are strictly based on your uploaded document only.
              </p>
            </div>
            {suggestions.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                {suggestions.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => askQuestion(s)}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-violet-400 hover:bg-violet-50/40 dark:hover:bg-violet-950/20 text-xs font-medium text-slate-700 dark:text-slate-300 transition-all hover:-translate-y-0.5"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            {uploadedCards.map((card) => (
              <div key={card.id} className="flex justify-end animate-fadeIn">
                <div className="w-36 h-36 rounded-3xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-4 flex flex-col justify-between shadow-xs">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    {card.badge}
                  </span>
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-2">
                    {card.title}
                  </span>
                </div>
              </div>
            ))}

            {messages.map((m) => {
              const displayAnswer = m.optimistic && streamingText ? streamingText : m.answer;
              return (
                <div key={m.id} className="space-y-3 animate-fadeIn">
                  <div className="flex justify-end">
                    <div className="max-w-[80%] px-4 py-2.5 rounded-2xl rounded-tr-sm bg-gradient-to-r from-blue-600 to-violet-600 text-white text-sm shadow-sm">
                      {m.question}
                    </div>
                  </div>

                  <div className="flex justify-start">
                    <div className="max-w-[88%] space-y-2.5">
                      <div className="px-4 py-3 rounded-2xl rounded-tl-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 text-sm leading-relaxed whitespace-pre-wrap shadow-sm">
                        <div className="flex items-center justify-between gap-4 mb-1.5 text-[11px] font-semibold text-violet-600 dark:text-violet-400">
                          <span>DOCQUERY AI · {m.responseLanguage || preferences.aiResponseLanguage || 'English'}</span>
                          <div className="flex items-center gap-1">
                            {speakingMsgId === m.id ? (
                              <button
                                type="button"
                                onClick={stopSpeaking}
                                className="p-1 rounded-lg bg-rose-100 text-rose-600"
                                title="Stop speaking"
                              >
                                <VolumeX className="h-3.5 w-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => speakText(displayAnswer, m.id)}
                                className="p-1 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-500"
                                title="Speak answer"
                              >
                                <Volume2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(displayAnswer || '');
                                setCopiedId(m.id);
                                setTimeout(() => setCopiedId(null), 1500);
                              }}
                              className="p-1 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-500"
                              title="Copy"
                            >
                              {copiedId === m.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                            </button>
                            {!m.optimistic && (
                              <button
                                type="button"
                                onClick={() => askQuestion(m.question)}
                                className="p-1 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-500"
                                title="Regenerate"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {displayAnswer || (m.optimistic ? 'Thinking...' : '')}

                        {!m.optimistic && m.id && (
                          <div className="flex items-center gap-1.5 mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                            <button
                              type="button"
                              onClick={() => sendFeedback(m.id, 'UP')}
                              className={`p-1 rounded ${m.feedback === 'UP' ? 'text-emerald-600 bg-emerald-50' : 'text-slate-400 hover:text-slate-600'}`}
                            >
                              <ThumbsUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => sendFeedback(m.id, 'DOWN')}
                              className={`p-1 rounded ${m.feedback === 'DOWN' ? 'text-rose-600 bg-rose-50' : 'text-slate-400 hover:text-slate-600'}`}
                            >
                              <ThumbsDown className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      {Array.isArray(m.sources) && m.sources.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                            Source References ({m.sources.length})
                          </p>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            {m.sources.map((s, i) => {
                              const rawSim = Number(s.similarity || 0);
                              const pct = Math.min(99, Math.max(1, Math.round(rawSim > 1 ? rawSim / 100 : rawSim * 100)));
                              return (
                                <div
                                  key={i}
                                  className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs"
                                >
                                  <div className="flex items-center justify-between gap-2 font-semibold text-slate-800 dark:text-slate-200">
                                    <span className="flex items-center gap-1.5 truncate">
                                      <FileText className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                                      <span className="truncate">{s.documentName}</span>
                                    </span>
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 shrink-0">
                                      Chunk #{(s.chunkIndex ?? 0) + 1} · {pct}%
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{s.excerpt}</p>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="p-3.5 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900 rounded-b-2xl space-y-2.5">
        {documents.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs shrink-0 animate-fadeIn"
              >
                <div className="h-7 w-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center shrink-0">
                  <FileText className="h-4 w-4" />
                </div>
                <div className="min-w-0 max-w-[170px]">
                  <p className="text-xs font-semibold truncate">{doc.originalName}</p>
                  <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">Saved · Ready</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {voiceError && <p className="text-xs text-rose-600">{voiceError}</p>}
        {isListening && (
          <div className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
            <span>Listening ({preferences.voiceLanguage})... {voicePreview}</span>
            <button type="button" onClick={toggleVoiceInput} className="text-rose-600 font-bold">Stop</button>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".txt,.pdf,.docx"
          onChange={handleDirectUpload}
          className="hidden"
        />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            askQuestion();
          }}
          className="flex items-center gap-2"
        >
          <div className="relative">
            <button
              type="button"
              disabled={uploadingDoc}
              onClick={() => setShowAttachMenu((prev) => !prev)}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition shadow-xs"
              title="Upload or attach documents"
            >
              <Plus className="h-4 w-4 text-violet-600" />
            </button>

            {showAttachMenu && (
              <div
                onMouseLeave={() => setShowAttachMenu(false)}
                className="fixed sm:absolute bottom-20 sm:bottom-12 left-4 sm:left-0 w-60 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl py-1.5 z-50 text-sm animate-fadeIn"
              >
                <button
                  type="button"
                  onClick={() => {
                    setShowAttachMenu(false);
                    fileInputRef.current?.click();
                  }}
                  className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-slate-800 text-left font-medium transition"
                >
                  <Paperclip className="h-4 w-4 text-slate-600 dark:text-slate-300" />
                  <span>Upload files</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowAttachMenu(false);
                    setShowDriveModal(true);
                  }}
                  className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-slate-800 text-left font-medium transition"
                >
                  <HardDrive className="h-4 w-4 text-blue-600" />
                  <span>Add from Drive</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowAttachMenu(false);
                    fileInputRef.current?.click();
                  }}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800 text-left font-medium transition"
                >
                  <span className="flex items-center gap-3">
                    <MoreHorizontal className="h-4 w-4 text-slate-600 dark:text-slate-300" />
                    <span>More uploads</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={toggleVoiceInput}
            className={`p-2.5 rounded-xl border transition ${
              isListening
                ? 'bg-rose-600 text-white border-rose-600 animate-pulse'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100'
            }`}
            title="Voice Input"
          >
            {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>

          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={uploadingDoc ? 'Uploading document...' : inputPlaceholder}
            disabled={sending}
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 transition"
          />

          <button
            type="submit"
            disabled={sending || !question.trim()}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white font-semibold text-sm flex items-center gap-1.5 disabled:opacity-50 shadow-sm hover:opacity-95 transition"
          >
            <Send className="h-4 w-4" /> {t('send')}
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="relative">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[calc(100vh-8rem)]">
        {historyDock === 'left' && historyPanelEl}
        {mainPanelEl}
        {historyDock === 'right' && historyPanelEl}
      </div>

      {showDriveModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveDriveText}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-2xl animate-fadeIn"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm">
                <LinkIcon className="h-4 w-4 text-blue-600" />
                <span>Add Document from Drive / Paste Content</span>
              </div>
              <button
                type="button"
                onClick={() => setShowDriveModal(false)}
                className="text-xs px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                ✕
              </button>
            </div>
            <input
              type="text"
              value={driveDocTitle}
              onChange={(e) => setDriveDocTitle(e.target.value)}
              placeholder="Document Name (e.g. Unit-IV)"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
            <textarea
              rows={6}
              required
              value={driveDocContent}
              onChange={(e) => setDriveDocContent(e.target.value)}
              placeholder="Paste your document text here..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDriveModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploadingDoc}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs font-bold"
              >
                {uploadingDoc ? 'Saving...' : 'Save & Attach to Chat'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
