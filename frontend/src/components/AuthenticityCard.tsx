import React from 'react';
import { ShieldAlert, ShieldCheck, HelpCircle, ShieldOff } from 'lucide-react';
import type { AuthenticityAnalysis } from '../types';

interface Props { data: AuthenticityAnalysis }

const AuthenticityCard: React.FC<Props> = ({ data }) => {
  const config = {
    POSSIBLE_AI: {
      icon: <ShieldAlert size={20} className="text-red-600" />,
      bg: 'bg-red-50 border-red-200',
      title: 'Possible Synthetic or Spoofed Voice',
      titleColor: 'text-red-700',
    },
    NO_SYNTHETIC_INDICATORS: {
      icon: <ShieldCheck size={20} className="text-green-600" />,
      bg: 'bg-green-50 border-green-200',
      title: 'No Strong Synthetic Indicators',
      titleColor: 'text-green-700',
    },
    INCONCLUSIVE: {
      icon: <HelpCircle size={20} className="text-amber-600" />,
      bg: 'bg-amber-50 border-amber-200',
      title: 'Inconclusive',
      titleColor: 'text-amber-700',
    },
    UNAVAILABLE: {
      icon: <ShieldOff size={20} className="text-slate-400" />,
      bg: 'bg-slate-50 border-slate-200',
      title: 'Detection Unavailable',
      titleColor: 'text-slate-500',
    },
  }[data.result];

  return (
    <div className="card p-5">
      <div className="flex items-center gap-2 mb-4">
        <ShieldAlert size={16} className="text-slate-700" />
        <h3 className="font-semibold text-slate-900 text-sm">AI Voice Authenticity</h3>
      </div>

      <div className={`border rounded-xl p-4 ${config.bg}`}>
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 mt-0.5">{config.icon}</div>
          <div>
            <p className={`font-semibold text-sm ${config.titleColor}`}>{config.title}</p>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">{data.message}</p>
          </div>
        </div>
      </div>

      {data.model_used && (
        <p className="text-xs text-slate-400 mt-3">Model: {data.model_used}</p>
      )}
      {data.result !== 'UNAVAILABLE' && (
        <p className="text-xs text-slate-400 mt-2">
          This is an AI-based assessment. It does not constitute proof.
        </p>
      )}
    </div>
  );
};

export default AuthenticityCard;
