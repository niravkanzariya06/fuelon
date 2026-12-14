import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Bot,
  ExternalLink,
  Loader2,
  MessageSquare,
  Send,
  Smartphone,
} from 'lucide-react';
import { researchApi, whatsappApi } from '../services/api';
import { formatDateTime } from '../utils/download';

const WhatsAppPage = () => {
  const [cloudConfigured, setCloudConfigured] = useState(false);
  const [reports, setReports] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);

  // Send Research Summary form
  const [selectedReportId, setSelectedReportId] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('+14155552671');
  const [previewText, setPreviewText] = useState('');
  const [sendingSummary, setSendingSummary] = useState(false);

  // Simulator chat form
  const [simPhone, setSimPhone] = useState('+14155550199');
  const [simInput, setSimInput] = useState('');
  const [simRunning, setSimRunning] = useState(false);

  const loadData = async () => {
    try {
      const [msgRes, histRes] = await Promise.all([
        whatsappApi.getMessages(),
        researchApi.getHistory({ limit: 30 }),
      ]);
      setCloudConfigured(Boolean(msgRes.cloudApiConfigured));
      setMessages(msgRes.messages || []);
      const completed = (histRes.reports || []).filter((r) => r.researchStatus === 'Completed');
      setReports(completed);
      if (completed.length > 0 && !selectedReportId) {
        setSelectedReportId(completed[0]._id);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load WhatsApp workspace');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedReportId) {
      setPreviewText('');
      return;
    }
    whatsappApi
      .previewSummary(selectedReportId)
      .then((d) => setPreviewText(d.preview))
      .catch(() => setPreviewText(''));
  }, [selectedReportId]);

  const handleSendSummary = async (e) => {
    e.preventDefault();
    if (!selectedReportId) {
      toast.error('Please select a completed company report first.');
      return;
    }
    setSendingSummary(true);
    try {
      const res = await whatsappApi.sendSummary({
        phoneNumber,
        reportId: selectedReportId,
        customMessage: previewText,
      });
      toast.success(res.message);
      setMessages((prev) => [...prev, res.record]);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to send summary');
    } finally {
      setSendingSummary(false);
    }
  };

  const handleSimulateIncoming = async (e) => {
    e.preventDefault();
    if (!simInput.trim()) return;
    setSimRunning(true);
    try {
      const res = await whatsappApi.simulateIncoming({
        phoneNumber: simPhone,
        message: simInput,
      });
      toast.success(`Researched "${simInput}" & generated WhatsApp reply`);
      setSimInput('');
      setMessages((prev) => [...prev, res.incomingMsg, res.outgoingMsg]);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Simulator inquiry failed');
    } finally {
      setSimRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-950 tracking-tight">
            WhatsApp Cloud API &amp; Simulator
          </h1>
          <p className="text-sm text-slate-500">
            Deliver meeting briefs or trigger live backend company research from incoming messages.
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold border ${
            cloudConfigured
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-amber-50 text-amber-800 border-amber-200'
          }`}
        >
          <Smartphone className="h-3.5 w-3.5" />
          {cloudConfigured ? 'Meta Cloud API Connected' : 'Simulator Mode (Meta Credentials Unset)'}
        </span>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Left: Send Research Summary */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-navy-950 flex items-center gap-2">
            <Send className="h-4 w-4 text-navy-700" />
            Send Meeting Preparation Brief
          </h2>

          <form onSubmit={handleSendSummary} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Select Completed Report
              </label>
              <select
                value={selectedReportId}
                onChange={(e) => setSelectedReportId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-navy-700"
              >
                {reports.length === 0 && <option value="">No completed reports yet</option>}
                {reports.map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.companyName} ({r.classification?.category || 'Unknown'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Recipient WhatsApp Number (E.164)
              </label>
              <input
                type="text"
                required
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+14155552671"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Summary Preview
              </label>
              <textarea
                rows={9}
                value={previewText}
                onChange={(e) => setPreviewText(e.target.value)}
                placeholder="Select a report to preview the generated WhatsApp summary..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-mono bg-slate-50 focus:outline-none focus:ring-2 focus:ring-navy-700"
              />
            </div>

            <button
              type="submit"
              disabled={sendingSummary || !selectedReportId}
              className="w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-sm py-2.5 px-4 rounded-xl transition"
            >
              {sendingSummary ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  {cloudConfigured ? 'Send via WhatsApp Cloud API' : 'Send via WhatsApp Simulator'}
                </>
              )}
            </button>
          </form>
        </div>

        {/* Right: Interactive WhatsApp Webhook Simulator & Message History */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col h-[620px]">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h2 className="text-base font-bold text-navy-950 flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-emerald-600" />
              WhatsApp Chat &amp; Webhook Simulator
            </h2>
            <span className="text-[11px] text-slate-400">
              Webhook: <code className="text-navy-800">/api/whatsapp/webhook</code>
            </span>
          </div>

          <div className="flex-1 overflow-y-auto py-4 space-y-3 pr-1">
            {loading ? (
              <div className="py-12 flex justify-center text-slate-400">
                <Loader2 className="h-5 w-5 animate-spin" />
              </div>
            ) : messages.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400 space-y-2">
                <Bot className="h-8 w-8 mx-auto opacity-60" />
                <p>
                  No WhatsApp messages yet. Type a company name below (e.g., <strong>Zoho</strong>)
                  to simulate an incoming WhatsApp inquiry and trigger real backend research!
                </p>
              </div>
            ) : (
              messages.map((m) => {
                const isIncoming = m.direction === 'incoming';
                return (
                  <div
                    key={m._id}
                    className={`flex ${isIncoming ? 'justify-start' : 'justify-end'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs space-y-1.5 ${
                        isIncoming
                          ? 'bg-slate-100 text-slate-800 rounded-tl-xs'
                          : 'bg-navy-900 text-white rounded-tr-xs'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 opacity-75 text-[10px]">
                        <span>
                          {isIncoming ? `From ${m.phoneNumber}` : `To ${m.phoneNumber}`} •{' '}
                          {m.mode === 'cloud_api' ? 'Cloud API' : 'Simulator'} ({m.status})
                        </span>
                        <span>{formatDateTime(m.createdAt)}</span>
                      </div>
                      <pre className="whitespace-pre-wrap font-sans leading-relaxed">
                        {m.message}
                      </pre>
                      {m.reportId && (
                        <Link
                          to={`/reports/${typeof m.reportId === 'object' ? m.reportId._id : m.reportId}`}
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold underline ${
                            isIncoming ? 'text-navy-800' : 'text-emerald-300'
                          }`}
                        >
                          Open Full Report <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleSimulateIncoming}
            className="pt-3 border-t border-slate-100 space-y-2"
          >
            <div className="flex gap-2">
              <input
                type="text"
                value={simPhone}
                onChange={(e) => setSimPhone(e.target.value)}
                placeholder="+14155550199"
                className="w-36 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-navy-700"
                title="Simulated sender phone number"
              />
              <input
                type="text"
                value={simInput}
                onChange={(e) => setSimInput(e.target.value)}
                placeholder="Simulate incoming company name (e.g., Freshworks)..."
                className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-700"
              />
              <button
                type="submit"
                disabled={simRunning || !simInput.trim()}
                className="inline-flex items-center gap-1.5 bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white text-xs font-semibold px-4 py-2 rounded-xl transition shrink-0"
              >
                {simRunning ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {simRunning ? 'Researching...' : 'Simulate'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default WhatsAppPage;
