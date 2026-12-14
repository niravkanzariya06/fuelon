import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  FileJson,
  FileSpreadsheet,
  FileText,
  Globe,
  HelpCircle,
  Loader2,
  MessageSquare,
  Newspaper,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Swords,
  Users,
  X,
} from 'lucide-react';
import { exportApi, researchApi, whatsappApi } from '../services/api';
import {
  ClassificationBadge,
  ConfidenceBadge,
  StatusBadge,
} from '../components/ConfidenceBadge';
import CitationLink from '../components/CitationLink';
import { formatDateTime, saveBlobAsFile } from '../utils/download';

const ReportFieldRow = ({ label, field, onInspectSource }) => {
  const isList = Array.isArray(field?.items);
  const displayValue = isList
    ? field.items.length > 0
      ? field.items.join(', ')
      : 'Not publicly found'
    : field?.value || 'Not publicly found';

  return (
    <div className="py-3 border-b border-slate-100 last:border-0 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
      <div className="sm:w-1/3">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {label}
        </span>
      </div>
      <div className="sm:w-2/3 flex flex-col gap-1">
        <div className="text-sm text-slate-800 leading-relaxed">{displayValue}</div>
        <div className="flex flex-wrap items-center gap-1.5">
          <ConfidenceBadge confidence={field?.confidence || 'Not Found'} />
          <CitationLink
            sourceId={field?.sourceId}
            sourceUrl={field?.sourceUrl}
            onInspect={onInspectSource}
          />
        </div>
      </div>
    </div>
  );
};

const ReportPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState('');
  const [rerunning, setRerunning] = useState(false);
  const [highlightedSourceId, setHighlightedSourceId] = useState(null);
  const [showEvidencePanel, setShowEvidencePanel] = useState(true);

  // WhatsApp modal state
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [waPhone, setWaPhone] = useState('');
  const [waPreview, setWaPreview] = useState('');
  const [waSending, setWaSending] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    researchApi
      .getById(id)
      .then((data) => {
        if (active) setReport(data.report);
      })
      .catch((err) => {
        if (active) toast.error(err?.response?.data?.message || 'Unable to load report');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const handleInspectSource = (sourceId) => {
    setShowEvidencePanel(true);
    setHighlightedSourceId(sourceId);
    const el = document.getElementById(`evidence-source-${sourceId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleExport = async (format) => {
    setExporting(format);
    try {
      const blob = await exportApi.downloadFile(id, format);
      const slug = (report?.companyName || 'company').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      saveBlobAsFile(blob, `companyiq-${slug}.${format}`);
      toast.success(`Exported ${format.toUpperCase()} report`);
    } catch (err) {
      toast.error(err?.response?.data?.message || `Failed to export ${format.toUpperCase()}`);
    } finally {
      setExporting('');
    }
  };

  const handleRerun = async () => {
    setRerunning(true);
    try {
      await researchApi.rerunById(id);
      toast.success('Re-running company research...');
      navigate(`/research/${id}/progress`);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Re-run failed');
      setRerunning(false);
    }
  };

  const openWhatsAppModal = async () => {
    setWaModalOpen(true);
    try {
      const data = await whatsappApi.previewSummary(id);
      setWaPreview(data.preview);
    } catch {
      setWaPreview('');
    }
  };

  const handleSendWhatsApp = async (e) => {
    e.preventDefault();
    if (!waPhone.trim()) {
      toast.error('Please enter a recipient WhatsApp number.');
      return;
    }
    setWaSending(true);
    try {
      const res = await whatsappApi.sendSummary({
        phoneNumber: waPhone,
        reportId: id,
        customMessage: waPreview,
      });
      toast.success(res.message);
      setWaModalOpen(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to send WhatsApp summary');
    } finally {
      setWaSending(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-slate-500">
        <Loader2 className="h-8 w-8 animate-spin text-navy-800 mb-3" />
        <p className="text-sm font-medium">Loading intelligence report...</p>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center max-w-lg mx-auto">
        <AlertTriangle className="h-8 w-8 text-amber-500 mx-auto mb-3" />
        <h2 className="text-lg font-semibold text-navy-950">Report not found</h2>
        <button
          type="button"
          onClick={() => navigate('/history')}
          className="mt-4 px-4 py-2 rounded-xl bg-navy-900 text-white text-sm font-medium"
        >
          Back to Research History
        </button>
      </div>
    );
  }

  const ov = report.companyProfile?.overview || {};
  const intel = report.companyProfile?.intelligence || {};
  const prep = report.meetingPreparation || {};

  return (
    <div className="space-y-6">
      {/* Demo / Mode Notice */}
      {report.mode === 'demo' && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3 text-amber-900">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm">
            <strong className="block font-semibold">Demo / Evidence-Only Mode</strong>
            <span>
              {report.modeNotice ||
                'Live search or OpenAI API keys are not configured. Results reflect only directly accessible inputs without fabricated facts.'}
            </span>
          </div>
        </div>
      )}

      {/* Executive Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <ClassificationBadge category={report.classification?.category} />
              <StatusBadge status={report.researchStatus} />
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium">
                {report.mode === 'demo' ? 'Demo Mode' : 'Live Research'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-navy-950 tracking-tight">
              {report.companyName}
            </h1>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-2">
              {report.website && (
                <a
                  href={report.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-navy-700 hover:underline font-medium"
                >
                  <Globe className="h-3.5 w-3.5" />
                  {report.website}
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
              <span>Generated: {formatDateTime(report.createdAt)}</span>
              <span>Report ID: {report._id}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleExport('pdf')}
              disabled={Boolean(exporting)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
            >
              <FileText className="h-3.5 w-3.5 text-rose-600" />
              {exporting === 'pdf' ? 'Exporting...' : 'PDF'}
            </button>
            <button
              type="button"
              onClick={() => handleExport('csv')}
              disabled={Boolean(exporting)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              {exporting === 'csv' ? 'Exporting...' : 'CSV'}
            </button>
            <button
              type="button"
              onClick={() => handleExport('json')}
              disabled={Boolean(exporting)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
            >
              <FileJson className="h-3.5 w-3.5 text-indigo-600" />
              {exporting === 'json' ? 'Exporting...' : 'JSON'}
            </button>
            <button
              type="button"
              onClick={openWhatsAppModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              WhatsApp Brief
            </button>
            <button
              type="button"
              onClick={handleRerun}
              disabled={rerunning}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold transition"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Re-run
            </button>
          </div>
        </div>

        {/* Citation Audit Summary Bar */}
        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1 font-semibold text-navy-950">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Citation Guard Summary:
            </span>
            <span className="text-emerald-700 font-medium">
              {report.citationStats?.verifiedCount ?? 0} Verified
            </span>
            <span className="text-amber-700 font-medium">
              {report.citationStats?.inferredCount ?? 0} Inferred
            </span>
            <span className="text-slate-500">
              {report.citationStats?.notFoundCount ?? 0} Not Found
            </span>
            <span className="text-slate-500">
              {report.sources?.length ?? 0} Retrieved Sources
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowEvidencePanel((v) => !v)}
            className="text-navy-700 font-semibold hover:underline"
          >
            {showEvidencePanel ? 'Hide Evidence Panel' : 'Show Evidence Panel'}
          </button>
        </div>
      </div>

      {/* Main Grid + Collapsible Evidence Panel */}
      <div className={`grid gap-6 ${showEvidencePanel ? 'lg:grid-cols-3' : 'grid-cols-1'}`}>
        <div className={`${showEvidencePanel ? 'lg:col-span-2' : ''} space-y-6`}>
          {/* 1. B2B / B2C Classification */}
          <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="text-lg font-bold text-navy-950 flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-navy-700" />
                B2B / B2C Classification
              </h2>
              <div className="flex items-center gap-2">
                <ClassificationBadge category={report.classification?.category} />
                <span className="text-xs font-medium text-slate-500">
                  Confidence: <strong>{report.classification?.confidence}</strong>
                </span>
              </div>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed mb-4">
              {report.classification?.explanation || 'No classification explanation available.'}
            </p>

            {report.classification?.evidence?.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Supporting Evidence
                </p>
                {report.classification.evidence.map((ev, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="text-sm text-slate-800">
                      <span className="inline-block text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-navy-100 text-navy-800 mr-2">
                        {ev.type}
                      </span>
                      {ev.indicator}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <ConfidenceBadge confidence={ev.confidence} />
                      <CitationLink
                        sourceId={ev.sourceId}
                        sourceUrl={ev.sourceUrl}
                        onInspect={handleInspectSource}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic">
                Insufficient evidence markers retrieved to support B2B or B2C indicators.
              </p>
            )}
          </section>

          {/* 2. Company Overview & Intelligence */}
          <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
            <h2 className="text-lg font-bold text-navy-950 flex items-center gap-2 mb-4">
              <Building2 className="h-5 w-5 text-navy-700" />
              Company Profile &amp; Intelligence
            </h2>

            <div className="divide-y divide-slate-100">
              <ReportFieldRow label="Company Name" field={ov.companyName} onInspectSource={handleInspectSource} />
              <ReportFieldRow label="Official Website" field={ov.officialWebsite} onInspectSource={handleInspectSource} />
              <ReportFieldRow label="Industry" field={ov.industry} onInspectSource={handleInspectSource} />
              <ReportFieldRow label="Description" field={ov.description} onInspectSource={handleInspectSource} />
              <ReportFieldRow label="Founded Year" field={ov.foundedYear} onInspectSource={handleInspectSource} />
              <ReportFieldRow label="Headquarters" field={ov.headquarters} onInspectSource={handleInspectSource} />
              <ReportFieldRow label="Operating Locations" field={ov.operatingLocations} onInspectSource={handleInspectSource} />
              <ReportFieldRow label="Employee Size" field={ov.employeeSize} onInspectSource={handleInspectSource} />
              <ReportFieldRow label="Business Model" field={ov.businessModel} onInspectSource={handleInspectSource} />
              <ReportFieldRow label="Products & Services" field={ov.productsAndServices} onInspectSource={handleInspectSource} />
              <ReportFieldRow label="Target Audience" field={intel.targetAudience} onInspectSource={handleInspectSource} />
              <ReportFieldRow label="Customer Segments" field={intel.primaryCustomerSegments} onInspectSource={handleInspectSource} />
              <ReportFieldRow label="Revenue Model" field={intel.revenueModel} onInspectSource={handleInspectSource} />
              <ReportFieldRow label="Pricing Model" field={intel.pricingModel} onInspectSource={handleInspectSource} />
              <ReportFieldRow label="Key Strengths" field={intel.keyStrengths} onInspectSource={handleInspectSource} />
              <ReportFieldRow label="Market Positioning" field={intel.marketPositioning} onInspectSource={handleInspectSource} />
              <ReportFieldRow label="Recent Developments" field={intel.recentDevelopments} onInspectSource={handleInspectSource} />
            </div>
          </section>

          {/* 3. Competitor Analysis */}
          <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
            <h2 className="text-lg font-bold text-navy-950 flex items-center gap-2 mb-4">
              <Swords className="h-5 w-5 text-navy-700" />
              Competitor Analysis
            </h2>

            {report.competitors?.length > 0 ? (
              <div className="space-y-4">
                {report.competitors.map((comp, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-navy-950 text-base">{comp.name}</h3>
                        {comp.website && comp.website !== 'Not publicly found' && (
                          <span className="text-xs text-slate-500">{comp.website}</span>
                        )}
                      </div>
                      <ConfidenceBadge confidence={comp.confidence} />
                    </div>
                    <p className="text-xs text-slate-700">
                      <strong>Products/Services:</strong> {comp.mainProductsServices}
                    </p>
                    {comp.similarities && (
                      <p className="text-xs text-slate-700">
                        <strong>Similarities:</strong> {comp.similarities}
                      </p>
                    )}
                    {comp.differences && (
                      <p className="text-xs text-slate-700">
                        <strong>Key Differences:</strong> {comp.differences}
                      </p>
                    )}
                    {comp.competitivePositioning && (
                      <p className="text-xs text-slate-700">
                        <strong>Positioning:</strong> {comp.competitivePositioning}
                      </p>
                    )}
                    {comp.rationale && (
                      <p className="text-xs text-navy-800 bg-navy-50 rounded-lg p-2">
                        <strong>Why Competitor:</strong> {comp.rationale}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      {(comp.sourceIds || []).map((sid, sIdx) => (
                        <CitationLink
                          key={sid}
                          sourceId={sid}
                          sourceUrl={comp.sourceUrls?.[sIdx]}
                          onInspect={handleInspectSource}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                No verified competitors could be confirmed from the retrieved sources.
              </p>
            )}
          </section>

          {/* 4. Decision-Makers & Public Contacts */}
          <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
            <h2 className="text-lg font-bold text-navy-950 flex items-center gap-2 mb-4">
              <Users className="h-5 w-5 text-navy-700" />
              Decision-Makers &amp; Public Contacts
            </h2>

            {report.decisionMakers?.length > 0 ? (
              <div className="grid sm:grid-cols-2 gap-4">
                {report.decisionMakers.map((dm, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 p-4 bg-slate-50/50 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-navy-950 text-sm">{dm.fullName}</p>
                        <p className="text-xs text-slate-600">{dm.designation}</p>
                      </div>
                      <ConfidenceBadge confidence={dm.confidence} />
                    </div>
                    <p className="text-xs text-slate-600">
                      <strong>Public Contact:</strong> {dm.publicContact || 'Not publicly found'}
                    </p>
                    <div className="pt-1">
                      <CitationLink
                        sourceId={dm.sourceId}
                        sourceUrl={dm.sourceUrl}
                        onInspect={handleInspectSource}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-600 flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-slate-400 shrink-0" />
                <span>
                  Not publicly found in retrieved open-web sources (login-protected profiles and
                  unverified contacts are never fabricated).
                </span>
              </div>
            )}
          </section>

          {/* 5. Recent Company News */}
          <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
            <h2 className="text-lg font-bold text-navy-950 flex items-center gap-2 mb-4">
              <Newspaper className="h-5 w-5 text-navy-700" />
              Recent Company News
            </h2>

            {report.recentNews?.length > 0 ? (
              <div className="space-y-3">
                {report.recentNews.map((news, idx) => (
                  <div key={idx} className="rounded-xl border border-slate-200 p-4 space-y-1.5">
                    <a
                      href={news.articleUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-sm text-navy-900 hover:underline inline-flex items-center gap-1"
                    >
                      {news.headline}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <div className="flex flex-wrap gap-3 text-[11px] text-slate-500">
                      <span>Publisher: {news.publisher}</span>
                      <span>Published: {news.publicationDate}</span>
                      <span>Event Date: {news.eventDate}</span>
                    </div>
                    {news.summary && <p className="text-xs text-slate-700">{news.summary}</p>}
                    {news.relevance && (
                      <p className="text-xs text-navy-800">
                        <strong>Business Relevance:</strong> {news.relevance}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                No recent company news articles were retrieved for this report.
              </p>
            )}
          </section>

          {/* 6. AI-Powered Meeting Preparation */}
          <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-navy-950 flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-navy-700" />
                AI-Powered Meeting Preparation
              </h2>
              <span className="text-[11px] text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
                Analytical Sales Guidance
              </span>
            </div>

            {/* Discovery Questions */}
            <div>
              <h3 className="text-sm font-semibold text-navy-950 mb-3">
                A. Three Tailored Discovery Questions
              </h3>
              <div className="space-y-3">
                {(prep.discoveryQuestions || []).map((q, idx) => (
                  <div key={idx} className="rounded-xl bg-navy-50/50 border border-navy-100 p-4">
                    <p className="text-sm font-semibold text-navy-950">
                      {idx + 1}. {q.question}
                    </p>
                    {(q.focusArea || q.rationale) && (
                      <p className="text-xs text-slate-600 mt-1">
                        {q.focusArea && <strong className="text-navy-800">{q.focusArea}: </strong>}
                        {q.rationale}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Likely Objections */}
            <div>
              <h3 className="text-sm font-semibold text-navy-950 mb-1">
                B. Two Likely Objections (Analytical Predictions)
              </h3>
              <p className="text-xs text-slate-500 mb-3">
                Note: These are predicted buyer objections to prepare for, not confirmed company
                statements.
              </p>
              <div className="space-y-3">
                {(prep.likelyObjections || []).map((obj, idx) => (
                  <div key={idx} className="rounded-xl border border-slate-200 p-4 space-y-2">
                    <p className="text-sm font-semibold text-navy-950">
                      {idx + 1}. &ldquo;{obj.objection}&rdquo;
                    </p>
                    <p className="text-xs text-slate-600">
                      <strong>Why it may arise:</strong> {obj.whyRaised}
                    </p>
                    <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                      <strong>Suggested Response:</strong> {obj.suggestedResponse}
                    </p>
                    {obj.supportingInsight && (
                      <p className="text-xs text-slate-500">
                        <strong>Supporting Insight:</strong> {obj.supportingInsight}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Meeting Strategy */}
            {prep.meetingStrategy && (
              <div>
                <h3 className="text-sm font-semibold text-navy-950 mb-3">C. Meeting Strategy</h3>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5 text-xs text-slate-700">
                  <p>
                    <strong className="text-navy-950">Suggested Opening:</strong>{' '}
                    {prep.meetingStrategy.suggestedOpening}
                  </p>
                  <p>
                    <strong className="text-navy-950">Potential Business Opportunity:</strong>{' '}
                    {prep.meetingStrategy.potentialOpportunity}
                  </p>
                  <p>
                    <strong className="text-navy-950">Value Proposition:</strong>{' '}
                    {prep.meetingStrategy.valueProposition}
                  </p>
                  {prep.meetingStrategy.recommendedDiscussionPoints?.length > 0 && (
                    <div>
                      <strong className="text-navy-950 block mb-1">
                        Recommended Discussion Points:
                      </strong>
                      <ul className="list-disc pl-5 space-y-0.5">
                        {prep.meetingStrategy.recommendedDiscussionPoints.map((pt, i) => (
                          <li key={i}>{pt}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <p>
                    <strong className="text-navy-950">Suggested Next Step:</strong>{' '}
                    {prep.meetingStrategy.suggestedNextStep}
                  </p>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Source Evidence Panel */}
        {showEvidencePanel && (
          <aside className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs sticky top-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-bold text-navy-950">Source Evidence Panel</h2>
                <span className="text-xs font-semibold text-navy-700 bg-navy-50 px-2 py-0.5 rounded-full">
                  {report.sources?.length || 0} Sources
                </span>
              </div>
              <p className="text-xs text-slate-500 mb-4">
                Every verified or inferred finding references an actual retrieved URL below.
              </p>

              {report.sources?.length > 0 ? (
                <div className="space-y-3 max-h-[75vh] overflow-y-auto pr-1">
                  {report.sources.map((src) => {
                    const isHighlighted = highlightedSourceId === src.sourceId;
                    return (
                      <div
                        id={`evidence-source-${src.sourceId}`}
                        key={src.sourceId}
                        className={`rounded-xl border p-3 text-xs transition ${
                          isHighlighted
                            ? 'border-navy-700 bg-navy-50 ring-2 ring-navy-200'
                            : 'border-slate-200 bg-slate-50/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-mono font-bold text-navy-800">
                            [{src.sourceId}]
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                              src.isOfficial
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {src.isOfficial ? 'Official' : src.domain || 'External'}
                          </span>
                        </div>
                        <p className="font-semibold text-navy-950 line-clamp-2 mb-1">
                          {src.title}
                        </p>
                        {src.snippet && (
                          <p className="text-slate-600 line-clamp-3 mb-2">{src.snippet}</p>
                        )}
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-navy-700 hover:underline font-medium break-all"
                        >
                          {src.url}
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-400">No external sources stored for this report.</p>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Send to WhatsApp Modal */}
      {waModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-navy-950">Send Brief via WhatsApp</h3>
              <button
                type="button"
                onClick={() => setWaModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSendWhatsApp} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Recipient WhatsApp Number (E.164 format)
                </label>
                <input
                  type="text"
                  required
                  value={waPhone}
                  onChange={(e) => setWaPhone(e.target.value)}
                  placeholder="+14155552671"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Message Preview
                </label>
                <textarea
                  rows={8}
                  value={waPreview}
                  onChange={(e) => setWaPreview(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-mono bg-slate-50 focus:outline-none focus:ring-2 focus:ring-navy-700"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setWaModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={waSending}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  {waSending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="hidden" />}
                  {waSending ? 'Sending...' : 'Send Summary'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReportPage;
