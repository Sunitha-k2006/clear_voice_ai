import React from 'react';
import { ClipboardList } from 'lucide-react';

interface Props { summary: string }

const SummaryCard: React.FC<Props> = ({ summary }) => (
  <div className="card p-5">
    <div className="flex items-center gap-2 mb-3">
      <ClipboardList size={16} className="text-slate-700" />
      <h3 className="font-semibold text-slate-900 text-sm">Analysis Summary</h3>
    </div>
    <p className="text-sm text-slate-700 leading-relaxed">{summary}</p>
  </div>
);

export default SummaryCard;
