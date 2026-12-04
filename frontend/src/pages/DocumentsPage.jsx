import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Upload, Search, FileText, Trash2, Share2, Download, Eye, Filter, ClipboardPaste, Plus
} from 'lucide-react';
import api from '../api/client';
import { useApp } from '../context/AppContext';
import ShareModal from '../components/ShareModal';
import DocumentPreviewModal from '../components/DocumentPreviewModal';

export default function DocumentsPage({ section = 'my' }) {
  const { t } = useTranslation();
  const { showToast } = useApp();
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [fileType, setFileType] = useState('ALL');
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [shareDoc, setShareDoc] = useState(null);
  const [previewDocId, setPreviewDocId] = useState(null);

  // Paste Text / Note state right inside My Documents
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const fetchDocs = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/api/documents?section=${section}&q=${encodeURIComponent(query)}&fileType=${fileType}`);
      setDocs(res.data || []);
    } catch (_) {
      showToast('Failed to load documents', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocs();
  }, [section, query, fileType]);

  const handleFilesUpload = async (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    setUploading(true);
    let successCount = 0;
    for (const file of files) {
      try {
        const fd = new FormData();
        fd.append('file', file);
        await api.post('/api/documents/upload', fd);
        successCount++;
      } catch (err) {
        showToast(`${file.name}: ${err.response?.data?.message || 'Upload failed'}`, 'error');
      }
    }
    setUploading(false);
    if (successCount > 0) {
      showToast(`Uploaded & indexed ${successCount} document(s)!`, 'success');
      fetchDocs();
    }
  };

  const handleSavePastedText = async (e) => {
    e.preventDefault();
    if (!noteContent.trim()) {
      showToast('Paste or type some text first', 'error');
      return;
    }
    setSavingNote(true);
    try {
      await api.post('/api/documents/paste-text', {
        title: noteTitle.trim() || 'Pasted_Company_Note.txt',
        content: noteContent.trim()
      });
      showToast('Pasted text saved and indexed for AI Q&A!', 'success');
      setNoteTitle('');
      setNoteContent('');
      setShowPasteBox(false);
      fetchDocs();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save pasted text', 'error');
    } finally {
      setSavingNote(false);
    }
  };

  const handleDelete = async (doc) => {
    if (!window.confirm(`Delete "${doc.originalName}" permanently?`)) return;
    try {
      await api.delete(`/api/documents/${doc.id}`);
      showToast('Document deleted', 'success');
      fetchDocs();
    } catch (err) {
      showToast(err.response?.data?.message || 'Delete failed', 'error');
    }
  };

  const handleDownload = async (doc) => {
    try {
      const res = await api.get(`/api/documents/${doc.id}/download`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.originalName;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      showToast(err.response?.data?.message || 'Download denied', 'error');
    }
  };

  const formatBytes = (b) => {
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">{t('myDocuments')}</h1>
          <p className="text-xs text-slate-500 mt-1">
            Upload files or paste text notes, ask questions with AI, and share directly with another employee.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowPasteBox((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ClipboardPaste className="h-4 w-4 text-violet-600" />
            Paste Text / Note
          </button>

          <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs font-bold shadow-md shadow-blue-600/20">
            <Upload className="h-4 w-4" />
            {uploading ? 'Uploading & Indexing...' : t('uploadDocument')}
            <input
              type="file"
              multiple
              accept=".pdf,.docx,.txt"
              hidden
              disabled={uploading}
              onChange={(e) => handleFilesUpload(e.target.files)}
            />
          </label>
        </div>
      </div>

      {/* Paste Text / Note Box */}
      {showPasteBox && (
        <form onSubmit={handleSavePastedText} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Plus className="h-4 w-4 text-blue-600" /> Paste or Type Document Content
            </h2>
            <button type="button" onClick={() => setShowPasteBox(false)} className="text-xs text-slate-400 hover:text-slate-600">
              Close
            </button>
          </div>
          <input
            type="text"
            value={noteTitle}
            onChange={(e) => setNoteTitle(e.target.value)}
            placeholder="Document title (e.g. Company_Policy_Note.txt)"
            className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
          <textarea
            rows={4}
            value={noteContent}
            onChange={(e) => setNoteContent(e.target.value)}
            placeholder="Paste text or company policy notes here..."
            className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingNote}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs font-bold"
            >
              {savingNote ? 'Saving & Indexing...' : 'Save & Index Text'}
            </button>
          </div>
        </form>
      )}

      {/* Drag & Drop Zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => { e.preventDefault(); setDragActive(false); handleFilesUpload(e.dataTransfer.files); }}
        className={`rounded-2xl border-2 border-dashed p-5 text-center transition ${
          dragActive
            ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900'
        }`}
      >
        <p className="text-sm font-semibold">
          Drag & drop <span className="text-blue-600">PDF, DOCX, or TXT</span> files here
        </p>
        <p className="text-xs text-slate-400 mt-0.5">Supports multiple files up to 25 MB each</p>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 absolute left-3.5 top-2.5 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search documents by name or content..."
            className="w-full pl-10 pr-4 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-slate-400" />
          <select
            value={fileType}
            onChange={(e) => setFileType(e.target.value)}
            className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="ALL">All Formats</option>
            <option value="PDF">PDF</option>
            <option value="DOCX">DOCX</option>
            <option value="TXT">TXT</option>
          </select>
        </div>
      </div>

      {/* Document Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-40 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : docs.length === 0 ? (
        <div className="p-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
          <FileText className="h-10 w-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">{t('noDocuments')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {docs.map((d) => (
            <div
              key={d.id}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 transition flex flex-col justify-between shadow-xs"
            >
              <div>
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-gradient-to-r from-blue-600/15 to-violet-600/15 text-blue-700 dark:text-blue-300">
                    {d.fileExtension}
                  </span>
                  <h3 className="text-sm font-bold truncate" title={d.originalName}>
                    {d.originalName}
                  </h3>
                </div>

                <div className="mt-3 space-y-1 text-xs text-slate-500">
                  <p>Owner: <span className="font-medium text-slate-700 dark:text-slate-300">{d.ownerName}</span></p>
                  <p>Size: {formatBytes(d.sizeBytes)} · <span className="text-emerald-600 font-semibold">{d.chunkCount} chunks</span></p>
                  {d.sharedCount > 0 && (
                    <p className="text-[11px] font-semibold text-violet-600 dark:text-violet-400">
                      Shared with {d.sharedCount} employee(s)
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setPreviewDocId(d.id)}
                    className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    title="Preview content"
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                  {(d.isOwner || d.permissionLevel === 'DOWNLOAD' || d.permissionLevel === 'EDIT') && (
                    <button
                      onClick={() => handleDownload(d)}
                      className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title={t('download')}
                    >
                      <Download className="h-4 w-4" />
                    </button>
                  )}
                  {d.isOwner && (
                    <button
                      onClick={() => setShareDoc(d)}
                      className="px-3 py-1.5 rounded-lg text-blue-600 bg-blue-50/80 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 inline-flex items-center gap-1.5"
                      title="Share with another employee"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      <span className="text-[11px] font-bold">Share with Employee</span>
                    </button>
                  )}
                </div>

                {d.isOwner && (
                  <button
                    onClick={() => handleDelete(d)}
                    className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    title={t('delete')}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {shareDoc && (
        <ShareModal
          document={shareDoc}
          onClose={() => setShareDoc(null)}
          onShared={fetchDocs}
        />
      )}

      {previewDocId && (
        <DocumentPreviewModal
          documentId={previewDocId}
          onClose={() => setPreviewDocId(null)}
          onUpdated={fetchDocs}
        />
      )}
    </div>
  );
}
