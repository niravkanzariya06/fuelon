import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { CheckCircle2, Database, Loader2, Save, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authApi, dashboardApi } from '../services/api';

const SettingsPage = () => {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({
    name: user?.name || '',
    company: user?.company || '',
    role: user?.role || '',
    whatsappOptIn: user?.whatsappOptIn ?? true,
  });
  const [saving, setSaving] = useState(false);
  const [integrations, setIntegrations] = useState(null);

  useEffect(() => {
    dashboardApi
      .getIntegrations()
      .then((d) => setIntegrations(d.integrations))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const data = await authApi.updateProfile(form);
      setUser(data.user);
      toast.success('Profile settings saved');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update settings');
    } finally {
      setSaving(false);
    }
  };

  const diagRows = [
    {
      label: 'MongoDB Persistence',
      active: integrations?.mongodb,
      activeText: 'Connected',
      inactiveText: 'Disconnected',
    },
    {
      label: 'Live Web Search (Tavily / SerpAPI)',
      active: integrations?.liveSearch,
      activeText: 'Configured (Live Search Active)',
      inactiveText: 'Demo Fallback (Set TAVILY_API_KEY or SERPAPI_API_KEY in server/.env)',
    },
    {
      label: 'OpenAI Structured Analysis',
      active: integrations?.openai,
      activeText: 'Configured (AI Synthesis Active)',
      inactiveText: 'Demo Fallback (Set OPENAI_API_KEY in server/.env)',
    },
    {
      label: 'Meta WhatsApp Cloud API',
      active: integrations?.whatsappCloud,
      activeText: 'Configured (Live Delivery)',
      inactiveText: 'Simulator Mode (Set WHATSAPP_ACCESS_TOKEN & PHONE_NUMBER_ID)',
    },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-950 tracking-tight">Workspace Settings</h1>
        <p className="text-sm text-slate-500">
          Manage your profile preferences and inspect backend integration status.
        </p>
      </div>

      {/* Profile Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4"
      >
        <h2 className="text-base font-bold text-navy-950">Account Profile</h2>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy-700"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
            <input
              type="email"
              disabled
              value={user?.email || ''}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Company</label>
            <input
              type="text"
              value={form.company}
              onChange={(e) => setForm((p) => ({ ...p, company: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy-700"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Role</label>
            <input
              type="text"
              value={form.role}
              onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy-700"
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm text-slate-700 pt-1">
          <input
            type="checkbox"
            checked={form.whatsappOptIn}
            onChange={(e) => setForm((p) => ({ ...p, whatsappOptIn: e.target.checked }))}
            className="rounded border-slate-300 text-navy-900 focus:ring-navy-700"
          />
          Allow sending research briefs via WhatsApp integration (opt-in)
        </label>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold px-4 py-2 rounded-xl transition"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Changes
          </button>
        </div>
      </form>

      {/* Integration Status */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-navy-700" />
          <h2 className="text-base font-bold text-navy-950">Backend Integration Diagnostics</h2>
        </div>
        <p className="text-xs text-slate-500">
          API credentials are stored securely on the backend and never exposed to the browser.
        </p>

        <div className="divide-y divide-slate-100">
          {diagRows.map((row) => (
            <div key={row.label} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-sm font-medium text-navy-950">{row.label}</span>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${
                  row.active
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}
              >
                {row.active ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <ShieldAlert className="h-3.5 w-3.5" />
                )}
                {row.active ? row.activeText : row.inactiveText}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
