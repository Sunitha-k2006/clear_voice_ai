import React, { useEffect, useState } from 'react';
import { X, Trash2, FileAudio, ShieldCheck, ShieldAlert, HelpCircle, FileText, Download, Loader2 } from 'lucide-react';
import type { HistoryRecord, AnalysisResult } from '../types';
import { getHistory, deleteHistoryRecord, getHistoryRecord } from '../services/audioService';

interface Props {
  open: boolean;
  onClose: () => void;
  onReopen: (result: AnalysisResult) => void;
}

const AuthIcon: React.FC<{ r: string | null }> = ({ r }) => {
  if (r === 'POSSIBLE_AI') return <ShieldAlert size={13} className="text-red-500" />;
  if (r === 'NO_SYNTHETIC_INDICATORS') return <ShieldCheck size={13} className="text-green-500" />;
  return <HelpCircle size={13} className="text-slate-400" />;
};

const HistoryPanel: React.FC<Props> = ({ open, onClose, onReopen }) => {
  const [records, setRecords] = useState<HistoryRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    getHistory().then(setRecords).catch(() => setRecords([])).finally(() => setLoading(false));
  }, [open]);

  const del = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteHistoryRecord(id);
      setRecords((r) => r.filter((x) => x.record_id !== id));
    } finally {
      setDeletingId(null);
    }
  };

  const reopen = async (id: string) => {
    setLoadingId(id);
    try {
      const result = await getHistoryRecord(id);
      onReopen(result);
      onClose();
    } finally {
      setLoadingId(null);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="fixed inset-0 bg-black/30" onClick={onClose} />
      <div className="relative ml-auto w-full max-w-md bg-white h-full shadow-xl flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-900">My History</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center">
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {loading && (
            <div className="flex items-center justify-center py-12">
              <Loader2 size={20} className="animate-spin text-slate-400" />
            </div>
          )}
          {!loading && records.length === 0 && (
            <div className="text-center py-12 text-slate-400">
              <FileAudio size={32} className="mx-auto mb-2 opacity-30" />
              <p className="text-sm">No saved analyses yet.</p>
            </div>
          )}
          {records.map((r) => (
            <div key={r.record_id} className="bg-slate-50 rounded-xl p-4 border border-slate-100">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{r.filename}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{new Date(r.created_at).toLocaleString()}</p>
                  <div className="flex items-center gap-3 mt-2">
                    <AuthIcon r={r.authenticity_result} />
                    {r.transcript_available && <FileText size={13} className="text-blue-400" />}
                    {r.audio_saved && <Download size={13} className="text-violet-400" />}
                  </div>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    onClick={() => reopen(r.record_id)}
                    disabled={loadingId === r.record_id}
                    className="px-3 py-1.5 text-xs bg-slate-900 text-white rounded-lg hover:bg-slate-700 disabled:opacity-50"
                  >
                    {loadingId === r.record_id ? <Loader2 size={12} className="animate-spin" /> : 'View'}
                  </button>
                  <button
                    onClick={() => del(r.record_id)}
                    disabled={deletingId === r.record_id}
                    className="w-7 h-7 rounded-lg hover:bg-red-100 hover:text-red-600 flex items-center justify-center text-slate-400 disabled:opacity-50"
                  >
                    {deletingId === r.record_id ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={13} />}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default HistoryPanel;
