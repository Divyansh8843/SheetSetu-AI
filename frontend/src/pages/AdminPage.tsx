import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSheetSetu } from '../lib/mockApi';
import { ITEM_LABELS, STATUS_LABELS, UI_COPY } from '../lib/i18n';
import type { RequestStatus } from '../lib/types';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Badge, DemoDataBadge, StatusBadge, UrgencyBadge } from '../components/ui/Badge';
import { StatCard } from '../components/ui/StatCard';
import { EmptyState, ErrorState, SkeletonDashboard } from '../components/ui/StateViews';

const ALL_STATUSES: RequestStatus[] = [
  'SUBMITTED',
  'MATCHED',
  'APPROVED',
  'ASSIGNED',
  'IN_TRANSIT',
  'COMPLETED',
  'CANCELLED',
];

const STATUS_BAR_COLOR: Record<RequestStatus, string> = {
  SUBMITTED: '#F59E0B',
  MATCHED: '#D97706',
  APPROVED: '#2563EB',
  ASSIGNED: '#1D4ED8',
  IN_TRANSIT: '#0EA5E9',
  COMPLETED: '#16A34A',
  CANCELLED: '#DC2626',
};

export function AdminPage() {
  const { requests, ngos, language, isLoading, error, retryLoad, setRole } = useSheetSetu();
  const [statusFilter, setStatusFilter] = useState<'ALL' | RequestStatus>('ALL');

  useEffect(() => {
    setRole('admin');
  }, [setRole]);

  const shortages = useMemo(() => {
    return requests
      .filter((r) => r.status === 'SUBMITTED' || r.status === 'MATCHED')
      .map((r) => {
        const ngo = ngos.find((n) => n.id === r.suggestedNgoId);
        const available = ngo ? ngo.inventory[r.item].available : 0;
        const deficit = Math.max(0, r.quantity - available);
        return { request: r, ngo, available, deficit };
      })
      .filter((item) => item.deficit > 0);
  }, [requests, ngos]);

  const totalShortageUnits = useMemo(
    () => shortages.reduce((sum, s) => sum + s.deficit, 0),
    [shortages]
  );

  const activeCount = useMemo(
    () =>
      requests.filter((r) => ['APPROVED', 'ASSIGNED', 'IN_TRANSIT'].includes(r.status)).length,
    [requests]
  );

  const completedCount = useMemo(
    () => requests.filter((r) => r.status === 'COMPLETED').length,
    [requests]
  );

  const chartData = useMemo(() => {
    return ALL_STATUSES.map((status) => ({
      status,
      label: STATUS_LABELS[language][status],
      count: requests.filter((r) => r.status === status).length,
      color: STATUS_BAR_COLOR[status],
    }));
  }, [requests, language]);

  const visibleRequests = useMemo(
    () =>
      statusFilter === 'ALL'
        ? requests
        : requests.filter((r) => r.status === statusFilter),
    [requests, statusFilter]
  );

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <SkeletonDashboard />
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <ErrorState message={error} onRetry={retryLoad} />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#0B1F3A] tracking-tight">
              {language === 'hi' ? 'प्रशासन और संकट अवलोकन' : 'Admin Coordination Console'}
            </h1>
            <DemoDataBadge language={language} />
          </div>
          <p className="mt-1 text-sm text-slate-600 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
            <span>{UI_COPY[language].aiRule}</span>
          </p>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Requests"
          value={requests.length}
          sublabel="Across Gwalior pilot"
          tone="navy"
          icon={<ClipboardList className="w-5 h-5" />}
        />
        <StatCard
          label="Active Dispatches"
          value={activeCount}
          sublabel="Approved, assigned, or in transit"
          tone="blue"
          icon={<Truck className="w-5 h-5" />}
        />
        <StatCard
          label="Completed"
          value={completedCount}
          sublabel="Confirmed delivered"
          tone="green"
          icon={<CheckCircle2 className="w-5 h-5" />}
        />
        <StatCard
          label="Unmet Shortage Units"
          value={totalShortageUnits}
          sublabel={`${shortages.length} request${shortages.length === 1 ? '' : 's'} short on stock`}
          tone="amber"
          icon={<AlertTriangle className="w-5 h-5" />}
        />
      </div>

      {/* Chart + Unmet Needs Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Bar Chart by Status */}
        <Card padding="md" className="lg:col-span-7 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#2563EB]" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[#0B1F3A]">Requests by Status</h2>
            </div>
            <span className="text-xs text-slate-500">Live state</span>
          </div>

          <div className="w-full h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#475569', fontSize: 11 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                  height={48}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#475569', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F1F5F9' }}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 8px 24px rgba(11,31,58,0.08)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={42}>
                  {chartData.map((entry) => (
                    <Cell key={entry.status} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Unmet Needs List */}
        <Card padding="md" className="lg:col-span-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-lg font-bold text-[#0B1F3A]">Unmet Needs (Shortages)</h2>
            <Badge tone={shortages.length > 0 ? 'amber' : 'green'}>
              {shortages.length} {shortages.length === 1 ? 'shortage' : 'shortages'}
            </Badge>
          </div>

          {shortages.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mb-2" aria-hidden="true" />
              <p className="text-sm font-semibold text-[#0B1F3A]">All needs covered</p>
              <p className="text-xs text-slate-500 mt-1">
                No active stock deficits detected across partner NGOs.
              </p>
            </div>
          ) : (
            <div className="space-y-3 flex-1">
              {shortages.map(({ request, ngo, available, deficit }) => (
                <div
                  key={request.id}
                  className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/90 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      to={`/status/${request.id}`}
                      className="font-mono text-xs font-bold text-[#2563EB] hover:underline"
                    >
                      {request.id}
                    </Link>
                    <UrgencyBadge urgency={request.urgency} language={language} />
                  </div>
                  <p className="text-sm font-bold text-[#0B1F3A] tabular-nums">
                    Needs {request.quantity} {ITEM_LABELS[language][request.item]} · {request.location}
                  </p>
                  <p className="text-xs text-amber-900 font-medium tabular-nums">
                    {ngo?.name ?? 'No partner NGO'} has {available} available —{' '}
                    <span className="font-bold">short by {deficit} units</span>
                  </p>
                  <div className="flex items-center justify-between pt-1">
                    <DemoDataBadge language={language} />
                    <Link
                      to="/ngo"
                      className="text-xs font-semibold text-[#2563EB] hover:underline"
                    >
                      Adjust stock in NGO Hub →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* All Requests Ledger */}
      <section aria-labelledby="all-requests-heading">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h2 id="all-requests-heading" className="text-lg sm:text-xl font-bold text-[#0B1F3A]">
            All Requests ({visibleRequests.length})
          </h2>

          <div>
            <label htmlFor="admin-status-filter" className="sr-only">
              Filter requests by status
            </label>
            <select
              id="admin-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | RequestStatus)}
              className="min-h-[42px] px-3.5 rounded-xl bg-white border border-slate-300 text-xs sm:text-sm font-semibold text-[#0B1F3A]"
            >
              <option value="ALL">All Statuses ({requests.length})</option>
              {ALL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {STATUS_LABELS[language][st]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {visibleRequests.length === 0 ? (
          <EmptyState
            title={requests.length === 0 ? 'No requests yet' : 'No requests in this status'}
            description={
              requests.length === 0
                ? 'Start a winter relief request via chat to see coordination metrics here.'
                : 'Select All Statuses to view the complete request queue.'
            }
            action={
              requests.length === 0 ? (
                <Link to="/request">
                  <Button variant="primary">Create a request</Button>
                </Link>
              ) : (
                <Button variant="outline" onClick={() => setStatusFilter('ALL')}>
                  Reset Filter
                </Button>
              )
            }
          />
        ) : (
          <Card padding="none" className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FBFF] text-xs font-semibold text-slate-600">
                    <th className="py-3.5 px-4 sm:px-5">ID</th>
                    <th className="py-3.5 px-4">Need</th>
                    <th className="py-3.5 px-4">Location</th>
                    <th className="py-3.5 px-4 hidden md:table-cell">Suggested NGO</th>
                    <th className="py-3.5 px-4">Urgency</th>
                    <th className="py-3.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {visibleRequests.map((req) => {
                    const ngo = ngos.find((n) => n.id === req.suggestedNgoId);
                    return (
                      <tr key={req.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4 sm:px-5 font-mono text-xs font-bold">
                          <Link
                            to={`/status/${req.id}`}
                            className="text-[#2563EB] hover:underline"
                          >
                            {req.id}
                          </Link>
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-[#0B1F3A] tabular-nums whitespace-nowrap">
                          {req.quantity} {ITEM_LABELS[language][req.item]}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700">{req.location}</td>
                        <td className="py-3.5 px-4 hidden md:table-cell text-slate-700">
                          {ngo ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <span>{ngo.name}</span>
                              <DemoDataBadge language={language} />
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <UrgencyBadge urgency={req.urgency} language={language} />
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={req.status} language={language} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </section>
    </div>
  );
}
