import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, Download, Wand2, CheckCircle, XCircle } from 'lucide-react';
import type { EnhancementResult } from '../types';
import { getDownloadUrl } from '../services/audioService';

interface Props { data: EnhancementResult; jobId: string }

const AudioPlayer: React.FC<{ url: string; label: string }> = ({ url, label }) => {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const toggle = () => {
    if (!audioRef.current) {
      audioRef.current = new Audio(url);
      audioRef.current.ontimeupdate = () => {
        const a = audioRef.current!;
        setProgress(a.duration ? (a.currentTime / a.duration) * 100 : 0);
      };
      audioRef.current.onended = () => { setPlaying(false); setProgress(0); };
    }
    if (playing) { audioRef.current.pause(); setPlaying(false); }
    else { audioRef.current.play(); setPlaying(true); }
  };

  return (
    <div className="flex items-center gap-3 bg-slate-50 rounded-xl p-3">
      <button onClick={toggle} className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center flex-shrink-0 hover:bg-slate-700 transition-colors">
        {playing ? <Pause size={14} /> : <Play size={14} />}
      </button>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-slate-700 mb-1">{label}</p>
        <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
          <div className="h-full bg-slate-900 rounded-full transition-all" style={{ width: `${progress}%` }} />
        </div>
      </div>
    </div>
  );
};

const EnhancementCard: React.FC<Props> = ({ data, jobId }) => {
  const [downloading, setDownloading] = useState(false);
  const [audioUrls, setAudioUrls] = useState<{ original: string | null; enhanced: string | null }>({ original: null, enhanced: null });

  useEffect(() => {
    let cancelled = false;
    const urls: string[] = [];
    const load = async () => {
      try {
        const original = await getDownloadUrl(jobId, 'original');
        urls.push(original);
        let enhanced: string | null = null;
        if (data.enhanced_available) {
          enhanced = await getDownloadUrl(jobId, 'enhanced');
          urls.push(enhanced);
        }
        if (!cancelled) setAudioUrls({ original, enhanced });
      } catch { /* Download controls still report errors when used. */ }
    };
    void load();
    return () => { cancelled = true; urls.forEach(URL.revokeObjectURL); };
  }, [jobId, data.enhanced_available]);

  const download = async (type: 'original' | 'enhanced') => {
    setDownloading(true);
    try {
      const url = await getDownloadUrl(jobId, type);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${type}-audio.${type === 'enhanced' ? 'wav' : 'audio'}`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      alert('Download failed. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="card p-5">
      <div className="flex items-center gap-2 mb-4">
        <Wand2 size={16} className="text-slate-700" />
        <h3 className="font-semibold text-slate-900 text-sm">Voice Enhancement</h3>
      </div>

      <div className="space-y-3">
        {audioUrls.original && (
          <AudioPlayer url={audioUrls.original} label="Original recording" />
        )}
        {data.enhanced_available && audioUrls.enhanced ? (
          <AudioPlayer url={audioUrls.enhanced} label="Enhanced recording" />
        ) : (
          <div className="bg-slate-50 rounded-xl p-3 text-xs text-slate-500 text-center">
            Enhanced audio not available
          </div>
        )}
      </div>

      <div className="mt-4 space-y-1.5">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          {data.noise_reduction_applied
            ? <CheckCircle size={13} className="text-green-500" />
            : <XCircle size={13} className="text-slate-300" />}
          Noise reduction {data.noise_reduction_applied ? 'applied' : 'not applied'}
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-600">
          {data.volume_normalized
            ? <CheckCircle size={13} className="text-green-500" />
            : <XCircle size={13} className="text-slate-300" />}
          Volume normalization {data.volume_normalized ? 'applied' : 'not applied'}
        </div>
      </div>

      {data.enhanced_available && (
        <button
          onClick={() => download('enhanced')}
          disabled={downloading}
          className="btn-secondary w-full mt-4 text-sm py-2 flex items-center justify-center gap-2"
        >
          <Download size={14} />
          Download enhanced audio
        </button>
      )}
    </div>
  );
};

export default EnhancementCard;
