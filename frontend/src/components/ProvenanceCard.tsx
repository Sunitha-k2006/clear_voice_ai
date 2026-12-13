import React from 'react';
import { BadgeCheck, XCircle, AlertCircle, HelpCircle } from 'lucide-react';
import type { ProvenanceAnalysis } from '../types';

interface Props { data: ProvenanceAnalysis }

const ProvenanceCard: React.FC<Props> = ({ data }) => {
  const config = {
    VERIFIED: {
      icon: <BadgeCheck size={20} className="text-green-600" />,
      bg: 'bg-green-50 border-green-200',
      title: 'Verified Provenance',
      titleColor: 'text-green-700',
    },
    NOT_VERIFIED: {
      icon: <AlertCircle size={20} className="text-amber-600" />,
      bg: 'bg-amber-50 border-amber-200',
      title: 'Not Verified',
      titleColor: 'text-amber-700',
    },
    INVALID: {
      icon: <XCircle size={20} className="text-red-600" />,
      bg: 'bg-red-50 border-red-200',
      title: 'Invalid Provenance',
      titleColor: 'text-red-700',
    },
    UNAVAILABLE: {
      icon: <HelpCircle size={20} className="text-slate-400" />,
      bg: 'bg-slate-50 border-slate-200',
      title: 'Verification Unavailable',
      titleColor: 'text-slate-500',
    },
  }[data.result];

  return (
    <div className="card p-5">
      <div className="flex items-center gap-2 mb-4">
        <BadgeCheck size={16} className="text-slate-700" />
        <h3 className="font-semibold text-slate-900 text-sm">Source Verification</h3>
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

      {data.details && (
        <p className="text-xs text-slate-500 mt-3 bg-slate-50 rounded-lg p-2">{data.details}</p>
      )}
      <p className="text-xs text-slate-400 mt-2">
        Source verification checks for cryptographic credentials only. It does not confirm speaker identity.
      </p>
    </div>
  );
};

export default ProvenanceCard;
