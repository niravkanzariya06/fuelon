import { CheckCircle2, HelpCircle, Sparkles } from 'lucide-react';

export const ConfidenceBadge = ({ confidence = 'Not Found' }) => {
  if (confidence === 'Verified') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
        <CheckCircle2 className="h-3 w-3" />
        Verified
      </span>
    );
  }

  if (confidence === 'Inferred') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
        <Sparkles className="h-3 w-3" />
        Inferred
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
      <HelpCircle className="h-3 w-3" />
      Not Found
    </span>
  );
};

export const ClassificationBadge = ({ category = 'Unknown' }) => {
  const styles = {
    B2B: 'bg-navy-100 text-navy-800 border-navy-200',
    B2C: 'bg-sky-50 text-sky-700 border-sky-200',
    Both: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    Unknown: 'bg-slate-100 text-slate-600 border-slate-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
        styles[category] || styles.Unknown
      }`}
    >
      {category}
    </span>
  );
};

export const StatusBadge = ({ status = 'Pending' }) => {
  const styles = {
    Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Failed: 'bg-rose-50 text-rose-700 border-rose-200',
    Pending: 'bg-slate-100 text-slate-600 border-slate-200',
    Searching: 'bg-blue-50 text-blue-700 border-blue-200',
    Extracting: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    Analyzing: 'bg-violet-50 text-violet-700 border-violet-200',
    Validating: 'bg-amber-50 text-amber-700 border-amber-200',
    Processing: 'bg-blue-50 text-blue-700 border-blue-200',
    Partial: 'bg-amber-50 text-amber-700 border-amber-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
        styles[status] || styles.Pending
      }`}
    >
      {status}
    </span>
  );
};
