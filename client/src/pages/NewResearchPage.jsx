import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Globe, Loader2, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { researchApi } from '../services/api';

const NewResearchPage = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    companyName: '',
    website: '',
    industry: '',
    additionalInstructions: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.companyName.trim()) {
      toast.error('Please enter a company name.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await researchApi.startSingle(form);
      toast.success(`Autonomous research started for ${form.companyName}`);
      navigate(`/research/${data.report._id}/progress`);
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Failed to launch research');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-950 tracking-tight">
          New Company Research
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Launch the autonomous AI research agent to discover sources, classify B2B/B2C, analyze
          competitors, and prepare meeting strategy.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-5"
      >
        <div>
          <label htmlFor="companyName" className="block text-sm font-semibold text-navy-950 mb-1.5">
            Company Name <span className="text-rose-500">*</span>
          </label>
          <input
            id="companyName"
            name="companyName"
            type="text"
            required
            value={form.companyName}
            onChange={handleChange}
            placeholder="e.g., Zoho, Freshworks, Stripe"
            className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy-700"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="website" className="block text-sm font-medium text-slate-700 mb-1.5">
              Website URL (Optional)
            </label>
            <div className="relative">
              <Globe className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                id="website"
                name="website"
                type="text"
                value={form.website}
                onChange={handleChange}
                placeholder="https://www.zoho.com"
                className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy-700"
              />
            </div>
          </div>

          <div>
            <label htmlFor="industry" className="block text-sm font-medium text-slate-700 mb-1.5">
              Industry (Optional)
            </label>
            <input
              id="industry"
              name="industry"
              type="text"
              value={form.industry}
              onChange={handleChange}
              placeholder="e.g., Enterprise SaaS, Fintech"
              className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy-700"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="additionalInstructions"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            Additional Research Instructions (Optional)
          </label>
          <textarea
            id="additionalInstructions"
            name="additionalInstructions"
            rows={3}
            value={form.additionalInstructions}
            onChange={handleChange}
            placeholder="Focus on enterprise pricing tiers, recent EMEA expansion, or integration ecosystem..."
            className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy-700"
          />
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-navy-800 shrink-0 mt-0.5" />
          <div className="text-xs text-slate-600 space-y-1">
            <p className="font-semibold text-navy-950">Hallucination Guard Active</p>
            <p>
              All extracted facts are verified against retrieved sources and tagged as{' '}
              <strong>Verified</strong>, <strong>Inferred</strong>, or <strong>Not Found</strong>.
              Missing decision-makers or financials are never fabricated.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white font-semibold text-sm px-5 py-2.5 rounded-xl transition shadow-sm"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Initializing Agent...
              </>
            ) : (
              <>
                <Search className="h-4 w-4" />
                Start Autonomous Research
              </>
            )}
          </button>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center gap-3 text-xs text-slate-600">
        <Sparkles className="h-4 w-4 text-navy-700 shrink-0" />
        <span>
          Need to research multiple accounts at once? Use{' '}
          <button
            type="button"
            onClick={() => navigate('/batch')}
            className="font-semibold text-navy-800 underline"
          >
            Batch CSV Research
          </button>{' '}
          for up to 5 companies.
        </span>
      </div>
    </div>
  );
};

export default NewResearchPage;
