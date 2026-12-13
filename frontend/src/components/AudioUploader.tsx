import React, { useCallback, useRef, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, Mic, Square, Play, Pause, X, FileAudio, AlertCircle } from 'lucide-react';

const ACCEPTED = { 'audio/mpeg': ['.mp3'], 'audio/wav': ['.wav'], 'audio/x-m4a': ['.m4a'], 'audio/flac': ['.flac'], 'audio/mp4': ['.m4a'], 'audio/webm': ['.webm'] };
const MAX_SIZE = 100 * 1024 * 1024; // 100 MB

interface AudioUploaderProps {
  onFileReady: (file: File | null) => void;
  disabled?: boolean;
}

const AudioUploader: React.FC<AudioUploaderProps> = ({ onFileReady, disabled }) => {
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');
  const [recording, setRecording] = useState(false);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordingTime, setRecordingTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [micError, setMicError] = useState('');

  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const setReady = useCallback((f: File) => {
    setFile(f);
    setRecordedBlob(null);
    setFileError('');
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = URL.createObjectURL(f);
    onFileReady(f);
  }, [onFileReady]);

  const onDrop = useCallback((accepted: File[], rejected: { file: File; errors: readonly { message: string }[] }[]) => {
    if (rejected.length > 0) {
      setFileError(rejected[0].errors[0]?.message ?? 'Unsupported file.');
      return;
    }
    if (accepted[0]) setReady(accepted[0]);
  }, [setReady]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop, accept: ACCEPTED, maxSize: MAX_SIZE, maxFiles: 1, disabled,
  });

  const startRecording = async () => {
    setMicError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setRecordedBlob(blob);
        const f = new File([blob], `recording-${Date.now()}.webm`, { type: 'audio/webm' });
        setFile(f);
        if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = URL.createObjectURL(blob);
        onFileReady(f);
        stream.getTracks().forEach((t) => t.stop());
      };
      mr.start();
      mediaRef.current = mr;
      setRecording(true);
      setRecordingTime(0);
      timerRef.current = setInterval(() => setRecordingTime((t) => t + 1), 1000);
    } catch {
      setMicError('Microphone access denied. Please allow microphone permission and try again.');
    }
  };

  const stopRecording = () => {
    mediaRef.current?.stop();
    setRecording(false);
    if (timerRef.current) clearInterval(timerRef.current);
  };

  const togglePlay = () => {
    if (!previewUrlRef.current) return;
    if (!audioRef.current) {
      audioRef.current = new Audio(previewUrlRef.current);
      audioRef.current.onended = () => setPlaying(false);
    }
    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
    } else {
      audioRef.current.play();
      setPlaying(true);
    }
  };

  const clearFile = () => {
    setFile(null);
    setRecordedBlob(null);
    setFileError('');
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    if (previewUrlRef.current) { URL.revokeObjectURL(previewUrlRef.current); previewUrlRef.current = null; }
    setPlaying(false);
    onFileReady(null);
  };

  const fmt = (s: number) => `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;
  const fmtSize = (b: number) => b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${(b / 1024).toFixed(0)} KB`;

  return (
    <div className="space-y-4">
      {!file && !recording && (
        <div
          {...getRootProps()}
          className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all ${isDragActive ? 'drop-zone-active border-violet-400' : 'border-slate-200 hover:border-slate-400 bg-white'} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          <input {...getInputProps()} />
          <Upload size={32} className="mx-auto mb-3 text-slate-300" />
          <p className="text-sm font-medium text-slate-700">
            {isDragActive ? 'Drop your audio file here' : 'Drag & drop an audio file'}
          </p>
          <p className="text-xs text-slate-400 mt-1">MP3, WAV, M4A, FLAC — up to 100 MB</p>
          <button type="button" className="btn-secondary mt-4 text-sm py-2 px-4">
            Choose Audio File
          </button>
        </div>
      )}

      {fileError && (
        <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          <AlertCircle size={15} />
          {fileError}
        </div>
      )}

      {micError && (
        <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          <AlertCircle size={15} />
          {micError}
        </div>
      )}

      {!file && !recording && (
        <div className="flex items-center gap-3">
          <div className="flex-1 border-t border-slate-100" />
          <span className="text-xs text-slate-400">or</span>
          <div className="flex-1 border-t border-slate-100" />
        </div>
      )}

      {!file && (
        <div className="flex justify-center">
          {!recording ? (
            <button
              onClick={startRecording}
              disabled={disabled}
              className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white rounded-xl text-sm font-medium hover:bg-slate-800 transition-colors disabled:opacity-50"
            >
              <Mic size={16} />
              Record Voice
            </button>
          ) : (
            <div className="flex items-center gap-4 px-5 py-3 bg-red-50 border border-red-200 rounded-xl">
              <div className="recording-dot" />
              <span className="text-sm font-mono font-medium text-red-700">{fmt(recordingTime)}</span>
              <button
                onClick={stopRecording}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700"
              >
                <Square size={13} />
                Stop
              </button>
            </div>
          )}
        </div>
      )}

      {file && (
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center flex-shrink-0">
                <FileAudio size={18} className="text-slate-600" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 truncate">{file.name}</p>
                <p className="text-xs text-slate-400 mt-0.5">{fmtSize(file.size)}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={togglePlay}
                className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors"
              >
                {playing ? <Pause size={14} /> : <Play size={14} />}
              </button>
              {!disabled && (
                <button
                  onClick={clearFile}
                  className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-red-100 hover:text-red-600 flex items-center justify-center transition-colors"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>
          {recordedBlob && (
            <p className="text-xs text-violet-600 mt-2 flex items-center gap-1">
              <Mic size={11} />
              Recorded via microphone
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default AudioUploader;
