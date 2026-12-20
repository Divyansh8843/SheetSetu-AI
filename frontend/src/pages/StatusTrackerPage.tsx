import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Package,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useSheetSetu } from '../lib/mockApi';
import { getRecentCreatedRequest } from '../lib/api';
import { ITEM_LABELS, STATUS_LABELS, UI_COPY } from '../lib/i18n';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { DemoDataBadge, StatusBadge, UrgencyBadge } from '../components/ui/Badge';
import { Timeline } from '../components/ui/Timeline';
import { EmptyState, ErrorState, SkeletonDashboard } from '../components/ui/StateViews';

export function StatusTrackerPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    requests,
    ngos,
    language,
    isLoading,
    error,
    retryLoad,
    refreshFromApi,
    confirmReceived,
    changeRequestQuantity,
    cancelRequest,
  } = useSheetSetu();

  const serverRequest = id ? requests.find((r) => r.id === id) : requests[0];
  const cachedRequest = !serverRequest && id ? getRecentCreatedRequest(id) : null;
  const request = serverRequest ?? cachedRequest;
  const isSyncingFromCache = Boolean(!serverRequest && cachedRequest);

  const [qtyInput, setQtyInput] = useState<string>(request ? String(request.quantity) : '25');
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  useEffect(() => {
    if (!isSyncingFromCache) return;
    let cancelled = false;
    let attempts = 0;

    const timer = window.setInterval(() => {
      attempts += 1;
      void refreshFromApi().catch(() => {
        // Keep retrying up to 3 times
      });
      if (attempts >= 3 && !cancelled) {
        window.clearInterval(timer);
      }
    }, 1000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isSyncingFromCache, id, refreshFromApi]);

  useEffect(() => {
    if (request) {
      setQtyInput(request.quantity === 40 ? '25' : String(request.quantity));
      setConfirmCancelOpen(false);
    }
  }, [request?.id, request?.quantity]);

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <SkeletonDashboard />
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <ErrorState message={error} onRetry={retryLoad} />
      </div>
    );
  }

  if (!request) {
    if (requests.length === 0) {
      return (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
          <EmptyState
            title="No requests yet"
            description="Start a winter relief request via chat to see live matching and delivery tracking."
            action={
              <Link to="/request">
                <Button variant="primary">Create a request</Button>
              </Link>
            }
          />
        </div>
      );
    }

    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
        <EmptyState
          title={`Request "${id ?? ''}" not found`}
          description="This request was not found on the server. It may have been reset, or you can create a new request."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Link to="/request">
                <Button variant="primary">Create a request</Button>
              </Link>
              <Link to={`/status/${requests[0].id}`}>
                <Button variant="outline">View Active Request ({requests[0].id})</Button>
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  const ngo = ngos.find((n) => n.id === request.suggestedNgoId);
  const isFinalized = request.status === 'COMPLETED' || request.status === 'CANCELLED';
  const isReserved = ['APPROVED', 'ASSIGNED', 'IN_TRANSIT'].includes(request.status);

  const handleUpdateQty = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(qtyInput, 10);
    if (Number.isNaN(parsed) || parsed < 1) return;
    setBusyAction('qty');
    try {
      await changeRequestQuantity(request.id, parsed);
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Top Bar with Request Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#2563EB] mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#0B1F3A] tracking-tight font-mono">
              {request.id}
            </h1>
            <StatusBadge status={request.status} language={language} />
            <UrgencyBadge urgency={request.urgency} language={language} />
            {isSyncingFromCache && (
              <span className="text-xs font-medium text-[#2563EB]">Syncing with server...</span>
            )}
          </div>
        </div>

        <div className="w-full sm:w-auto">
          <label htmlFor="switch-request-select" className="block text-xs font-semibold text-slate-600 mb-1">
            Switch Request to Track
          </label>
          <select
            id="switch-request-select"
            value={request.id}
            onChange={(e) => navigate(`/status/${e.target.value}`)}
            className="w-full sm:w-64 min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-300 text-sm font-semibold text-[#0B1F3A]"
          >
            {requests.map((r) => (
              <option key={r.id} value={r.id}>
                {r.id} · {r.quantity} {ITEM_LABELS[language][r.item]} ({STATUS_LABELS[language][r.status]})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Polished Vertical Timeline */}
        <Card padding="lg" className="lg:col-span-7">
          <div className="flex items-center justify-between gap-2 pb-4 mb-5 border-b border-slate-100">
            <h2 className="text-lg font-bold text-[#0B1F3A]">
              {language === 'hi' ? 'लाइव स्थिति टाइमलाइन' : 'Delivery Progress'}
            </h2>
            <span className="text-xs font-medium text-slate-500">
              {UI_COPY[language].aiRule}
            </span>
          </div>

          <Timeline
            currentStatus={request.status}
            events={request.timeline}
            language={language}
          />
        </Card>

        {/* Right: Details + Suggested Centre + Actions */}
        <div className="lg:col-span-5 space-y-5">
          {/* Request Details & Suggested Centre */}
          <Card padding="md" className="space-y-4">
            <h2 className="text-base font-bold text-[#0B1F3A]">Request Summary</h2>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-xs text-slate-500 block">Item & Quantity</span>
                <span className="font-bold text-[#0B1F3A] flex items-center gap-1.5 mt-0.5 tabular-nums">
                  <Package className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                  {request.quantity} {ITEM_LABELS[language][request.item]}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Requester</span>
                <span className="font-semibold text-[#0B1F3A] block mt-0.5">
                  {request.requesterName}
                </span>
              </div>
              <div className="col-span-2">
                <span className="text-xs text-slate-500 block">Drop-off Location</span>
                <span className="font-semibold text-[#0B1F3A] flex items-center gap-1.5 mt-0.5">
                  <MapPin className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                  {request.location}
                </span>
              </div>
            </div>

            {ngo && (
              <div className="p-3.5 rounded-xl bg-[#F2F7FC] border border-blue-100 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB]">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    Suggested Centre
                  </span>
                  <DemoDataBadge language={language} />
                </div>
                <p className="text-sm font-bold text-[#0B1F3A]">{ngo.name}</p>
                <p className="text-xs text-slate-700 leading-relaxed">{request.aiReason}</p>
                {isReserved && (
                  <p className="text-xs font-medium text-amber-800 pt-1 tabular-nums">
                    Currently reserved in NGO inventory: {request.reservedQuantity} units (Available now:{' '}
                    {ngo.inventory[request.item].available})
                  </p>
                )}
              </div>
            )}
          </Card>

          {/* Confirm Received when IN_TRANSIT */}
          {request.status === 'IN_TRANSIT' && (
            <Card padding="md" className="border-emerald-200 bg-emerald-50/40 space-y-3">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h2 className="text-base font-bold text-[#0B1F3A]">
                    Has the delivery arrived?
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Confirm receipt to mark this request Completed and update NGO distributed records.
                  </p>
                </div>
              </div>
              <Button
                variant="primary"
                fullWidth
                loading={busyAction === 'receive'}
                onClick={async () => {
                  setBusyAction('receive');
                  await confirmReceived(request.id);
                  setBusyAction(null);
                }}
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Confirm received</span>
              </Button>
            </Card>
          )}

          {/* Change Quantity & Cancel Request */}
          {!isFinalized && (
            <Card padding="md" className="space-y-5">
              {/* Change Quantity Form */}
              <form onSubmit={handleUpdateQty} className="space-y-3">
                <div>
                  <label
                    htmlFor="change-quantity-input"
                    className="block text-sm font-bold text-[#0B1F3A]"
                  >
                    Change quantity
                  </label>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isReserved
                      ? 'Adjusting quantity (e.g. 40 → 25) immediately updates NGO reserved stock.'
                      : 'Update needed unit count before NGO approval.'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    id="change-quantity-input"
                    type="number"
                    min={1}
                    max={500}
                    value={qtyInput}
                    onChange={(e) => setQtyInput(e.target.value)}
                    className="w-28 min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-mono font-semibold tabular-nums text-[#0B1F3A]"
                  />
                  <Button
                    type="submit"
                    variant="secondary"
                    loading={busyAction === 'qty'}
                    className="flex-1"
                  >
                    Update Quantity
                  </Button>
                </div>
              </form>

              <div className="border-t border-slate-100 pt-4 space-y-3">
                <div className="flex items-start gap-2 text-xs text-slate-600">
                  <ShieldCheck className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    {isReserved
                      ? `Cancelling releases all ${request.reservedQuantity} reserved units back to ${
                          ngo?.name ?? 'the NGO'
                        }'s available stock.`
                      : 'Cancelling removes this request from the matching queue.'}
                  </span>
                </div>

                {!confirmCancelOpen ? (
                  <Button
                    variant="outline"
                    fullWidth
                    onClick={() => setConfirmCancelOpen(true)}
                    className="text-red-700 border-red-200 hover:bg-red-50"
                  >
                    <XCircle className="w-4 h-4" aria-hidden="true" />
                    <span>Cancel Request</span>
                  </Button>
                ) : (
                  <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 space-y-3">
                    <p className="text-xs font-semibold text-red-900 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        Confirm cancellation?{' '}
                        {isReserved
                          ? `${request.reservedQuantity} reserved units will be released immediately.`
                          : 'This action closes the request.'}
                      </span>
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="danger"
                        size="sm"
                        loading={busyAction === 'cancel'}
                        onClick={async () => {
                          setBusyAction('cancel');
                          await cancelRequest(request.id);
                          setBusyAction(null);
                          setConfirmCancelOpen(false);
                        }}
                        className="flex-1"
                      >
                        Yes, Cancel & Release
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setConfirmCancelOpen(false)}
                      >
                        Keep
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
