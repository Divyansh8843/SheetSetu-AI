import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  MapPin,
  Navigation,
  PackageCheck,
  Truck,
  Users,
  Zap,
} from 'lucide-react';
import { useSheetSetu } from '../lib/mockApi';
import { ITEM_LABELS } from '../lib/i18n';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Badge, DemoDataBadge, StatusBadge, UrgencyBadge } from '../components/ui/Badge';
import { EmptyState, ErrorState, SkeletonDashboard } from '../components/ui/StateViews';

const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

export function VolunteerBoardPage() {
  const {
    ngos,
    requests,
    language,
    isLoading,
    error,
    retryLoad,
    claimTask,
    simulateRaceClaim,
    markPickedUp,
    markDelivered,
    setRole,
  } = useSheetSetu();

  const [busyTaskIds, setBusyTaskIds] = useState<Record<string, boolean>>({});
  const setTaskBusy = (taskId: string, busy: boolean) => {
    setBusyTaskIds((prev) => {
      if (busy) return { ...prev, [taskId]: true };
      const next = { ...prev };
      delete next[taskId];
      return next;
    });
  };
  const [raceRunning, setRaceRunning] = useState(false);

  useEffect(() => {
    setRole('volunteer');
  }, [setRole]);

  const availableTasks = useMemo(
    () =>
      requests.filter(
        (r) =>
          r.status === 'APPROVED' ||
          (r.status === 'ASSIGNED' && r.volunteerName && r.volunteerName !== 'You (Volunteer)')
      ),
    [requests]
  );

  const openClaimableTasks = useMemo(
    () => requests.filter((r) => r.status === 'APPROVED'),
    [requests]
  );

  const myTasks = useMemo(
    () =>
      requests.filter(
        (r) =>
          r.volunteerName === 'You (Volunteer)' &&
          (r.status === 'ASSIGNED' || r.status === 'IN_TRANSIT')
      ),
    [requests]
  );

  const handleSimulateRace = async () => {
    const firstOpen = openClaimableTasks[0];
    if (!firstOpen) {
      await simulateRaceClaim('none');
      return;
    }
    setRaceRunning(true);
    await simulateRaceClaim(firstOpen.id);
    window.setTimeout(() => setRaceRunning(false), 350);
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
      {/* Header + Race Simulation Demo Action */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0B1F3A] tracking-tight">
            {language === 'hi' ? 'स्वयंसेवक डिलीवरी बोर्ड' : 'Volunteer Delivery Board'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Claim approved pickups near you and update delivery status as you travel.
          </p>
        </div>

        {USE_MOCK && (
          <Button
            variant="amber"
            loading={raceRunning}
            onClick={handleSimulateRace}
            disabled={openClaimableTasks.length === 0}
          >
            <Zap className="w-4 h-4" aria-hidden="true" />
            <span>Simulate two volunteers claiming at once</span>
          </Button>
        )}
      </div>

      {/* My Tasks Section */}
      <section aria-labelledby="my-tasks-heading">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h2 id="my-tasks-heading" className="text-lg sm:text-xl font-bold text-[#0B1F3A]">
            {language === 'hi' ? 'मेरे कार्य' : 'My Tasks'} ({myTasks.length})
          </h2>
        </div>

        {myTasks.length === 0 ? (
          <EmptyState
            title="No active deliveries claimed"
            description="Claim an open pickup task below to begin delivering warmth to a shelter."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myTasks.map((task) => {
              const ngo = ngos.find((n) => n.id === task.suggestedNgoId);
              return (
                <Card key={task.id} padding="md" className="border-blue-200 bg-white flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        to={`/status/${task.id}`}
                        className="font-mono text-xs font-bold text-[#2563EB] hover:underline"
                      >
                        {task.id}
                      </Link>
                      <div className="flex items-center gap-2">
                        <UrgencyBadge urgency={task.urgency} language={language} />
                        <StatusBadge status={task.status} language={language} />
                      </div>
                    </div>

                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="text-lg font-bold text-[#0B1F3A] tabular-nums">
                        {task.reservedQuantity || task.quantity} {ITEM_LABELS[language][task.item]}
                      </h3>
                      <span className="text-xs font-mono font-semibold text-slate-500 tabular-nums">
                        {task.distanceKm} km
                      </span>
                    </div>

                    <div className="space-y-2 text-sm">
                      <div className="flex items-start gap-2">
                        <PackageCheck className="w-4 h-4 text-[#2563EB] mt-0.5 shrink-0" aria-hidden="true" />
                        <div>
                          <span className="text-xs text-slate-500 block">Pickup from</span>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[#0B1F3A]">{ngo?.name}</span>
                            <DemoDataBadge language={language} />
                          </div>
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" aria-hidden="true" />
                        <div>
                          <span className="text-xs text-slate-500 block">Drop-off at</span>
                          <span className="font-semibold text-[#0B1F3A]">{task.location}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
                    <Link
                      to={`/status/${task.id}`}
                      className="text-xs font-semibold text-slate-600 hover:text-[#2563EB] underline underline-offset-2"
                    >
                      Open Status Tracker
                    </Link>

                    {task.status === 'ASSIGNED' ? (
                      <Button
                        variant="primary"
                        disabled={Boolean(busyTaskIds[task.id])}
                        loading={Boolean(busyTaskIds[task.id])}
                        onClick={async () => {
                          setTaskBusy(task.id, true);
                          try {
                            await markPickedUp(task.id);
                          } finally {
                            setTaskBusy(task.id, false);
                          }
                        }}
                      >
                        <Truck className="w-4 h-4" aria-hidden="true" />
                        <span>Mark as picked up</span>
                      </Button>
                    ) : (
                      <Button
                        variant="secondary"
                        disabled={Boolean(busyTaskIds[task.id])}
                        loading={Boolean(busyTaskIds[task.id])}
                        onClick={async () => {
                          setTaskBusy(task.id, true);
                          try {
                            await markDelivered(task.id);
                          } finally {
                            setTaskBusy(task.id, false);
                          }
                        }}
                      >
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        <span>Mark as delivered</span>
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Available Tasks Board */}
      <section aria-labelledby="available-tasks-heading">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h2 id="available-tasks-heading" className="text-lg sm:text-xl font-bold text-[#0B1F3A]">
            {language === 'hi' ? 'उपलब्ध पिकअप कार्य' : 'Available Pickup Tasks'} (
            {openClaimableTasks.length})
          </h2>
        </div>

        {availableTasks.length === 0 ? (
          <EmptyState
            title="No open pickup tasks right now"
            description="Once an NGO coordinator approves an incoming relief request, it appears here for volunteers to claim."
            action={
              <Link to="/ngo">
                <Button variant="outline">Review Requests in NGO Hub</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {availableTasks.map((task) => {
              const ngo = ngos.find((n) => n.id === task.suggestedNgoId);
              const isClaimedByOther = task.status === 'ASSIGNED';

              return (
                <Card
                  key={task.id}
                  padding="md"
                  className={`flex flex-col justify-between gap-4 ${
                    isClaimedByOther ? 'bg-slate-50/90 border-slate-200' : ''
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-slate-500">
                        {task.id}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <UrgencyBadge urgency={task.urgency} language={language} />
                      </div>
                    </div>

                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-lg font-bold text-[#0B1F3A] tabular-nums">
                        {task.reservedQuantity || task.quantity} {ITEM_LABELS[language][task.item]}
                      </h3>
                      <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-[#2563EB] tabular-nums">
                        <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                        {task.distanceKm} km
                      </span>
                    </div>

                    <div className="space-y-2 text-sm pt-1">
                      <div>
                        <span className="text-xs text-slate-500 block">Pickup Centre</span>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span className="font-semibold text-[#0B1F3A]">{ngo?.name}</span>
                          <DemoDataBadge language={language} />
                        </div>
                      </div>
                      <div>
                        <span className="text-xs text-slate-500 block">Drop-off Location</span>
                        <span className="font-medium text-slate-700">{task.location}</span>
                      </div>
                    </div>

                    {isClaimedByOther && (
                      <div className="pt-1">
                        <Badge tone="amber" icon={<Users className="w-3.5 h-3.5" />}>
                          Claimed by {task.volunteerName}
                        </Badge>
                      </div>
                    )}
                  </div>

                  <Button
                    variant={isClaimedByOther ? 'outline' : 'primary'}
                    fullWidth
                    disabled={Boolean(busyTaskIds[task.id])}
                    loading={Boolean(busyTaskIds[task.id])}
                    onClick={async () => {
                      setTaskBusy(task.id, true);
                      try {
                        await claimTask(task.id, 'You (Volunteer)');
                      } finally {
                        setTaskBusy(task.id, false);
                      }
                    }}
                  >
                    <span>{isClaimedByOther ? 'Claim Task (Taken)' : 'Claim Task'}</span>
                  </Button>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
