import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Download,
  ExternalLink,
  Loader2,
  PlusCircle,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { exportApi, researchApi } from '../services/api';
import { ClassificationBadge, StatusBadge } from '../components/ConfidenceBadge';
import { formatDateTime, saveBlobAsFile } from '../utils/download';

const HistoryPage = () => {
  const navigate = useNavigate();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [classification, setClassification] = useState('');
  const [sort, setSort] = useState('desc');

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const data = await researchApi.getHistory({
        search: search || undefined,
        classification: classification || undefined,
        sort,
      });
      setReports(data.reports || []);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load research history');
    } finally {
      setLoading(false);
    }
  }, [search, classification, sort]);

  useEffect(() => {
    const timer = setTimeout(fetchHistory, 250);
    return () => clearTimeout(timer);
  }, [fetchHistory]);

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete research report for ${name}?`)) return;
    try {
      await researchApi.deleteById(id);
      toast.success('Report deleted');
      setReports((prev) => prev.filter((r) => r._id !== id));
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to delete report');
    }
  };

  const handleRerun = async (id) => {
    try {
      await researchApi.rerunById(id);
      toast.success('Re-run started');
      navigate(`/research/${id}/progress`);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to re-run research');
    }
  };

  const handleExportPdf = async (id, name) => {
    try {
      const blob = await exportApi.downloadFile(id, 'pdf');
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      saveBlobAsFile(blob, `companyiq-${slug}.pdf`);
    } catch {
      toast.error('PDF export failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-950 tracking-tight">Research History</h1>
          <p className="text-sm text-slate-500">
            Search, filter, re-run, export, or inspect persisted MongoDB company reports.
          </p>
        </div>
        <Link
          to="/research/new"
          className="inline-flex items-center gap-2 bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold px-4 py-2 rounded-xl transition"
        >
          <PlusCircle className="h-4 w-4" />
          New Research
        </Link>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by company name..."
            className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-700"
          />
        </div>

        <select
          value={classification}
          onChange={(e) => setClassification(e.target.value)}
          className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-navy-700"
        >
          <option value="">All Classifications</option>
          <option value="B2B">B2B</option>
          <option value="B2C">B2C</option>
          <option value="Both">Both</option>
          <option value="Unknown">Unknown</option>
        </select>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-navy-700"
        >
          <option value="desc">Newest First</option>
          <option value="asc">Oldest First</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-16 flex items-center justify-center text-slate-500 gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-navy-800" />
            <span className="text-sm">Loading history...</span>
          </div>
        ) : reports.length === 0 ? (
          <div className="py-16 text-center text-slate-500 text-sm">
            No matching research reports found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="py-3 px-4 font-semibold">Company</th>
                  <th className="py-3 px-4 font-semibold">Industry</th>
                  <th className="py-3 px-4 font-semibold">Classification</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Research Date</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 px-4">
                      <Link
                        to={
                          r.researchStatus === 'Completed' || r.researchStatus === 'Failed'
                            ? `/reports/${r._id}`
                            : `/research/${r._id}/progress`
                        }
                        className="font-semibold text-navy-950 hover:underline block"
                      >
                        {r.companyName}
                      </Link>
                      <span className="text-xs text-slate-400 block truncate max-w-xs">
                        {r.website || `ID: ${r._id}`}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 text-xs">{r.industry || '—'}</td>
                    <td className="py-3.5 px-4">
                      <ClassificationBadge category={r.classification?.category} />
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={r.researchStatus} />
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500">
                      {formatDateTime(r.createdAt)}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to={`/reports/${r._id}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-navy-900 hover:bg-slate-100"
                          title="Open Report"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleExportPdf(r._id, r.companyName)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-navy-900 hover:bg-slate-100"
                          title="Export PDF"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRerun(r._id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-navy-900 hover:bg-slate-100"
                          title="Re-run Research"
                        >
                          <RotateCcw className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(r._id, r.companyName)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                          title="Delete Report"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default HistoryPage;
