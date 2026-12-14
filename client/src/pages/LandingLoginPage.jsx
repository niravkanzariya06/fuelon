import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  MessageSquare,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const LandingLoginPage = () => {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login({ email, password });
      toast.success('Welcome back to CompanyIQ');
      navigate('/dashboard');
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-navy-950 text-white flex flex-col lg:flex-row">
      {/* Left Hero Panel */}
      <div className="lg:w-7/12 p-8 sm:p-12 lg:p-16 flex flex-col justify-between bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800">
        <div>
          <div className="inline-flex items-center gap-2.5 mb-12">
            <div className="h-10 w-10 rounded-xl bg-white text-navy-950 flex items-center justify-center shadow">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight block leading-none">CompanyIQ</span>
              <span className="text-xs text-navy-300">Autonomous Company Research Agent</span>
            </div>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-tight max-w-xl mb-6">
            Verified Account Intelligence Before Every Sales Call.
          </h1>
          <p className="text-navy-200 text-base sm:text-lg max-w-xl mb-10 leading-relaxed">
            Autonomously research companies from live web sources, classify B2B/B2C models with
            evidence, uncover competitors, and generate citation-guarded meeting briefs.
          </p>

          <div className="grid sm:grid-cols-2 gap-4 max-w-xl">
            <div className="rounded-xl bg-white/5 border border-white/10 p-4">
              <ShieldCheck className="h-5 w-5 text-emerald-400 mb-2" />
              <h3 className="font-semibold text-sm mb-1">Citation &amp; Hallucination Guard</h3>
              <p className="text-xs text-navy-200">
                Every claim links to retrieved sources and is labeled Verified, Inferred, or Not Found.
              </p>
            </div>
            <div className="rounded-xl bg-white/5 border border-white/10 p-4">
              <CheckCircle2 className="h-5 w-5 text-sky-400 mb-2" />
              <h3 className="font-semibold text-sm mb-1">Evidence-Based B2B / B2C</h3>
              <p className="text-xs text-navy-200">
                Detects enterprise vs. consumer signals from pricing, product pages, and integrations.
              </p>
            </div>
            <div className="rounded-xl bg-white/5 border border-white/10 p-4">
              <FileSpreadsheet className="h-5 w-5 text-indigo-300 mb-2" />
              <h3 className="font-semibold text-sm mb-1">5-Company CSV Batching</h3>
              <p className="text-xs text-navy-200">
                Upload target account lists and export PDF, CSV, and JSON reports.
              </p>
            </div>
            <div className="rounded-xl bg-white/5 border border-white/10 p-4">
              <MessageSquare className="h-5 w-5 text-amber-300 mb-2" />
              <h3 className="font-semibold text-sm mb-1">WhatsApp Brief Delivery</h3>
              <p className="text-xs text-navy-200">
                Send meeting talking points or trigger research via Meta Cloud API &amp; simulator.
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs text-navy-400 mt-10">
          CompanyIQ Enterprise Intelligence Platform • Built for Sales, BDR, and Recruiting Teams
        </p>
      </div>

      {/* Right Login Card */}
      <div className="lg:w-5/12 bg-slate-50 text-slate-900 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-sm p-8">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-navy-950">Sign in to your workspace</h2>
            <p className="text-sm text-slate-500 mt-1">
              Access your saved company intelligence reports and research tools.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                Work Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy-700 focus:border-navy-700"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Password
              </label>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy-700 focus:border-navy-700"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white font-semibold text-sm py-2.5 px-4 rounded-xl transition"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign In
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <p className="text-sm text-slate-600 text-center mt-6">
            New to CompanyIQ?{' '}
            <Link to="/register" className="font-semibold text-navy-800 hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default LandingLoginPage;
