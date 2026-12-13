import React, { useState, useRef, useCallback, useEffect } from 'react';
import Header from '../components/Header';
import AudioUploader from '../components/AudioUploader';
import AudioProblemsCard from '../components/AudioProblemsCard';
import AuthenticityCard from '../components/AuthenticityCard';
import ProvenanceCard from '../components/ProvenanceCard';
import EnhancementCard from '../components/EnhancementCard';
import TranscriptCard from '../components/TranscriptCard';
import SummaryCard from '../components/SummaryCard';
import HistoryPanel from '../components/HistoryPanel';
import SettingsModal from '../components/SettingsModal';
import { uploadAudio, analyzeAudio, getJobStatus, getResult } from '../services/audioService';
import type { AnalysisResult, JobStatus } from '../types';
import { Loader2, Mic2, AlertCircle } from 'lucide-react';

const STATUS_LABELS: Record<JobStatus, string> = {
  QUEUED: 'Queued…',
  UPLOADING: 'Uploading…',
  ANALYSING: 'Analysing audio…',
  ENHANCING: 'Enhancing voice…',
  TRANSCRIBING: 'Transcribing speech…',
  SAVING: 'Saving results…',
  COMPLETED: 'Complete',
  FAILED: 'Failed',
  PARTIALLY_COMPLETED: 'Partially complete',
};

const AppPage: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [uploaderKey, setUploaderKey] = useState(0);
  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = null;
  }, []);

  useEffect(() => stopPolling, [stopPolling]);

  const pollStatus = useCallback((jobId: string) => {
    let active = true;
    let checking = false;
    const check = async () => {
      if (!active || checking) return;
      checking = true;
      try {
        const { status, progress: p } = await getJobStatus(jobId);
        if (!active) return;
        setJobStatus(status as JobStatus);
        setProgress(p);
        if (status === 'COMPLETED' || status === 'PARTIALLY_COMPLETED' || status === 'FAILED') {
          stopPolling();
          active = false;
          if (status !== 'FAILED') {
            const r = await getResult(jobId);
            setResult(r);
          } else {
            setError('Analysis failed. Please try again with a different audio file.');
          }
        }
      } catch {
        stopPolling();
        active = false;
        setJobStatus(null);
        setError('Lost connection to the server. Check that the API is running, then try again.');
      } finally {
        checking = false;
      }
    };
    void check();
    pollRef.current = setInterval(() => void check(), 1500);
  }, [stopPolling]);

  const analyse = async () => {
    if (!file) return;
    setError('');
    setResult(null);
    setJobStatus('UPLOADING');
    setProgress(5);
    try {
      const { job_id } = await uploadAudio(file);
      setJobStatus('QUEUED');
      await analyzeAudio(job_id);
      setJobStatus('ANALYSING');
      pollStatus(job_id);
    } catch (err: unknown) {
      setJobStatus(null);
      setError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
    }
  };

  const reset = () => {
    stopPolling();
    setFile(null);
    setUploaderKey((key) => key + 1);
    setJobStatus(null);
    setProgress(0);
    setResult(null);
    setError('');
  };

  const isProcessing = jobStatus !== null && jobStatus !== 'COMPLETED' && jobStatus !== 'FAILED' && jobStatus !== 'PARTIALLY_COMPLETED';

  return (
    <div className="min-h-screen bg-slate-50">
      <Header onHistoryOpen={() => setHistoryOpen(true)} onSettingsOpen={() => setSettingsOpen(true)} />

      <main className="max-w-5xl mx-auto px-4 py-10">
        {!result && (
          <div className="text-center mb-10">
            <h1 className="text-3xl font-bold text-slate-900 mb-2">Make Your Voice Clear.</h1>
            <p className="text-slate-500 text-base">Upload your voice and automatically analyse, enhance and transcribe it.</p>
          </div>
        )}

        {!result && (
          <div className="max-w-xl mx-auto">
            <div className="card p-6">
              <AudioUploader key={uploaderKey} onFileReady={setFile} disabled={isProcessing} />

              {error && (
                <div className="mt-4 flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                  <AlertCircle size={15} className="flex-shrink-0 mt-0.5" />
                  {error}
                </div>
              )}

              {isProcessing && (
                <div className="mt-5">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <Loader2 size={14} className="animate-spin" />
                      {jobStatus ? STATUS_LABELS[jobStatus] : 'Processing…'}
                    </div>
                    <span className="text-xs text-slate-400">{progress}%</span>
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-slate-900 rounded-full transition-all duration-500"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}

              {!isProcessing && (
                <button
                  onClick={analyse}
                  disabled={!file}
                  className="btn-primary w-full mt-5 flex items-center justify-center gap-2 text-base py-3"
                >
                  <Mic2 size={18} />
                  Analyse Voice
                </button>
              )}
            </div>
          </div>
        )}

        {result && (
          <div className="space-y-4">
            <div className="flex items-center justify-between mb-2">
              <div>
                <h2 className="font-semibold text-slate-900">{result.filename}</h2>
                <p className="text-xs text-slate-400">{new Date(result.created_at).toLocaleString()}</p>
              </div>
              <button onClick={reset} className="btn-secondary text-sm py-2 px-4">
                Analyse another
              </button>
            </div>

            {result.partial_errors.length > 0 && (
              <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-700">
                <AlertCircle size={15} className="flex-shrink-0 mt-0.5" />
                <div>
                  Some features could not complete:
                  <ul className="mt-1 list-disc list-inside text-xs space-y-0.5">
                    {result.partial_errors.map((e, i) => <li key={i}>{e}</li>)}
                  </ul>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {result.audio_problems && <AudioProblemsCard data={result.audio_problems} />}
              {result.authenticity && <AuthenticityCard data={result.authenticity} />}
              {result.provenance && <ProvenanceCard data={result.provenance} />}
              {result.enhancement && <EnhancementCard data={result.enhancement} jobId={result.job_id} />}
            </div>

            {result.transcript && (
              <TranscriptCard data={result.transcript} jobId={result.job_id} />
            )}

            {result.summary && <SummaryCard summary={result.summary} />}
          </div>
        )}
      </main>

      <HistoryPanel
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        onReopen={(r) => { setResult(r); setHistoryOpen(false); }}
      />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
};

export default AppPage;
