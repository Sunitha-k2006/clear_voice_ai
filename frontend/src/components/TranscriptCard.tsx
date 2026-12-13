import React, { useState, useRef, useEffect } from 'react';
import { FileText, Copy, Download, Edit3, Check, ChevronDown, ChevronUp } from 'lucide-react';
import type { TranscriptResult } from '../types';
import { getTranscriptDownloadUrl, getDownloadUrl } from '../services/audioService';

const getOriginalAudioUrl = (jobId: string) => getDownloadUrl(jobId, 'original');

interface Props { data: TranscriptResult; jobId: string }

const TranscriptCard: React.FC<Props> = ({ data, jobId }) => {
  const [mode, setMode] = useState<'verbatim' | 'readable'>('readable');
  const [editing, setEditing] = useState(false);
  const [editedText, setEditedText] = useState('');
  const [copied, setCopied] = useState(false);
  const [showWords, setShowWords] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;
    if (data.available) {
      getOriginalAudioUrl(jobId).then((value) => {
        if (cancelled) URL.revokeObjectURL(value);
        else {
          url = value;
          audioRef.current = new Audio(value);
        }
      }).catch(() => undefined);
    }
    return () => {
      cancelled = true;
      audioRef.current?.pause();
      audioRef.current = null;
      if (url) URL.revokeObjectURL(url);
    };
  }, [data.available, jobId]);

  if (!data.available) {
    return (
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-3">
          <FileText size={16} className="text-slate-700" />
          <h3 className="font-semibold text-slate-900 text-sm">Transcription</h3>
        </div>
        <p className="text-sm text-slate-500 bg-slate-50 rounded-lg p-3">
          {data.error ?? 'Transcription unavailable for this recording.'}
        </p>
      </div>
    );
  }

  const text = mode === 'verbatim' ? data.verbatim : data.readable;
  const displayText = editing ? editedText : text;

  const startEdit = () => { setEditedText(text); setEditing(true); };

  const copy = async () => {
    await navigator.clipboard.writeText(displayText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const download = async (format: 'txt' | 'pdf') => {
    try {
      const url = await getTranscriptDownloadUrl(jobId, format);
      const a = document.createElement('a');
      a.href = url; a.download = `transcript.${format}`; a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { alert('Download failed.'); }
  };

  const playWord = (start: number) => {
    if (audioRef.current) { audioRef.current.currentTime = start; audioRef.current.play(); }
  };

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <FileText size={16} className="text-slate-700" />
          <h3 className="font-semibold text-slate-900 text-sm">Transcription</h3>
        </div>
        <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-0.5">
          <button
            onClick={() => setMode('readable')}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${mode === 'readable' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            Readable
          </button>
          <button
            onClick={() => setMode('verbatim')}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${mode === 'verbatim' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            Verbatim
          </button>
        </div>
      </div>

      {data.language && (
        <p className="text-xs text-slate-400 mb-2">Language: {data.language}</p>
      )}

      <div className="bg-slate-50 rounded-xl p-4 min-h-[80px]">
        {editing ? (
          <textarea
            value={editedText}
            onChange={(e) => setEditedText(e.target.value)}
            className="w-full bg-transparent text-sm text-slate-800 leading-relaxed resize-none focus:outline-none min-h-[120px]"
          />
        ) : (
          <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">{displayText}</p>
        )}
      </div>

      {data.words.length > 0 && (
        <div className="mt-3">
          <button
            onClick={() => setShowWords(!showWords)}
            className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700"
          >
            {showWords ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            Word timestamps
          </button>
          {showWords && (
            <div className="mt-2 flex flex-wrap gap-1">
              {data.words.map((w, i) => (
                <button
                  key={i}
                  onClick={() => playWord(w.start_time)}
                  className="word-chip text-xs bg-slate-100 hover:bg-amber-100 rounded px-1.5 py-0.5"
                  title={`${w.start_time.toFixed(2)}s – ${w.end_time.toFixed(2)}s${w.speaker_label ? ` · ${w.speaker_label}` : ''}`}
                >
                  {w.word}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2 mt-4">
        <button onClick={editing ? () => setEditing(false) : startEdit}
          className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5">
          <Edit3 size={12} />
          {editing ? 'Done' : 'Edit'}
        </button>
        <button onClick={copy} className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5">
          {copied ? <Check size={12} className="text-green-600" /> : <Copy size={12} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
        <button onClick={() => download('txt')} className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5">
          <Download size={12} />
          TXT
        </button>
        <button onClick={() => download('pdf')} className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5">
          <Download size={12} />
          PDF
        </button>
      </div>
    </div>
  );
};

export default TranscriptCard;
