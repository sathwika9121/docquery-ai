import React, { useEffect, useState } from 'react';
import { X, Download, FileText, Upload } from 'lucide-react';
import api from '../api/client';
import { useApp } from '../context/AppContext';

export default function DocumentPreviewModal({ documentId, onClose, onUpdated }) {
  const { showToast } = useApp();
  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [replacing, setReplacing] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await api.get(`/api/documents/${documentId}`);
        if (active) setDoc(res.data);
      } catch (err) {
        showToast(err.response?.data?.message || 'Unable to load document', 'error');
        onClose();
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [documentId]);

  const handleDownload = async () => {
    try {
      const res = await api.get(`/api/documents/${documentId}/download`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.originalName;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      showToast(err.response?.data?.message || 'Download not permitted', 'error');
    }
  };

  const handleReplace = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReplacing(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      await api.post(`/api/documents/${documentId}/replace`, fd);
      showToast('Document updated and re-indexed!', 'success');
      const res = await api.get(`/api/documents/${documentId}`);
      setDoc(res.data);
      if (onUpdated) onUpdated();
    } catch (err) {
      showToast(err.response?.data?.message || 'Replace failed', 'error');
    } finally {
      setReplacing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600">
              <FileText className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold truncate">{doc?.originalName || 'Loading...'}</h3>
              {doc && (
                <p className="text-xs text-slate-500">
                  Owner: {doc.ownerName} · Permission: <span className="font-semibold text-blue-600">{doc.permissionLevel}</span> · {doc.chunkCount} semantic chunks
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {doc && (doc.permissionLevel === 'OWNER' || doc.permissionLevel === 'EDIT') && (
              <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800">
                <Upload className="h-3.5 w-3.5" />
                {replacing ? 'Updating...' : 'Replace File'}
                <input type="file" accept=".pdf,.docx,.txt" hidden onChange={handleReplace} />
              </label>
            )}
            {doc && (doc.permissionLevel === 'OWNER' || doc.permissionLevel === 'DOWNLOAD' || doc.permissionLevel === 'EDIT') && (
              <button
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-blue-600 text-white"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </button>
            )}
            <button onClick={onClose} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
        <div className="p-6 overflow-y-auto flex-1 bg-slate-50/70 dark:bg-slate-950/60">
          {loading ? (
            <div className="space-y-3 animate-pulse">
              <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-3/4" />
              <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-full" />
              <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-5/6" />
            </div>
          ) : (
            <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {doc?.textPreview || 'No extractable text found in this document.'}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
