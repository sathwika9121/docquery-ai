import React, { useEffect, useState } from 'react';
import { X, Search, UserPlus, Shield, Trash2, Check } from 'lucide-react';
import api from '../api/client';
import { useApp } from '../context/AppContext';

export default function ShareModal({ document, onClose, onShared }) {
  const { showToast } = useApp();
  const [query, setQuery] = useState('');
  const [employees, setEmployees] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [permissionLevel, setPermissionLevel] = useState('VIEW');
  const [message, setMessage] = useState('');
  const [recipients, setRecipients] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const loadRecipients = async () => {
    try {
      const res = await api.get(`/api/sharing/documents/${document.id}`);
      setRecipients(res.data || []);
    } catch (_) {}
  };

  useEffect(() => {
    loadRecipients();
  }, [document.id]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/api/sharing/employees?q=${encodeURIComponent(query)}`);
        setEmployees(res.data || []);
      } catch (_) {}
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleShare = async (e) => {
    e.preventDefault();
    if (selectedIds.length === 0) {
      showToast('Select at least one employee to share with', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post(`/api/sharing/documents/${document.id}`, {
        recipientIds: selectedIds,
        permissionLevel,
        message
      });
      showToast(res.data.message || 'Document shared', 'success');
      setSelectedIds([]);
      setMessage('');
      await loadRecipients();
      if (onShared) onShared();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to share document', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePermissionChange = async (recipientId, newLevel) => {
    try {
      await api.put(`/api/sharing/documents/${document.id}/recipients/${recipientId}`, {
        permissionLevel: newLevel
      });
      showToast('Permission updated', 'success');
      await loadRecipients();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update permission', 'error');
    }
  };

  const handleRevoke = async (recipientId) => {
    try {
      await api.delete(`/api/sharing/documents/${document.id}/recipients/${recipientId}`);
      showToast('Access revoked immediately', 'success');
      await loadRecipients();
      if (onShared) onShared();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to revoke access', 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-blue-600" />
              Share Document
            </h3>
            <p className="text-xs text-slate-500 truncate max-w-md">{document.originalName}</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleShare} className="p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2 relative">
              <Search className="h-4 w-4 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search employees by name or email..."
                className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <select
              value={permissionLevel}
              onChange={(e) => setPermissionLevel(e.target.value)}
              className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-medium"
            >
              <option value="VIEW">VIEW (Preview & AI Q&A)</option>
              <option value="DOWNLOAD">DOWNLOAD (+ Download)</option>
              <option value="EDIT">EDIT (+ Modify / Replace)</option>
            </select>
          </div>

          <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {employees.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-500">No matching employees found.</div>
            ) : (
              employees.map((emp) => {
                const checked = selectedIds.includes(emp.id);
                return (
                  <button
                    type="button"
                    key={emp.id}
                    onClick={() => toggleSelect(emp.id)}
                    className={`w-full flex items-center justify-between px-4 py-2.5 text-left text-sm transition ${
                      checked ? 'bg-blue-50/80 dark:bg-blue-950/40' : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div>
                      <p className="font-semibold text-slate-800 dark:text-slate-100">{emp.fullName}</p>
                      <p className="text-xs text-slate-500">{emp.email} · {emp.department}</p>
                    </div>
                    <div className={`h-5 w-5 rounded-md flex items-center justify-center border ${
                      checked ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-300 dark:border-slate-600'
                    }`}>
                      {checked && <Check className="h-3.5 w-3.5" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="flex gap-3">
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Optional note to recipients..."
              className="flex-1 px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            <button
              type="submit"
              disabled={submitting || selectedIds.length === 0}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-sm font-semibold shadow-md disabled:opacity-50"
            >
              {submitting ? 'Sharing...' : `Share (${selectedIds.length})`}
            </button>
          </div>
        </form>

        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950/50 border-t border-slate-200 dark:border-slate-800">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
            <Shield className="h-3.5 w-3.5 text-blue-600" />
            Current Authorized Recipients ({recipients.length})
          </h4>
          {recipients.length === 0 ? (
            <p className="text-xs text-slate-500">Private — only you have access to this document.</p>
          ) : (
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {recipients.map((r) => (
                <div key={r.recipientId} className="flex items-center justify-between bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div>
                    <p className="text-xs font-semibold">{r.recipientName}</p>
                    <p className="text-[11px] text-slate-500">{r.recipientEmail}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={r.permissionLevel}
                      onChange={(e) => handlePermissionChange(r.recipientId, e.target.value)}
                      className="text-xs px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    >
                      <option value="VIEW">VIEW</option>
                      <option value="DOWNLOAD">DOWNLOAD</option>
                      <option value="EDIT">EDIT</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleRevoke(r.recipientId)}
                      title="Revoke access"
                      className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
