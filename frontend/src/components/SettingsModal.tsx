import React, { useState, useEffect } from 'react';
import { X, Loader2, AlertTriangle } from 'lucide-react';
import { updateBackupSettings, deleteAccountData } from '../services/audioService';
import type { BackupSettings } from '../types';

interface Props { open: boolean; onClose: () => void }

const SettingsModal: React.FC<Props> = ({ open, onClose }) => {
  const [settings, setSettings] = useState<BackupSettings>({ save_history: true, save_audio: false });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!open) { setConfirmDelete(false); setSaved(false); }
  }, [open]);

  const save = async () => {
    setSaving(true);
    try {
      await updateBackupSettings(settings);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  const deleteAll = async () => {
    setDeleting(true);
    try {
      await deleteAccountData();
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="fixed inset-0 bg-black/30" onClick={onClose} />
      <div className="relative bg-white rounded-2xl w-full max-w-md shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-900">Account Settings</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center">
            <X size={16} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 mb-3">Backup & Privacy</h3>
            <div className="space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <p className="text-sm font-medium text-slate-800">Save analysis history</p>
                  <p className="text-xs text-slate-500">Reports, transcripts and results</p>
                </div>
                <div
                  onClick={() => setSettings((s) => ({ ...s, save_history: !s.save_history }))}
                  className={`w-10 h-6 rounded-full transition-colors cursor-pointer ${settings.save_history ? 'bg-slate-900' : 'bg-slate-200'}`}
                >
                  <div className={`w-4 h-4 bg-white rounded-full mt-1 transition-transform shadow ${settings.save_history ? 'translate-x-5' : 'translate-x-1'}`} />
                </div>
              </label>

              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <p className="text-sm font-medium text-slate-800">Save audio recordings</p>
                  <p className="text-xs text-slate-500">Original and enhanced audio files</p>
                </div>
                <div
                  onClick={() => setSettings((s) => ({ ...s, save_audio: !s.save_audio }))}
                  className={`w-10 h-6 rounded-full transition-colors cursor-pointer ${settings.save_audio ? 'bg-slate-900' : 'bg-slate-200'}`}
                >
                  <div className={`w-4 h-4 bg-white rounded-full mt-1 transition-transform shadow ${settings.save_audio ? 'translate-x-5' : 'translate-x-1'}`} />
                </div>
              </label>
            </div>

            <button onClick={save} disabled={saving} className="btn-primary mt-4 text-sm py-2 px-4 flex items-center gap-2">
              {saving && <Loader2 size={13} className="animate-spin" />}
              {saved ? 'Saved!' : 'Save settings'}
            </button>
          </div>

          <div className="border-t border-slate-100 pt-5">
            <h3 className="text-sm font-semibold text-red-700 mb-2">Danger Zone</h3>
            {!confirmDelete ? (
              <button
                onClick={() => setConfirmDelete(true)}
                className="flex items-center gap-2 text-sm text-red-600 hover:text-red-800 border border-red-200 rounded-lg px-4 py-2 hover:bg-red-50 transition-colors"
              >
                <AlertTriangle size={14} />
                Delete my recordings and analysis data
              </button>
            ) : (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                <p className="text-sm text-red-700 mb-3">
                  This permanently deletes your recordings, transcripts, and saved analysis history. This cannot be undone.
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={deleteAll}
                    disabled={deleting}
                    className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50"
                  >
                    {deleting && <Loader2 size={13} className="animate-spin" />}
                    Yes, delete my data
                  </button>
                  <button onClick={() => setConfirmDelete(false)} className="px-4 py-2 text-sm text-slate-600 hover:text-slate-900">
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;
