import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowUpRight,
  Briefcase,
  Building2,
  CheckCircle2,
  FileSpreadsheet,
  History,
  MessageSquare,
  PlusCircle,
  ShoppingBag,
  Users,
} from 'lucide-react';
import { dashboardApi } from '../services/api';
import { ClassificationBadge, StatusBadge } from '../components/ConfidenceBadge';
import { formatDateTime } from '../utils/download';

const PIE_COLORS = ['#0f1c36', '#0ea5e9', '#6366f1', '#94a3b8'];

const DashboardPage = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState({ latestReports: [], recentActivities: [] });

  useEffect(() => {
    let active = true;
    const loadDashboard = async () => {
      try {
        const [statsRes, recentRes] = await Promise.all([
          dashboardApi.getStats(),
          dashboardApi.getRecent(),
        ]);
        if (active) {
          setStats(statsRes.stats);
          setRecent({
            latestReports: recentRes.latestReports || [],
            recentActivities: recentRes.recentActivities || [],
          });
        }
      } catch (err) {
        if (active) {
          toast.error(err?.response?.data?.message || 'Failed to load dashboard metrics');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-64 bg-slate-200 rounded-lg" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[...Array(5)].map((_, idx) => (
            <div key={idx} className="h-28 bg-white border border-slate-200 rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-72 bg-white border border-slate-200 rounded-2xl" />
          <div className="h-72 bg-white border border-slate-200 rounded-2xl" />
        </div>
      </div>
    );
  }

  const statCards = [
    {
      label: 'Total Researched',
      value: stats?.totalCompanies ?? 0,
      icon: Building2,
      accent: 'bg-navy-900 text-white',
    },
    {
      label: 'Completed Reports',
      value: stats?.completedReports ?? 0,
      icon: CheckCircle2,
      accent: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'B2B Companies',
      value: stats?.b2bCount ?? 0,
      icon: Briefcase,
      accent: 'bg-navy-50 text-navy-800',
    },
    {
      label: 'B2C Companies',
      value: stats?.b2cCount ?? 0,
      icon: ShoppingBag,
      accent: 'bg-sky-50 text-sky-700',
    },
    {
      label: 'Both B2B & B2C',
      value: stats?.bothCount ?? 0,
      icon: Users,
      accent: 'bg-indigo-50 text-indigo-700',
    },
  ];

  const nonZeroPie = (stats?.classificationBreakdown || []).filter((d) => d.value > 0);
  const statusEntries = Object.entries(stats?.statusOverview || {});

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-950 tracking-tight">
            Intelligence Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Live account qualification analytics and research activity from MongoDB.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/research/new')}
            className="inline-flex items-center gap-2 bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold px-4 py-2 rounded-xl transition shadow-sm"
          >
            <PlusCircle className="h-4 w-4" />
            Research New Company
          </button>
          <button
            type="button"
            onClick={() => navigate('/batch')}
            className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-sm font-medium px-3.5 py-2 rounded-xl transition"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Upload CSV
          </button>
          <button
            type="button"
            onClick={() => navigate('/history')}
            className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-sm font-medium px-3.5 py-2 rounded-xl transition"
          >
            <History className="h-4 w-4" />
            History
          </button>
          <button
            type="button"
            onClick={() => navigate('/whatsapp')}
            className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-sm font-medium px-3.5 py-2 rounded-xl transition"
          >
            <MessageSquare className="h-4 w-4" />
            WhatsApp
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs hover:shadow-md transition"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-slate-500">{card.label}</span>
                <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${card.accent}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="text-2xl font-bold text-navy-950">{card.value}</p>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-navy-950">
                Weekly Research Activity
              </h2>
              <p className="text-xs text-slate-500">Last 7 days of company research volume</p>
            </div>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats?.weeklyActivity || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip />
                <Bar dataKey="researched" name="Started" fill="#0f1c36" radius={[6, 6, 0, 0]} />
                <Bar dataKey="completed" name="Completed" fill="#3f67ab" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-navy-950">
                Company Classification Split
              </h2>
              <p className="text-xs text-slate-500">B2B, B2C, Both, and Unknown distribution</p>
            </div>
          </div>

          {nonZeroPie.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center text-slate-400">
              <Building2 className="h-8 w-8 mb-2 opacity-60" />
              <p className="text-sm">No classification data yet.</p>
              <Link to="/research/new" className="text-xs font-medium text-navy-700 mt-1 underline">
                Research your first company
              </Link>
            </div>
          ) : (
            <div className="h-64 flex items-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={nonZeroPie}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={88}
                    paddingAngle={3}
                  >
                    {nonZeroPie.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-2 pr-4 shrink-0">
                {(stats?.classificationBreakdown || []).map((item, idx) => (
                  <div key={item.name} className="flex items-center gap-2 text-xs">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                    />
                    <span className="text-slate-600 font-medium">{item.name}:</span>
                    <span className="text-navy-950 font-semibold">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Status Overview + Recent Reports & Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-navy-950">Latest Company Reports</h2>
            <Link
              to="/history"
              className="text-xs font-semibold text-navy-700 hover:text-navy-950 inline-flex items-center gap-1"
            >
              View all <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recent.latestReports.length === 0 ? (
            <div className="py-10 text-center text-slate-400 text-sm">
              No reports generated yet. Click <strong>Research New Company</strong> to get started.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                    <th className="py-2.5 pr-4 font-semibold">Company</th>
                    <th className="py-2.5 px-3 font-semibold">Model</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                    <th className="py-2.5 pl-3 font-semibold text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recent.latestReports.map((report) => (
                    <tr key={report._id} className="hover:bg-slate-50 transition">
                      <td className="py-3 pr-4">
                        <Link
                          to={
                            report.researchStatus === 'Completed' ||
                            report.researchStatus === 'Failed'
                              ? `/reports/${report._id}`
                              : `/research/${report._id}/progress`
                          }
                          className="font-semibold text-navy-950 hover:underline block"
                        >
                          {report.companyName}
                        </Link>
                        <span className="text-xs text-slate-400">{report.website || '—'}</span>
                      </td>
                      <td className="py-3 px-3">
                        <ClassificationBadge category={report.classification?.category} />
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge status={report.researchStatus} />
                      </td>
                      <td className="py-3 pl-3 text-right text-xs text-slate-500">
                        {formatDateTime(report.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-5">
          <div>
            <h2 className="text-base font-semibold text-navy-950 mb-3">Research Status Overview</h2>
            {statusEntries.length === 0 ? (
              <p className="text-xs text-slate-400">No research jobs recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {statusEntries.map(([st, count]) => (
                  <div key={st} className="flex items-center justify-between text-sm">
                    <StatusBadge status={st} />
                    <span className="font-semibold text-navy-950">{count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 pt-4">
            <h3 className="text-sm font-semibold text-navy-950 mb-3 flex items-center gap-1.5">
              <Activity className="h-4 w-4 text-navy-700" />
              Recent Activity
            </h3>
            {recent.recentActivities.length === 0 ? (
              <p className="text-xs text-slate-400">No recent activity.</p>
            ) : (
              <ul className="space-y-3">
                {recent.recentActivities.slice(0, 5).map((act) => (
                  <li key={act.id} className="text-xs flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium text-slate-800">{act.companyName}</p>
                      <p className="text-slate-400">
                        {act.status} • {act.classification}
                      </p>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {new Date(act.timestamp).toLocaleDateString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
