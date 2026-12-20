import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Archive,
  Check,
  CheckCircle2,
  Edit2,
  MapPin,
  Package,
  ShieldCheck,
  Sparkles,
  Truck,
  X,
} from 'lucide-react';
import { useSheetSetu } from '../lib/mockApi';
import { ITEM_LABELS, UI_COPY } from '../lib/i18n';
import type { ItemType } from '../lib/types';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Badge, DemoDataBadge, StatusBadge, UrgencyBadge } from '../components/ui/Badge';
import { StatCard } from '../components/ui/StatCard';
import { EmptyState, ErrorState, SkeletonDashboard } from '../components/ui/StateViews';

const ITEM_KEYS: ItemType[] = ['blankets', 'jackets', 'sweaters', 'winter_kits'];

export function NgoDashboardPage() {
  const {
    ngos,
    requests,
    language,
    isLoading,
    error,
    retryLoad,
    approveRequest,
    declineRequest,
    updateNgoStock,
    setRole,
  } = useSheetSetu();

  const [selectedNgoId, setSelectedNgoId] = useState<string>('all');
  const [requestFilter, setRequestFilter] = useState<'pending' | 'approved' | 'all'>('pending');
  const [editingCell, setEditingCell] = useState<{
    ngoId: string;
    item: ItemType;
    value: string;
  } | null>(null);
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});
  const setRequestBusy = (requestId: string, busy: boolean) => {
    setBusyIds((prev) => {
      if (busy) return { ...prev, [requestId]: true };
      const next = { ...prev };
      delete next[requestId];
      return next;
    });
  };

  useEffect(() => {
    setRole('ngo');
  }, [setRole]);

  const visibleNgos = useMemo(
    () => (selectedNgoId === 'all' ? ngos : ngos.filter((n) => n.id === selectedNgoId)),
    [ngos, selectedNgoId]
  );

  const stats = useMemo(() => {
    return visibleNgos.reduce(
      (acc, ngo) => {
        for (const key of ITEM_KEYS) {
          acc.available += ngo.inventory[key].available;
          acc.reserved += ngo.inventory[key].reserved;
          acc.distributed += ngo.inventory[key].distributed;
        }
        return acc;
      },
      { available: 0, reserved: 0, distributed: 0 }
    );
  }, [visibleNgos]);

  const pendingStockDemand = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const r of requests) {
      if ((r.status === 'SUBMITTED' || r.status === 'MATCHED') && r.suggestedNgoId) {
        const key = `${r.suggestedNgoId}:${r.item}`;
        totals[key] = (totals[key] ?? 0) + r.quantity;
      }
    }
    return totals;
  }, [requests]);

  const duplicateRequestIds = useMemo(() => {
    const dupIds = new Set<string>();
    const openReqs = requests.filter(
      (r) => r.status !== 'COMPLETED' && r.status !== 'CANCELLED'
    );
    const TEN_MINUTES_MS = 10 * 60 * 1000;
    for (let i = 0; i < openReqs.length; i++) {
      for (let j = i + 1; j < openReqs.length; j++) {
        const a = openReqs[i];
        const b = openReqs[j];
        if (
          a.item === b.item &&
          a.quantity === b.quantity &&
          a.location.trim().toLowerCase() === b.location.trim().toLowerCase()
        ) {
          const tA = Date.parse(a.createdAt);
          const tB = Date.parse(b.createdAt);
          if (!Number.isNaN(tA) && !Number.isNaN(tB) && Math.abs(tA - tB) <= TEN_MINUTES_MS) {
            dupIds.add(a.id);
            dupIds.add(b.id);
          }
        }
      }
    }
    return dupIds;
  }, [requests]);

  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      if (selectedNgoId !== 'all' && r.suggestedNgoId !== selectedNgoId) return false;
      if (requestFilter === 'pending') {
        return r.status === 'SUBMITTED' || r.status === 'MATCHED';
      }
      if (requestFilter === 'approved') {
        return ['APPROVED', 'ASSIGNED', 'IN_TRANSIT', 'COMPLETED'].includes(r.status);
      }
      return true;
    });
  }, [requests, selectedNgoId, requestFilter]);

  const handleSaveStock = async () => {
    if (!editingCell) return;
    const num = Number(editingCell.value);
    if (!Number.isNaN(num)) {
      await updateNgoStock(editingCell.ngoId, editingCell.item, num);
    }
    setEditingCell(null);
  };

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
      {/* Header + NGO Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#0B1F3A] tracking-tight">
              {language === 'hi' ? 'एनजीओ इन्वेंट्री और स्वीकृति हब' : 'NGO Relief Hub'}
            </h1>
            <DemoDataBadge language={language} />
          </div>
          <p className="mt-1 text-sm text-slate-600 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
            <span>{UI_COPY[language].aiRule}</span>
          </p>
        </div>

        <div className="w-full md:w-auto">
          <label htmlFor="ngo-filter-select" className="block text-xs font-semibold text-slate-600 mb-1">
            Filter by Organisation
          </label>
          <select
            id="ngo-filter-select"
            value={selectedNgoId}
            onChange={(e) => setSelectedNgoId(e.target.value)}
            className="w-full md:w-64 min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-300 text-sm font-semibold text-[#0B1F3A]"
          >
            <option value="all">All Partner NGOs ({ngos.length})</option>
            {ngos.map((ngo) => (
              <option key={ngo.id} value={ngo.id}>
                {ngo.name} ({ngo.distanceKm} km)
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Top Animated Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label={language === 'hi' ? 'उपलब्ध स्टॉक' : 'Available Stock'}
          value={stats.available}
          sublabel="Ready for immediate allocation"
          tone="blue"
          icon={<Package className="w-5 h-5" />}
        />
        <StatCard
          label={language === 'hi' ? 'आरक्षित स्टॉक' : 'Reserved'}
          value={stats.reserved}
          sublabel="Approved & awaiting or in delivery"
          tone="amber"
          icon={<Archive className="w-5 h-5" />}
        />
        <StatCard
          label={language === 'hi' ? 'वितरित' : 'Distributed'}
          value={stats.distributed}
          sublabel="Delivered to winter shelters"
          tone="green"
          icon={<Truck className="w-5 h-5" />}
        />
      </div>

      {/* Inventory Table with Progress Bars & Inline Edit */}
      <section aria-labelledby="inventory-heading">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 id="inventory-heading" className="text-lg sm:text-xl font-bold text-[#0B1F3A]">
            {language === 'hi' ? 'लाइव इन्वेंट्री' : 'Live Stock Inventory'}
          </h2>
          <span className="text-xs text-slate-500">
            Click Edit on any row to adjust available count
          </span>
        </div>

        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FBFF] text-xs font-semibold text-slate-600">
                  <th className="py-3.5 px-4 sm:px-5">Organisation</th>
                  <th className="py-3.5 px-4">Item</th>
                  <th className="py-3.5 px-4 text-right">Available</th>
                  <th className="py-3.5 px-4 text-right">Reserved</th>
                  <th className="py-3.5 px-4 text-right hidden sm:table-cell">Distributed</th>
                  <th className="py-3.5 px-4 hidden md:table-cell w-44">Stock Level</th>
                  <th className="py-3.5 px-4 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {visibleNgos.map((ngo) =>
                  ITEM_KEYS.map((itemKey) => {
                    const entry = ngo.inventory[itemKey];
                    const isEditing =
                      editingCell?.ngoId === ngo.id && editingCell?.item === itemKey;
                    const pct = Math.min(
                      100,
                      Math.round((entry.available / Math.max(1, entry.capacity)) * 100)
                    );
                    const barColor =
                      entry.available === 0
                        ? 'bg-red-500'
                        : entry.available < 25
                        ? 'bg-amber-500'
                        : 'bg-[#2563EB]';

                    return (
                      <tr
                        key={`${ngo.id}-${itemKey}`}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="py-3.5 px-4 sm:px-5">
                          <div className="font-semibold text-[#0B1F3A]">{ngo.name}</div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span>{ngo.area}</span>
                            <DemoDataBadge language={language} />
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-medium text-[#0B1F3A] whitespace-nowrap">
                          {ITEM_LABELS[language][itemKey]}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-[#0B1F3A]">
                          {isEditing ? (
                            <label className="inline-flex items-center justify-end gap-1">
                              <span className="sr-only">
                                Edit available {ITEM_LABELS[language][itemKey]} for {ngo.name}
                              </span>
                              <input
                                type="number"
                                min={0}
                                max={2000}
                                value={editingCell.value}
                                onChange={(e) =>
                                  setEditingCell({ ...editingCell, value: e.target.value })
                                }
                                className="w-20 min-h-[38px] px-2 text-right rounded-lg border border-[#2563EB] bg-white text-sm font-mono tabular-nums"
                              />
                            </label>
                          ) : (
                            <span className={entry.available === 0 ? 'text-red-600' : ''}>
                              {entry.available}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-amber-700 font-medium">
                          {entry.reserved}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-700 hidden sm:table-cell">
                          {entry.distributed}
                        </td>
                        <td className="py-3.5 px-4 hidden md:table-cell">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="text-xs font-mono tabular-nums text-slate-500 w-9 text-right">
                              {pct}%
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={handleSaveStock}
                                aria-label="Save stock update"
                                className="min-w-[36px] min-h-[36px] rounded-lg bg-emerald-600 text-white flex items-center justify-center hover:bg-emerald-700 cursor-pointer"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingCell(null)}
                                aria-label="Cancel stock edit"
                                className="min-w-[36px] min-h-[36px] rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center hover:bg-slate-200 cursor-pointer"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setEditingCell({
                                  ngoId: ngo.id,
                                  item: itemKey,
                                  value: String(entry.available),
                                })
                              }
                              aria-label={`Edit ${ITEM_LABELS[language][itemKey]} stock for ${ngo.name}`}
                              className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-[#2563EB] hover:bg-blue-50 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      {/* Incoming Requests List */}
      <section aria-labelledby="incoming-requests-heading">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h2 id="incoming-requests-heading" className="text-lg sm:text-xl font-bold text-[#0B1F3A]">
            {language === 'hi' ? 'आने वाले राहत अनुरोध' : 'Incoming Relief Requests'}
          </h2>

          {/* Filter Tabs */}
          <div
            role="tablist"
            aria-label="Filter incoming requests"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-slate-200"
          >
            {(
              [
                { id: 'pending', label: 'Needs Review' },
                { id: 'approved', label: 'Approved' },
                { id: 'all', label: 'All' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={requestFilter === tab.id}
                onClick={() => setRequestFilter(tab.id)}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  requestFilter === tab.id
                    ? 'bg-[#0B1F3A] text-white'
                    : 'text-slate-600 hover:text-[#0B1F3A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredRequests.length === 0 ? (
          <EmptyState
            title={requests.length === 0 ? 'No requests yet' : 'All caught up!'}
            description={
              requests.length === 0
                ? 'Start a winter relief request via chat to see incoming matches here.'
                : 'There are no requests matching this filter right now.'
            }
            action={
              requests.length === 0 ? (
                <Link to="/request">
                  <Button variant="primary">Create a request</Button>
                </Link>
              ) : requestFilter !== 'all' ? (
                <Button variant="outline" onClick={() => setRequestFilter('all')}>
                  Show All Requests
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredRequests.map((req) => {
              const ngo = ngos.find((n) => n.id === req.suggestedNgoId);
              const available = ngo ? ngo.inventory[req.item].available : 0;
              const isPendingReview = req.status === 'SUBMITTED' || req.status === 'MATCHED';
              const hasShortage = isPendingReview && available < req.quantity;
              const combinedPendingDemand =
                isPendingReview && ngo
                  ? pendingStockDemand[`${ngo.id}:${req.item}`] ?? req.quantity
                  : 0;
              const hasPendingCompetition =
                isPendingReview && Boolean(ngo) && combinedPendingDemand > available;
              const isPossibleDuplicate = duplicateRequestIds.has(req.id);

              return (
                <Card key={req.id} padding="md" className="flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    {/* Top Metadata */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/status/${req.id}`}
                          className="font-mono text-xs font-bold text-[#2563EB] hover:underline"
                        >
                          {req.id}
                        </Link>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="text-xs text-slate-500">{req.requesterName}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {isPossibleDuplicate && (
                          <Badge tone="amber" icon={<AlertTriangle className="w-3.5 h-3.5" />}>
                            Possible duplicate
                          </Badge>
                        )}
                        <UrgencyBadge urgency={req.urgency} language={language} />
                        <StatusBadge status={req.status} language={language} />
                      </div>
                    </div>

                    {/* Item & Drop-off */}
                    <div>
                      <h3 className="text-lg font-bold text-[#0B1F3A] tabular-nums">
                        {req.quantity} {ITEM_LABELS[language][req.item]}
                      </h3>
                      <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                        <MapPin className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                        <span>{req.location}</span>
                      </p>
                    </div>

                    {/* Suggested Because + Shortage Alert */}
                    <div className="p-3.5 rounded-xl bg-[#F2F7FC] border border-blue-100 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B1F3A]">
                          <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                          <span>{ngo?.name ?? (req.suggestedNgoId ? 'Partner NGO' : 'No NGO available')}</span>
                        </span>
                        <DemoDataBadge language={language} />
                      </div>
                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                        <strong className="font-semibold text-[#0B1F3A]">Suggested because: </strong>
                        {req.aiReason}
                      </p>

                      {(hasShortage || hasPendingCompetition) && (
                        <div className="pt-1 flex flex-wrap items-center gap-2">
                          {hasShortage && (
                            <Badge tone="amber" icon={<AlertTriangle className="w-3.5 h-3.5" />}>
                              Shortage: only {available} of {req.quantity} available
                            </Badge>
                          )}
                          {hasPendingCompetition && (
                            <span className="text-xs font-medium text-amber-800">
                              Other pending requests also need this stock
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Action Footer */}
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
                    <Link
                      to={`/status/${req.id}`}
                      className="text-xs font-semibold text-slate-600 hover:text-[#2563EB] underline underline-offset-2"
                    >
                      View full timeline
                    </Link>

                    {isPendingReview && (
                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={Boolean(busyIds[req.id])}
                          loading={Boolean(busyIds[req.id])}
                          onClick={async () => {
                            setRequestBusy(req.id, true);
                            try {
                              await declineRequest(req.id);
                            } finally {
                              setRequestBusy(req.id, false);
                            }
                          }}
                          className="flex-1 sm:flex-initial text-red-700 border-red-200 hover:bg-red-50"
                        >
                          <X className="w-4 h-4" aria-hidden="true" />
                          <span>Decline</span>
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={Boolean(busyIds[req.id]) || !ngo}
                          loading={Boolean(busyIds[req.id])}
                          onClick={async () => {
                            setRequestBusy(req.id, true);
                            try {
                              await approveRequest(req.id);
                            } finally {
                              setRequestBusy(req.id, false);
                            }
                          }}
                          className="flex-1 sm:flex-initial"
                        >
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          <span>{hasShortage ? `Approve (${available})` : 'Approve'}</span>
                        </Button>
                      </div>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
