import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { researchApi } from '../services/api';
import { StatusBadge } from '../components/ConfidenceBadge';

const PIPELINE_STEPS = [
  { key: 'Pending', label: 'Queue Initialized', desc: 'Preparing autonomous research agent' },
  { key: 'Searching', label: 'Live Web Discovery', desc: 'Identifying official domain, pages, competitors & news' },
  { key: 'Extracting', label: 'Evidence Extraction', desc: 'Fetching accessible page content and metadata' },
  { key: 'Analyzing', label: 'AI Intelligence Synthesis', desc: 'Evaluating B2B/B2C signals, competitors & meeting prep' },
  { key: 'Validating', label: 'Citation & Hallucination Guard', desc: 'Verifying every factual claim against retrieved sources' },
  { key: 'Completed', label: 'Report Ready', desc: 'Structured intelligence saved to MongoDB' },
];

const ResearchProgressPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    let active = true;
    let timer;

    const poll = async () => {
      try {
        const data = await researchApi.getById(id);
        if (!active) return;
        setReport(data.report);
        setLoading(false);

        if (
          data.report.researchStatus !== 'Completed' &&
          data.report.researchStatus !== 'Failed'
        ) {
          timer = setTimeout(poll, 1600);
        }
      } catch (err) {
        if (!active) return;
        setLoading(false);
        toast.error(err?.response?.data?.message || 'Failed to fetch research progress');
      }
    };

    poll();

    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [id]);

  const handleRerun = async () => {
    setRetrying(true);
    try {
      await researchApi.rerunById(id);
      toast.success('Re-running research...');
      window.location.reload();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to re-run research');
      setRetrying(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto py-16 flex flex-col items-center justify-center text-slate-500">
        <Loader2 className="h-8 w-8 animate-spin text-navy-800 mb-3" />
        <p className="text-sm font-medium">Loading research pipeline...</p>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-2xl p-8 text-center">
        <AlertCircle className="h-8 w-8 text-rose-500 mx-auto mb-3" />
        <h2 className="text-lg font-semibold text-navy-950">Report not found</h2>
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="mt-4 px-4 py-2 rounded-xl bg-navy-900 text-white text-sm font-medium"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  const currentIdx = PIPELINE_STEPS.findIndex((s) => s.key === report.researchStatus);
  const isCompleted = report.researchStatus === 'Completed';
  const isFailed = report.researchStatus === 'Failed';

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Autonomous Agent Pipeline
            </p>
            <h1 className="text-2xl font-bold text-navy-950 mt-0.5">{report.companyName}</h1>
            {report.website && <p className="text-xs text-slate-500 mt-1">{report.website}</p>}
          </div>
          <StatusBadge status={report.researchStatus} />
        </div>

        <div className="space-y-4">
          {PIPELINE_STEPS.map((step, idx) => {
            const done = isCompleted || (currentIdx > idx && !isFailed);
            const active = !isCompleted && !isFailed && currentIdx === idx;
            return (
              <div
                key={step.key}
                className={`flex items-start gap-3.5 p-3.5 rounded-xl border transition ${
                  active
                    ? 'bg-navy-50/70 border-navy-200'
                    : done
                      ? 'bg-emerald-50/40 border-emerald-200/70'
                      : 'bg-slate-50 border-slate-200/70 opacity-70'
                }`}
              >
                <div className="mt-0.5">
                  {done ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  ) : active ? (
                    <Loader2 className="h-5 w-5 animate-spin text-navy-800" />
                  ) : (
                    <Clock className="h-5 w-5 text-slate-400" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-semibold text-navy-950">{step.label}</p>
                  <p className="text-xs text-slate-500">{step.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        {isFailed && (
          <div className="mt-6 rounded-xl bg-rose-50 border border-rose-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-sm text-rose-700">
              <strong>Research Failed:</strong> {report.errorMessage || 'Unexpected pipeline error.'}
            </div>
            <button
              type="button"
              onClick={handleRerun}
              disabled={retrying}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry Research
            </button>
          </div>
        )}

        {isCompleted && (
          <div className="mt-6 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate(`/reports/${report._id}`)}
              className="inline-flex items-center gap-2 bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition shadow-sm"
            >
              Open Intelligence Report
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Live Status Timeline */}
      {report.statusHistory?.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
          <h2 className="text-sm font-semibold text-navy-950 mb-3">Execution Log</h2>
          <ul className="space-y-2 text-xs text-slate-600">
            {report.statusHistory.map((item, idx) => (
              <li key={idx} className="flex items-center justify-between gap-4 border-b border-slate-100 pb-1.5 last:border-0">
                <span>
                  <strong className="text-navy-900">[{item.status}]</strong> {item.message}
                </span>
                <span className="text-slate-400 shrink-0">
                  {new Date(item.timestamp).toLocaleTimeString()}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default ResearchProgressPage;
