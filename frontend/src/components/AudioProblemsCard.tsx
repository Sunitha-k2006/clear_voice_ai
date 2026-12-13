import React from 'react';
import { Activity, Volume2, Zap, AlertTriangle, CheckCircle, MinusCircle, Info } from 'lucide-react';
import type { AudioProblems } from '../types';

interface Props { data: AudioProblems }

const levelColor = (v: string) => {
  if (v === 'HIGH') return 'bg-red-100 text-red-700';
  if (v === 'LOW') return 'bg-amber-100 text-amber-700';
  if (v === 'NORMAL') return 'bg-green-100 text-green-700';
  return 'bg-slate-100 text-slate-500';
};

const Badge: React.FC<{ label: string }> = ({ label }) => (
  <span className={`status-badge ${levelColor(label)}`}>{label}</span>
);

const Row: React.FC<{ icon: React.ReactNode; label: string; value: React.ReactNode }> = ({ icon, label, value }) => (
  <div className="flex items-center justify-between py-2.5 border-b border-slate-50 last:border-0">
    <div className="flex items-center gap-2 text-sm text-slate-600">
      {icon}
      {label}
    </div>
    <div>{value}</div>
  </div>
);

const AudioProblemsCard: React.FC<Props> = ({ data }) => (
  <div className="card p-5">
    <div className="flex items-center gap-2 mb-4">
      <Activity size={16} className="text-slate-700" />
      <h3 className="font-semibold text-slate-900 text-sm">Audio Problems</h3>
    </div>

    <Row icon={<Zap size={14} />} label="Background noise" value={<Badge label={data.noise_level} />} />
    <Row icon={<Volume2 size={14} />} label="Voice level" value={<Badge label={data.voice_level} />} />
    <Row
      icon={<Activity size={14} />}
      label="Clipping"
      value={
        data.clipping_detected
          ? <span className="status-badge bg-red-100 text-red-700"><AlertTriangle size={11} />Detected</span>
          : <span className="status-badge bg-green-100 text-green-700"><CheckCircle size={11} />None</span>
      }
    />
    <Row
      icon={<MinusCircle size={14} />}
      label="Distortion"
      value={
        data.distortion_detected
          ? <span className="status-badge bg-amber-100 text-amber-700"><AlertTriangle size={11} />Detected</span>
          : <span className="status-badge bg-green-100 text-green-700"><CheckCircle size={11} />None</span>
      }
    />
    {data.speech_duration_seconds !== null && (
      <Row icon={<Info size={14} />} label="Speech duration" value={
        <span className="text-sm text-slate-700 font-medium">{data.speech_duration_seconds.toFixed(1)}s</span>
      } />
    )}
    {data.noise_type && (
      <p className="text-xs text-slate-500 mt-3 bg-slate-50 rounded-lg p-2">
        Detected interference: {data.noise_type}
      </p>
    )}
  </div>
);

export default AudioProblemsCard;
