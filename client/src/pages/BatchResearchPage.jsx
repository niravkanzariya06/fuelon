import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertCircle,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  Play,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { researchApi } from '../services/api';
import { StatusBadge } from '../components/ConfidenceBadge';
import { formatDateTime, saveBlobAsFile } from '../utils/download';

const SAMPLE_CSV = `company_name,website_url,industry
Zoho,https://www.zoho.com,SaaS
Freshworks,https://www.freshworks.com,Software
Salesforce,https://www.salesforce.com,CRM
`;

const parsePreviewRows = (text) => {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error('CSV must include a header row and at least 1 company row.');
  }

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const nameIdx = headers.findIndex((h) => ['company_name', 'company', 'name'].includes(h));
  const webIdx = headers.findIndex((h) => ['website_url', 'website', 'url'].includes(h));
  const indIdx = headers.findIndex((h) => h === 'industry');

  if (nameIdx === -1) {
    throw new Error('CSV header must contain a "company_name" column.');
  }

  const dataRows = lines.slice(1);
  if (dataRows.length > 5) {
    throw new Error(`Maximum 5 companies allowed per batch (found ${dataRows.length}).`);
  }

  return dataRows.map((line, idx) => {
    const cols = line.split(',').map((c) => c.trim());
    const companyName = cols[nameIdx] || '';
    if (!companyName) {
      throw new Error(`Row ${idx + 2} is missing a company_name value.`);
    }
    return {
      companyName,
      websiteUrl: webIdx >= 0 ? cols[webIdx] || '' : '',
      industry: indIdx >= 0 ? cols[indIdx] || '' : '',
    };
  });
};

const BatchResearchPage = () => {
  const [selectedFile, setSelectedFile] = useState(null);
  const [batchName, setBatchName] = useState('Q4 Target Accounts');
  const [previewRows, setPreviewRows] = useState([]);
  const [parseError, setParseError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [batches, setBatches] = useState([]);
  const [activeBatch, setActiveBatch] = useState(null);
  const [loadingBatches, setLoadingBatches] = useState(true);

  const fetchBatches = async () => {
    try {
      const data = await researchApi.getBatches();
      setBatches(data.batches || []);
      if (!activeBatch && data.batches?.length > 0) {
        setActiveBatch(data.batches[0]);
      }
    } catch {
      // handled silently on background poll
    } finally {
      setLoadingBatches(false);
    }
  };

  useEffect(() => {
    fetchBatches();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Poll active batch when processing
  useEffect(() => {
    if (!activeBatch || !['Pending', 'Processing'].includes(activeBatch.status)) return undefined;

    const timer = setInterval(async () => {
      try {
        const res = await researchApi.getBatchById(activeBatch._id);
        setActiveBatch(res.batch);
        setBatches((prev) => prev.map((b) => (b._id === res.batch._id ? res.batch : b)));
      } catch {
        // ignore transient poll failure
      }
    }, 2000);

    return () => clearInterval(timer);
  }, [activeBatch]);

  const handleDownloadTemplate = () => {
    const blob = new Blob([SAMPLE_CSV], { type: 'text/csv;charset=utf-8;' });
    saveBlobAsFile(blob, 'companyiq-sample-batch.csv');
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    setParseError('');
    setPreviewRows([]);
    setSelectedFile(null);

    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setParseError('Please upload a valid .csv file.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const parsed = parsePreviewRows(String(evt.target?.result || ''));
        setPreviewRows(parsed);
        setSelectedFile(file);
      } catch (err) {
        setParseError(err.message);
      }
    };
    reader.readAsText(file);
  };

  const handleStartBatch = async () => {
    if (!selectedFile) {
      toast.error('Select a valid CSV file first.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('batchName', batchName || 'CSV Batch Research');
      const data = await researchApi.startBatchCsv(formData);
      toast.success(data.message);
      setActiveBatch(data.batch);
      setBatches((prev) => [data.batch, ...prev]);
      setSelectedFile(null);
      setPreviewRows([]);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Batch upload failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetryItem = async (batchId, itemId) => {
    try {
      await researchApi.retryBatchItem(batchId, itemId);
      toast.success('Retry started');
      const res = await researchApi.getBatchById(batchId);
      setActiveBatch(res.batch);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Retry failed');
    }
  };

  const handleExportCombined = async (batchId) => {
    try {
      const blob = await researchApi.downloadBatchCsv(batchId);
      saveBlobAsFile(blob, `companyiq-batch-${batchId}.csv`);
      toast.success('Combined batch CSV exported');
    } catch {
      toast.error('Export failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-950 tracking-tight">Batch CSV Research</h1>
          <p className="text-sm text-slate-500">
            Upload a CSV of up to 5 companies to run autonomous research concurrently.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadTemplate}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-navy-900"
        >
          <Download className="h-4 w-4" />
          Download Sample CSV
        </button>
      </div>

      {/* Upload & Preview Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-5">
        <div className="grid sm:grid-cols-2 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
              Batch Name
            </label>
            <input
              type="text"
              value={batchName}
              onChange={(e) => setBatchName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy-700"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
              CSV File (max 5 companies)
            </label>
            <label className="flex items-center justify-center gap-2 border-2 border-dashed border-slate-300 hover:border-navy-700 rounded-xl px-4 py-2.5 cursor-pointer text-sm text-slate-600 transition">
              <Upload className="h-4 w-4 text-navy-700" />
              <span>{selectedFile ? selectedFile.name : 'Choose CSV file...'}</span>
              <input type="file" accept=".csv,text/csv" onChange={handleFileChange} className="hidden" />
            </label>
          </div>
        </div>

        {parseError && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {parseError}
          </div>
        )}

        {previewRows.length > 0 && (
          <div className="space-y-3">
            <p className="text-xs font-semibold text-navy-950">
              Preview ({previewRows.length} company rows validated):
            </p>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                  <tr>
                    <th className="py-2.5 px-3">Company Name</th>
                    <th className="py-2.5 px-3">Website URL</th>
                    <th className="py-2.5 px-3">Industry</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewRows.map((row, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 px-3 font-semibold text-navy-950">{row.companyName}</td>
                      <td className="py-2.5 px-3 text-slate-600">{row.websiteUrl || '—'}</td>
                      <td className="py-2.5 px-3 text-slate-600">{row.industry || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleStartBatch}
                disabled={submitting}
                className="inline-flex items-center gap-2 bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Launching Batch...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Start Batch Research
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Active Batch Progress & History */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
          <h2 className="text-base font-bold text-navy-950">Recent Batches</h2>
          {loadingBatches ? (
            <p className="text-xs text-slate-400">Loading batches...</p>
          ) : batches.length === 0 ? (
            <p className="text-xs text-slate-400">No batch jobs submitted yet.</p>
          ) : (
            <div className="space-y-2">
              {batches.map((b) => (
                <button
                  type="button"
                  key={b._id}
                  onClick={() => setActiveBatch(b)}
                  className={`w-full text-left rounded-xl border p-3 transition ${
                    activeBatch?._id === b._id
                      ? 'border-navy-700 bg-navy-50/70'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-semibold text-sm text-navy-950 truncate">
                      {b.batchName}
                    </span>
                    <StatusBadge status={b.status} />
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {b.companies?.length || 0} companies • {formatDateTime(b.createdAt)}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
          {!activeBatch ? (
            <div className="py-16 text-center text-slate-400 text-sm">
              <FileSpreadsheet className="h-8 w-8 mx-auto mb-2 opacity-60" />
              Select or upload a CSV batch to track company progress.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-navy-950">{activeBatch.batchName}</h2>
                  <p className="text-xs text-slate-500">
                    Batch ID: {activeBatch._id} • Status: {activeBatch.status}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleExportCombined(activeBatch._id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-navy-900 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Combined CSV
                </button>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {activeBatch.companies.map((item) => (
                  <div
                    key={item._id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white"
                  >
                    <div>
                      <p className="font-semibold text-sm text-navy-950">{item.companyName}</p>
                      <p className="text-xs text-slate-500">
                        {item.websiteUrl || 'Auto-discover domain'}
                        {item.industry ? ` • ${item.industry}` : ''}
                      </p>
                      {item.error && <p className="text-xs text-rose-600 mt-1">{item.error}</p>}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <StatusBadge status={item.status} />
                      {item.reportId && item.status === 'Completed' && (
                        <Link
                          to={`/reports/${item.reportId}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800"
                        >
                          View Report
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                      {item.status === 'Failed' && (
                        <button
                          type="button"
                          onClick={() => handleRetryItem(activeBatch._id, item._id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Retry
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default BatchResearchPage;
